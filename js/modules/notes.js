/*
 * Shriradhakrishnasharnam Informatics — Shri Software Ecosystem
 * Copyright (C) 2026 B. R. Shriradhakrishnasharnam / Shriradhakrishnasharnam Informatics
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * See LICENSE for full AGPLv3 terms and NOTICE for trademark & commercial licensing.
 */

window.ShriNotes = (function () {
  'use strict';

  const t = (k) => ShriI18n.t(k);
  let containerEl = null;
  let activeTab = 'md'; // md | json
  let splitMode = 'split'; // split | edit | preview
  let currentId = null;
  let noteName = 'Quick Notes';
  let noteTags = 'office, checklist';
  let mdText = `# श्री कार्यालय — Notes & Checklist

Welcome to the offline **Markdown Studio**!

- [x] Zero telemetry & zero ads
- [x] Local IndexedDB persistence
- [ ] Export workspace JSON backup

> विद्या ददाति विनयं विनयाद्याति पात्रताम्।

| Format | Support |
| --- | --- |
| \`.md\` | Live Preview & Checklists |
| \`.json\` | Validate, Format, Tree, CSV |
`;

  let jsonText = JSON.stringify({
    app: 'Shri Karyalaya',
    org: 'Shriradhakrishnasharnam Informatics',
    license: 'GNU AGPLv3',
    offlineFirst: true,
    languages: ['hi', 'en', 'sa'],
    modules: [
      { id: 1, name: 'Document Studio', formats: '.docx,.odt,.pdf' },
      { id: 2, name: 'Spreadsheet Workspace', formats: '.xlsx,.csv' },
    ],
  }, null, 2);
  let jsonViewMode = 'raw'; // raw | tree
  let jsonStatus = '';

  function renderJsonTreeNode(key, value) {
    const kHtml = key !== null ? `<span class="json-key">"${ShriUI.esc(key)}"</span>: ` : '';
    if (value === null) return `<div>${kHtml}<span class="json-bool">null</span></div>`;
    if (typeof value === 'boolean') return `<div>${kHtml}<span class="json-bool">${value}</span></div>`;
    if (typeof value === 'number') return `<div>${kHtml}<span class="json-num">${value}</span></div>`;
    if (typeof value === 'string') return `<div>${kHtml}<span class="json-str">"${ShriUI.esc(value)}"</span></div>`;
    if (Array.isArray(value)) {
      if (!value.length) return `<div>${kHtml}[]</div>`;
      return `<details open><summary>${kHtml}Array(${value.length})</summary>${value.map((v, i) => renderJsonTreeNode(String(i), v)).join('')}</details>`;
    }
    const keys = Object.keys(value);
    if (!keys.length) return `<div>${kHtml}{}</div>`;
    return `<details open><summary>${kHtml}{${keys.length}}</summary>${keys.map((k) => renderJsonTreeNode(k, value[k])).join('')}</details>`;
  }

  function render() {
    if (!containerEl) containerEl = document.getElementById('view-notes');
    if (!containerEl) return;

    containerEl.innerHTML = `
      <div class="module-header">
        <h1>${ShriUI.esc(t('notes.title'))}</h1>
        <div class="module-actions">
          <button type="button" class="btn btn-sm" id="nt-open-btn">${ShriUI.esc(t('common.open'))} (.md/.txt/.json/.xml)</button>
          <input type="file" id="nt-file-input" accept=".md,.markdown,.txt,.json,.xml,.csv" style="display:none" />
        </div>
      </div>

      <div class="tabs">
        <button type="button" class="tab-btn ${activeTab === 'md' ? 'active' : ''}" data-nt-tab="md">${ShriUI.esc(t('notes.tabMd'))}</button>
        <button type="button" class="tab-btn ${activeTab === 'json' ? 'active' : ''}" data-nt-tab="json">${ShriUI.esc(t('notes.tabJson'))}</button>
      </div>

      ${activeTab === 'md' ? `
        <div class="toolbar">
          <input type="text" id="md-name-inp" class="input input-inline" value="${ShriUI.esc(noteName)}" style="font-weight:700;" />
          <input type="text" id="md-tags-inp" class="input input-inline" value="${ShriUI.esc(noteTags)}" placeholder="${ShriUI.esc(t('notes.tagsPlaceholder'))}" />
          <div class="tool-sep"></div>
          <button type="button" class="tool-btn ${splitMode === 'split' ? 'active' : ''}" data-split="split">${ShriUI.esc(t('notes.splitView'))}</button>
          <button type="button" class="tool-btn ${splitMode === 'edit' ? 'active' : ''}" data-split="edit">${ShriUI.esc(t('notes.editOnly'))}</button>
          <button type="button" class="tool-btn ${splitMode === 'preview' ? 'active' : ''}" data-split="preview">${ShriUI.esc(t('notes.previewOnly'))}</button>
          <div class="tool-sep"></div>
          <button type="button" class="btn btn-sm" id="md-new-btn">${ShriUI.esc(t('common.new'))}</button>
          <button type="button" class="btn btn-primary btn-sm" id="md-save-btn">${ShriUI.esc(t('common.save'))}</button>
          <button type="button" class="btn btn-sm" id="md-dl-md">.md</button>
          <button type="button" class="btn btn-sm" id="md-dl-html">.html</button>
          <button type="button" class="btn btn-sm" id="md-dl-txt">.txt</button>
        </div>
        <div class="md-split mode-${splitMode}">
          <div class="md-editor-pane">
            <textarea id="md-textarea" class="textarea md-textarea">${ShriUI.esc(mdText)}</textarea>
          </div>
          <div id="md-preview" class="md-preview">${ShriUI.markdownToHtml(mdText)}</div>
        </div>
      ` : `
        <div class="toolbar">
          <button type="button" class="tool-btn" id="js-validate">${ShriUI.esc(t('notes.validate'))}</button>
          <button type="button" class="tool-btn" id="js-format">${ShriUI.esc(t('notes.format'))}</button>
          <button type="button" class="tool-btn" id="js-minify">${ShriUI.esc(t('notes.minify'))}</button>
          <div class="tool-sep"></div>
          <button type="button" class="tool-btn ${jsonViewMode === 'raw' ? 'active' : ''}" id="js-raw-btn">${ShriUI.esc(t('notes.rawView'))}</button>
          <button type="button" class="tool-btn ${jsonViewMode === 'tree' ? 'active' : ''}" id="js-tree-btn">${ShriUI.esc(t('notes.treeView'))}</button>
          <div class="tool-sep"></div>
          <button type="button" class="tool-btn" id="js-to-csv">${ShriUI.esc(t('notes.jsonToCsv'))}</button>
          <button type="button" class="tool-btn" id="js-from-csv">${ShriUI.esc(t('notes.csvToJson'))}</button>
          <button type="button" class="btn btn-sm" id="js-copy">${ShriUI.esc(t('common.copy'))}</button>
          <button type="button" class="btn btn-sm" id="js-dl">.json / .xml</button>
        </div>
        ${jsonStatus ? `<div class="alert mb-1">${ShriUI.esc(jsonStatus)}</div>` : ''}
        ${jsonViewMode === 'raw'
          ? `<textarea id="js-textarea" class="textarea md-textarea">${ShriUI.esc(jsonText)}</textarea>`
          : `<div id="js-tree-box" class="json-tree"></div>`
        }
      `}
    `;

    bindEvents();
  }

  function bindEvents() {
    containerEl.querySelectorAll('[data-nt-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        activeTab = b.getAttribute('data-nt-tab');
        render();
      });
    });

    const fi = document.getElementById('nt-file-input');
    document.getElementById('nt-open-btn').addEventListener('click', () => fi.click());
    fi.addEventListener('change', () => {
      if (fi.files[0]) openFile(fi.files[0]);
      fi.value = '';
    });

    if (activeTab === 'md') {
      const ta = document.getElementById('md-textarea');
      const prev = document.getElementById('md-preview');
      document.getElementById('md-name-inp').addEventListener('input', (e) => { noteName = e.target.value; });
      document.getElementById('md-tags-inp').addEventListener('input', (e) => { noteTags = e.target.value; });

      const bindCheckboxes = () => {
        prev.querySelectorAll('input[data-md-line]').forEach((cb) => {
          cb.addEventListener('change', () => {
            const idx = parseInt(cb.getAttribute('data-md-line'), 10);
            const lines = mdText.replace(/\r\n/g, '\n').split('\n');
            if (lines[idx] !== undefined) {
              lines[idx] = cb.checked
                ? lines[idx].replace(/\[ \]/, '[x]')
                : lines[idx].replace(/\[[xX]\]/, '[ ]');
              mdText = lines.join('\n');
              ta.value = mdText;
              prev.innerHTML = ShriUI.markdownToHtml(mdText);
              bindCheckboxes();
            }
          });
        });
      };
      bindCheckboxes();

      ta.addEventListener('input', () => {
        mdText = ta.value;
        prev.innerHTML = ShriUI.markdownToHtml(mdText);
        bindCheckboxes();
      });

      containerEl.querySelectorAll('[data-split]').forEach((b) => {
        b.addEventListener('click', () => { splitMode = b.getAttribute('data-split'); render(); });
      });

      document.getElementById('md-new-btn').addEventListener('click', newNote);
      document.getElementById('md-save-btn').addEventListener('click', async () => {
        const saved = await ShriDB.saveFile({
          id: currentId || undefined,
          name: noteName.trim() || t('common.untitled'),
          type: 'note',
          tags: noteTags.split(',').map((s) => s.trim()).filter(Boolean),
          content: mdText,
          size: new TextEncoder().encode(mdText).length,
        });
        currentId = saved.id;
        ShriUI.toast(t('msg.saved'), 'success');
      });

      document.getElementById('md-dl-md').addEventListener('click', () => ShriUI.downloadText(mdText, `${ShriUI.safeFilename(noteName)}.md`, 'text/markdown;charset=utf-8'));
      document.getElementById('md-dl-txt').addEventListener('click', () => ShriUI.downloadText(mdText, `${ShriUI.safeFilename(noteName)}.txt`));
      document.getElementById('md-dl-html').addEventListener('click', () => {
        const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${ShriUI.esc(noteName)}</title></head><body style="max-width:780px;margin:2rem auto;font-family:sans-serif;line-height:1.8;">${ShriUI.markdownToHtml(mdText)}</body></html>`;
        ShriUI.downloadText(html, `${ShriUI.safeFilename(noteName)}.html`, 'text/html;charset=utf-8');
      });
    } else {
      const ta = document.getElementById('js-textarea');
      if (ta) ta.addEventListener('input', () => { jsonText = ta.value; });

      const treeBox = document.getElementById('js-tree-box');
      if (treeBox) {
        try {
          const parsed = JSON.parse(jsonText);
          treeBox.innerHTML = renderJsonTreeNode(null, parsed);
        } catch (err) {
          treeBox.innerHTML = `<div class="alert alert-warning">${ShriUI.esc(err.message)}</div>`;
        }
      }

      document.getElementById('js-validate').addEventListener('click', () => {
        const trimmed = jsonText.trim();
        if (trimmed.startsWith('<')) {
          const doc = new DOMParser().parseFromString(trimmed, 'application/xml');
          const err = doc.querySelector('parsererror');
          jsonStatus = err ? `${t('notes.invalidSyntax')}: ${err.textContent.slice(0, 120)}` : t('notes.validXml');
        } else {
          try { JSON.parse(trimmed); jsonStatus = t('notes.validJson'); }
          catch (err) { jsonStatus = `${t('notes.invalidSyntax')}: ${err.message}`; }
        }
        render();
      });

      document.getElementById('js-format').addEventListener('click', () => {
        const trimmed = jsonText.trim();
        try {
          if (trimmed.startsWith('<')) {
            jsonText = prettyXml(trimmed);
            jsonStatus = t('notes.validXml');
          } else {
            jsonText = JSON.stringify(JSON.parse(trimmed), null, 2);
            jsonStatus = t('notes.validJson');
          }
        } catch (err) {
          jsonStatus = `${t('notes.invalidSyntax')}: ${err.message}`;
        }
        jsonViewMode = 'raw';
        render();
      });

      document.getElementById('js-minify').addEventListener('click', () => {
        const trimmed = jsonText.trim();
        try {
          jsonText = trimmed.startsWith('<')
            ? trimmed.replace(/>\s+</g, '><')
            : JSON.stringify(JSON.parse(trimmed));
        } catch (err) {
          jsonStatus = `${t('notes.invalidSyntax')}: ${err.message}`;
        }
        jsonViewMode = 'raw';
        render();
      });

      document.getElementById('js-raw-btn').addEventListener('click', () => { jsonViewMode = 'raw'; render(); });
      document.getElementById('js-tree-btn').addEventListener('click', () => { jsonViewMode = 'tree'; render(); });

      document.getElementById('js-to-csv').addEventListener('click', () => {
        try {
          const arr = JSON.parse(jsonText);
          if (!Array.isArray(arr) || !arr.length) throw new Error('Expected a non-empty JSON array of objects');
          const cols = Array.from(new Set(arr.flatMap((o) => (o && typeof o === 'object') ? Object.keys(o) : [])));
          const rows = [cols, ...arr.map((o) => cols.map((c) => {
            const v = o ? o[c] : '';
            return typeof v === 'object' ? JSON.stringify(v) : (v == null ? '' : v);
          }))];
          jsonText = ShriOOXML.toDelimited(rows, ',');
          jsonStatus = 'JSON → CSV complete';
        } catch (err) {
          jsonStatus = err.message;
        }
        jsonViewMode = 'raw';
        render();
      });

      document.getElementById('js-from-csv').addEventListener('click', () => {
        const rows = ShriOOXML.parseDelimited(jsonText, ',').filter((r) => r.some((x) => x.trim() !== ''));
        if (rows.length >= 2) {
          const head = rows[0];
          const objs = rows.slice(1).map((r) => {
            const o = {};
            head.forEach((h, i) => { o[h || `col_${i + 1}`] = r[i] || ''; });
            return o;
          });
          jsonText = JSON.stringify(objs, null, 2);
          jsonStatus = 'CSV → JSON complete';
          jsonViewMode = 'raw';
          render();
        }
      });

      document.getElementById('js-copy').addEventListener('click', () => ShriUI.copyText(jsonText));
      document.getElementById('js-dl').addEventListener('click', () => {
        const isXml = jsonText.trim().startsWith('<');
        ShriUI.downloadText(jsonText, `shri-data.${isXml ? 'xml' : 'json'}`, isXml ? 'application/xml' : 'application/json');
      });
    }
  }

  function prettyXml(xml) {
    let formatted = '';
    let pad = 0;
    xml.replace(/(>)(<)(\/*)/g, '$1\n$2$3').split('\n').forEach((node) => {
      let indent = 0;
      if (node.match(/.+<\/\w[^>]*>$/)) indent = 0;
      else if (node.match(/^<\/\w/)) { if (pad > 0) pad -= 1; }
      else if (node.match(/^<\w[^>]*[^/]>.*$/)) indent = 1;
      formatted += `${'  '.repeat(pad)}${node}\n`;
      pad += indent;
    });
    return formatted.trim();
  }

  function newNote() {
    currentId = null;
    noteName = t('common.untitled') + ' Note';
    noteTags = '';
    mdText = '# ' + noteName + '\n\n';
    activeTab = 'md';
    render();
  }

  function loadRecord(record) {
    currentId = record.id;
    if (record.type === 'json') {
      activeTab = 'json';
      jsonText = typeof record.content === 'string' ? record.content : JSON.stringify(record.content, null, 2);
    } else {
      activeTab = 'md';
      noteName = record.name;
      noteTags = (record.tags || []).join(', ');
      mdText = record.content || '';
    }
    render();
  }

  async function openFile(file) {
    const ext = ShriUI.getExt(file.name);
    const text = await ShriUI.readFileAsText(file);
    currentId = null;
    if (ext === 'json' || ext === 'xml') {
      activeTab = 'json';
      jsonText = text;
      jsonViewMode = 'raw';
    } else {
      activeTab = 'md';
      noteName = ShriUI.baseName(file.name);
      mdText = text;
    }
    render();
    ShriUI.toast(`${t('msg.imported')}: ${file.name}`, 'success');
  }

  return { render, newNote, loadRecord, openFile };
})();
