/*
 * Shriradhakrishnasharnam Informatics — Shri Software Ecosystem
 * Copyright (C) 2026 B. R. Shriradhakrishnasharnam / Shriradhakrishnasharnam Informatics
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * See LICENSE for full AGPLv3 terms and NOTICE for trademark & commercial licensing.
 */

window.ShriReader = (function () {
  'use strict';

  const t = (k) => ShriI18n.t(k);
  let containerEl = null;
  let mode = 'empty'; // empty | epub | pdf | image
  let epub = null; // { title, author, chapters, key }
  let chapterIdx = 0;
  let fontSize = 18;
  let lineHeight = 1.9;
  let theme = 'light'; // light | sepia | dark | gray
  let pdfUrl = null;
  let pdfName = '';
  let imgUrl = null;
  let imgName = '';
  let imgZoom = 1;
  let imgRotate = 0;

  function render() {
    if (!containerEl) containerEl = document.getElementById('view-reader');
    if (!containerEl) return;

    containerEl.innerHTML = `
      <div class="module-header">
        <h1>${ShriUI.esc(t('reader.title'))}</h1>
        <div class="module-actions">
          <button type="button" class="btn btn-primary btn-sm" id="rd-open-btn">${ShriUI.esc(t('reader.openFile'))}</button>
          <input type="file" id="rd-file-input" accept=".epub,.pdf,image/*" style="display:none" />
          ${mode !== 'empty' ? `<button type="button" class="btn btn-sm" id="rd-fs-btn">${ShriUI.esc(t('common.fullscreen'))}</button>` : ''}
        </div>
      </div>

      ${mode === 'empty' ? `
        <div class="empty-state">
          <p style="font-size:1.1rem;font-weight:600;margin-bottom:0.5rem;">◰ ${ShriUI.esc(t('reader.title'))}</p>
          <p>${ShriUI.esc(t('reader.emptyHint'))}</p>
          <button type="button" class="btn btn-primary mt-1" id="rd-empty-open">${ShriUI.esc(t('reader.openFile'))}</button>
        </div>
      ` : mode === 'epub' && epub ? `
        <div class="toolbar">
          <strong>${ShriUI.esc(epub.title)}</strong>
          ${epub.author ? `<span class="muted">· ${ShriUI.esc(epub.author)}</span>` : ''}
          <div class="tool-sep"></div>
          <label class="muted">${ShriUI.esc(t('reader.fontSize'))}:</label>
          <input type="range" id="rd-font-range" min="13" max="30" value="${fontSize}" />
          <label class="muted">${ShriUI.esc(t('reader.lineHeight'))}:</label>
          <input type="range" id="rd-lh-range" min="1.3" max="2.5" step="0.1" value="${lineHeight}" />
          <div class="tool-sep"></div>
          <select id="rd-theme-sel" class="select select-inline" style="padding:0.22rem 0.45rem;font-size:0.82rem;">
            <option value="light" ${theme === 'light' ? 'selected' : ''}>${ShriUI.esc(t('reader.themeLight'))}</option>
            <option value="sepia" ${theme === 'sepia' ? 'selected' : ''}>${ShriUI.esc(t('reader.themeSepia'))}</option>
            <option value="dark" ${theme === 'dark' ? 'selected' : ''}>${ShriUI.esc(t('reader.themeDark'))}</option>
            <option value="gray" ${theme === 'gray' ? 'selected' : ''}>${ShriUI.esc(t('reader.themeGray'))}</option>
          </select>
        </div>

        <div class="reader-layout">
          <aside class="reader-toc">
            <h3 style="font-size:0.95rem;margin-bottom:0.45rem;">${ShriUI.esc(t('reader.toc'))} (${epub.chapters.length})</h3>
            ${epub.chapters.map((ch, i) => `
              <button type="button" class="toc-item ${i === chapterIdx ? 'active' : ''}" data-ch-idx="${i}">
                ${i + 1}. ${ShriUI.esc(ch.title)}
              </button>
            `).join('')}
          </aside>
          <div>
            <article id="rd-epub-surface" class="reader-surface reader-theme-${theme}" style="font-size:${fontSize}px;line-height:${lineHeight};">
              ${epub.chapters[chapterIdx] ? epub.chapters[chapterIdx].html : ''}
            </article>
            <div class="row between mt-1">
              <button type="button" class="btn btn-sm" id="rd-prev-ch" ${chapterIdx <= 0 ? 'disabled' : ''}>← ${ShriUI.esc(t('common.prev'))}</button>
              <span class="muted">${ShriUI.esc(t('reader.pageInfo'))} ${chapterIdx + 1} / ${epub.chapters.length}</span>
              <button type="button" class="btn btn-sm" id="rd-next-ch" ${chapterIdx >= epub.chapters.length - 1 ? 'disabled' : ''}>${ShriUI.esc(t('common.next'))} →</button>
            </div>
          </div>
        </div>
      ` : mode === 'pdf' ? `
        <div class="alert alert-info mb-1">
          <strong>${ShriUI.esc(pdfName)}</strong> — ${ShriUI.esc(t('reader.pdfNote'))}
        </div>
        <iframe id="rd-pdf-frame" class="pdf-frame" src="${pdfUrl}" title="${ShriUI.esc(pdfName)}"></iframe>
      ` : `
        <div class="toolbar">
          <strong>${ShriUI.esc(imgName)}</strong>
          <div class="tool-sep"></div>
          <button type="button" class="tool-btn" id="rd-img-in">${ShriUI.esc(t('reader.zoomIn'))} +</button>
          <button type="button" class="tool-btn" id="rd-img-out">${ShriUI.esc(t('reader.zoomOut'))} -</button>
          <button type="button" class="tool-btn" id="rd-img-rot">${ShriUI.esc(t('reader.rotate'))}</button>
          <button type="button" class="tool-btn" id="rd-img-reset">${ShriUI.esc(t('common.reset'))}</button>
        </div>
        <div class="image-stage" id="rd-img-stage">
          <img id="rd-img-el" src="${imgUrl}" alt="${ShriUI.esc(imgName)}" style="transform:scale(${imgZoom}) rotate(${imgRotate}deg);" />
        </div>
      `}
    `;

    bindEvents();
  }

  function bindEvents() {
    const fi = document.getElementById('rd-file-input');
    document.getElementById('rd-open-btn').addEventListener('click', () => fi.click());
    const eo = document.getElementById('rd-empty-open');
    if (eo) eo.addEventListener('click', () => fi.click());
    fi.addEventListener('change', () => {
      if (fi.files[0]) openFile(fi.files[0]);
      fi.value = '';
    });

    const fsBtn = document.getElementById('rd-fs-btn');
    if (fsBtn) {
      fsBtn.addEventListener('click', () => {
        const target = document.getElementById('rd-epub-surface') || document.getElementById('rd-pdf-frame') || document.getElementById('rd-img-stage');
        if (target && target.requestFullscreen) target.requestFullscreen().catch(() => {});
      });
    }

    if (mode === 'epub' && epub) {
      const saveBookmark = () => ShriDB.setBookmark(`epub:${epub.key}`, { chapterIdx, title: epub.title });

      containerEl.querySelectorAll('[data-ch-idx]').forEach((b) => {
        b.addEventListener('click', () => {
          chapterIdx = parseInt(b.getAttribute('data-ch-idx'), 10);
          saveBookmark();
          render();
        });
      });
      document.getElementById('rd-prev-ch').addEventListener('click', () => {
        if (chapterIdx > 0) { chapterIdx--; saveBookmark(); render(); }
      });
      document.getElementById('rd-next-ch').addEventListener('click', () => {
        if (chapterIdx < epub.chapters.length - 1) { chapterIdx++; saveBookmark(); render(); }
      });
      document.getElementById('rd-font-range').addEventListener('input', (e) => {
        fontSize = parseInt(e.target.value, 10);
        const s = document.getElementById('rd-epub-surface');
        if (s) s.style.fontSize = `${fontSize}px`;
      });
      document.getElementById('rd-lh-range').addEventListener('input', (e) => {
        lineHeight = parseFloat(e.target.value);
        const s = document.getElementById('rd-epub-surface');
        if (s) s.style.lineHeight = String(lineHeight);
      });
      document.getElementById('rd-theme-sel').addEventListener('change', (e) => {
        theme = e.target.value;
        const s = document.getElementById('rd-epub-surface');
        if (s) s.className = `reader-surface reader-theme-${theme}`;
      });
    }

    if (mode === 'image') {
      const img = document.getElementById('rd-img-el');
      const apply = () => { if (img) img.style.transform = `scale(${imgZoom}) rotate(${imgRotate}deg)`; };
      document.getElementById('rd-img-in').addEventListener('click', () => { imgZoom = Math.min(4, imgZoom + 0.25); apply(); });
      document.getElementById('rd-img-out').addEventListener('click', () => { imgZoom = Math.max(0.25, imgZoom - 0.25); apply(); });
      document.getElementById('rd-img-rot').addEventListener('click', () => { imgRotate = (imgRotate + 90) % 360; apply(); });
      document.getElementById('rd-img-reset').addEventListener('click', () => { imgZoom = 1; imgRotate = 0; apply(); });
    }
  }

  async function openFile(file) {
    const ext = ShriUI.getExt(file.name);
    const mime = (file.type || '').toLowerCase();
    try {
      if (ext === 'epub') {
        const parsed = await ShriOOXML.importEpub(await ShriUI.readFileAsArrayBuffer(file));
        const key = `${file.name}_${file.size}`;
        epub = { title: parsed.title, author: parsed.author, chapters: parsed.chapters, key };
        const bm = await ShriDB.getBookmark(`epub:${key}`);
        chapterIdx = bm && Number.isInteger(bm.chapterIdx) && bm.chapterIdx < parsed.chapters.length ? bm.chapterIdx : 0;
        mode = 'epub';
        render();
        if (bm) ShriUI.toast(t('reader.bookmarkSaved'), 'info');
      } else if (ext === 'pdf' || mime === 'application/pdf') {
        if (pdfUrl) URL.revokeObjectURL(pdfUrl);
        pdfUrl = URL.createObjectURL(file);
        pdfName = file.name;
        mode = 'pdf';
        render();
      } else if (mime.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'bmp'].includes(ext)) {
        if (imgUrl) URL.revokeObjectURL(imgUrl);
        imgUrl = URL.createObjectURL(file);
        imgName = file.name;
        imgZoom = 1;
        imgRotate = 0;
        mode = 'image';
        render();
      } else {
        ShriUI.toast(t('msg.invalidFile'), 'warning');
      }
    } catch (err) {
      ShriUI.toast(`${t('msg.invalidFile')}: ${err.message}`, 'error');
    }
  }

  return { render, openFile };
})();
