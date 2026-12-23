/*
 * Shriradhakrishnasharnam Informatics — Shri Software Ecosystem
 * Copyright (C) 2026 B. R. Shriradhakrishnasharnam / Shriradhakrishnasharnam Informatics
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * See LICENSE for full AGPLv3 terms and NOTICE for trademark & commercial licensing.
 */

/* Pure-JS PDF Toolkit (ShriPdf):
 *  - Images -> A4 PDF 1.4 (DCTDecode JPEG embedding; PNG/WebP converted via Canvas)
 *  - PDF Merge, Split / Extract Page Ranges, and Rotate Pages (pure JS parser & object renumbering)
 */
window.ShriPdf = (function () {
  'use strict';

  const enc = new TextEncoder();
  const latin1 = new TextDecoder('iso-8859-1');

  function concatBytes(chunks) {
    let total = 0;
    for (const c of chunks) total += c.length;
    const out = new Uint8Array(total);
    let off = 0;
    for (const c of chunks) {
      out.set(c, off);
      off += c.length;
    }
    return out;
  }

  function strBytes(s) {
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 0xFF;
    return out;
  }

  // Convert any image File / DataURL to JPEG Uint8Array + pixel dimensions
  async function imageToJpegData(fileOrUrl, maxDim = 2200, quality = 0.88) {
    const url = typeof fileOrUrl === 'string' ? fileOrUrl : URL.createObjectURL(fileOrUrl);
    const shouldRevoke = typeof fileOrUrl !== 'string';
    try {
      const img = await new Promise((resolve, reject) => {
        const i = new Image();
        i.onload = () => resolve(i);
        i.onerror = () => reject(new Error('Image load failed'));
        i.src = url;
      });
      let w = img.naturalWidth || img.width;
      let h = img.naturalHeight || img.height;
      const scale = Math.min(1, maxDim / Math.max(w, h, 1));
      w = Math.max(1, Math.round(w * scale));
      h = Math.max(1, Math.round(h * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      const b64 = dataUrl.split(',')[1];
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return { bytes, width: w, height: h };
    } finally {
      if (shouldRevoke) URL.revokeObjectURL(url);
    }
  }

  function buildPdfFromObjects(objects, rootObjNum) {
    const parts = [];
    const header = strBytes('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    parts.push(header);
    let offset = header.length;
    const offsets = [0]; // index 0 = free object

    for (let i = 0; i < objects.length; i++) {
      const objNum = i + 1;
      offsets.push(offset);
      const objHeader = strBytes(`${objNum} 0 obj\n`);
      const objBody = objects[i] instanceof Uint8Array ? objects[i] : strBytes(objects[i]);
      const objFooter = strBytes('\nendobj\n');
      parts.push(objHeader, objBody, objFooter);
      offset += objHeader.length + objBody.length + objFooter.length;
    }

    const xrefOffset = offset;
    let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i <= objects.length; i++) {
      xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
    }
    xref += `trailer\n<< /Size ${objects.length + 1} /Root ${rootObjNum} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
    parts.push(strBytes(xref));
    return new Blob(parts, { type: 'application/pdf' });
  }

  // Create a clean multi-page A4 PDF from an array of image Files or DataURLs
  async function imagesToPdf(files, { margin = 24, fit = 'contain' } = {}) {
    if (!files || !files.length) throw new Error('No images provided');
    const A4_W = 595.28;
    const A4_H = 841.89;
    const objects = [];
    const pageIds = [];

    // Reserve obj 1 = Catalog, obj 2 = Pages
    objects.push('');
    objects.push('');

    for (const file of files) {
      const { bytes, width, height } = await imageToJpegData(file);
      const landscape = width > height;
      const pw = landscape ? A4_H : A4_W;
      const ph = landscape ? A4_W : A4_H;

      const availW = pw - margin * 2;
      const availH = ph - margin * 2;
      const ratio = fit === 'cover'
        ? Math.max(availW / width, availH / height)
        : Math.min(availW / width, availH / height);
      const drawW = width * ratio;
      const drawH = height * ratio;
      const x = (pw - drawW) / 2;
      const y = (ph - drawH) / 2;

      // Image XObject
      const imgObjNum = objects.length + 1;
      const imgDict = strBytes(
        `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`
      );
      const imgEnd = strBytes('\nendstream');
      objects.push(concatBytes([imgDict, bytes, imgEnd]));

      // Content stream
      const contentObjNum = objects.length + 1;
      const streamStr = `q\n${drawW.toFixed(2)} 0 0 ${drawH.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm\n/Im0 Do\nQ\n`;
      objects.push(`<< /Length ${streamStr.length} >>\nstream\n${streamStr}endstream`);

      // Page object
      const pageObjNum = objects.length + 1;
      pageIds.push(pageObjNum);
      objects.push(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw.toFixed(2)} ${ph.toFixed(2)}] /Resources << /XObject << /Im0 ${imgObjNum} 0 R >> >> /Contents ${contentObjNum} 0 R >>`
      );
    }

    objects[0] = '<< /Type /Catalog /Pages 2 0 R >>';
    objects[1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;
    return buildPdfFromObjects(objects, 1);
  }

  // Parse simple & moderately complex PDF 1.x files into object map & ordered page list
  async function parsePdfObjects(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    const text = latin1.decode(bytes);
    const objs = new Map();

    // Parse uncompressed indirect objects: N G obj ... endobj
    const objRegex = /(\d+)\s+(\d+)\s+obj\b/g;
    let m;
    while ((m = objRegex.exec(text)) !== null) {
      const objNum = parseInt(m[1], 10);
      const start = m.index + m[0].length;
      const endIdx = text.indexOf('endobj', start);
      if (endIdx === -1) break;
      const rawBytes = bytes.subarray(start, endIdx);
      const rawStr = text.slice(start, endIdx).trim();
      objs.set(objNum, { objNum, rawStr, rawBytes });
      objRegex.lastIndex = endIdx + 6;
    }

    // Attempt to unpack PDF 1.5+ /ObjStm streams if present
    for (const entry of Array.from(objs.values())) {
      if (/\/Type\s*\/ObjStm\b/.test(entry.rawStr) && /\/FlateDecode\b/.test(entry.rawStr)) {
        const firstM = entry.rawStr.match(/\/First\s+(\d+)/);
        const nM = entry.rawStr.match(/\/N\s+(\d+)/);
        if (!firstM || !nM) continue;
        const firstOff = parseInt(firstM[1], 10);
        const count = parseInt(nM[1], 10);
        const sStart = latin1.decode(entry.rawBytes).indexOf('stream');
        if (sStart === -1) continue;
        let dataStart = sStart + 6;
        if (entry.rawBytes[dataStart] === 13 && entry.rawBytes[dataStart + 1] === 10) dataStart += 2;
        else if (entry.rawBytes[dataStart] === 10 || entry.rawBytes[dataStart] === 13) dataStart += 1;
        let sEnd = latin1.decode(entry.rawBytes).lastIndexOf('endstream');
        if (sEnd <= dataStart) continue;
        while (sEnd > dataStart && (entry.rawBytes[sEnd - 1] === 10 || entry.rawBytes[sEnd - 1] === 13)) sEnd--;
        const compressed = entry.rawBytes.subarray(dataStart, sEnd);
        if (typeof DecompressionStream !== 'undefined') {
          try {
            const ds = new DecompressionStream('deflate');
            const w = ds.writable.getWriter();
            w.write(compressed);
            w.close();
            const uncomp = new Uint8Array(await new Response(ds.readable).arrayBuffer());
            const uncompStr = latin1.decode(uncomp);
            const headerNums = uncompStr.slice(0, firstOff).trim().split(/\s+/).map(Number);
            for (let i = 0; i < count; i++) {
              const id = headerNums[i * 2];
              const relOff = headerNums[i * 2 + 1];
              const nextOff = (i + 1 < count) ? headerNums[(i + 1) * 2 + 1] : (uncomp.length - firstOff);
              const slice = uncomp.subarray(firstOff + relOff, firstOff + nextOff);
              const s = latin1.decode(slice).trim();
              if (!objs.has(id)) objs.set(id, { objNum: id, rawStr: s, rawBytes: slice });
            }
          } catch (_) {
            // Skip undecodable ObjStm gracefully
          }
        }
      }
    }

    // Find Root catalog
    let rootNum = null;
    const rootM = text.match(/\/Root\s+(\d+)\s+\d+\s+R/);
    if (rootM) rootNum = parseInt(rootM[1], 10);
    if (!rootNum) {
      for (const [id, o] of objs) {
        if (/\/Type\s*\/Catalog\b/.test(o.rawStr)) {
          rootNum = id;
          break;
        }
      }
    }

    const pages = [];
    const visited = new Set();
    function collectPages(nodeNum, inheritedResources = null, inheritedMediaBox = null, inheritedRotate = 0) {
      if (visited.has(nodeNum)) return;
      visited.add(nodeNum);
      const o = objs.get(nodeNum);
      if (!o) return;
      const s = o.rawStr;
      let res = inheritedResources;
      let mb = inheritedMediaBox;
      let rot = inheritedRotate;
      const rotM = s.match(/\/Rotate\s+(-?\d+)/);
      if (rotM) rot = parseInt(rotM[1], 10);
      const mbM = s.match(/\/MediaBox\s*\[[^\]]+\]/);
      if (mbM) mb = mbM[0];
      const resRefM = s.match(/\/Resources\s+(\d+)\s+\d+\s+R/);
      if (resRefM) res = `/Resources ${resRefM[1]} 0 R`;
      else {
        const resIdx = s.indexOf('/Resources');
        if (resIdx !== -1) {
          const rest = s.slice(resIdx);
          if (/^\/Resources\s*<</.test(rest)) {
            let depth = 0;
            let startD = rest.indexOf('<<');
            for (let i = startD; i < rest.length - 1; i++) {
              if (rest[i] === '<' && rest[i + 1] === '<') { depth++; i++; }
              else if (rest[i] === '>' && rest[i + 1] === '>') { depth--; i++; if (depth === 0) { res = rest.slice(0, i + 1); break; } }
            }
          }
        }
      }

      if (/\/Type\s*\/Pages\b/.test(s)) {
        const kidsM = s.match(/\/Kids\s*\[([^\]]*)\]/);
        if (kidsM) {
          const refs = kidsM[1].matchAll(/(\d+)\s+\d+\s+R/g);
          for (const r of refs) collectPages(parseInt(r[1], 10), res, mb, rot);
        }
      } else if (/\/Type\s*\/Page\b/.test(s)) {
        pages.push({ objNum: nodeNum, rawStr: s, inheritedResources: res, inheritedMediaBox: mb, inheritedRotate: rot });
      }
    }

    if (rootNum && objs.has(rootNum)) {
      const cat = objs.get(rootNum);
      const pagesRefM = cat.rawStr.match(/\/Pages\s+(\d+)\s+\d+\s+R/);
      if (pagesRefM) collectPages(parseInt(pagesRefM[1], 10));
    }
    if (!pages.length) {
      for (const [id, o] of objs) {
        if (/\/Type\s*\/Page(?!s)\b/.test(o.rawStr)) {
          pages.push({ objNum: id, rawStr: o.rawStr, inheritedResources: null, inheritedMediaBox: null, inheritedRotate: 0 });
        }
      }
    }

    return { objs, pages };
  }

  function rewriteRefsBytes(rawBytes, rawStr, idMap) {
    // Only rewrite refs inside dictionary portions (before "stream") so binary streams stay untouched!
    const streamIdx = rawStr.indexOf('stream');
    if (streamIdx === -1) {
      const rewritten = rawStr.replace(/(\d+)\s+(\d+)\s+R\b/g, (full, n) => {
        const num = parseInt(n, 10);
        return idMap.has(num) ? `${idMap.get(num)} 0 R` : full;
      });
      return strBytes(rewritten);
    }
    // Locate exact byte offset of "stream"
    const asLatin = latin1.decode(rawBytes);
    const bStreamIdx = asLatin.indexOf('stream');
    const dictPart = asLatin.slice(0, bStreamIdx).replace(/(\d+)\s+(\d+)\s+R\b/g, (full, n) => {
      const num = parseInt(n, 10);
      return idMap.has(num) ? `${idMap.get(num)} 0 R` : full;
    });
    const streamPart = rawBytes.subarray(bStreamIdx);
    return concatBytes([strBytes(dictPart), streamPart]);
  }

  // Merge multiple PDF ArrayBuffers cleanly into one PDF
  async function mergePdfs(buffers) {
    if (!buffers || !buffers.length) throw new Error('No PDF files selected');
    const outObjects = ['', '']; // 1 = Catalog, 2 = Pages
    const mergedPageIds = [];

    for (const buf of buffers) {
      const { objs, pages } = await parsePdfObjects(buf);
      if (!pages.length) throw new Error('Could not parse pages from one of the selected PDFs');

      // Allocate sequential IDs for every object except Catalog/Pages/ObjStm
      const idMap = new Map();
      const needed = [];
      for (const [oldId, obj] of objs) {
        if (/\/Type\s*\/ObjStm\b/.test(obj.rawStr) || /\/Type\s*\/XRef\b/.test(obj.rawStr)) continue;
        if (/\/Type\s*\/Catalog\b/.test(obj.rawStr) || /\/Type\s*\/Pages\b/.test(obj.rawStr)) continue;
        const newId = outObjects.length + 1;
        idMap.set(oldId, newId);
        outObjects.push('');
        needed.push({ oldId, newId, obj });
      }

      const pageMeta = new Map(pages.map((p) => [p.objNum, p]));
      for (const { oldId, newId, obj } of needed) {
        const pm = pageMeta.get(oldId);
        if (pm) {
          let pStr = obj.rawStr
            .replace(/\/Parent\s+\d+\s+\d+\s+R/, '/Parent 2 0 R');
          if (!/\/Parent\b/.test(pStr)) pStr = pStr.replace(/\/Type\s*\/Page\b/, '/Type /Page /Parent 2 0 R');
          if (!/\/Resources\b/.test(pStr) && pm.inheritedResources) {
            pStr = pStr.replace(/>>\s*$/, ` ${pm.inheritedResources} >>`);
          }
          if (!/\/MediaBox\b/.test(pStr) && pm.inheritedMediaBox) {
            pStr = pStr.replace(/>>\s*$/, ` ${pm.inheritedMediaBox} >>`);
          }
          if (!/\/Rotate\b/.test(pStr) && pm.inheritedRotate) {
            pStr = pStr.replace(/>>\s*$/, ` /Rotate ${pm.inheritedRotate} >>`);
          }
          const rewritten = pStr.replace(/(\d+)\s+(\d+)\s+R\b/g, (full, n) => {
            const num = parseInt(n, 10);
            return idMap.has(num) ? `${idMap.get(num)} 0 R` : full;
          });
          outObjects[newId - 1] = rewritten;
          mergedPageIds.push(newId);
        } else {
          outObjects[newId - 1] = rewriteRefsBytes(obj.rawBytes, obj.rawStr, idMap);
        }
      }
    }

    if (!mergedPageIds.length) throw new Error('No pages extracted to merge');
    outObjects[0] = '<< /Type /Catalog /Pages 2 0 R >>';
    outObjects[1] = `<< /Type /Pages /Kids [${mergedPageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${mergedPageIds.length} >>`;
    return buildPdfFromObjects(outObjects, 1);
  }

  function parsePageRange(rangeStr, totalPages) {
    const clean = String(rangeStr || '').trim();
    if (!clean || clean.toLowerCase() === 'all') {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const result = [];
    for (const part of clean.split(',')) {
      const p = part.trim();
      if (!p) continue;
      if (p.includes('-')) {
        const [aRaw, bRaw] = p.split('-').map((x) => parseInt(x.trim(), 10));
        if (!Number.isFinite(aRaw) || !Number.isFinite(bRaw)) continue;
        const step = aRaw <= bRaw ? 1 : -1;
        for (let i = aRaw; step > 0 ? i <= bRaw : i >= bRaw; i += step) {
          if (i >= 1 && i <= totalPages) result.push(i);
        }
      } else {
        const num = parseInt(p, 10);
        if (Number.isFinite(num) && num >= 1 && num <= totalPages) result.push(num);
      }
    }
    return result;
  }

  // Split / extract pages & optionally rotate them
  async function extractAndRotatePdf(buffer, rangeStr = 'all', rotateDeg = 0) {
    const { objs, pages } = await parsePdfObjects(buffer);
    if (!pages.length) throw new Error('Could not parse pages from this PDF');
    const selectedNums = parsePageRange(rangeStr, pages.length);
    if (!selectedNums.length) throw new Error(`No valid pages in range (1-${pages.length})`);

    const outObjects = ['', ''];
    const idMap = new Map();
    const needed = [];
    for (const [oldId, obj] of objs) {
      if (/\/Type\s*\/ObjStm\b/.test(obj.rawStr) || /\/Type\s*\/XRef\b/.test(obj.rawStr)) continue;
      if (/\/Type\s*\/Catalog\b/.test(obj.rawStr) || /\/Type\s*\/Pages\b/.test(obj.rawStr)) continue;
      const newId = outObjects.length + 1;
      idMap.set(oldId, newId);
      outObjects.push('');
      needed.push({ oldId, newId, obj });
    }

    const pageByOldId = new Map(pages.map((p) => [p.objNum, p]));
    for (const { oldId, newId, obj } of needed) {
      const pm = pageByOldId.get(oldId);
      if (pm) {
        let pStr = obj.rawStr.replace(/\/Parent\s+\d+\s+\d+\s+R/, '/Parent 2 0 R');
        if (!/\/Parent\b/.test(pStr)) pStr = pStr.replace(/\/Type\s*\/Page\b/, '/Type /Page /Parent 2 0 R');
        if (!/\/Resources\b/.test(pStr) && pm.inheritedResources) pStr = pStr.replace(/>>\s*$/, ` ${pm.inheritedResources} >>`);
        if (!/\/MediaBox\b/.test(pStr) && pm.inheritedMediaBox) pStr = pStr.replace(/>>\s*$/, ` ${pm.inheritedMediaBox} >>`);

        const curRotM = pStr.match(/\/Rotate\s+(-?\d+)/);
        const curRot = curRotM ? parseInt(curRotM[1], 10) : (pm.inheritedRotate || 0);
        const finalRot = ((curRot + rotateDeg) % 360 + 360) % 360;
        if (curRotM) pStr = pStr.replace(/\/Rotate\s+-?\d+/, `/Rotate ${finalRot}`);
        else if (finalRot !== 0) pStr = pStr.replace(/>>\s*$/, ` /Rotate ${finalRot} >>`);

        const rewritten = pStr.replace(/(\d+)\s+(\d+)\s+R\b/g, (full, n) => {
          const num = parseInt(n, 10);
          return idMap.has(num) ? `${idMap.get(num)} 0 R` : full;
        });
        outObjects[newId - 1] = rewritten;
      } else {
        outObjects[newId - 1] = rewriteRefsBytes(obj.rawBytes, obj.rawStr, idMap);
      }
    }

    const finalKids = selectedNums.map((page1) => idMap.get(pages[page1 - 1].objNum)).filter(Boolean);
    outObjects[0] = '<< /Type /Catalog /Pages 2 0 R >>';
    outObjects[1] = `<< /Type /Pages /Kids [${finalKids.map((id) => `${id} 0 R`).join(' ')}] /Count ${finalKids.length} >>`;
    return {
      blob: buildPdfFromObjects(outObjects, 1),
      totalPages: pages.length,
      extractedPages: finalKids.length,
    };
  }

  async function getPageCount(buffer) {
    try {
      const { pages } = await parsePdfObjects(buffer);
      return pages.length;
    } catch (_) {
      return 0;
    }
  }

  return { imagesToPdf, mergePdfs, extractAndRotatePdf, parsePageRange, getPageCount };
})();
