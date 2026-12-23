/*
 * Shriradhakrishnasharnam Informatics — Shri Software Ecosystem
 * Copyright (C) 2026 B. R. Shriradhakrishnasharnam / Shriradhakrishnasharnam Informatics
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * See LICENSE for full AGPLv3 terms and NOTICE for trademark & commercial licensing.
 */

window.ShriSlides = (function () {
  'use strict';

  const t = (k) => ShriI18n.t(k);
  let containerEl = null;
  let currentId = null;
  let deckName = 'Shri Karyalaya Deck';
  let theme = 'saffron';
  let activeIdx = 0;
  let slides = [
    {
      id: 'sl_1',
      layout: 'title',
      title: 'श्री कार्यालयः — Shri Karyalaya',
      subtitle: '100% Offline-First Open-Source Office Suite\nA Shriradhakrishnasharnam Informatics Initiative',
      body: '',
      bodyRight: '',
      image: '',
      notes: 'Welcome slide introducing Shri Karyalaya.',
    },
    {
      id: 'sl_2',
      layout: 'bullets',
      title: 'Key Capabilities',
      subtitle: '',
      body: 'Documents (.docx, .odt, .pdf) with Devanagari precision\nMulti-sheet Spreadsheets (.xlsx, .csv) with formulas\nPresentations (.pptx) & Fullscreen slideshow\nUniversal Reader (.epub, .pdf), Media Player & ZIP Manager',
      bodyRight: '',
      image: '',
      notes: 'Highlight offline-first privacy and GNU AGPLv3 license.',
    },
  ];

  function renderSlideMarkup(sl, currentTheme = theme) {
    const bulletsHtml = (text) => {
      const lines = String(text || '').split('\n').map((l) => l.trim()).filter(Boolean);
      if (!lines.length) return '';
      return `<ul>${lines.map((l) => `<li>${ShriUI.esc(l)}</li>`).join('')}</ul>`;
    };
    let inner = '';
    if (sl.layout === 'title') {
      inner = `<div style="text-align:center;"><h2>${ShriUI.esc(sl.title)}</h2><p style="white-space:pre-line;font-size:1.15rem;opacity:0.86;">${ShriUI.esc(sl.subtitle || sl.body)}</p></div>`;
    } else if (sl.layout === 'two-col') {
      inner = `<h2>${ShriUI.esc(sl.title)}</h2><div class="slide-two-col"><div>${bulletsHtml(sl.body)}</div><div>${bulletsHtml(sl.bodyRight)}</div></div>`;
    } else if (sl.layout === 'quote') {
      inner = `<div class="slide-quote-text">“${ShriUI.esc(sl.title)}”</div><p style="text-align:center;margin-top:0.9rem;opacity:0.8;">— ${ShriUI.esc(sl.subtitle || sl.body)}</p>`;
    } else if (sl.layout === 'image') {
      inner = `<h2 style="text-align:center;">${ShriUI.esc(sl.title)}</h2>${sl.image ? `<img src="${sl.image}" class="slide-stage-img" alt="" />` : `<p class="muted" style="text-align:center;">${ShriUI.esc(t('slide.uploadImage'))}</p>`}`;
    } else {
      inner = `<h2>${ShriUI.esc(sl.title)}</h2>${bulletsHtml(sl.body)}`;
    }
    return `<div class="slide-stage slide-theme-${ShriUI.esc(currentTheme)}">${inner}</div>`;
  }

  function render() {
    if (!containerEl) containerEl = document.getElementById('view-slide');
    if (!containerEl) return;
    if (!slides.length) {
      slides.push({ id: ShriUI.uid('sl'), layout: 'title', title: t('slide.title'), subtitle: '', body: '', bodyRight: '', image: '', notes: '' });
    }
    if (activeIdx >= slides.length) activeIdx = slides.length - 1;
    const sl = slides[activeIdx];

    containerEl.innerHTML = `
      <div class="module-header">
        <div class="row" style="flex:1;min-width:220px;">
          <h1>${ShriUI.esc(t('slide.title'))}</h1>
          <input type="text" id="sl-deck-name" class="input input-inline" value="${ShriUI.esc(deckName)}" style="max-width:230px;font-weight:700;" />
        </div>
        <div class="module-actions">
          <button type="button" class="btn btn-sm" id="sl-new-btn">${ShriUI.esc(t('common.new'))}</button>
          <button type="button" class="btn btn-primary btn-sm" id="sl-save-btn">${ShriUI.esc(t('common.save'))}</button>
          <button type="button" class="btn btn-sm" id="sl-present-btn">▶ ${ShriUI.esc(t('slide.present'))}</button>
          <button type="button" class="btn btn-sm" id="sl-open-btn">${ShriUI.esc(t('slide.importFile'))}</button>
          <input type="file" id="sl-file-input" accept=".pptx" style="display:none" />
          <button type="button" class="btn btn-sm" id="sl-export-pptx">.pptx</button>
          <button type="button" class="btn btn-sm" id="sl-export-pdf">${ShriUI.esc(t('slide.exportPdf'))}</button>
        </div>
      </div>

      <div class="toolbar">
        <button type="button" class="tool-btn" id="sl-add-btn">${ShriUI.esc(t('slide.addSlide'))}</button>
        <button type="button" class="tool-btn" id="sl-dup-btn">${ShriUI.esc(t('common.duplicate'))}</button>
        <button type="button" class="tool-btn" id="sl-up-btn">↑ ${ShriUI.esc(t('slide.moveUp'))}</button>
        <button type="button" class="tool-btn" id="sl-down-btn">↓ ${ShriUI.esc(t('slide.moveDown'))}</button>
        <button type="button" class="tool-btn" id="sl-del-btn">✕ ${ShriUI.esc(t('common.delete'))}</button>
        <div class="tool-sep"></div>
        <label class="muted" style="font-size:0.8rem;">${ShriUI.esc(t('slide.layout'))}:</label>
        <select id="sl-layout-sel" class="select select-inline" style="padding:0.24rem 0.45rem;font-size:0.82rem;">
          <option value="title" ${sl.layout === 'title' ? 'selected' : ''}>${ShriUI.esc(t('slide.layoutTitle'))}</option>
          <option value="bullets" ${sl.layout === 'bullets' ? 'selected' : ''}>${ShriUI.esc(t('slide.layoutBullets'))}</option>
          <option value="two-col" ${sl.layout === 'two-col' ? 'selected' : ''}>${ShriUI.esc(t('slide.layoutTwoCol'))}</option>
          <option value="quote" ${sl.layout === 'quote' ? 'selected' : ''}>${ShriUI.esc(t('slide.layoutQuote'))}</option>
          <option value="image" ${sl.layout === 'image' ? 'selected' : ''}>${ShriUI.esc(t('slide.layoutImage'))}</option>
        </select>
        <label class="muted" style="font-size:0.8rem;">${ShriUI.esc(t('slide.theme'))}:</label>
        <select id="sl-theme-sel" class="select select-inline" style="padding:0.24rem 0.45rem;font-size:0.82rem;">
          <option value="saffron" ${theme === 'saffron' ? 'selected' : ''}>${ShriUI.esc(t('slide.themeSaffron'))}</option>
          <option value="slate" ${theme === 'slate' ? 'selected' : ''}>${ShriUI.esc(t('slide.themeSlate'))}</option>
          <option value="dark" ${theme === 'dark' ? 'selected' : ''}>${ShriUI.esc(t('slide.themeDark'))}</option>
        </select>
      </div>

      <div class="slide-workspace">
        <div class="slide-rail">
          ${slides.map((s, i) => `
            <div class="slide-thumb ${i === activeIdx ? 'active' : ''}" data-sl-idx="${i}">
              <div class="muted" style="font-size:0.7rem;">#${i + 1} · ${ShriUI.esc(s.layout)}</div>
              <div class="slide-thumb-title">${ShriUI.esc(s.title || t('common.untitled'))}</div>
            </div>
          `).join('')}
        </div>

        <div>
          <div id="sl-preview-wrap">${renderSlideMarkup(sl, theme)}</div>

          <div class="card mt-1">
            <div class="grid-2">
              <div>
                <label class="field-label">${ShriUI.esc(t('slide.slideTitle'))}</label>
                <input type="text" id="sl-title-inp" class="input" value="${ShriUI.esc(sl.title)}" />
              </div>
              <div>
                <label class="field-label">${ShriUI.esc(t('slide.slideSubtitle'))}</label>
                <input type="text" id="sl-sub-inp" class="input" value="${ShriUI.esc(sl.subtitle || '')}" />
              </div>
            </div>
            <div class="grid-2 mt-1">
              <div>
                <label class="field-label">${ShriUI.esc(t('slide.slideBody'))}</label>
                <textarea id="sl-body-inp" class="textarea" rows="3">${ShriUI.esc(sl.body || '')}</textarea>
              </div>
              <div>
                <label class="field-label">${sl.layout === 'two-col' ? ShriUI.esc(t('slide.slideBodyRight')) : ShriUI.esc(t('slide.speakerNotes'))}</label>
                <textarea id="${sl.layout === 'two-col' ? 'sl-body-right-inp' : 'sl-notes-inp'}" class="textarea" rows="3">${ShriUI.esc(sl.layout === 'two-col' ? (sl.bodyRight || '') : (sl.notes || ''))}</textarea>
              </div>
            </div>
            ${sl.layout === 'image' ? `
              <div class="mt-1">
                <button type="button" class="btn btn-sm" id="sl-img-btn">${ShriUI.esc(t('slide.uploadImage'))}</button>
                <input type="file" id="sl-img-inp" accept="image/*" style="display:none" />
              </div>
            ` : ''}
          </div>
        </div>
      </div>

      <div class="print-slides-handout" style="display:none;" id="sl-handout-area"></div>
    `;

    bindEvents();
  }

  function refreshStageOnly() {
    const wrap = document.getElementById('sl-preview-wrap');
    if (wrap) wrap.innerHTML = renderSlideMarkup(slides[activeIdx], theme);
    const th = containerEl.querySelector(`.slide-thumb[data-sl-idx="${activeIdx}"] .slide-thumb-title`);
    if (th) th.textContent = slides[activeIdx].title || t('common.untitled');
  }

  function bindEvents() {
    const sl = slides[activeIdx];
    document.getElementById('sl-deck-name').addEventListener('input', (e) => { deckName = e.target.value; });
    document.getElementById('sl-title-inp').addEventListener('input', (e) => { sl.title = e.target.value; refreshStageOnly(); });
    document.getElementById('sl-sub-inp').addEventListener('input', (e) => { sl.subtitle = e.target.value; refreshStageOnly(); });
    document.getElementById('sl-body-inp').addEventListener('input', (e) => { sl.body = e.target.value; refreshStageOnly(); });

    const rightInp = document.getElementById('sl-body-right-inp');
    if (rightInp) rightInp.addEventListener('input', (e) => { sl.bodyRight = e.target.value; refreshStageOnly(); });
    const notesInp = document.getElementById('sl-notes-inp');
    if (notesInp) notesInp.addEventListener('input', (e) => { sl.notes = e.target.value; });

    const imgBtn = document.getElementById('sl-img-btn');
    const imgInp = document.getElementById('sl-img-inp');
    if (imgBtn && imgInp) {
      imgBtn.addEventListener('click', () => imgInp.click());
      imgInp.addEventListener('change', async () => {
        if (!imgInp.files[0]) return;
        sl.image = await ShriUI.readFileAsDataURL(imgInp.files[0]);
        render();
      });
    }

    containerEl.querySelectorAll('.slide-thumb').forEach((el) => {
      el.addEventListener('click', () => {
        activeIdx = parseInt(el.getAttribute('data-sl-idx'), 10);
        render();
      });
    });

    document.getElementById('sl-layout-sel').addEventListener('change', (e) => { sl.layout = e.target.value; render(); });
    document.getElementById('sl-theme-sel').addEventListener('change', (e) => { theme = e.target.value; render(); });

    document.getElementById('sl-add-btn').addEventListener('click', () => {
      slides.splice(activeIdx + 1, 0, { id: ShriUI.uid('sl'), layout: 'bullets', title: `Slide ${slides.length + 1}`, subtitle: '', body: 'Point 1\nPoint 2', bodyRight: '', image: '', notes: '' });
      activeIdx++;
      render();
    });
    document.getElementById('sl-dup-btn').addEventListener('click', () => {
      const copy = { ...slides[activeIdx], id: ShriUI.uid('sl') };
      slides.splice(activeIdx + 1, 0, copy);
      activeIdx++;
      render();
    });
    document.getElementById('sl-up-btn').addEventListener('click', () => {
      if (activeIdx > 0) {
        [slides[activeIdx - 1], slides[activeIdx]] = [slides[activeIdx], slides[activeIdx - 1]];
        activeIdx--;
        render();
      }
    });
    document.getElementById('sl-down-btn').addEventListener('click', () => {
      if (activeIdx < slides.length - 1) {
        [slides[activeIdx + 1], slides[activeIdx]] = [slides[activeIdx], slides[activeIdx + 1]];
        activeIdx++;
        render();
      }
    });
    document.getElementById('sl-del-btn').addEventListener('click', () => {
      if (slides.length > 1) {
        slides.splice(activeIdx, 1);
        activeIdx = Math.max(0, activeIdx - 1);
        render();
      }
    });

    document.getElementById('sl-new-btn').addEventListener('click', newDeck);
    document.getElementById('sl-save-btn').addEventListener('click', saveDeck);
    document.getElementById('sl-present-btn').addEventListener('click', startPresentation);

    const fileInput = document.getElementById('sl-file-input');
    document.getElementById('sl-open-btn').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', () => {
      if (fileInput.files[0]) openFile(fileInput.files[0]);
      fileInput.value = '';
    });

    document.getElementById('sl-export-pptx').addEventListener('click', async () => {
      const blob = await ShriOOXML.exportPptx(slides, theme);
      ShriUI.downloadBlob(blob, `${ShriUI.safeFilename(deckName, 'presentation')}.pptx`);
      ShriUI.toast(t('msg.exported'), 'success');
    });

    document.getElementById('sl-export-pdf').addEventListener('click', () => {
      const handout = document.getElementById('sl-handout-area');
      handout.innerHTML = slides.map((s, i) => `
        <div class="slide-handout-page">
          <div style="font-size:11px;color:#666;margin-bottom:8px;">${ShriUI.esc(deckName)} — Slide ${i + 1} / ${slides.length}</div>
          ${renderSlideMarkup(s, 'slate')}
          ${s.notes ? `<p style="margin-top:10px;font-size:12px;"><strong>Notes:</strong> ${ShriUI.esc(s.notes)}</p>` : ''}
        </div>
      `).join('');
      handout.style.display = 'block';
      containerEl.classList.add('print-target');
      window.print();
      setTimeout(() => {
        handout.style.display = 'none';
        containerEl.classList.remove('print-target');
      }, 500);
    });
  }

  function startPresentation() {
    let idx = activeIdx;
    const overlay = document.createElement('div');
    overlay.className = 'present-overlay';
    let touchStartX = 0;

    const draw = () => {
      overlay.innerHTML = `
        ${renderSlideMarkup(slides[idx], theme)}
        <div class="present-controls">
          <button type="button" class="btn btn-sm" id="pres-prev">←</button>
          <span>${idx + 1} / ${slides.length}</span>
          <button type="button" class="btn btn-sm" id="pres-next">→</button>
          <span style="opacity:0.75;">${ShriUI.esc(t('slide.swipeHint'))}</span>
          <button type="button" class="btn btn-sm btn-danger" id="pres-exit">✕ ${ShriUI.esc(t('common.close'))}</button>
        </div>
      `;
      overlay.querySelector('#pres-prev').onclick = () => { if (idx > 0) { idx--; draw(); } };
      overlay.querySelector('#pres-next').onclick = () => { if (idx < slides.length - 1) { idx++; draw(); } };
      overlay.querySelector('#pres-exit').onclick = close;
    };

    const onKey = (e) => {
      if (e.key === 'ArrowRight' || e.key === ' ') { if (idx < slides.length - 1) { idx++; draw(); } }
      else if (e.key === 'ArrowLeft') { if (idx > 0) { idx--; draw(); } }
      else if (e.key === 'Escape') close();
    };
    const close = () => {
      document.removeEventListener('keydown', onKey);
      overlay.remove();
    };
    overlay.addEventListener('touchstart', (e) => { touchStartX = e.changedTouches[0].screenX; }, { passive: true });
    overlay.addEventListener('touchend', (e) => {
      const dx = e.changedTouches[0].screenX - touchStartX;
      if (dx < -50 && idx < slides.length - 1) { idx++; draw(); }
      else if (dx > 50 && idx > 0) { idx--; draw(); }
    }, { passive: true });

    document.addEventListener('keydown', onKey);
    document.body.appendChild(overlay);
    draw();
  }

  function newDeck() {
    currentId = null;
    deckName = t('common.untitled') + ' Deck';
    slides = [{ id: ShriUI.uid('sl'), layout: 'title', title: deckName, subtitle: '', body: '', bodyRight: '', image: '', notes: '' }];
    activeIdx = 0;
    render();
  }

  async function saveDeck() {
    const payload = { slides, theme };
    const saved = await ShriDB.saveFile({
      id: currentId || undefined,
      name: deckName.trim() || t('common.untitled'),
      type: 'slide',
      content: payload,
      size: JSON.stringify(payload).length,
    });
    currentId = saved.id;
    ShriUI.toast(t('msg.saved'), 'success');
  }

  function loadRecord(record) {
    currentId = record.id;
    deckName = record.name;
    if (record.content && Array.isArray(record.content.slides)) {
      slides = record.content.slides;
      theme = record.content.theme || 'saffron';
    }
    activeIdx = 0;
    render();
  }

  async function openFile(file) {
    try {
      const parsed = await ShriOOXML.importPptx(await ShriUI.readFileAsArrayBuffer(file));
      currentId = null;
      deckName = ShriUI.baseName(file.name);
      slides = parsed;
      activeIdx = 0;
      render();
      ShriUI.toast(`${t('msg.imported')}: ${file.name}`, 'success');
    } catch (err) {
      ShriUI.toast(`${t('msg.invalidFile')}: ${err.message}`, 'error');
    }
  }

  return { render, newDeck, saveDeck, loadRecord, openFile };
})();
