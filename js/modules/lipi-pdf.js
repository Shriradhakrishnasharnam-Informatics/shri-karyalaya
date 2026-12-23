/*
 * Shriradhakrishnasharnam Informatics — Shri Software Ecosystem
 * Copyright (C) 2026 B. R. Shriradhakrishnasharnam / Shriradhakrishnasharnam Informatics
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * See LICENSE for full AGPLv3 terms and NOTICE for trademark & commercial licensing.
 */

/* Shri Lipi-Setu (Devanagari Unicode <-> Kruti Dev 010 / Chanakya) & Local PDF Toolkit */
window.ShriLipiPdf = (function () {
  'use strict';

  const t = (k) => ShriI18n.t(k);
  let containerEl = null;
  let activeTab = 'lipi'; // lipi | pdf
  let mode = 'uni-to-kruti';
  let inputText = 'श्री कार्यालय में आपका हार्दिक स्वागत है। विद्या ददाति विनयम्॥';
  let outputText = '';

  // Kruti Dev 010 -> Unicode ordered replacement map
  const KD_MAP = [
    ['Q+Z', 'फ़्'], ['sas', 'ो'], ['aa', 'ा'], ['ZZ', 'र्'], ['‘', '"'], ['’', '"'],
    ['“', "'"], ['”', "'"], ['å', '०'], ['ƒ', '१'], ['„', '२'], ['…', '३'],
    ['†', '४'], ['‡', '५'], ['ˆ', '६'], ['‰', '७'], ['Š', '८'], ['‹', '९'],
    ['¶+', 'फ़्'], ['d+', 'क़'], ['[+k', 'ख़'], ['[+', 'ख़्'], ['x+', 'ग़'], ['T+', 'ज़्'],
    ['t+', 'ज़'], ['M+', 'ड़'], ['<+', 'ढ़'], ['Q+', 'फ़'], [';+', 'य़'], ['j+', 'ऱ'], ['u+', 'ऩ'],
    ['Ùk', 'त्त'], ['Ù', 'त्त्'], ['ä', 'क्त'], ['–', 'दृ'], ['—', 'कृ'], ['é', 'न्न'],
    ['™', 'न्न्'], ['=kk', 'त्र'], ['f=k', 'त्रि'], ['à', 'ह्न'], ['á', 'ह्य'], ['â', 'हृ'],
    ['ã', 'ह्म'], ['ºz', 'ह्र'], ['º', 'ह्'], ['í', 'द्द'], ['{k', 'क्ष'], ['{', 'क्ष्'],
    ['=', 'त्र'], ['«', 'त्र्'], ['Nî', 'छ्य'], ['Vî', 'ट्य'], ['Bî', 'ठ्य'], ['Mî', 'ड्य'],
    ['<î', 'ढ्य'], ['|', 'द्य'], ['K', 'ज्ञ'], ['}', 'द्व'], ['J', 'श्र'], ['Vª', 'ट्र'],
    ['Mª', 'ड्र'], ['<ªª', 'ढ्र'], ['Nª', 'छ्र'], ['Ø', 'क्र'], ['Ý', 'फ्र'], ['nzZ', 'र्द्र'],
    ['æ', 'द्र'], ['ç', 'प्र'], ['Á', 'प्र'], ['xz', 'ग्र'], ['#', 'रु'], [':', 'रू'],
    ['v‚', 'ऑ'], ['vks', 'ओ'], ['vkS', 'औ'], ['vk', 'आ'], ['v', 'अ'], ['b±', 'ईं'],
    ['Ã', 'ई'], ['bZ', 'ई'], ['b', 'इ'], ['m', 'उ'], ['Å', 'ऊ'], [',s', 'ऐ'],
    [',', 'ए'], ['_', 'ऋ'], ['ô', 'क्क'], ['d', 'क'], ['Dk', 'क'], ['D', 'क्'],
    ['[k', 'ख'], ['[', 'ख्'], ['x', 'ग'], ['Xk', 'ग'], ['X', 'ग्'], ['Ä', 'घ'],
    ['?k', 'घ'], ['?', 'घ्'], ['³', 'ङ'], ['p', 'च'], ['Pk', 'च'], ['P', 'च्'],
    ['N', 'छ'], ['t', 'ज'], ['Tk', 'ज'], ['T', 'ज्'], ['>', 'झ'], ['÷', 'झ्'],
    ['¥', 'ञ'], ['ê', 'ट्ट'], ['ë', 'ट्ठ'], ['V', 'ट'], ['B', 'ठ'], ['ì', 'ड्ड'],
    ['ï', 'ड्ढ'], ['M+', 'ड़'], ['<+', 'ढ़'], ['M', 'ड'], ['<', 'ढ'], ['.k', 'ण'],
    ['.', 'ण्'], ['r', 'त'], ['Rk', 'त'], ['R', 'त्'], ['Fk', 'थ'], ['F', 'थ्'],
    ['n', 'द'], ['/', 'ध'], ['/k', 'ध'], ['Ë', 'ध्'], ['è', 'ध्'], ['u', 'न'],
    ['Uk', 'न'], ['U', 'न्'], ['i', 'प'], ['Ik', 'प'], ['I', 'प्'], ['Q', 'फ'],
    ['¶', 'फ्'], ['c', 'ब'], ['Ck', 'ब'], ['C', 'ब्'], ['Hk', 'भ'], ['H', 'भ्'],
    ['e', 'म'], ['Ek', 'म'], ['E', 'म्'], [';', 'य'], ['¸', 'य्'], ['j', 'र'],
    ['y', 'ल'], ['Yk', 'ल'], ['Y', 'ल्'], ['G', 'ळ'], ['o', 'व'], ['Ok', 'व'],
    ['O', 'व्'], ["'k", 'श'], ["'", 'श्'], ['"k', 'ष'], ['"', 'ष्'], ['l', 'स'],
    ['Lk', 'स'], ['L', 'स्'], ['g', 'ह'], ['È', 'ीं'], ['z', '्र'], ['Ì', 'द्द'],
    ['Í', 'ट्ट'], ['Î', 'ट्ठ'], ['Ï', 'ड्ड'], ['Ñ', 'कृ'], ['Ò', 'भ'], ['Ó', 'र्'],
    ['Ô', 'क्क'], ['Ö', 'ज्ज'], ['×', 'क्ष'], ['Ø', 'क्र'], ['Ù', 'त्त्'], ['Ú', 'फ्र'],
    ['Ük', 'श्व'], ['Ü', 'श्'], ['ks', 'ो'], ['kS', 'ौ'], ['k', 'ा'], ['h', 'ी'],
    ['q', 'ु'], ['w', 'ू'], ['`', 'ृ'], ['s', 'े'], ['S', 'ै'], ['a', 'ं'],
    ['¡', 'ँ'], ['%', 'ः'], ['W', 'ॅ'], ['•', '़'], ['·', '़'], ['~', '्'],
    ['\\', '?'], ['+', '़'], ['A', '।'], ['॥', '॥'],
  ];

  // Unicode -> Kruti Dev 010 ordered replacement map
  const UNI_TO_KD = [
    ['क्ष्', '{'], ['क्ष', '{k'], ['त्र्', '«'], ['त्र', '='], ['ज्ञ', 'K'], ['श्र', 'J'],
    ['क्त', 'ä'], ['त्त', 'Ùk'], ['त्त्', 'Ù'], ['न्न', 'é'], ['द्द', 'í'], ['द्व', '}'],
    ['द्य', '|'], ['ह्न', 'à'], ['ह्य', 'á'], ['हृ', 'â'], ['ह्म', 'ã'], ['ह्र', 'ºz'],
    ['प्र', 'ç'], ['द्र', 'æ'], ['क्र', 'Ø'], ['ग्र', 'xz'], ['फ्र', 'Ý'], ['ट्र', 'Vª'],
    ['ड्र', 'Mª'], ['कृ', 'Ñ'], ['दृ', '–'], ['रु', '#'], ['रू', ':'], ['क्', 'D'],
    ['क्क', 'ô'], ['श्', "'"], ['ष्', '"'], ['त्', 'R'], ['न्', 'U'], ['म्', 'E'],
    ['प्', 'I'], ['ब्', 'C'], ['ल्', 'Y'], ['व्', 'O'], ['स्', 'L'], ['च्', 'P'],
    ['ज्', 'T'], ['ग्', 'X'], ['ख्', '['], ['घ्', '?'], ['थ्', 'F'], ['भ्', 'H'],
    ['ध्', 'è'], ['ण्', '.'], ['फ्', '¶'], ['य्', '¸'], ['ह्', 'º'], ['ऑ', 'v‚'],
    ['ओ', 'vks'], ['औ', 'vkS'], ['आ', 'vk'], ['अ', 'v'], ['ईं', 'b±'], ['ई', 'bZ'],
    ['इ', 'b'], ['उ', 'm'], ['ऊ', 'Å'], ['ऐ', ',s'], ['ए', ','], ['ऋ', '_'],
    ['क़', 'd+'], ['ख़', '[k+'], ['ग़', 'x+'], ['ज़', 't+'], ['ड़', 'M+'], ['ढ़', '<+'],
    ['फ़', 'Q+'], ['क', 'd'], ['ख', '[k'], ['ग', 'x'], ['घ', '?k'], ['ङ', '³'],
    ['च', 'p'], ['छ', 'N'], ['ज', 't'], ['झ', '>'], ['ञ', '¥'], ['ट', 'V'],
    ['ठ', 'B'], ['ड', 'M'], ['ढ', '<'], ['ण', '.k'], ['त', 'r'], ['थ', 'Fk'],
    ['द', 'n'], ['ध', '/k'], ['न', 'u'], ['प', 'i'], ['फ', 'Q'], ['ब', 'c'],
    ['भ', 'Hk'], ['म', 'e'], ['य', ';'], ['र', 'j'], ['ल', 'y'], ['ळ', 'G'],
    ['व', 'o'], ['श', "'k"], ['ष', '"k'], ['स', 'l'], ['ह', 'g'],
    ['ो', 'ks'], ['ौ', 'kS'], ['ा', 'k'], ['ी', 'h'], ['ु', 'q'], ['ू', 'w'],
    ['ृ', '`'], ['े', 's'], ['ै', 'S'], ['ं', 'a'], ['ँ', '¡'], ['ः', '%'],
    ['ॅ', 'W'], ['्', '~'], ['।', 'A'],
  ];

  // Chanakya legacy bridge deltas (Chanakya shares structure with DevLys/KrutiDev with specific glyph mappings)
  const CHANAKYA_UNI_PAIRS = [
    ['¸', 'य'], ['æ', 'र'], ['ç', 'ल'], ['è', 'व'], ['é', 'श'], ['ê', 'ष'], ['ë', 'स'], ['ì', 'ह'],
    ['×', 'क्ष'], ['Ø', 'त्र'], ['Ù', 'ज्ञ'], ['Ü', 'श्र'],
    ['‚', 'क'], ['ƒ', 'ख'], ['„', 'ग'], ['…', 'घ'], ['ˆ', 'च'], ['‰', 'छ'], ['Š', 'ज'], ['‹', 'झ'],
    ['‘', 'ट'], ['’', 'ठ'], ['“', 'ड'], ['”', 'ढ'], ['•', 'ण'],
    ['–', 'त'], ['—', 'थ'], ['˜', 'द'], ['™', 'ध'], ['š', 'न'],
    ['›', 'प'], ['œ', 'फ'], ['ž', 'ब'], ['Ÿ', 'भ'], ['¡', 'म'],
    ['ा', 'k'], ['ी', 'h'], ['ु', 'q'], ['ू', 'w'], ['े', 's'], ['ै', 'S'], ['ो', 'ks'], ['ौ', 'kS'], ['ं', 'a'], ['्', '~'],
  ];

  function reorderShortIUniToLegacy(text) {
    // Move Devanagari short-i matra (ि) before its base consonant cluster -> 'f'
    return text.replace(/((?:[\u0915-\u0939\u0958-\u095F]\u094D)*[\u0915-\u0939\u0958-\u095F]\u093C?)\u093F/g, 'f$1');
  }

  function reorderShortILegacyToUni(text) {
    // Move 'f' before cluster to Devanagari 'ि' after cluster
    return text.replace(/f((?:[\u0915-\u0939\u0958-\u095F]\u094D)*[\u0915-\u0939\u0958-\u095F]\u093C?)/g, '$1ि');
  }

  function reorderRephUniToLegacy(text) {
    // Move र + ् (र्) after consonant + matras as 'Z'
    return text.replace(/\u0930\u094D([\u0915-\u0939\u0958-\u095F](?:\u094D[\u0915-\u0939\u0958-\u095F])*[\u093E-\u094C\u0901-\u0903]?)/g, '$1Z');
  }

  function reorderRephLegacyToUni(text) {
    // Move trailing 'Z' to preceding cluster as 'र्'
    return text.replace(/([\u0915-\u0939\u0958-\u095F][\u093E-\u094C\u0901-\u0903]?)Z/g, 'र्$1');
  }

  function unicodeToKruti(input) {
    let s = reorderShortIUniToLegacy(String(input || ''));
    s = reorderRephUniToLegacy(s);
    for (const [u, k] of UNI_TO_KD) {
      s = s.split(u).join(k);
    }
    return s;
  }

  function krutiToUnicode(input) {
    let s = String(input || '');
    for (const [k, u] of KD_MAP) {
      s = s.split(k).join(u);
    }
    s = reorderShortILegacyToUni(s);
    s = reorderRephLegacyToUni(s);
    return s;
  }

  function unicodeToChanakya(input) {
    let s = reorderShortIUniToLegacy(String(input || ''));
    s = reorderRephUniToLegacy(s);
    for (const [c, u] of CHANAKYA_UNI_PAIRS) {
      if (u.length >= 1 && !['k', 'h', 'q', 'w', 's', 'S', 'ks', 'kS', 'a', '~'].includes(u)) {
        s = s.split(u).join(c);
      }
    }
    return unicodeToKruti(s);
  }

  function chanakyaToUnicode(input) {
    let s = krutiToUnicode(String(input || ''));
    for (const [c, u] of CHANAKYA_UNI_PAIRS) {
      if (!['k', 'h', 'q', 'w', 's', 'S', 'ks', 'kS', 'a', '~'].includes(u)) {
        s = s.split(c).join(u);
      }
    }
    return s;
  }

  function cleanDevanagari(text) {
    return String(text || '')
      .replace(/[\u200B\u200C\u200D\uFEFF]/g, '') // remove stray ZWSP/ZWNJ/ZWJ/BOM
      .replace(/\s+\u0964/g, '।')
      .replace(/\s+\u0965/g, '॥')
      .replace(/\|\|/g, '॥')
      .replace(/\|(?=\s|$)/g, '।')
      .replace(/ {2,}/g, ' ')
      .trim();
  }

  function runConversion() {
    if (mode === 'uni-to-kruti') outputText = unicodeToKruti(inputText);
    else if (mode === 'kruti-to-uni') outputText = krutiToUnicode(inputText);
    else if (mode === 'uni-to-chanakya') outputText = unicodeToChanakya(inputText);
    else outputText = chanakyaToUnicode(inputText);
  }

  function render() {
    if (!containerEl) containerEl = document.getElementById('view-lipi');
    if (!containerEl) return;
    if (!outputText && inputText) runConversion();

    containerEl.innerHTML = `
      <div class="module-header">
        <h1>${ShriUI.esc(t('lipi.title'))}</h1>
      </div>

      <div class="tabs">
        <button type="button" class="tab-btn ${activeTab === 'lipi' ? 'active' : ''}" data-lp-tab="lipi">${ShriUI.esc(t('lipi.tabLipi'))}</button>
        <button type="button" class="tab-btn ${activeTab === 'pdf' ? 'active' : ''}" data-lp-tab="pdf">${ShriUI.esc(t('lipi.tabPdf'))}</button>
      </div>

      ${activeTab === 'lipi' ? `
        <div class="card">
          <div class="toolbar">
            <label class="muted">${ShriUI.esc(t('lipi.modeLabel'))}:</label>
            <select id="lp-mode-sel" class="select select-inline">
              <option value="uni-to-kruti" ${mode === 'uni-to-kruti' ? 'selected' : ''}>${ShriUI.esc(t('lipi.uniToKruti'))}</option>
              <option value="kruti-to-uni" ${mode === 'kruti-to-uni' ? 'selected' : ''}>${ShriUI.esc(t('lipi.krutiToUni'))}</option>
              <option value="uni-to-chanakya" ${mode === 'uni-to-chanakya' ? 'selected' : ''}>${ShriUI.esc(t('lipi.uniToChanakya'))}</option>
              <option value="chanakya-to-uni" ${mode === 'chanakya-to-uni' ? 'selected' : ''}>${ShriUI.esc(t('lipi.chanakyaToUni'))}</option>
            </select>
            <div class="tool-sep"></div>
            <button type="button" class="btn btn-sm" id="lp-swap">⇄ ${ShriUI.esc(t('common.swap'))}</button>
            <button type="button" class="btn btn-sm" id="lp-clean">${ShriUI.esc(t('lipi.cleanText'))}</button>
            <button type="button" class="btn btn-primary btn-sm" id="lp-copy">${ShriUI.esc(t('common.copy'))}</button>
            <button type="button" class="btn btn-sm" id="lp-clear">${ShriUI.esc(t('common.clear'))}</button>
          </div>
          <div class="grid-2">
            <div>
              <textarea id="lp-input" class="textarea" rows="10" placeholder="${ShriUI.esc(t('lipi.inputPlaceholder'))}">${ShriUI.esc(inputText)}</textarea>
            </div>
            <div>
              <textarea id="lp-output" class="textarea" rows="10" readonly placeholder="${ShriUI.esc(t('lipi.outputPlaceholder'))}">${ShriUI.esc(outputText)}</textarea>
            </div>
          </div>
        </div>
      ` : `
        <div class="grid-3">
          <div class="card">
            <h3 style="font-size:1.02rem;">1. ${ShriUI.esc(t('lipi.pdfMerge'))}</h3>
            <p class="muted">Combine 2 or more PDF documents in order, 100% offline.</p>
            <input type="file" id="pdf-merge-inp" class="input mb-1" accept=".pdf,application/pdf" multiple />
            <button type="button" class="btn btn-primary btn-sm" id="pdf-merge-btn">${ShriUI.esc(t('lipi.pdfMergeBtn'))}</button>
          </div>

          <div class="card">
            <h3 style="font-size:1.02rem;">2. ${ShriUI.esc(t('lipi.pdfSplit'))}</h3>
            <input type="file" id="pdf-split-inp" class="input mb-1" accept=".pdf,application/pdf" />
            <label class="field-label">${ShriUI.esc(t('lipi.pdfRangeLabel'))}</label>
            <input type="text" id="pdf-range-inp" class="input mb-1" value="all" placeholder="1-3, 5" />
            <label class="field-label">${ShriUI.esc(t('lipi.pdfRotateLabel'))}</label>
            <select id="pdf-rot-sel" class="select mb-1">
              <option value="0">0°</option>
              <option value="90">90° CW</option>
              <option value="180">180°</option>
              <option value="270">270° CCW</option>
            </select>
            <button type="button" class="btn btn-primary btn-sm" id="pdf-split-btn">${ShriUI.esc(t('lipi.pdfExtractBtn'))}</button>
          </div>

          <div class="card">
            <h3 style="font-size:1.02rem;">3. ${ShriUI.esc(t('lipi.pdfImgLabel'))}</h3>
            <p class="muted">Convert JPG, PNG, or WebP scans into a clean multi-page A4 PDF.</p>
            <input type="file" id="pdf-img-inp" class="input mb-1" accept="image/*" multiple />
            <button type="button" class="btn btn-primary btn-sm" id="pdf-img-btn">${ShriUI.esc(t('lipi.pdfImgBtn'))}</button>
          </div>
        </div>
      `}
    `;

    bindEvents();
  }

  function bindEvents() {
    containerEl.querySelectorAll('[data-lp-tab]').forEach((b) => {
      b.addEventListener('click', () => { activeTab = b.getAttribute('data-lp-tab'); render(); });
    });

    if (activeTab === 'lipi') {
      const inp = document.getElementById('lp-input');
      const out = document.getElementById('lp-output');
      inp.addEventListener('input', () => {
        inputText = inp.value;
        runConversion();
        out.value = outputText;
      });
      document.getElementById('lp-mode-sel').addEventListener('change', (e) => {
        mode = e.target.value;
        runConversion();
        out.value = outputText;
      });
      document.getElementById('lp-swap').addEventListener('click', () => {
        const swapMap = {
          'uni-to-kruti': 'kruti-to-uni',
          'kruti-to-uni': 'uni-to-kruti',
          'uni-to-chanakya': 'chanakya-to-uni',
          'chanakya-to-uni': 'uni-to-chanakya',
        };
        mode = swapMap[mode] || 'kruti-to-uni';
        inputText = outputText;
        runConversion();
        render();
      });
      document.getElementById('lp-clean').addEventListener('click', () => {
        inputText = cleanDevanagari(inputText);
        inp.value = inputText;
        runConversion();
        out.value = outputText;
        ShriUI.toast(t('lipi.cleanedDone'), 'success');
      });
      document.getElementById('lp-copy').addEventListener('click', () => ShriUI.copyText(outputText));
      document.getElementById('lp-clear').addEventListener('click', () => {
        inputText = ''; outputText = '';
        inp.value = ''; out.value = '';
      });
    } else {
      document.getElementById('pdf-merge-btn').addEventListener('click', async () => {
        const files = Array.from(document.getElementById('pdf-merge-inp').files || []);
        if (files.length < 2) { ShriUI.toast('Select at least 2 PDF files', 'warning'); return; }
        try {
          const bufs = await Promise.all(files.map((f) => ShriUI.readFileAsArrayBuffer(f)));
          const blob = await ShriPdf.mergePdfs(bufs);
          ShriUI.downloadBlob(blob, 'shri-merged.pdf');
          ShriUI.toast(t('msg.exported'), 'success');
        } catch (err) { ShriUI.toast(err.message, 'error'); }
      });

      document.getElementById('pdf-split-btn').addEventListener('click', async () => {
        const file = document.getElementById('pdf-split-inp').files[0];
        if (!file) { ShriUI.toast(t('msg.needInput'), 'warning'); return; }
        const range = document.getElementById('pdf-range-inp').value;
        const rot = parseInt(document.getElementById('pdf-rot-sel').value, 10) || 0;
        try {
          const res = await ShriPdf.extractAndRotatePdf(await ShriUI.readFileAsArrayBuffer(file), range, rot);
          ShriUI.downloadBlob(res.blob, `${ShriUI.safeFilename(ShriUI.baseName(file.name))}-extracted.pdf`);
          ShriUI.toast(`${res.extractedPages} / ${res.totalPages} pages exported`, 'success');
        } catch (err) { ShriUI.toast(err.message, 'error'); }
      });

      document.getElementById('pdf-img-btn').addEventListener('click', async () => {
        const files = Array.from(document.getElementById('pdf-img-inp').files || []);
        if (!files.length) { ShriUI.toast(t('msg.needInput'), 'warning'); return; }
        try {
          const blob = await ShriPdf.imagesToPdf(files);
          ShriUI.downloadBlob(blob, 'shri-images-a4.pdf');
          ShriUI.toast(t('msg.exported'), 'success');
        } catch (err) { ShriUI.toast(err.message, 'error'); }
      });
    }
  }

  return { render, unicodeToKruti, krutiToUnicode, cleanDevanagari };
})();
