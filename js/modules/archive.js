/*
 * Shriradhakrishnasharnam Informatics — Shri Software Ecosystem
 * Copyright (C) 2026 B. R. Shriradhakrishnasharnam / Shriradhakrishnasharnam Informatics
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * See LICENSE for full AGPLv3 terms and NOTICE for trademark & commercial licensing.
 */

window.ShriArchive = (function () {
  'use strict';

  const t = (k) => ShriI18n.t(k);
  let containerEl = null;
  let activeTab = 'extract'; // extract | create | convert
  let currentZip = null;
  let currentZipName = '';
  let zipEntries = [];
  let createQueue = []; // { name, bytes }
  let archiveName = 'shri-archive.zip';
  let compression = 'DEFLATE';
  let convType = 'images-pdf';

  function render() {
    if (!containerEl) containerEl = document.getElementById('view-archive');
    if (!containerEl) return;

    containerEl.innerHTML = `
      <div class="module-header">
        <h1>${ShriUI.esc(t('archive.title'))}</h1>
      </div>

      <div class="tabs">
        <button type="button" class="tab-btn ${activeTab === 'extract' ? 'active' : ''}" data-ar-tab="extract">${ShriUI.esc(t('archive.tabExtract'))}</button>
        <button type="button" class="tab-btn ${activeTab === 'create' ? 'active' : ''}" data-ar-tab="create">${ShriUI.esc(t('archive.tabCreate'))}</button>
        <button type="button" class="tab-btn ${activeTab === 'convert' ? 'active' : ''}" data-ar-tab="convert">${ShriUI.esc(t('archive.tabConvert'))}</button>
      </div>

      ${activeTab === 'extract' ? `
        <div class="card">
          <div class="row between mb-1">
            <div class="row">
              <button type="button" class="btn btn-primary btn-sm" id="ar-open-zip">${ShriUI.esc(t('archive.openZip'))}</button>
              <input type="file" id="ar-zip-inp" accept=".zip,.docx,.odt,.xlsx,.pptx,.epub" style="display:none" />
              ${currentZip ? `<span class="badge badge-info">${ShriUI.esc(currentZipName)} (${zipEntries.length})</span>` : ''}
            </div>
            ${currentZip ? `<button type="button" class="btn btn-sm" id="ar-extract-all">${ShriUI.esc(t('archive.extractAll'))}</button>` : ''}
          </div>
          ${!currentZip ? `<div class="empty-state">${ShriUI.esc(t('archive.emptyZip'))}</div>` : `
            <div class="table-wrap">
              <table>
                <thead><tr><th>${ShriUI.esc(t('common.name'))}</th><th>${ShriUI.esc(t('common.size'))}</th><th>${ShriUI.esc(t('common.actions'))}</th></tr></thead>
                <tbody>
                  ${zipEntries.map((e, i) => `
                    <tr>
                      <td class="mono">${e.dir ? '📁 ' : '📄 '}${ShriUI.esc(e.name)}</td>
                      <td class="muted">${e.dir ? '—' : ShriUI.formatBytes(e.size)}</td>
                      <td>
                        ${e.dir ? '' : `
                          <button type="button" class="btn btn-sm" data-zip-prev="${i}">${ShriUI.esc(t('common.preview'))}</button>
                          <button type="button" class="btn btn-sm" data-zip-dl="${i}">${ShriUI.esc(t('common.download'))}</button>
                        `}
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `}
        </div>
      ` : activeTab === 'create' ? `
        <div class="card">
          <div class="grid-2 mb-1">
            <div>
              <label class="field-label">${ShriUI.esc(t('archive.archiveName'))}</label>
              <input type="text" id="ar-create-name" class="input" value="${ShriUI.esc(archiveName)}" />
            </div>
            <div>
              <label class="field-label">${ShriUI.esc(t('archive.compression'))}</label>
              <select id="ar-comp-sel" class="select">
                <option value="DEFLATE" ${compression === 'DEFLATE' ? 'selected' : ''}>${ShriUI.esc(t('archive.compDeflate'))}</option>
                <option value="STORE" ${compression === 'STORE' ? 'selected' : ''}>${ShriUI.esc(t('archive.compStore'))}</option>
              </select>
            </div>
          </div>
          <div class="row mb-1">
            <button type="button" class="btn btn-sm" id="ar-add-local">+ ${ShriUI.esc(t('archive.addLocalFiles'))}</button>
            <input type="file" id="ar-local-inp" multiple style="display:none" />
            <button type="button" class="btn btn-sm" id="ar-add-ws">+ ${ShriUI.esc(t('archive.addWorkspaceFiles'))}</button>
            <button type="button" class="btn btn-primary btn-sm" id="ar-build-zip" ${createQueue.length ? '' : 'disabled'}>${ShriUI.esc(t('archive.createZip'))}</button>
          </div>
          ${!createQueue.length ? `<div class="empty-state">${ShriUI.esc(t('archive.addLocalFiles'))}</div>` : `
            <div class="table-wrap">
              <table>
                <thead><tr><th>${ShriUI.esc(t('common.name'))}</th><th>${ShriUI.esc(t('common.size'))}</th><th></th></tr></thead>
                <tbody>
                  ${createQueue.map((q, i) => `
                    <tr>
                      <td class="mono">${ShriUI.esc(q.name)}</td>
                      <td class="muted">${ShriUI.formatBytes(q.bytes.length)}</td>
                      <td><button type="button" class="btn btn-sm" data-cq-del="${i}">✕</button></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `}
        </div>
      ` : `
        <div class="card">
          <label class="field-label">${ShriUI.esc(t('archive.convType'))}</label>
          <select id="cv-type-sel" class="select mb-2" style="max-width:460px;">
            <option value="images-pdf" ${convType === 'images-pdf' ? 'selected' : ''}>${ShriUI.esc(t('archive.convImagesPdf'))}</option>
            <option value="files-zip" ${convType === 'files-zip' ? 'selected' : ''}>${ShriUI.esc(t('archive.convFilesZip'))}</option>
            <option value="doc-html" ${convType === 'doc-html' ? 'selected' : ''}>${ShriUI.esc(t('archive.convDocToHtml'))}</option>
            <option value="doc-txt" ${convType === 'doc-txt' ? 'selected' : ''}>${ShriUI.esc(t('archive.convDocToTxt'))}</option>
            <option value="doc-md" ${convType === 'doc-md' ? 'selected' : ''}>${ShriUI.esc(t('archive.convDocToMd'))}</option>
            <option value="md-html" ${convType === 'md-html' ? 'selected' : ''}>${ShriUI.esc(t('archive.convMdToHtml'))}</option>
            <option value="html-md" ${convType === 'html-md' ? 'selected' : ''}>${ShriUI.esc(t('archive.convHtmlToMd'))}</option>
            <option value="html-txt" ${convType === 'html-txt' ? 'selected' : ''}>${ShriUI.esc(t('archive.convHtmlToTxt'))}</option>
            <option value="xlsx-csv" ${convType === 'xlsx-csv' ? 'selected' : ''}>${ShriUI.esc(t('archive.convXlsxToCsv'))}</option>
            <option value="xlsx-json" ${convType === 'xlsx-json' ? 'selected' : ''}>${ShriUI.esc(t('archive.convXlsxToJson'))}</option>
            <option value="csv-xlsx" ${convType === 'csv-xlsx' ? 'selected' : ''}>${ShriUI.esc(t('archive.convCsvToXlsx'))}</option>
            <option value="csv-json" ${convType === 'csv-json' ? 'selected' : ''}>${ShriUI.esc(t('archive.convCsvToJson'))}</option>
            <option value="json-csv" ${convType === 'json-csv' ? 'selected' : ''}>${ShriUI.esc(t('archive.convJsonToCsv'))}</option>
            <option value="json-xlsx" ${convType === 'json-xlsx' ? 'selected' : ''}>${ShriUI.esc(t('archive.convJsonToXlsx'))}</option>
          </select>
          <div>
            <input type="file" id="cv-file-inp" class="input" multiple style="max-width:460px;" />
          </div>
          <div class="mt-2">
            <button type="button" class="btn btn-primary" id="cv-run-btn">${ShriUI.esc(t('archive.convRun'))}</button>
          </div>
        </div>
      `}
    `;

    bindEvents();
  }

  function bindEvents() {
    containerEl.querySelectorAll('[data-ar-tab]').forEach((b) => {
      b.addEventListener('click', () => { activeTab = b.getAttribute('data-ar-tab'); render(); });
    });

    if (activeTab === 'extract') {
      const zi = document.getElementById('ar-zip-inp');
      document.getElementById('ar-open-zip').addEventListener('click', () => zi.click());
      zi.addEventListener('change', () => { if (zi.files[0]) openZipFile(zi.files[0]); zi.value = ''; });

      const exAll = document.getElementById('ar-extract-all');
      if (exAll) {
        exAll.addEventListener('click', async () => {
          for (const e of zipEntries) {
            if (e.dir) continue;
            const b = await currentZip.getBytes(e.name);
            ShriUI.downloadBytes(b, e.name.split('/').pop());
          }
          ShriUI.toast(t('msg.exported'), 'success');
        });
      }

      containerEl.querySelectorAll('[data-zip-dl]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const e = zipEntries[parseInt(btn.getAttribute('data-zip-dl'), 10)];
          const bytes = await currentZip.getBytes(e.name);
          ShriUI.downloadBytes(bytes, e.name.split('/').pop());
        });
      });

      containerEl.querySelectorAll('[data-zip-prev]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const e = zipEntries[parseInt(btn.getAttribute('data-zip-prev'), 10)];
          const ext = ShriUI.getExt(e.name);
          const bytes = await currentZip.getBytes(e.name);
          if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(ext)) {
            const url = URL.createObjectURL(new Blob([bytes]));
            ShriUI.showModal({ title: e.name, wide: true, hideCancel: true, bodyHtml: `<img src="${url}" style="max-width:100%;max-height:70vh;display:block;margin:auto;" />` });
          } else if (['txt', 'md', 'json', 'xml', 'csv', 'html', 'htm', 'js', 'css', 'svg', 'opf', 'ncx'].includes(ext) || bytes.length < 150000) {
            const txt = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
            ShriUI.showModal({ title: e.name, wide: true, hideCancel: true, bodyHtml: `<pre class="mono" style="white-space:pre-wrap;max-height:65vh;overflow:auto;">${ShriUI.esc(txt.slice(0, 40000))}</pre>` });
          } else {
            ShriUI.toast(t('archive.previewUnavailable'), 'info');
          }
        });
      });
    } else if (activeTab === 'create') {
      document.getElementById('ar-create-name').addEventListener('input', (e) => { archiveName = e.target.value; });
      document.getElementById('ar-comp-sel').addEventListener('change', (e) => { compression = e.target.value; });

      const li = document.getElementById('ar-local-inp');
      document.getElementById('ar-add-local').addEventListener('click', () => li.click());
      li.addEventListener('change', async () => {
        for (const f of li.files) {
          const buf = await ShriUI.readFileAsArrayBuffer(f);
          createQueue.push({ name: f.name, bytes: new Uint8Array(buf) });
        }
        li.value = '';
        render();
      });

      document.getElementById('ar-add-ws').addEventListener('click', async () => {
        const wsFiles = await ShriDB.listFiles();
        const enc = new TextEncoder();
        wsFiles.forEach((f) => {
          const ext = f.type === 'doc' ? 'html' : (f.type === 'note' ? 'md' : 'json');
          const content = typeof f.content === 'string' ? f.content : JSON.stringify(f.content, null, 2);
          createQueue.push({ name: `${ShriUI.safeFilename(f.name)}.${ext}`, bytes: enc.encode(content) });
        });
        render();
        ShriUI.toast(`${wsFiles.length} workspace items added`, 'info');
      });

      containerEl.querySelectorAll('[data-cq-del]').forEach((btn) => {
        btn.addEventListener('click', () => {
          createQueue.splice(parseInt(btn.getAttribute('data-cq-del'), 10), 1);
          render();
        });
      });

      document.getElementById('ar-build-zip').addEventListener('click', async () => {
        const zip = ShriZip.create();
        createQueue.forEach((q) => zip.file(q.name, q.bytes));
        const blob = await zip.generate({ compression });
        const name = archiveName.endsWith('.zip') ? archiveName : `${archiveName}.zip`;
        ShriUI.downloadBlob(blob, name);
        ShriUI.toast(t('msg.exported'), 'success');
      });
    } else {
      document.getElementById('cv-type-sel').addEventListener('change', (e) => { convType = e.target.value; });
      document.getElementById('cv-run-btn').addEventListener('click', async () => {
        const files = Array.from(document.getElementById('cv-file-inp').files || []);
        if (!files.length) { ShriUI.toast(t('msg.needInput'), 'warning'); return; }
        const first = files[0];
        const base = ShriUI.safeFilename(ShriUI.baseName(first.name), 'converted');
        try {
          if (convType === 'images-pdf') {
            const blob = await ShriPdf.imagesToPdf(files);
            ShriUI.downloadBlob(blob, `${base}-combined.pdf`);
          } else if (convType === 'files-zip') {
            const zip = ShriZip.create();
            for (const f of files) zip.file(f.name, new Uint8Array(await ShriUI.readFileAsArrayBuffer(f)));
            ShriUI.downloadBlob(await zip.generate({ compression: 'DEFLATE' }), `${base}.zip`);
          } else if (convType.startsWith('doc-')) {
            const buf = await ShriUI.readFileAsArrayBuffer(first);
            const html = ShriUI.getExt(first.name) === 'odt' ? await ShriOOXML.importOdt(buf) : await ShriOOXML.importDocx(buf);
            if (convType === 'doc-html') ShriUI.downloadText(`<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body>${html}</body></html>`, `${base}.html`, 'text/html');
            else if (convType === 'doc-md') ShriUI.downloadText(ShriUI.htmlToMarkdown(html), `${base}.md`, 'text/markdown');
            else {
              const div = document.createElement('div');
              div.innerHTML = html;
              ShriUI.downloadText(div.innerText || div.textContent || '', `${base}.txt`);
            }
          } else if (convType === 'md-html') {
            ShriUI.downloadText(`<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body>${ShriUI.markdownToHtml(await ShriUI.readFileAsText(first))}</body></html>`, `${base}.html`, 'text/html');
          } else if (convType === 'html-md') {
            ShriUI.downloadText(ShriUI.htmlToMarkdown(ShriUI.sanitizeHtml(await ShriUI.readFileAsText(first))), `${base}.md`, 'text/markdown');
          } else if (convType === 'html-txt') {
            const div = document.createElement('div');
            div.innerHTML = ShriUI.sanitizeHtml(await ShriUI.readFileAsText(first));
            ShriUI.downloadText(div.innerText || '', `${base}.txt`);
          } else if (convType === 'xlsx-csv' || convType === 'xlsx-json') {
            const sh = (await ShriOOXML.importXlsx(await ShriUI.readFileAsArrayBuffer(first)))[0];
            if (convType === 'xlsx-csv') ShriUI.downloadText(ShriOOXML.toDelimited(sh.rows, ','), `${base}.csv`, 'text/csv');
            else {
              const head = sh.rows[0] || [];
              const objs = sh.rows.slice(1).map((r) => { const o = {}; head.forEach((h, i) => { o[h || `col_${i + 1}`] = r[i] || ''; }); return o; });
              ShriUI.downloadText(JSON.stringify(objs, null, 2), `${base}.json`, 'application/json');
            }
          } else if (convType === 'csv-xlsx' || convType === 'csv-json') {
            const rows = ShriOOXML.parseDelimited(await ShriUI.readFileAsText(first), ',');
            if (convType === 'csv-xlsx') ShriUI.downloadBlob(await ShriOOXML.exportXlsx([{ name: 'Sheet1', rows }]), `${base}.xlsx`);
            else {
              const head = rows[0] || [];
              const objs = rows.slice(1).filter((r) => r.some((x) => x.trim())).map((r) => { const o = {}; head.forEach((h, i) => { o[h || `col_${i + 1}`] = r[i] || ''; }); return o; });
              ShriUI.downloadText(JSON.stringify(objs, null, 2), `${base}.json`, 'application/json');
            }
          } else if (convType === 'json-csv' || convType === 'json-xlsx') {
            const arr = JSON.parse(await ShriUI.readFileAsText(first));
            if (!Array.isArray(arr) || !arr.length) throw new Error('JSON must be an array of objects');
            const cols = Array.from(new Set(arr.flatMap((o) => Object.keys(o || {}))));
            const rows = [cols, ...arr.map((o) => cols.map((c) => (o && o[c] != null ? String(o[c]) : '')))];
            if (convType === 'json-csv') ShriUI.downloadText(ShriOOXML.toDelimited(rows, ','), `${base}.csv`, 'text/csv');
            else ShriUI.downloadBlob(await ShriOOXML.exportXlsx([{ name: 'Sheet1', rows }]), `${base}.xlsx`);
          }
          ShriUI.toast(t('msg.exported'), 'success');
        } catch (err) {
          ShriUI.toast(err.message, 'error');
        }
      });
    }
  }

  async function openZipFile(file) {
    try {
      currentZip = await ShriZip.load(await ShriUI.readFileAsArrayBuffer(file));
      currentZipName = file.name;
      zipEntries = currentZip.list();
      activeTab = 'extract';
      render();
      ShriUI.toast(`${t('msg.imported')}: ${file.name}`, 'success');
    } catch (err) {
      ShriUI.toast(`${t('msg.invalidFile')}: ${err.message}`, 'error');
    }
  }

  return { render, openZipFile };
})();
