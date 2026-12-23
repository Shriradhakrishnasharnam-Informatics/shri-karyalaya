/*
 * Shriradhakrishnasharnam Informatics — Shri Software Ecosystem
 * Copyright (C) 2026 B. R. Shriradhakrishnasharnam / Shriradhakrishnasharnam Informatics
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * See LICENSE for full AGPLv3 terms and NOTICE for trademark & commercial licensing.
 */

window.ShriMedia = (function () {
  'use strict';

  const t = (k) => ShriI18n.t(k);
  let containerEl = null;
  let tracks = []; // { id, name, url, isVideo, ext }
  let activeIdx = -1;
  let speed = 1;
  let loopA = null;
  let loopB = null;
  let subUrl = null;
  let subLabel = '';
  let mediaEl = null;

  function srtToVtt(srtText) {
    const clean = String(srtText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
    const body = clean.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
    return `WEBVTT\n\n${body}\n`;
  }

  function formatSec(s) {
    if (!Number.isFinite(s)) return '0:00';
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${String(sec).padStart(2, '0')}`;
  }

  function render() {
    if (!containerEl) containerEl = document.getElementById('view-media');
    if (!containerEl) return;
    const current = tracks[activeIdx] || null;
    const isMkv = current && current.ext === 'mkv';

    containerEl.innerHTML = `
      <div class="module-header">
        <h1>${ShriUI.esc(t('media.title'))}</h1>
        <div class="module-actions">
          <button type="button" class="btn btn-primary btn-sm" id="md-add-media">${ShriUI.esc(t('media.openMedia'))}</button>
          <input type="file" id="md-media-inp" accept="audio/*,video/*,.mkv,.mp3,.wav,.ogg,.m4a,.mp4,.webm" multiple style="display:none" />
          <button type="button" class="btn btn-sm" id="md-add-subs">${ShriUI.esc(t('media.openSubs'))}</button>
          <input type="file" id="md-subs-inp" accept=".vtt,.srt" style="display:none" />
        </div>
      </div>

      ${!current ? `
        <div class="empty-state">
          <p style="font-size:1.1rem;font-weight:600;margin-bottom:0.5rem;">▶ ${ShriUI.esc(t('media.title'))}</p>
          <p>${ShriUI.esc(t('media.emptyHint'))}</p>
          <button type="button" class="btn btn-primary mt-1" id="md-empty-add">${ShriUI.esc(t('media.openMedia'))}</button>
        </div>
      ` : `
        <div class="media-layout">
          <div>
            <div class="media-player-box">
              ${current.isVideo
                ? `<video id="srk-media-el" controls playsinline src="${current.url}">${subUrl ? `<track kind="subtitles" srclang="en" label="${ShriUI.esc(subLabel || 'Subtitles')}" src="${subUrl}" default />` : ''}</video>`
                : `<audio id="srk-media-el" controls src="${current.url}"></audio>`
              }
            </div>
            ${isMkv ? `<div class="alert alert-warning mt-1">${ShriUI.esc(t('media.mkvWarning'))}</div>` : ''}

            <div class="toolbar mt-1">
              <button type="button" class="tool-btn" id="med-prev">⏮</button>
              <button type="button" class="tool-btn" id="med-back10">-10s</button>
              <button type="button" class="tool-btn" id="med-fwd10">+10s</button>
              <button type="button" class="tool-btn" id="med-next">⏭</button>
              <div class="tool-sep"></div>
              <label class="muted">${ShriUI.esc(t('media.speed'))}:</label>
              <select id="med-speed" class="select select-inline" style="padding:0.2rem 0.4rem;font-size:0.82rem;">
                ${[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5].map((sp) => `<option value="${sp}" ${sp === speed ? 'selected' : ''}>${sp}x</option>`).join('')}
              </select>
              <div class="tool-sep"></div>
              <button type="button" class="tool-btn ${loopA !== null ? 'active' : ''}" id="med-set-a">${ShriUI.esc(t('media.abSetA'))}${loopA !== null ? ` (${formatSec(loopA)})` : ''}</button>
              <button type="button" class="tool-btn ${loopB !== null ? 'active' : ''}" id="med-set-b">${ShriUI.esc(t('media.abSetB'))}${loopB !== null ? ` (${formatSec(loopB)})` : ''}</button>
              <button type="button" class="tool-btn" id="med-clear-ab">${ShriUI.esc(t('media.abClear'))}</button>
              ${current.isVideo ? `<button type="button" class="tool-btn" id="med-pip">${ShriUI.esc(t('media.pip'))}</button>` : ''}
            </div>
            <div class="status-bar">
              <span><strong>${ShriUI.esc(current.name)}</strong></span>
              <span class="muted">${loopA !== null && loopB !== null ? `${t('media.abLoopActive')}: ${formatSec(loopA)}–${formatSec(loopB)}` : (subLabel ? `${t('media.subsLoaded')}: ${subLabel}` : '')}</span>
            </div>
          </div>

          <aside class="card" style="padding:0.65rem;">
            <h3 style="font-size:0.95rem;margin-bottom:0.45rem;">${ShriUI.esc(t('media.playlist'))} (${tracks.length})</h3>
            <div>
              ${tracks.map((tr, i) => `
                <div class="playlist-item ${i === activeIdx ? 'active' : ''}" data-tr-idx="${i}">
                  <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${tr.isVideo ? '🎬' : '♪'} ${ShriUI.esc(tr.name)}</span>
                  <button type="button" class="btn btn-sm" data-tr-del="${i}" style="padding:0.1rem 0.4rem;">✕</button>
                </div>
              `).join('')}
            </div>
          </aside>
        </div>
      `}
    `;

    bindEvents();
  }

  function bindEvents() {
    const mi = document.getElementById('md-media-inp');
    document.getElementById('md-add-media').addEventListener('click', () => mi.click());
    const ea = document.getElementById('md-empty-add');
    if (ea) ea.addEventListener('click', () => mi.click());
    mi.addEventListener('change', () => {
      if (mi.files.length) addFiles(Array.from(mi.files));
      mi.value = '';
    });

    const si = document.getElementById('md-subs-inp');
    document.getElementById('md-add-subs').addEventListener('click', () => si.click());
    si.addEventListener('change', async () => {
      const f = si.files[0];
      if (!f) return;
      const ext = ShriUI.getExt(f.name);
      const raw = await ShriUI.readFileAsText(f);
      const vtt = ext === 'srt' ? srtToVtt(raw) : raw;
      if (subUrl) URL.revokeObjectURL(subUrl);
      subUrl = URL.createObjectURL(new Blob([vtt], { type: 'text/vtt;charset=utf-8' }));
      subLabel = f.name;
      ShriUI.toast(`${t('media.subsLoaded')}: ${f.name}`, 'success');
      render();
      si.value = '';
    });

    mediaEl = document.getElementById('srk-media-el');
    if (!mediaEl) return;

    mediaEl.playbackRate = speed;
    mediaEl.addEventListener('timeupdate', () => {
      if (loopA !== null && loopB !== null && loopB > loopA && mediaEl.currentTime >= loopB) {
        mediaEl.currentTime = loopA;
      }
    });
    mediaEl.addEventListener('ended', () => {
      if (activeIdx < tracks.length - 1) { activeIdx++; resetLoop(); render(); }
    });
    mediaEl.addEventListener('error', () => {
      const cur = tracks[activeIdx];
      if (cur && cur.ext === 'mkv') ShriUI.toast(t('media.mkvWarning'), 'warning', 5000);
    });

    // Media Session API for lock-screen controls
    if ('mediaSession' in navigator && tracks[activeIdx]) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: tracks[activeIdx].name,
          artist: 'Shri Karyalaya',
        });
        navigator.mediaSession.setActionHandler('play', () => mediaEl.play());
        navigator.mediaSession.setActionHandler('pause', () => mediaEl.pause());
        navigator.mediaSession.setActionHandler('previoustrack', () => {
          if (activeIdx > 0) { activeIdx--; resetLoop(); render(); }
        });
        navigator.mediaSession.setActionHandler('nexttrack', () => {
          if (activeIdx < tracks.length - 1) { activeIdx++; resetLoop(); render(); }
        });
      } catch (_) {}
    }

    document.getElementById('med-prev').addEventListener('click', () => { if (activeIdx > 0) { activeIdx--; resetLoop(); render(); } });
    document.getElementById('med-next').addEventListener('click', () => { if (activeIdx < tracks.length - 1) { activeIdx++; resetLoop(); render(); } });
    document.getElementById('med-back10').addEventListener('click', () => { mediaEl.currentTime = Math.max(0, mediaEl.currentTime - 10); });
    document.getElementById('med-fwd10').addEventListener('click', () => { mediaEl.currentTime = Math.min(mediaEl.duration || 0, mediaEl.currentTime + 10); });
    document.getElementById('med-speed').addEventListener('change', (e) => {
      speed = parseFloat(e.target.value);
      mediaEl.playbackRate = speed;
    });
    document.getElementById('med-set-a').addEventListener('click', () => { loopA = mediaEl.currentTime; render(); });
    document.getElementById('med-set-b').addEventListener('click', () => { loopB = mediaEl.currentTime; render(); });
    document.getElementById('med-clear-ab').addEventListener('click', () => { resetLoop(); render(); });

    const pipBtn = document.getElementById('med-pip');
    if (pipBtn) {
      pipBtn.addEventListener('click', () => {
        if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {});
        else if (mediaEl.requestPictureInPicture) mediaEl.requestPictureInPicture().catch(() => {});
      });
    }

    containerEl.querySelectorAll('[data-tr-idx]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target.hasAttribute('data-tr-del')) return;
        activeIdx = parseInt(el.getAttribute('data-tr-idx'), 10);
        resetLoop();
        render();
      });
    });
    containerEl.querySelectorAll('[data-tr-del]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const i = parseInt(btn.getAttribute('data-tr-del'), 10);
        URL.revokeObjectURL(tracks[i].url);
        tracks.splice(i, 1);
        if (activeIdx >= tracks.length) activeIdx = tracks.length - 1;
        render();
      });
    });
  }

  function resetLoop() {
    loopA = null;
    loopB = null;
  }

  async function addFiles(fileList) {
    for (const f of fileList) {
      const ext = ShriUI.getExt(f.name);
      const isVideo = (f.type || '').startsWith('video/') || ['mp4', 'webm', 'mkv', 'mov', 'ogv'].includes(ext);
      tracks.push({ id: ShriUI.uid('tr'), name: f.name, url: URL.createObjectURL(f), isVideo, ext });
    }
    if (activeIdx === -1 && tracks.length) activeIdx = 0;
    render();
  }

  return { render, addFiles };
})();
