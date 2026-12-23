/*
 * Shriradhakrishnasharnam Informatics — Shri Software Ecosystem
 * Copyright (C) 2026 B. R. Shriradhakrishnasharnam / Shriradhakrishnasharnam Informatics
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * See LICENSE for full AGPLv3 terms and NOTICE for trademark & commercial licensing.
 */

/* Client-side OOXML / ODF / EPUB / CSV parsers and exporters built on ShriZip */
window.ShriOOXML = (function () {
  'use strict';

  const xmlEsc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

  const parseXml = (str) => new DOMParser().parseFromString(str || '', 'application/xml');

  function colIndexToLetter(idx) {
    let n = idx;
    let s = '';
    while (n >= 0) {
      s = String.fromCharCode((n % 26) + 65) + s;
      n = Math.floor(n / 26) - 1;
    }
    return s;
  }

  function colLetterToIndex(letters) {
    let n = 0;
    const up = String(letters || '').toUpperCase();
    for (let i = 0; i < up.length; i++) {
      n = n * 26 + (up.charCodeAt(i) - 64);
    }
    return n - 1;
  }

  // ==================== DOCX ====================
  async function importDocx(arrayBuffer) {
    const zip = await ShriZip.load(arrayBuffer);
    const docXml = await zip.getText('word/document.xml');
    if (!docXml) throw new Error('Invalid DOCX: missing word/document.xml');
    const xml = parseXml(docXml);
    const body = xml.getElementsByTagNameNS('*', 'body')[0] || xml.documentElement;
    const parts = [];

    function extractPara(p) {
      const pPr = p.getElementsByTagNameNS('*', 'pPr')[0];
      let styleVal = '';
      let isList = false;
      if (pPr) {
        const pStyle = pPr.getElementsByTagNameNS('*', 'pStyle')[0];
        if (pStyle) styleVal = pStyle.getAttribute('w:val') || pStyle.getAttribute('val') || '';
        if (pPr.getElementsByTagNameNS('*', 'numPr')[0]) isList = true;
      }
      const runs = Array.from(p.getElementsByTagNameNS('*', 'r'));
      let html = '';
      for (const r of runs) {
        const rPr = r.getElementsByTagNameNS('*', 'rPr')[0];
        let bold = false, italic = false, underline = false, strike = false;
        if (rPr) {
          bold = !!rPr.getElementsByTagNameNS('*', 'b')[0];
          italic = !!rPr.getElementsByTagNameNS('*', 'i')[0];
          underline = !!rPr.getElementsByTagNameNS('*', 'u')[0];
          strike = !!rPr.getElementsByTagNameNS('*', 'strike')[0];
        }
        let text = '';
        for (const ch of r.childNodes) {
          const ln = ch.localName;
          if (ln === 't') text += ShriUI.esc(ch.textContent || '');
          else if (ln === 'tab') text += '&nbsp;&nbsp;&nbsp;&nbsp;';
          else if (ln === 'br') text += '<br/>';
        }
        if (!text) continue;
        if (bold) text = `<strong>${text}</strong>`;
        if (italic) text = `<em>${text}</em>`;
        if (underline) text = `<u>${text}</u>`;
        if (strike) text = `<del>${text}</del>`;
        html += text;
      }
      if (!html.trim()) return '';
      if (/Heading1|Title/i.test(styleVal)) return `<h1>${html}</h1>`;
      if (/Heading2|Subtitle/i.test(styleVal)) return `<h2>${html}</h2>`;
      if (/Heading3/i.test(styleVal)) return `<h3>${html}</h3>`;
      if (/Heading4/i.test(styleVal)) return `<h4>${html}</h4>`;
      if (/Quote/i.test(styleVal)) return `<blockquote>${html}</blockquote>`;
      if (isList) return `<ul><li>${html}</li></ul>`;
      return `<p>${html}</p>`;
    }

    for (const child of body.childNodes) {
      if (child.localName === 'p') {
        const h = extractPara(child);
        if (h) parts.push(h);
      } else if (child.localName === 'tbl') {
        let thtml = '<table><tbody>';
        const rows = Array.from(child.getElementsByTagNameNS('*', 'tr'));
        rows.forEach((tr, ri) => {
          thtml += '<tr>';
          const cells = Array.from(tr.getElementsByTagNameNS('*', 'tc'));
          cells.forEach((tc) => {
            const inner = Array.from(tc.getElementsByTagNameNS('*', 'p')).map((p) => extractPara(p).replace(/^<p>|<\/p>$/g, '')).join('<br/>');
            const tag = ri === 0 ? 'th' : 'td';
            thtml += `<${tag}>${inner}</${tag}>`;
          });
          thtml += '</tr>';
        });
        thtml += '</tbody></table>';
        parts.push(thtml);
      }
    }
    return parts.join('\n').replace(/<\/ul>\s*<ul>/g, '');
  }

  async function exportDocx(html, title = 'Document') {
    const container = document.createElement('div');
    container.innerHTML = html || '';
    const bodyXml = [];

    function runXml(text, fmt = {}) {
      if (!text) return '';
      let rPr = '';
      if (fmt.bold) rPr += '<w:b/>';
      if (fmt.italic) rPr += '<w:i/>';
      if (fmt.underline) rPr += '<w:u w:val="single"/>';
      if (fmt.strike) rPr += '<w:strike/>';
      rPr += '<w:rFonts w:ascii="Noto Sans Devanagari" w:hAnsi="Noto Sans Devanagari" w:cs="Noto Sans Devanagari"/>';
      if (fmt.size) rPr += `<w:sz w:val="${fmt.size}"/><w:szCs w:val="${fmt.size}"/>`;
      const parts = String(text).split('\n');
      return parts.map((p, idx) =>
        `<w:r><w:rPr>${rPr}</w:rPr>${idx > 0 ? '<w:br/>' : ''}<w:t xml:space="preserve">${xmlEsc(p)}</w:t></w:r>`
      ).join('');
    }

    function collectRuns(node, fmt = {}) {
      if (node.nodeType === 3) return runXml(node.textContent, fmt);
      if (node.nodeType !== 1) return '';
      const tag = node.tagName.toLowerCase();
      if (tag === 'br') return '<w:r><w:br/></w:r>';
      const next = { ...fmt };
      if (tag === 'b' || tag === 'strong') next.bold = true;
      if (tag === 'i' || tag === 'em') next.italic = true;
      if (tag === 'u') next.underline = true;
      if (tag === 's' || tag === 'del' || tag === 'strike') next.strike = true;
      return Array.from(node.childNodes).map((c) => collectRuns(c, next)).join('');
    }

    function walkBlock(el) {
      if (el.nodeType === 3) {
        const t = el.textContent.trim();
        if (t) bodyXml.push(`<w:p>${runXml(t)}</w:p>`);
        return;
      }
      if (el.nodeType !== 1) return;
      const tag = el.tagName.toLowerCase();
      const align = el.style && el.style.textAlign ? el.style.textAlign : '';
      const jcXml = align && ['center', 'right', 'both', 'justify'].includes(align)
        ? `<w:jc w:val="${align === 'justify' ? 'both' : align}"/>` : '';

      if (/^h[1-4]$/.test(tag)) {
        const lvl = tag[1];
        const sizes = { 1: 36, 2: 28, 3: 24, 4: 22 };
        bodyXml.push(`<w:p><w:pPr><w:pStyle w:val="Heading${lvl}"/>${jcXml}</w:pPr>${collectRuns(el, { bold: true, size: sizes[lvl] })}</w:p>`);
      } else if (tag === 'blockquote') {
        bodyXml.push(`<w:p><w:pPr><w:pStyle w:val="Quote"/><w:ind w:left="720"/></w:pPr>${collectRuns(el, { italic: true })}</w:p>`);
      } else if (tag === 'ul' || tag === 'ol') {
        Array.from(el.children).forEach((li, i) => {
          const bullet = tag === 'ol' ? `${i + 1}. ` : '• ';
          bodyXml.push(`<w:p><w:pPr><w:ind w:left="540"/></w:pPr>${runXml(bullet)}${collectRuns(li)}</w:p>`);
        });
      } else if (tag === 'table') {
        let t = '<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders><w:top w:val="single" w:sz="4" w:color="999999"/><w:left w:val="single" w:sz="4" w:color="999999"/><w:bottom w:val="single" w:sz="4" w:color="999999"/><w:right w:val="single" w:sz="4" w:color="999999"/><w:insideH w:val="single" w:sz="4" w:color="CCCCCC"/><w:insideV w:val="single" w:sz="4" w:color="CCCCCC"/></w:tblBorders></w:tblPr>';
        Array.from(el.querySelectorAll('tr')).forEach((tr) => {
          t += '<w:tr>';
          Array.from(tr.children).forEach((cell) => {
            const isHead = cell.tagName.toLowerCase() === 'th';
            t += `<w:tc><w:p>${collectRuns(cell, { bold: isHead })}</w:p></w:tc>`;
          });
          t += '</w:tr>';
        });
        t += '</w:tbl>';
        bodyXml.push(t);
      } else if (tag === 'hr') {
        bodyXml.push('<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:color="D84315"/></w:pBdr></w:pPr></w:p>');
      } else if (tag === 'p' || tag === 'div') {
        const inner = collectRuns(el);
        bodyXml.push(`<w:p><w:pPr>${jcXml}</w:pPr>${inner}</w:p>`);
      } else {
        bodyXml.push(`<w:p>${collectRuns(el)}</w:p>`);
      }
    }

    Array.from(container.childNodes).forEach(walkBlock);
    if (!bodyXml.length) bodyXml.push('<w:p><w:r><w:t></w:t></w:r></w:p>');

    const zip = ShriZip.create();
    zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
</Types>`);
    zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
</Relationships>`);
    zip.file('word/_rels/document.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`);
    zip.file('docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <dc:title>${xmlEsc(title)}</dc:title>
  <dc:creator>Shri Karyalaya</dc:creator>
</cp:coreProperties>`);
    zip.file('word/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:rPr><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:rPr><w:b/><w:sz w:val="36"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:rPr><w:b/><w:sz w:val="28"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:rPr><w:b/><w:sz w:val="24"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading4"><w:name w:val="heading 4"/><w:rPr><w:b/><w:sz w:val="22"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:rPr><w:i/></w:rPr></w:style>
</w:styles>`);
    zip.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${bodyXml.join('\n    ')}
    <w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr>
  </w:body>
</w:document>`);

    const blob = await zip.generate({ compression: 'DEFLATE' });
    return new Blob([blob], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }

  // ==================== ODT ====================
  async function importOdt(arrayBuffer) {
    const zip = await ShriZip.load(arrayBuffer);
    const xmlStr = await zip.getText('content.xml');
    if (!xmlStr) throw new Error('Invalid ODT: missing content.xml');
    const xml = parseXml(xmlStr);
    const textBody = xml.getElementsByTagNameNS('*', 'text')[0] || xml.documentElement;
    const out = [];

    function walk(node) {
      for (const ch of node.childNodes) {
        const ln = ch.localName;
        if (ln === 'h') {
          const lvl = Math.min(4, Math.max(1, parseInt(ch.getAttribute('text:outline-level') || '1', 10)));
          out.push(`<h${lvl}>${ShriUI.esc(ch.textContent)}</h${lvl}>`);
        } else if (ln === 'p') {
          const t = ch.textContent.trim();
          if (t) out.push(`<p>${ShriUI.esc(t)}</p>`);
        } else if (ln === 'list') {
          const items = Array.from(ch.getElementsByTagNameNS('*', 'list-item')).map(
            (li) => `<li>${ShriUI.esc(li.textContent.trim())}</li>`
          ).join('');
          if (items) out.push(`<ul>${items}</ul>`);
        } else if (ln === 'table') {
          let tbl = '<table><tbody>';
          Array.from(ch.getElementsByTagNameNS('*', 'table-row')).forEach((tr) => {
            tbl += '<tr>' + Array.from(tr.getElementsByTagNameNS('*', 'table-cell')).map(
              (tc) => `<td>${ShriUI.esc(tc.textContent.trim())}</td>`
            ).join('') + '</tr>';
          });
          tbl += '</tbody></table>';
          out.push(tbl);
        }
      }
    }
    walk(textBody);
    return out.join('\n');
  }

  async function exportOdt(html, title = 'Document') {
    const container = document.createElement('div');
    container.innerHTML = html || '';
    const bodyXml = [];

    Array.from(container.childNodes).forEach((el) => {
      if (el.nodeType === 3) {
        const t = el.textContent.trim();
        if (t) bodyXml.push(`<text:p>${xmlEsc(t)}</text:p>`);
        return;
      }
      if (el.nodeType !== 1) return;
      const tag = el.tagName.toLowerCase();
      if (/^h[1-4]$/.test(tag)) {
        bodyXml.push(`<text:h text:outline-level="${tag[1]}">${xmlEsc(el.textContent)}</text:h>`);
      } else if (tag === 'ul' || tag === 'ol') {
        const items = Array.from(el.children).map((li) => `<text:list-item><text:p>${xmlEsc(li.textContent)}</text:p></text:list-item>`).join('');
        bodyXml.push(`<text:list>${items}</text:list>`);
      } else if (tag === 'table') {
        let t = '<table:table>';
        const rows = Array.from(el.querySelectorAll('tr'));
        const maxCols = Math.max(1, ...rows.map((r) => r.children.length));
        t += `<table:table-column table:number-columns-repeated="${maxCols}"/>`;
        rows.forEach((tr) => {
          t += '<table:table-row>';
          Array.from(tr.children).forEach((cell) => {
            t += `<table:table-cell office:value-type="string"><text:p>${xmlEsc(cell.textContent)}</text:p></table:table-cell>`;
          });
          t += '</table:table-row>';
        });
        t += '</table:table>';
        bodyXml.push(t);
      } else if (tag === 'hr') {
        bodyXml.push('<text:p>────────────────────────────────</text:p>');
      } else {
        bodyXml.push(`<text:p>${xmlEsc(el.textContent)}</text:p>`);
      }
    });

    const zip = ShriZip.create();
    // ODF specification requires mimetype first & uncompressed (STORE)
    zip.file('mimetype', 'application/vnd.oasis.opendocument.text', { compression: 'STORE' });
    zip.file('META-INF/manifest.xml', `<?xml version="1.0" encoding="UTF-8"?>
<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2">
  <manifest:file-entry manifest:full-path="/" manifest:version="1.2" manifest:media-type="application/vnd.oasis.opendocument.text"/>
  <manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>
  <manifest:file-entry manifest:full-path="meta.xml" manifest:media-type="text/xml"/>
</manifest:manifest>`);
    zip.file('meta.xml', `<?xml version="1.0" encoding="UTF-8"?>
<office:document-meta xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:dc="http://purl.org/dc/elements/1.1/" office:version="1.2">
  <office:meta><dc:title>${xmlEsc(title)}</dc:title><dc:creator>Shri Karyalaya</dc:creator></office:meta>
</office:document-meta>`);
    zip.file('content.xml', `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" office:version="1.2">
  <office:body><office:text>${bodyXml.join('')}</office:text></office:body>
</office:document-content>`);

    const blob = await zip.generate({ compression: 'DEFLATE' });
    return new Blob([blob], { type: 'application/vnd.oasis.opendocument.text' });
  }

  // ==================== CSV / TSV ====================
  function parseDelimited(text, delimiter = ',') {
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;
    const src = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    for (let i = 0; i < src.length; i++) {
      const ch = src[i];
      if (inQuotes) {
        if (ch === '"' && src[i + 1] === '"') {
          field += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          field += ch;
        }
      } else {
        if (ch === '"') inQuotes = true;
        else if (ch === delimiter) { row.push(field); field = ''; }
        else if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
        else field += ch;
      }
    }
    if (field.length || row.length) {
      row.push(field);
      rows.push(row);
    }
    return rows;
  }

  function toDelimited(rows, delimiter = ',') {
    return (rows || []).map((row) =>
      row.map((val) => {
        const s = String(val == null ? '' : val);
        return s.includes(delimiter) || s.includes('"') || s.includes('\n')
          ? `"${s.replace(/"/g, '""')}"`
          : s;
      }).join(delimiter)
    ).join('\n');
  }

  // ==================== XLSX ====================
  async function importXlsx(arrayBuffer) {
    const zip = await ShriZip.load(arrayBuffer);
    const sharedStrings = [];
    const ssXml = await zip.getText('xl/sharedStrings.xml');
    if (ssXml) {
      const doc = parseXml(ssXml);
      Array.from(doc.getElementsByTagNameNS('*', 'si')).forEach((si) => {
        const ts = Array.from(si.getElementsByTagNameNS('*', 't')).map((t) => t.textContent || '');
        sharedStrings.push(ts.join(''));
      });
    }

    const wbXml = await zip.getText('xl/workbook.xml');
    const sheetInfos = [];
    if (wbXml) {
      const wb = parseXml(wbXml);
      Array.from(wb.getElementsByTagNameNS('*', 'sheet')).forEach((sh, idx) => {
        sheetInfos.push({ name: sh.getAttribute('name') || `Sheet ${idx + 1}`, path: `xl/worksheets/sheet${idx + 1}.xml` });
      });
    }
    if (!sheetInfos.length) sheetInfos.push({ name: 'Sheet1', path: 'xl/worksheets/sheet1.xml' });

    const sheets = [];
    for (const info of sheetInfos) {
      const sXml = await zip.getText(info.path);
      if (!sXml) continue;
      const doc = parseXml(sXml);
      const grid = [];
      Array.from(doc.getElementsByTagNameNS('*', 'row')).forEach((rowEl) => {
        const rNum = Math.max(0, (parseInt(rowEl.getAttribute('r') || String(grid.length + 1), 10) || 1) - 1);
        while (grid.length <= rNum) grid.push([]);
        Array.from(rowEl.getElementsByTagNameNS('*', 'c')).forEach((cEl) => {
          const ref = cEl.getAttribute('r') || '';
          const colMatch = ref.match(/^([A-Z]+)/i);
          const cIdx = colMatch ? colLetterToIndex(colMatch[1]) : grid[rNum].length;
          while (grid[rNum].length <= cIdx) grid[rNum].push('');
          const t = cEl.getAttribute('t');
          const fEl = cEl.getElementsByTagNameNS('*', 'f')[0];
          const vEl = cEl.getElementsByTagNameNS('*', 'v')[0];
          const isEl = cEl.getElementsByTagNameNS('*', 'is')[0];
          let val = '';
          if (fEl && fEl.textContent) val = `=${fEl.textContent}`;
          else if (t === 's' && vEl) val = sharedStrings[parseInt(vEl.textContent, 10)] || '';
          else if (t === 'inlineStr' && isEl) val = isEl.textContent || '';
          else if (vEl) val = vEl.textContent || '';
          grid[rNum][cIdx] = val;
        });
      });
      sheets.push({ name: info.name, rows: grid.length ? grid : [['']] });
    }
    if (!sheets.length) throw new Error('Invalid XLSX: no worksheets found');
    return sheets;
  }

  async function exportXlsx(sheets) {
    const zip = ShriZip.create();
    const list = (sheets && sheets.length) ? sheets : [{ name: 'Sheet1', rows: [['']] }];
    const sheetTypes = list.map((_, i) =>
      `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    ).join('');
    const wbSheets = list.map((s, i) =>
      `<sheet name="${xmlEsc((s.name || `Sheet${i + 1}`).slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`
    ).join('');
    const wbRels = list.map((_, i) =>
      `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
    ).join('');

    zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  ${sheetTypes}
</Types>`);
    zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`);
    zip.file('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${wbRels}</Relationships>`);
    zip.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>${wbSheets}</sheets>
</workbook>`);

    list.forEach((sh, si) => {
      const rowsXml = (sh.rows || []).map((row, ri) => {
        const cells = (row || []).map((raw, ci) => {
          const val = raw == null ? '' : String(raw);
          if (val === '') return '';
          const ref = `${colIndexToLetter(ci)}${ri + 1}`;
          if (val.startsWith('=')) {
            return `<c r="${ref}"><f>${xmlEsc(val.slice(1))}</f></c>`;
          }
          if (/^-?\d+(\.\d+)?$/.test(val.trim())) {
            return `<c r="${ref}"><v>${val.trim()}</v></c>`;
          }
          return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(val)}</t></is></c>`;
        }).filter(Boolean).join('');
        return cells ? `<row r="${ri + 1}">${cells}</row>` : '';
      }).filter(Boolean).join('');

      zip.file(`xl/worksheets/sheet${si + 1}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${rowsXml}</sheetData>
</worksheet>`);
    });

    const blob = await zip.generate({ compression: 'DEFLATE' });
    return new Blob([blob], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  // ==================== PPTX ====================
  async function importPptx(arrayBuffer) {
    const zip = await ShriZip.load(arrayBuffer);
    const slideFiles = zip.list()
      .map((e) => e.name)
      .filter((n) => /^ppt\/slides\/slide\d+\.xml$/i.test(n))
      .sort((a, b) => {
        const na = parseInt((a.match(/slide(\d+)\.xml/i) || [0, 0])[1], 10);
        const nb = parseInt((b.match(/slide(\d+)\.xml/i) || [0, 0])[1], 10);
        return na - nb;
      });
    if (!slideFiles.length) throw new Error('Invalid PPTX: no slides found');
    const slides = [];
    for (const sf of slideFiles) {
      const xmlStr = await zip.getText(sf);
      const doc = parseXml(xmlStr);
      const texts = Array.from(doc.getElementsByTagNameNS('*', 'p'))
        .map((p) => Array.from(p.getElementsByTagNameNS('*', 't')).map((t) => t.textContent || '').join('').trim())
        .filter(Boolean);
      const title = texts[0] || `Slide ${slides.length + 1}`;
      const body = texts.slice(1).join('\n');
      slides.push({
        id: ShriUI.uid('sl'),
        layout: slides.length === 0 ? 'title' : 'bullets',
        title,
        subtitle: slides.length === 0 ? body : '',
        body: slides.length === 0 ? '' : body,
        bodyRight: '',
        notes: '',
      });
    }
    return slides;
  }

  async function exportPptx(slides, theme = 'saffron') {
    const palettes = {
      saffron: { bg: 'FFF8EE', title: '880E4F', body: '292524', accent: 'D84315' },
      slate: { bg: 'F8FAFC', title: '0F172A', body: '334155', accent: '0F766E' },
      dark: { bg: '18181B', title: 'FFD54F', body: 'F4F4F5', accent: 'FF8F00' },
    };
    const pal = palettes[theme] || palettes.saffron;
    const list = (slides && slides.length) ? slides : [{ title: 'Shri Karyalaya', body: '' }];
    const zip = ShriZip.create();

    const slideOverrides = list.map((_, i) =>
      `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`
    ).join('');
    const sldIds = list.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 1}"/>`).join('');
    const presRels = list.map((_, i) =>
      `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`
    ).join('');

    zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  ${slideOverrides}
</Types>`);
    zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`);
    zip.file('ppt/_rels/presentation.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${presRels}</Relationships>`);
    zip.file('ppt/presentation.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldIdLst>${sldIds}</p:sldIdLst>
  <p:sldSz cx="12192000" cy="6858000"/>
</p:presentation>`);

    list.forEach((sl, i) => {
      const paras = (lines, color, sz, bold = false) =>
        lines.map((line) =>
          `<a:p><a:r><a:rPr lang="en-US" sz="${sz}" b="${bold ? 1 : 0}"><a:solidFill><a:srgbClr val="${color}"/></a:solidFill><a:latin typeface="Noto Sans Devanagari"/></a:rPr><a:t>${xmlEsc(line)}</a:t></a:r></a:p>`
        ).join('');
      const bodyText = [sl.subtitle, sl.body, sl.bodyRight].filter(Boolean).join('\n');
      const bodyLines = bodyText.split('\n').filter((l) => l.trim() !== '');

      zip.file(`ppt/slides/slide${i + 1}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg><p:bgPr><a:solidFill><a:srgbClr val="${pal.bg}"/></a:solidFill></p:bgPr></p:bg>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr/>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="2" name="AccentBar"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="12192000" cy="140000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="${pal.accent}"/></a:solidFill></p:spPr>
      </p:sp>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="3" name="Title"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="762000" y="600000"/><a:ext cx="10668000" cy="1200000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
        <p:txBody><a:bodyPr/><a:lstStyle/>${paras([sl.title || ''], pal.title, sl.layout === 'title' ? 4000 : 3000, true)}</p:txBody>
      </p:sp>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="4" name="Body"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="762000" y="2000000"/><a:ext cx="10668000" cy="4200000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
        <p:txBody><a:bodyPr/><a:lstStyle/>${paras(bodyLines.length ? bodyLines : [''], pal.body, 2000, false)}</p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
</p:sld>`);
    });

    const blob = await zip.generate({ compression: 'DEFLATE' });
    return new Blob([blob], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
  }

  // ==================== EPUB ====================
  async function importEpub(arrayBuffer) {
    const zip = await ShriZip.load(arrayBuffer);
    const containerXml = await zip.getText('META-INF/container.xml');
    if (!containerXml) throw new Error('Invalid EPUB: missing META-INF/container.xml');
    const cDoc = parseXml(containerXml);
    const rootfile = cDoc.getElementsByTagNameNS('*', 'rootfile')[0];
    const opfPath = rootfile ? rootfile.getAttribute('full-path') : 'OEBPS/content.opf';
    const opfDir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : '';
    const opfXml = await zip.getText(opfPath);
    if (!opfXml) throw new Error('Invalid EPUB: missing OPF package file');
    const opf = parseXml(opfXml);

    const titleEl = opf.getElementsByTagNameNS('*', 'title')[0];
    const creatorEl = opf.getElementsByTagNameNS('*', 'creator')[0];
    const manifest = new Map();
    Array.from(opf.getElementsByTagNameNS('*', 'item')).forEach((it) => {
      manifest.set(it.getAttribute('id'), {
        href: it.getAttribute('href') || '',
        mediaType: it.getAttribute('media-type') || '',
      });
    });

    const spineIds = Array.from(opf.getElementsByTagNameNS('*', 'itemref')).map((r) => r.getAttribute('idref'));
    const chapters = [];

    for (let i = 0; i < spineIds.length; i++) {
      const info = manifest.get(spineIds[i]);
      if (!info) continue;
      const fullPath = decodeURIComponent(opfDir + info.href).replace(/\/+/g, '/');
      const raw = await zip.getText(fullPath) || await zip.getText(opfDir + info.href);
      if (!raw) continue;
      const parsed = new DOMParser().parseFromString(raw, 'text/html');
      const h = parsed.querySelector('h1, h2, h3, title');
      const chTitle = h && h.textContent.trim() ? h.textContent.trim() : `Chapter ${i + 1}`;
      chapters.push({
        id: spineIds[i] || `ch_${i}`,
        title: chTitle,
        path: fullPath,
        html: ShriUI.sanitizeHtml(parsed.body ? parsed.body.innerHTML : raw),
      });
    }

    return {
      title: titleEl ? titleEl.textContent.trim() : 'Untitled Book',
      author: creatorEl ? creatorEl.textContent.trim() : '',
      chapters,
      zip,
    };
  }

  return {
    colIndexToLetter,
    colLetterToIndex,
    importDocx,
    exportDocx,
    importOdt,
    exportOdt,
    parseDelimited,
    toDelimited,
    importXlsx,
    exportXlsx,
    importPptx,
    exportPptx,
    importEpub,
  };
})();
