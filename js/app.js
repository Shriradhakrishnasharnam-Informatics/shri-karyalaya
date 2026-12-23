/*
 * Shriradhakrishnasharnam Informatics — Shri Software Ecosystem
 * Copyright (C) 2026 B. R. Shriradhakrishnasharnam / Shriradhakrishnasharnam Informatics
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * See LICENSE for full AGPLv3 terms and NOTICE for trademark & commercial licensing.
 */

window.ShriApp = (function () {
  'use strict';

  let currentModule = 'hub';
  const rendered = new Set();

  const MODULES = {
    hub: () => ShriHub.render(),
    doc: () => ShriDocStudio.render(),
    sheet: () => ShriSheet.render(),
    slide: () => ShriSlides.render(),
    notes: () => ShriNotes.render(),
    reader: () => ShriReader.render(),
    media: () => ShriMedia.render(),
    archive: () => ShriArchive.render(),
    lipi: () => ShriLipiPdf.render(),
    utils: () => ShriUtils.render(),
  };

  function navigate(mod) {
    if (!MODULES[mod]) return;
    currentModule = mod;

    document.querySelectorAll('.module-view').forEach((el) => {
      el.classList.toggle('active', el.id === `view-${mod}`);
    });
    document.querySelectorAll('.nav-item[data-module]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-module') === mod);
    });

    const sidebar = document.getElementById('sidebar');
    if (sidebar) sidebar.classList.remove('open');

    if (!rendered.has(mod) || mod === 'hub') {
      MODULES[mod]();
      rendered.add(mod);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function applyTheme(theme) {
    const val = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', val);
    localStorage.setItem('srk_theme', val);
    const btn = document.getElementById('theme-toggle-btn');
    if (btn) {
      btn.setAttribute('title', ShriI18n.t(val === 'dark' ? 'lightMode' : 'darkMode'));
      btn.textContent = val === 'dark' ? '☀' : '◐';
    }
  }

  function init() {
    // 1. Restore Theme & Language
    const savedTheme = localStorage.getItem('srk_theme') || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    applyTheme(savedTheme);
    ShriI18n.applyDOM();

    // 2. Language switcher buttons
    document.querySelectorAll('[data-lang-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ShriI18n.setLang(btn.getAttribute('data-lang-btn'));
      });
    });

    // Re-render current module cleanly on language switch so every visible string updates
    ShriI18n.onChange(() => {
      rendered.clear();
      if (MODULES[currentModule]) {
        MODULES[currentModule]();
        rendered.add(currentModule);
      }
      applyTheme(document.documentElement.getAttribute('data-theme'));
    });

    // 3. Theme toggle
    document.getElementById('theme-toggle-btn').addEventListener('click', () => {
      const cur = document.documentElement.getAttribute('data-theme');
      applyTheme(cur === 'dark' ? 'light' : 'dark');
    });

    // 4. Mobile drawer menu
    const menuBtn = document.getElementById('mobile-menu-btn');
    const sidebar = document.getElementById('sidebar');
    menuBtn.addEventListener('click', () => sidebar.classList.toggle('open'));

    // 5. Navigation items
    document.querySelectorAll('.nav-item[data-module]').forEach((btn) => {
      btn.addEventListener('click', () => navigate(btn.getAttribute('data-module')));
    });

    document.getElementById('brand-home').addEventListener('click', () => navigate('hub'));

    // 6. Universal Open File button
    const uniInput = document.getElementById('universal-file-input');
    document.getElementById('sidebar-open-file-btn').addEventListener('click', () => uniInput.click());
    uniInput.addEventListener('change', () => {
      if (uniInput.files && uniInput.files.length) {
        ShriHub.routeFiles(Array.from(uniInput.files));
      }
      uniInput.value = '';
    });

    // 7. Global search -> Hub filter
    const searchEl = document.getElementById('global-search-input');
    searchEl.addEventListener('input', ShriUI.debounce(() => {
      if (currentModule !== 'hub') navigate('hub');
      ShriHub.setSearch(searchEl.value);
    }, 150));

    // 8. Global drag-and-drop onto window
    window.addEventListener('dragover', (e) => e.preventDefault());
    window.addEventListener('drop', (e) => {
      if (e.target && e.target.closest && e.target.closest('#hub-dropzone')) return;
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        e.preventDefault();
        ShriHub.routeFiles(Array.from(e.dataTransfer.files));
      }
    });

    // 9. Open DB & render Hub
    ShriDB.open().catch((err) => console.warn('IndexedDB notice:', err));
    navigate('hub');

    // 10. Register versioned offline Service Worker (relative path for GitHub Pages subpath)
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('SW registration skipped:', err);
      });
    }
  }

  document.addEventListener('DOMContentLoaded', init);
  return { navigate, applyTheme };
})();
