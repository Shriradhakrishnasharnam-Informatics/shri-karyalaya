/*
 * Shriradhakrishnasharnam Informatics — Shri Software Ecosystem
 * Copyright (C) 2026 B. R. Shriradhakrishnasharnam / Shriradhakrishnasharnam Informatics
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * See LICENSE for full AGPLv3 terms and NOTICE for trademark & commercial licensing.
 */

window.ShriSheet = (function () {
  'use strict';

  const t = (k) => ShriI18n.t(k);
  let containerEl = null;
  let currentId = null;
  let wbName = 'Budget Sheet';
  let freezeHeader = true;
  let filterText = '';
  let activeSheetIdx = 0;
  let selectedCell = { r: 0, c: 0 };
  let sheets = [
    {
      name: 'Sheet1',
      formats: {},
      rows: [
        ['Item', 'Qty', 'Rate (₹)', 'Amount (₹)'],
        ['Notebooks', '10', '45', '=B2*C2'],
        ['Ink Pens', '25', '20', '=B3*C3'],
        ['Folders', '15', '35', '=B4*C4'],
        ['Total', '=SUM(B2:B4)', '', '=SUM(D2:D4)'],
        ['Average', '', '', '=AVERAGE(D2:D4)'],
      ],
    },
  ];

  function padSheet(sh, minRows = 12, minCols = 8) {
    if (!sh.rows) sh.rows = [];
    if (!sh.formats) sh.formats = {};
    const maxCols = Math.max(minCols, ...sh.rows.map((r) => (r || []).length));
    while (sh.rows.length < minRows) sh.rows.push(new Array(maxCols).fill(''));
    for (let r = 0; r < sh.rows.length; r++) {
      if (!sh.rows[r]) sh.rows[r] = [];
      while (sh.rows[r].length < maxCols) sh.rows[r].push('');
    }
  }

  function cellKey(r, c) {
    return `${r}:${c}`;
  }

  function getNumericValue(raw, sh, visited) {
    const val = evalCell(raw, sh, visited);
    const n = parseFloat(String(val).replace(/[₹,\s]/g, ''));
    return Number.isFinite(n) ? n : 0;
  }

  function expandRange(refStr, sh, visited) {
    const vals = [];
    for (const part of refStr.split(',')) {
      const p = part.trim();
      if (p.includes(':')) {
        const [a, b] = p.split(':').map((x) => x.trim().toUpperCase());
        const m1 = a.match(/^([A-Z]+)(\d+)$/);
        const m2 = b.match(/^([A-Z]+)(\d+)$/);
        if (m1 && m2) {
          const c1 = ShriOOXML.colLetterToIndex(m1[1]);
          const r1 = parseInt(m1[2], 10) - 1;
          const c2 = ShriOOXML.colLetterToIndex(m2[1]);
          const r2 = parseInt(m2[2], 10) - 1;
          for (let r = Math.min(r1, r2); r <= Math.max(r1, r2); r++) {
            for (let c = Math.min(c1, c2); c <= Math.max(c1, c2); c++) {
              vals.push((sh.rows[r] && sh.rows[r][c]) || '');
            }
          }
        }
      } else {
        const m = p.toUpperCase().match(/^([A-Z]+)(\d+)$/);
        if (m) {
          const c = ShriOOXML.colLetterToIndex(m[1]);
          const r = parseInt(m[2], 10) - 1;
          vals.push((sh.rows[r] && sh.rows[r][c]) || '');
        } else {
          vals.push(p);
        }
      }
    }
    return vals.map((v) => evalCell(v, sh, visited));
  }

  // Safe arithmetic evaluator without eval()
  function safeMath(expr) {
    const clean = expr.replace(/\s+/g, '');
    if (!/^[0-9+\-*/().%]+$/.test(clean)) return NaN;
    const tokens = clean.match(/\d+(\.\d+)?|[+\-*/()%]/g) || [];
    let pos = 0;
    const peek = () => tokens[pos];
    const next = () => tokens[pos++];

    function parseExpr() {
      let left = parseTerm();
      while (peek() === '+' || peek() === '-') {
        const op = next();
        const right = parseTerm();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    }
    function parseTerm() {
      let left = parseFactor();
      while (peek() === '*' || peek() === '/' || peek() === '%') {
        const op = next();
        const right = parseFactor();
        if (op === '*') left *= right;
        else if (op === '/') left = right === 0 ? NaN : left / right;
        else left %= right;
      }
      return left;
    }
    function parseFactor() {
      const tk = peek();
      if (tk === '(') {
        next();
        const v = parseExpr();
        if (peek() === ')') next();
        return v;
      }
      if (tk === '-') { next(); return -parseFactor(); }
      if (tk === '+') { next(); return parseFactor(); }
      next();
      return parseFloat(tk);
    }
    const res = parseExpr();
    return pos === tokens.length ? res : NaN;
  }

  function evalCell(raw, sh, visited = new Set()) {
    const s = raw == null ? '' : String(raw).trim();
    if (!s.startsWith('=')) return raw == null ? '' : String(raw);
    let expr = s.slice(1).trim();

    // Prevent circular loops
    if (visited.size > 16) return '#CYCLE!';
    const nextVis = new Set(visited);
    nextVis.add(expr);

    // Handle IF(cond, a, b)
    const ifM = expr.match(/^IF\((.+)\)$/i);
    if (ifM) {
      const args = [];
      let buf = '';
      let q = false;
      let d = 0;
      for (const ch of ifM[1]) {
        if (ch === '"') q = !q;
        if (!q) {
          if (ch === '(') d++;
          else if (ch === ')') d--;
          else if (ch === ',' && d === 0) { args.push(buf.trim()); buf = ''; continue; }
        }
        buf += ch;
      }
      args.push(buf.trim());
      if (args.length >= 3) {
        const cond = args[0].replace(/\b([A-Z]+)(\d+)\b/gi, (_, col, row) => {
          const v = getNumericValue((sh.rows[+row - 1] || [])[ShriOOXML.colLetterToIndex(col)], sh, nextVis);
          return String(v);
        });
        const cmp = cond.match(/^(.+?)(>=|<=|<>|!=|=|>|<)(.+)$/);
        let truth = false;
        if (cmp) {
          const l = parseFloat(safeMath(cmp[1]));
          const r = parseFloat(safeMath(cmp[3]));
          const op = cmp[2];
          if (op === '>') truth = l > r;
          else if (op === '<') truth = l < r;
          else if (op === '>=') truth = l >= r;
          else if (op === '<=') truth = l <= r;
          else if (op === '=') truth = l === r;
          else truth = l !== r;
        }
        const chosen = truth ? args[1] : args[2];
        return chosen.replace(/^"|"$/g, '');
      }
    }

    // Replace aggregate functions
    expr = expr.replace(/\b(SUM|AVERAGE|AVG|MIN|MAX|COUNT)\(([^)]+)\)/gi, (_, fn, argStr) => {
      const rawVals = expandRange(argStr, sh, nextVis);
      const nums = rawVals
        .map((v) => parseFloat(String(v).replace(/[₹,\s]/g, '')))
        .filter((n) => Number.isFinite(n));
      const f = fn.toUpperCase();
      if (f === 'COUNT') return String(nums.length);
      if (!nums.length) return '0';
      if (f === 'SUM') return String(nums.reduce((a, b) => a + b, 0));
      if (f === 'AVERAGE' || f === 'AVG') return String(nums.reduce((a, b) => a + b, 0) / nums.length);
      if (f === 'MIN') return String(Math.min(...nums));
      if (f === 'MAX') return String(Math.max(...nums));
      return '0';
    });

    // Replace single cell references
    expr = expr.replace(/\b([A-Z]+)(\d+)\b/gi, (_, col, row) => {
      const c = ShriOOXML.colLetterToIndex(col);
      const r = parseInt(row, 10) - 1;
      const v = (sh.rows[r] && sh.rows[r][c]) || '0';
      return String(getNumericValue(v, sh, nextVis));
    });

    const out = safeMath(expr);
    if (!Number.isFinite(out)) return '#ERR';
    return Math.round(out * 10000) / 10000;
  }

  function formatDisplay(raw, sh, r, c) {
    const val = evalCell(raw, sh);
    const fmt = (sh.formats || {})[cellKey(r, c)] || {};
    if (fmt.inr && val !== '' && Number.isFinite(Number(val))) {
      return `₹${Number(val).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    return String(val);
  }

  function render() {
    if (!containerEl) containerEl = document.getElementById('view-sheet');
    if (!containerEl) return;
    if (!sheets[activeSheetIdx]) activeSheetIdx = 0;
    const sh = sheets[activeSheetIdx];
    padSheet(sh);

    const cols = sh.rows[0].length;
    const refLabel = `${ShriOOXML.colIndexToLetter(selectedCell.c)}${selectedCell.r + 1}`;
    const selectedRaw = (sh.rows[selectedCell.r] && sh.rows[selectedCell.r][selectedCell.c]) || '';
    const fq = filterText.trim().toLowerCase();

    containerEl.innerHTML = `
      <div class="module-header">
        <div class="row" style="flex:1;min-width:220px;">
          <h1>${ShriUI.esc(t('sheet.title'))}</h1>
          <input type="text" id="sheet-name-input" class="input input-inline" value="${ShriUI.esc(wbName)}" style="max-width:220px;font-weight:700;" />
        </div>
        <div class="module-actions">
          <button type="button" class="btn btn-sm" id="sheet-new-btn">${ShriUI.esc(t('common.new'))}</button>
          <button type="button" class="btn btn-primary btn-sm" id="sheet-save-btn">${ShriUI.esc(t('common.save'))}</button>
          <button type="button" class="btn btn-sm" id="sheet-open-btn">${ShriUI.esc(t('sheet.importFile'))}</button>
          <input type="file" id="sheet-file-input" accept=".xlsx,.csv,.tsv" style="display:none" />
          <select id="sheet-export-sel" class="select select-inline">
            <option value="">${ShriUI.esc(t('common.export'))}...</option>
            <option value="xlsx">.xlsx (Excel OOXML)</option>
            <option value="csv">.csv</option>
            <option value="tsv">.tsv</option>
            <option value="json">.json</option>
          </select>
        </div>
      </div>

      <div class="toolbar">
        <button type="button" class="tool-btn" id="sh-add-row">${ShriUI.esc(t('sheet.addRow'))}</button>
        <button type="button" class="tool-btn" id="sh-del-row">${ShriUI.esc(t('sheet.delRow'))}</button>
        <button type="button" class="tool-btn" id="sh-add-col">${ShriUI.esc(t('sheet.addCol'))}</button>
        <button type="button" class="tool-btn" id="sh-del-col">${ShriUI.esc(t('sheet.delCol'))}</button>
        <div class="tool-sep"></div>
        <button type="button" class="tool-btn" id="sh-bold">${ShriUI.esc(t('sheet.boldCell'))}</button>
        <button type="button" class="tool-btn" id="sh-inr">${ShriUI.esc(t('sheet.currencyINR'))}</button>
        <button type="button" class="tool-btn ${freezeHeader ? 'active' : ''}" id="sh-freeze">${ShriUI.esc(t('sheet.freezeHeader'))}</button>
        <div class="tool-sep"></div>
        <button type="button" class="tool-btn" id="sh-sort-asc">${ShriUI.esc(t('sheet.sortAsc'))}</button>
        <button type="button" class="tool-btn" id="sh-sort-desc">${ShriUI.esc(t('sheet.sortDesc'))}</button>
        <input type="search" id="sh-filter" class="input input-inline" value="${ShriUI.esc(filterText)}" placeholder="${ShriUI.esc(t('sheet.filterPlaceholder'))}" style="margin-left:auto;padding:0.25rem 0.55rem;" />
      </div>

      <div class="sheet-formula-bar">
        <span class="cell-ref-badge" id="sh-cell-ref">${refLabel}</span>
        <input type="text" id="sh-formula-input" class="input mono" value="${ShriUI.esc(selectedRaw)}" placeholder="Value or =SUM(A1:A5)" />
      </div>

      <div class="sheet-grid-wrap">
        <table class="sheet-table ${freezeHeader ? 'freeze-row' : ''}">
          <thead>
            <tr>
              <th class="row-num">#</th>
              ${Array.from({ length: cols }, (_, c) => `<th>${ShriOOXML.colIndexToLetter(c)}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${sh.rows.map((row, r) => {
              if (fq && r > 0 && !row.some((v) => String(v).toLowerCase().includes(fq))) return '';
              return `
                <tr>
                  <td class="row-num">${r + 1}</td>
                  ${row.map((val, c) => {
                    const fmt = (sh.formats || {})[cellKey(r, c)] || {};
                    const style = `${fmt.bold ? 'font-weight:700;' : ''}${fmt.inr ? 'text-align:right;' : ''}`;
                    const disp = formatDisplay(val, sh, r, c);
                    return `<td><input type="text" class="sheet-cell-input" data-r="${r}" data-c="${c}" value="${ShriUI.esc(disp)}" style="${style}" /></td>`;
                  }).join('')}
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>

      <div class="sheet-tabs-bar">
        ${sheets.map((s, i) => `
          <button type="button" class="sheet-tab ${i === activeSheetIdx ? 'active' : ''}" data-sheet-idx="${i}">${ShriUI.esc(s.name)}</button>
        `).join('')}
        <button type="button" class="btn btn-sm" id="sh-add-tab">${ShriUI.esc(t('sheet.addSheet'))}</button>
        <button type="button" class="btn btn-sm" id="sh-ren-tab">${ShriUI.esc(t('sheet.renameSheet'))}</button>
        <button type="button" class="btn btn-sm" id="sh-del-tab">${ShriUI.esc(t('sheet.deleteSheet'))}</button>
      </div>

      <div class="status-bar">
        <span>${ShriUI.esc(t('sheet.formulaHint'))}</span>
      </div>
    `;

    bindEvents();
  }

  function bindEvents() {
    const sh = sheets[activeSheetIdx];
    const formulaInput = document.getElementById('sh-formula-input');
    const refBadge = document.getElementById('sh-cell-ref');

    document.getElementById('sheet-name-input').addEventListener('input', (e) => { wbName = e.target.value; });

    containerEl.querySelectorAll('.sheet-cell-input').forEach((inp) => {
      const r = parseInt(inp.getAttribute('data-r'), 10);
      const c = parseInt(inp.getAttribute('data-c'), 10);

      inp.addEventListener('focus', () => {
        selectedCell = { r, c };
        refBadge.textContent = `${ShriOOXML.colIndexToLetter(c)}${r + 1}`;
        const raw = (sh.rows[r] && sh.rows[r][c]) || '';
        formulaInput.value = raw;
        inp.value = raw;
      });
      inp.addEventListener('blur', () => {
        sh.rows[r][c] = inp.value;
        // Refresh calculated values softly
        render();
      });
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          sh.rows[r][c] = inp.value;
          selectedCell = { r: Math.min(sh.rows.length - 1, r + 1), c };
          render();
          const nextEl = containerEl.querySelector(`.sheet-cell-input[data-r="${selectedCell.r}"][data-c="${selectedCell.c}"]`);
          if (nextEl) nextEl.focus();
        }
      });
    });

    formulaInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        sh.rows[selectedCell.r][selectedCell.c] = formulaInput.value;
        render();
      }
    });

    document.getElementById('sh-add-row').addEventListener('click', () => {
      sh.rows.push(new Array(sh.rows[0].length).fill(''));
      render();
    });
    document.getElementById('sh-del-row').addEventListener('click', () => {
      if (sh.rows.length > 2) { sh.rows.pop(); render(); }
    });
    document.getElementById('sh-add-col').addEventListener('click', () => {
      sh.rows.forEach((r) => r.push(''));
      render();
    });
    document.getElementById('sh-del-col').addEventListener('click', () => {
      if (sh.rows[0].length > 2) { sh.rows.forEach((r) => r.pop()); render(); }
    });

    const toggleFmt = (key) => {
      const k = cellKey(selectedCell.r, selectedCell.c);
      sh.formats[k] = sh.formats[k] || {};
      sh.formats[k][key] = !sh.formats[k][key];
      render();
    };
    document.getElementById('sh-bold').addEventListener('click', () => toggleFmt('bold'));
    document.getElementById('sh-inr').addEventListener('click', () => toggleFmt('inr'));
    document.getElementById('sh-freeze').addEventListener('click', () => {
      freezeHeader = !freezeHeader;
      render();
    });

    const sortCol = (asc) => {
      const col = selectedCell.c;
      const head = sh.rows[0];
      const body = sh.rows.slice(1).filter((r) => r.some((x) => String(x).trim() !== ''));
      body.sort((a, b) => {
        const av = String(evalCell(a[col], sh));
        const bv = String(evalCell(b[col], sh));
        const an = parseFloat(av);
        const bn = parseFloat(bv);
        if (Number.isFinite(an) && Number.isFinite(bn)) return asc ? an - bn : bn - an;
        return asc ? av.localeCompare(bv) : bv.localeCompare(av);
      });
      sh.rows = [head, ...body];
      render();
    };
    document.getElementById('sh-sort-asc').addEventListener('click', () => sortCol(true));
    document.getElementById('sh-sort-desc').addEventListener('click', () => sortCol(false));

    document.getElementById('sh-filter').addEventListener('input', (e) => {
      filterText = e.target.value;
      render();
      const nf = document.getElementById('sh-filter');
      if (nf) { nf.focus(); nf.setSelectionRange(nf.value.length, nf.value.length); }
    });

    containerEl.querySelectorAll('[data-sheet-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeSheetIdx = parseInt(btn.getAttribute('data-sheet-idx'), 10);
        selectedCell = { r: 0, c: 0 };
        render();
      });
    });

    document.getElementById('sh-add-tab').addEventListener('click', () => {
      sheets.push({ name: `Sheet${sheets.length + 1}`, formats: {}, rows: [['']] });
      activeSheetIdx = sheets.length - 1;
      render();
    });
    document.getElementById('sh-ren-tab').addEventListener('click', async () => {
      const name = await ShriUI.promptDialog({ title: t('sheet.renameSheet'), label: t('common.name'), value: sh.name });
      if (name) { sh.name = name; render(); }
    });
    document.getElementById('sh-del-tab').addEventListener('click', () => {
      if (sheets.length > 1) {
        sheets.splice(activeSheetIdx, 1);
        activeSheetIdx = Math.max(0, activeSheetIdx - 1);
        render();
      }
    });

    document.getElementById('sheet-new-btn').addEventListener('click', newSheet);
    document.getElementById('sheet-save-btn').addEventListener('click', saveSheet);

    const fileInput = document.getElementById('sheet-file-input');
    document.getElementById('sheet-open-btn').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', () => {
      if (fileInput.files[0]) openFile(fileInput.files[0]);
      fileInput.value = '';
    });

    document.getElementById('sheet-export-sel').addEventListener('change', async (e) => {
      const fmt = e.target.value;
      e.target.value = '';
      if (!fmt) return;
      const fname = ShriUI.safeFilename(wbName, 'spreadsheet');
      if (fmt === 'xlsx') {
        const blob = await ShriOOXML.exportXlsx(sheets);
        ShriUI.downloadBlob(blob, `${fname}.xlsx`);
      } else if (fmt === 'csv') {
        const evalRows = sh.rows.map((row) => row.map((v) => evalCell(v, sh)));
        ShriUI.downloadText(ShriOOXML.toDelimited(evalRows, ','), `${fname}.csv`, 'text/csv;charset=utf-8');
      } else if (fmt === 'tsv') {
        const evalRows = sh.rows.map((row) => row.map((v) => evalCell(v, sh)));
        ShriUI.downloadText(ShriOOXML.toDelimited(evalRows, '\t'), `${fname}.tsv`, 'text/tab-separated-values;charset=utf-8');
      } else if (fmt === 'json') {
        const head = sh.rows[0].map((h, i) => h || `col_${i + 1}`);
        const objs = sh.rows.slice(1)
          .filter((r) => r.some((x) => String(x).trim() !== ''))
          .map((r) => {
            const o = {};
            head.forEach((h, i) => { o[h] = evalCell(r[i], sh); });
            return o;
          });
        ShriUI.downloadText(JSON.stringify(objs, null, 2), `${fname}.json`, 'application/json');
      }
      ShriUI.toast(t('msg.exported'), 'success');
    });
  }

  function newSheet() {
    currentId = null;
    wbName = t('common.untitled') + ' Sheet';
    sheets = [{ name: 'Sheet1', formats: {}, rows: [['']] }];
    activeSheetIdx = 0;
    selectedCell = { r: 0, c: 0 };
    render();
  }

  async function saveSheet() {
    const payload = { sheets };
    const saved = await ShriDB.saveFile({
      id: currentId || undefined,
      name: wbName.trim() || t('common.untitled'),
      type: 'sheet',
      content: payload,
      size: JSON.stringify(payload).length,
    });
    currentId = saved.id;
    ShriUI.toast(t('msg.saved'), 'success');
  }

  function loadRecord(record) {
    currentId = record.id;
    wbName = record.name;
    sheets = (record.content && record.content.sheets) ? record.content.sheets : [{ name: 'Sheet1', formats: {}, rows: [['']] }];
    activeSheetIdx = 0;
    render();
  }

  async function openFile(file) {
    const ext = ShriUI.getExt(file.name);
    try {
      if (ext === 'xlsx') {
        const parsed = await ShriOOXML.importXlsx(await ShriUI.readFileAsArrayBuffer(file));
        sheets = parsed.map((s) => ({ name: s.name, formats: {}, rows: s.rows }));
      } else {
        const text = await ShriUI.readFileAsText(file);
        const delim = ext === 'tsv' ? '\t' : ',';
        sheets = [{ name: 'Sheet1', formats: {}, rows: ShriOOXML.parseDelimited(text, delim) }];
      }
      currentId = null;
      wbName = ShriUI.baseName(file.name);
      activeSheetIdx = 0;
      render();
      ShriUI.toast(`${t('msg.imported')}: ${file.name}`, 'success');
    } catch (err) {
      ShriUI.toast(`${t('msg.invalidFile')}: ${err.message}`, 'error');
    }
  }

  return { render, newSheet, saveSheet, loadRecord, openFile };
})();
