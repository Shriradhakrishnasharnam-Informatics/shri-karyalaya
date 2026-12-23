/*
 * Shriradhakrishnasharnam Informatics — Shri Software Ecosystem
 * Copyright (C) 2026 B. R. Shriradhakrishnasharnam / Shriradhakrishnasharnam Informatics
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * See LICENSE for full AGPLv3 terms and NOTICE for trademark & commercial licensing.
 */

window.ShriUtils = (function () {
  'use strict';

  const t = (k) => ShriI18n.t(k);
  let containerEl = null;
  let activeTab = 'calc'; // calc | diff | qr | encrypt
  let calcExpr = '';
  let calcResult = '0';
  let calcHistory = [];

  let gstAmount = '1000';
  let gstRate = '18';
  let gstMode = 'exclusive';

  let unitCat = 'length';
  let unitVal = '1';
  let unitFrom = 'm';
  let unitTo = 'ft';

  let diffLeft = 'Shri Karyalaya v1.0\nOffline-first office suite\nLicense: GNU AGPLv3';
  let diffRight = 'Shri Karyalaya v1.0\n100% Offline-first office suite\nZero telemetry & ads\nLicense: GNU AGPLv3';

  let qrText = 'https://shriradhakrishnasharnam-informatics.github.io/shri-karyalaya/';
  let qrSvg = '';

  const UNIT_FACTORS = {
    length: { m: 1, km: 1000, cm: 0.01, mm: 0.001, in: 0.0254, ft: 0.3048, yd: 0.9144, mi: 1609.344 },
    weight: { kg: 1, g: 0.001, mg: 0.000001, lb: 0.45359237, oz: 0.0283495, ton: 1000 },
    area: { sqm: 1, sqkm: 1000000, sqft: 0.092903, acre: 4046.856, hectare: 10000, bigha: 2529.285 },
    data: { B: 1, KB: 1024, MB: 1048576, GB: 1073741824, TB: 1099511627776 },
  };

  function evalScientific(raw) {
    let expr = String(raw || '')
      .replace(/π/g, String(Math.PI))
      .replace(/×/g, '*')
      .replace(/÷/g, '/')
      .replace(/\^/g, '**');
    // Evaluate allowed scientific functions safely
    const allowed = { sin: Math.sin, cos: Math.cos, tan: Math.tan, log: Math.log10, ln: Math.log, sqrt: Math.sqrt };
    expr = expr.replace(/\b(sin|cos|tan|log|ln|sqrt)\(([^()]+)\)/g, (_, fn, arg) => {
      const val = evalScientific(arg);
      if (['sin', 'cos', 'tan'].includes(fn)) return String(allowed[fn](val * Math.PI / 180));
      return String(allowed[fn](val));
    });
    if (!/^[0-9+\-*/().\s%]+$/.test(expr)) return NaN;
    // Safe Function evaluation strictly gated to numeric/operator characters only
    // eslint-disable-next-line no-new-func
    const res = Function(`"use strict";return (${expr})`)();
    return Number.isFinite(res) ? Math.round(res * 1e9) / 1e9 : NaN;
  }

  function computeDiff(a, b) {
    const la = String(a || '').split('\n');
    const lb = String(b || '').split('\n');
    const m = la.length;
    const n = lb.length;
    const dp = Array.from({ length: m + 1 }, () => new Int32Array(n + 1));
    for (let i = m - 1; i >= 0; i--) {
      for (let j = n - 1; j >= 0; j--) {
        dp[i][j] = la[i] === lb[j] ? 1 + dp[i + 1][j + 1] : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    const rows = [];
    let i = 0, j = 0;
    while (i < m && j < n) {
      if (la[i] === lb[j]) { rows.push({ type: 'same', text: la[i] }); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) { rows.push({ type: 'removed', text: la[i] }); i++; }
      else { rows.push({ type: 'added', text: lb[j] }); j++; }
    }
    while (i < m) rows.push({ type: 'removed', text: la[i++] });
    while (j < n) rows.push({ type: 'added', text: lb[j++] });
    return rows;
  }

  async function deriveKey(password, salt) {
    const enc = new TextEncoder();
    const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: 120000, hash: 'SHA-256' },
      base,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function encryptBytes(bytes, password) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(password, salt);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes));
    const magic = new TextEncoder().encode('SRKENC01');
    const out = new Uint8Array(magic.length + salt.length + iv.length + ct.length);
    out.set(magic, 0);
    out.set(salt, 8);
    out.set(iv, 24);
    out.set(ct, 36);
    return out;
  }

  async function decryptBytes(bytes, password) {
    const magic = new TextDecoder().decode(bytes.subarray(0, 8));
    if (magic !== 'SRKENC01') throw new Error('Invalid .shrienc file header');
    const salt = bytes.subarray(8, 24);
    const iv = bytes.subarray(24, 36);
    const ct = bytes.subarray(36);
    const key = await deriveKey(password, salt);
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct));
  }

  function convertTemp(val, from, to) {
    let c = val;
    if (from === 'F') c = (val - 32) * 5 / 9;
    else if (from === 'K') c = val - 273.15;
    if (to === 'F') return c * 9 / 5 + 32;
    if (to === 'K') return c + 273.15;
    return c;
  }

  function render() {
    if (!containerEl) containerEl = document.getElementById('view-utils');
    if (!containerEl) return;

    if (activeTab === 'qr' && !qrSvg && qrText) {
      try { qrSvg = ShriQR.toSVG(qrText, { size: 220 }); } catch (_) {}
    }

    containerEl.innerHTML = `
      <div class="module-header">
        <h1>${ShriUI.esc(t('utils.title'))}</h1>
      </div>

      <div class="tabs">
        <button type="button" class="tab-btn ${activeTab === 'calc' ? 'active' : ''}" data-ut-tab="calc">${ShriUI.esc(t('utils.tabCalc'))}</button>
        <button type="button" class="tab-btn ${activeTab === 'diff' ? 'active' : ''}" data-ut-tab="diff">${ShriUI.esc(t('utils.tabDiff'))}</button>
        <button type="button" class="tab-btn ${activeTab === 'qr' ? 'active' : ''}" data-ut-tab="qr">${ShriUI.esc(t('utils.tabQr'))}</button>
        <button type="button" class="tab-btn ${activeTab === 'encrypt' ? 'active' : ''}" data-ut-tab="encrypt">${ShriUI.esc(t('utils.tabEncrypt'))}</button>
      </div>

      ${activeTab === 'calc' ? renderCalcHtml() : activeTab === 'diff' ? renderDiffHtml() : activeTab === 'qr' ? renderQrHtml() : renderEncryptHtml()}
    `;

    bindEvents();
  }

  function renderCalcHtml() {
    const unitKeys = unitCat === 'temp' ? ['C', 'F', 'K'] : Object.keys(UNIT_FACTORS[unitCat]);
    if (!unitKeys.includes(unitFrom)) unitFrom = unitKeys[0];
    if (!unitKeys.includes(unitTo)) unitTo = unitKeys[1] || unitKeys[0];

    const amt = parseFloat(gstAmount) || 0;
    const rate = parseFloat(gstRate) || 0;
    const base = gstMode === 'inclusive' ? amt / (1 + rate / 100) : amt;
    const tax = gstMode === 'inclusive' ? amt - base : base * (rate / 100);
    const total = gstMode === 'inclusive' ? amt : base + tax;

    const uVal = parseFloat(unitVal) || 0;
    const uOut = unitCat === 'temp'
      ? convertTemp(uVal, unitFrom, unitTo)
      : (uVal * UNIT_FACTORS[unitCat][unitFrom]) / UNIT_FACTORS[unitCat][unitTo];

    const keys = [
      'sin(', 'cos(', 'tan(', 'log(', 'sqrt(',
      '(', ')', 'π', '^', 'C',
      '7', '8', '9', '÷', '⌫',
      '4', '5', '6', '×', '%',
      '1', '2', '3', '-', 'ln(',
      '0', '.', '00', '+', '=',
    ];

    return `
      <div class="grid-2">
        <div class="card">
          <h3 style="font-size:1.02rem;">${ShriUI.esc(t('utils.calcBasic'))}</h3>
          <div class="calc-display">
            <div class="calc-expr" id="calc-expr">${ShriUI.esc(calcExpr)}</div>
            <div class="calc-val" id="calc-val">${ShriUI.esc(calcResult)}</div>
          </div>
          <div class="calc-keys">
            ${keys.map((k) => {
              const cls = k === '=' ? 'eq' : (['+', '-', '×', '÷', '%', '^', 'C', '⌫'].includes(k) ? 'op' : '');
              return `<button type="button" class="calc-key ${cls}" data-ck="${ShriUI.esc(k)}">${ShriUI.esc(k)}</button>`;
            }).join('')}
          </div>
          ${calcHistory.length ? `
            <div class="mt-1 muted mono" style="max-height:110px;overflow:auto;font-size:0.78rem;">
              ${calcHistory.slice(0, 8).map((h) => `<div>${ShriUI.esc(h)}</div>`).join('')}
            </div>
          ` : ''}
        </div>

        <div style="display:flex;flex-direction:column;gap:0.9rem;">
          <div class="card">
            <h3 style="font-size:1.02rem;">${ShriUI.esc(t('utils.calcGst'))}</h3>
            <div class="grid-2">
              <div>
                <label class="field-label">${ShriUI.esc(t('utils.gstAmount'))}</label>
                <input type="number" id="gst-amt" class="input" value="${ShriUI.esc(gstAmount)}" />
              </div>
              <div>
                <label class="field-label">${ShriUI.esc(t('utils.gstRate'))}</label>
                <select id="gst-rate" class="select">
                  ${[5, 12, 18, 28].map((r) => `<option value="${r}" ${String(r) === gstRate ? 'selected' : ''}>${r}%</option>`).join('')}
                </select>
              </div>
            </div>
            <div class="row mt-1">
              <button type="button" class="btn btn-sm ${gstMode === 'exclusive' ? 'btn-primary' : ''}" id="gst-ex">${ShriUI.esc(t('utils.gstExclusive'))}</button>
              <button type="button" class="btn btn-sm ${gstMode === 'inclusive' ? 'btn-primary' : ''}" id="gst-in">${ShriUI.esc(t('utils.gstInclusive'))}</button>
            </div>
            <div class="status-bar mt-1" style="flex-direction:column;align-items:stretch;">
              <div class="row between"><span>${ShriUI.esc(t('utils.gstBase'))}:</span><strong>₹${base.toFixed(2)}</strong></div>
              <div class="row between"><span>${ShriUI.esc(t('utils.gstCgst'))} (${rate / 2}%):</span><span>₹${(tax / 2).toFixed(2)}</span></div>
              <div class="row between"><span>${ShriUI.esc(t('utils.gstSgst'))} (${rate / 2}%):</span><span>₹${(tax / 2).toFixed(2)}</span></div>
              <div class="row between" style="font-size:1rem;"><strong>${ShriUI.esc(t('utils.gstTotal'))}:</strong><strong>₹${total.toFixed(2)}</strong></div>
            </div>
          </div>

          <div class="card">
            <h3 style="font-size:1.02rem;">${ShriUI.esc(t('utils.calcUnits'))}</h3>
            <div class="row mb-1">
              <select id="unit-cat" class="select select-inline">
                <option value="length" ${unitCat === 'length' ? 'selected' : ''}>${ShriUI.esc(t('utils.unitLen'))}</option>
                <option value="weight" ${unitCat === 'weight' ? 'selected' : ''}>${ShriUI.esc(t('utils.unitWeight'))}</option>
                <option value="area" ${unitCat === 'area' ? 'selected' : ''}>${ShriUI.esc(t('utils.unitArea'))}</option>
                <option value="data" ${unitCat === 'data' ? 'selected' : ''}>${ShriUI.esc(t('utils.unitData'))}</option>
                <option value="temp" ${unitCat === 'temp' ? 'selected' : ''}>${ShriUI.esc(t('utils.unitTemp'))}</option>
              </select>
            </div>
            <div class="row">
              <input type="number" id="unit-val" class="input" style="max-width:120px;" value="${ShriUI.esc(unitVal)}" />
              <select id="unit-from" class="select select-inline">${unitKeys.map((k) => `<option value="${k}" ${k === unitFrom ? 'selected' : ''}>${k}</option>`).join('')}</select>
              <span>→</span>
              <select id="unit-to" class="select select-inline">${unitKeys.map((k) => `<option value="${k}" ${k === unitTo ? 'selected' : ''}>${k}</option>`).join('')}</select>
              <strong>= ${Number.isFinite(uOut) ? uOut.toLocaleString('en-IN', { maximumFractionDigits: 4 }) : '—'} ${unitTo}</strong>
            </div>
          </div>

          <div class="card">
            <h3 style="font-size:1.02rem;">${ShriUI.esc(t('utils.calcDate'))}</h3>
            <div class="row">
              <input type="date" id="date-from" class="input input-inline" value="2000-01-01" />
              <span>→</span>
              <input type="date" id="date-to" class="input input-inline" value="${new Date().toISOString().slice(0, 10)}" />
              <button type="button" class="btn btn-sm btn-primary" id="date-calc-btn">=</button>
            </div>
            <div id="date-result" class="muted mt-1"></div>
          </div>
        </div>
      </div>
    `;
  }

  function renderDiffHtml() {
    const rows = computeDiff(diffLeft, diffRight);
    return `
      <div class="card">
        <div class="grid-2 mb-1">
          <div>
            <label class="field-label">${ShriUI.esc(t('utils.diffLeft'))}</label>
            <textarea id="diff-a" class="textarea mono" rows="6">${ShriUI.esc(diffLeft)}</textarea>
          </div>
          <div>
            <label class="field-label">${ShriUI.esc(t('utils.diffRight'))}</label>
            <textarea id="diff-b" class="textarea mono" rows="6">${ShriUI.esc(diffRight)}</textarea>
          </div>
        </div>
        <button type="button" class="btn btn-primary btn-sm mb-1" id="diff-run">${ShriUI.esc(t('utils.compare'))}</button>
        <div class="table-wrap">
          <table class="diff-table">
            <tbody>
              ${rows.map((r) => `
                <tr class="diff-${r.type}">
                  <td style="width:28px;font-weight:700;">${r.type === 'added' ? '+' : r.type === 'removed' ? '−' : ' '}</td>
                  <td>${ShriUI.esc(r.text)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderQrHtml() {
    return `
      <div class="grid-2">
        <div class="card">
          <label class="field-label">${ShriUI.esc(t('utils.qrInput'))}</label>
          <textarea id="qr-inp" class="textarea" rows="5">${ShriUI.esc(qrText)}</textarea>
          <div class="row mt-1">
            <button type="button" class="btn btn-primary btn-sm" id="qr-gen">${ShriUI.esc(t('utils.qrGenerate'))}</button>
            <button type="button" class="btn btn-sm" id="qr-svg-dl">${ShriUI.esc(t('utils.qrDownloadSvg'))}</button>
            <button type="button" class="btn btn-sm" id="qr-png-dl">${ShriUI.esc(t('utils.qrDownloadPng'))}</button>
          </div>
        </div>
        <div class="qr-preview" id="qr-box">${qrSvg}</div>
      </div>
    `;
  }

  function renderEncryptHtml() {
    return `
      <div class="card" style="max-width:560px;">
        <div class="alert alert-info mb-1">${ShriUI.esc(t('utils.encNote'))}</div>
        <label class="field-label">${ShriUI.esc(t('utils.encFile'))}</label>
        <input type="file" id="enc-file-inp" class="input mb-1" />
        <label class="field-label">${ShriUI.esc(t('utils.encPassword'))}</label>
        <input type="password" id="enc-pass-inp" class="input mb-1" placeholder="••••••••" />
        <div class="row mt-1">
          <button type="button" class="btn btn-primary" id="enc-btn">${ShriUI.esc(t('utils.encBtn'))}</button>
          <button type="button" class="btn" id="dec-btn">${ShriUI.esc(t('utils.decBtn'))}</button>
        </div>
      </div>
    `;
  }

  function bindEvents() {
    containerEl.querySelectorAll('[data-ut-tab]').forEach((b) => {
      b.addEventListener('click', () => { activeTab = b.getAttribute('data-ut-tab'); render(); });
    });

    if (activeTab === 'calc') {
      containerEl.querySelectorAll('[data-ck]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const k = btn.getAttribute('data-ck');
          if (k === 'C') { calcExpr = ''; calcResult = '0'; }
          else if (k === '⌫') { calcExpr = calcExpr.slice(0, -1); }
          else if (k === '=') {
            const res = evalScientific(calcExpr);
            if (Number.isFinite(res)) {
              calcHistory.unshift(`${calcExpr} = ${res}`);
              calcResult = String(res);
              calcExpr = String(res);
            } else calcResult = 'Error';
          } else {
            calcExpr += k;
          }
          render();
        });
      });

      document.getElementById('gst-amt').addEventListener('change', (e) => { gstAmount = e.target.value; render(); });
      document.getElementById('gst-rate').addEventListener('change', (e) => { gstRate = e.target.value; render(); });
      document.getElementById('gst-ex').addEventListener('click', () => { gstMode = 'exclusive'; render(); });
      document.getElementById('gst-in').addEventListener('click', () => { gstMode = 'inclusive'; render(); });

      document.getElementById('unit-cat').addEventListener('change', (e) => { unitCat = e.target.value; render(); });
      document.getElementById('unit-val').addEventListener('change', (e) => { unitVal = e.target.value; render(); });
      document.getElementById('unit-from').addEventListener('change', (e) => { unitFrom = e.target.value; render(); });
      document.getElementById('unit-to').addEventListener('change', (e) => { unitTo = e.target.value; render(); });

      const calcDate = () => {
        const d1 = new Date(document.getElementById('date-from').value);
        const d2 = new Date(document.getElementById('date-to').value);
        if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime())) return;
        const diffMs = Math.abs(d2 - d1);
        const days = Math.floor(diffMs / 86400000);
        const years = Math.floor(days / 365.25);
        const months = Math.floor((days % 365.25) / 30.4375);
        const remDays = Math.floor(days % 30.4375);
        document.getElementById('date-result').textContent = `${years} yrs · ${months} mos · ${remDays} days (${days.toLocaleString('en-IN')} total days)`;
      };
      document.getElementById('date-calc-btn').addEventListener('click', calcDate);
      calcDate();
    } else if (activeTab === 'diff') {
      document.getElementById('diff-run').addEventListener('click', () => {
        diffLeft = document.getElementById('diff-a').value;
        diffRight = document.getElementById('diff-b').value;
        render();
      });
    } else if (activeTab === 'qr') {
      document.getElementById('qr-gen').addEventListener('click', () => {
        qrText = document.getElementById('qr-inp').value;
        try {
          qrSvg = ShriQR.toSVG(qrText || ' ', { size: 220 });
          document.getElementById('qr-box').innerHTML = qrSvg;
        } catch (err) { ShriUI.toast(err.message, 'error'); }
      });
      document.getElementById('qr-svg-dl').addEventListener('click', () => {
        qrText = document.getElementById('qr-inp').value;
        try {
          ShriUI.downloadText(ShriQR.toSVG(qrText, { size: 512 }), 'shri-qrcode.svg', 'image/svg+xml');
        } catch (err) { ShriUI.toast(err.message, 'error'); }
      });
      document.getElementById('qr-png-dl').addEventListener('click', async () => {
        qrText = document.getElementById('qr-inp').value;
        try {
          const png = await ShriQR.toPNGBlob(qrText, { size: 512 });
          ShriUI.downloadBlob(png, 'shri-qrcode.png');
        } catch (err) { ShriUI.toast(err.message, 'error'); }
      });
    } else {
      document.getElementById('enc-btn').addEventListener('click', async () => {
        const f = document.getElementById('enc-file-inp').files[0];
        const pw = document.getElementById('enc-pass-inp').value;
        if (!f || !pw) { ShriUI.toast(t('msg.needInput'), 'warning'); return; }
        try {
          const raw = new Uint8Array(await ShriUI.readFileAsArrayBuffer(f));
          const enc = await encryptBytes(raw, pw);
          ShriUI.downloadBytes(enc, `${f.name}.shrienc`);
          ShriUI.toast(t('msg.exported'), 'success');
        } catch (err) { ShriUI.toast(err.message, 'error'); }
      });
      document.getElementById('dec-btn').addEventListener('click', async () => {
        const f = document.getElementById('enc-file-inp').files[0];
        const pw = document.getElementById('enc-pass-inp').value;
        if (!f || !pw) { ShriUI.toast(t('msg.needInput'), 'warning'); return; }
        try {
          const raw = new Uint8Array(await ShriUI.readFileAsArrayBuffer(f));
          const plain = await decryptBytes(raw, pw);
          const outName = f.name.endsWith('.shrienc') ? f.name.slice(0, -8) : `${f.name}.decrypted`;
          ShriUI.downloadBytes(plain, outName);
          ShriUI.toast(t('msg.exported'), 'success');
        } catch (err) {
          ShriUI.toast('Wrong password or corrupted .shrienc file', 'error');
        }
      });
    }
  }

  function openTab(tab) {
    activeTab = tab;
    render();
  }

  return { render, openTab, evalScientific };
})();
