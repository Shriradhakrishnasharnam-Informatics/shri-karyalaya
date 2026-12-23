/*
 * Shriradhakrishnasharnam Informatics — Shri Software Ecosystem
 * Copyright (C) 2026 B. R. Shriradhakrishnasharnam / Shriradhakrishnasharnam Informatics
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * See LICENSE for full AGPLv3 terms and NOTICE for trademark & commercial licensing.
 */

window.ShriUI = (function () {
  'use strict';

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1073741824) return `${(bytes / 1048576).toFixed(2)} MB`;
    return `${(bytes / 1073741824).toFixed(2)} GB`;
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || 'download';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1000);
  }

  function downloadText(text, filename, mime = 'text/plain;charset=utf-8') {
    downloadBlob(new Blob([text], { type: mime }), filename);
  }

  function downloadBytes(bytes, filename, mime = 'application/octet-stream') {
    downloadBlob(new Blob([bytes], { type: mime }), filename);
  }

  function readFileAsArrayBuffer(file) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(fr.result);
      fr.onerror = () => reject(fr.error || new Error('File read failed'));
      fr.readAsArrayBuffer(file);
    });
  }

  function readFileAsText(file) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(fr.result);
      fr.onerror = () => reject(fr.error || new Error('File read failed'));
      fr.readAsText(file, 'utf-8');
    });
  }

  function readFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(fr.result);
      fr.onerror = () => reject(fr.error || new Error('File read failed'));
      fr.readAsDataURL(file);
    });
  }

  function getExt(filename) {
    const parts = String(filename || '').toLowerCase().split('.');
    return parts.length > 1 ? parts.pop() : '';
  }

  function baseName(filename) {
    const s = String(filename || 'document');
    const idx = s.lastIndexOf('.');
    return idx > 0 ? s.slice(0, idx) : s;
  }

  function safeFilename(name, fallback = 'shri-file') {
    const cleaned = String(name || fallback)
      .trim()
      .replace(/[\\/:*?"<>|]+/g, '_')
      .slice(0, 120);
    return cleaned || fallback;
  }

  function toast(message, type = 'info', duration = 3000) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.setAttribute('role', 'status');
    el.textContent = message;
    container.appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => {
      el.classList.remove('show');
      setTimeout(() => el.remove(), 250);
    }, duration);
  }

  function copyText(text, successMsg) {
    const msg = successMsg || (window.ShriI18n ? ShriI18n.t('msg.copied') : 'Copied');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(
        () => toast(msg, 'success'),
        () => fallbackCopy(text, msg)
      );
    }
    return Promise.resolve(fallbackCopy(text, msg));
  }

  function fallbackCopy(text, msg) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      toast(msg, 'success');
    } catch (_) {
      toast(window.ShriI18n ? ShriI18n.t('msg.copyFail') : 'Copy failed', 'error');
    }
    ta.remove();
  }

  let modalBackdrop = null;
  function showModal({ title, bodyHtml, bodyNode, confirmText, cancelText, onConfirm, danger = false, hideCancel = false, wide = false }) {
    closeModal();
    const t = window.ShriI18n ? ShriI18n.t : (k) => k;
    modalBackdrop = document.createElement('div');
    modalBackdrop.className = 'modal-backdrop';
    modalBackdrop.innerHTML = `
      <div class="modal-dialog ${wide ? 'modal-wide' : ''}" role="dialog" aria-modal="true">
        <div class="modal-header">
          <h3 class="modal-title">${esc(title || '')}</h3>
          <button type="button" class="btn-icon modal-close" aria-label="${esc(t('common.close'))}">✕</button>
        </div>
        <div class="modal-body">${bodyHtml || ''}</div>
        <div class="modal-footer">
          ${hideCancel ? '' : `<button type="button" class="btn btn-secondary modal-cancel">${esc(cancelText || t('common.cancel'))}</button>`}
          ${onConfirm ? `<button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'} modal-confirm">${esc(confirmText || t('common.confirm'))}</button>` : ''}
        </div>
      </div>
    `;
    const body = modalBackdrop.querySelector('.modal-body');
    if (bodyNode) body.appendChild(bodyNode);

    modalBackdrop.querySelector('.modal-close').addEventListener('click', closeModal);
    const cancelBtn = modalBackdrop.querySelector('.modal-cancel');
    if (cancelBtn) cancelBtn.addEventListener('click', closeModal);
    modalBackdrop.addEventListener('click', (e) => {
      if (e.target === modalBackdrop) closeModal();
    });
    const confirmBtn = modalBackdrop.querySelector('.modal-confirm');
    if (confirmBtn && onConfirm) {
      confirmBtn.addEventListener('click', async () => {
        const res = await onConfirm(modalBackdrop);
        if (res !== false) closeModal();
      });
    }
    document.body.appendChild(modalBackdrop);
    const focusEl = modalBackdrop.querySelector('input, textarea, select, .modal-confirm');
    if (focusEl) setTimeout(() => focusEl.focus(), 40);
    return modalBackdrop;
  }

  function closeModal() {
    if (modalBackdrop) {
      modalBackdrop.remove();
      modalBackdrop = null;
    }
  }

  function promptDialog({ title, label, value = '', placeholder = '' }) {
    return new Promise((resolve) => {
      let resolved = false;
      const done = (v) => {
        if (!resolved) {
          resolved = true;
          resolve(v);
        }
      };
      const modal = showModal({
        title,
        bodyHtml: `
          <label class="field-label">${esc(label || '')}</label>
          <input type="text" class="input modal-prompt-input" value="${esc(value)}" placeholder="${esc(placeholder)}" />
        `,
        onConfirm: (m) => {
          done(m.querySelector('.modal-prompt-input').value.trim());
        },
      });
      modal.querySelector('.modal-close').addEventListener('click', () => done(null));
      const cancelBtn = modal.querySelector('.modal-cancel');
      if (cancelBtn) cancelBtn.addEventListener('click', () => done(null));
      const input = modal.querySelector('.modal-prompt-input');
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          done(input.value.trim());
          closeModal();
        }
      });
    });
  }

  function confirmDialog({ title, message, confirmText, danger = false }) {
    return new Promise((resolve) => {
      let resolved = false;
      const done = (v) => {
        if (!resolved) {
          resolved = true;
          resolve(v);
        }
      };
      const modal = showModal({
        title,
        bodyHtml: `<p class="modal-message">${esc(message)}</p>`,
        confirmText,
        danger,
        onConfirm: () => done(true),
      });
      modal.querySelector('.modal-close').addEventListener('click', () => done(false));
      const cancelBtn = modal.querySelector('.modal-cancel');
      if (cancelBtn) cancelBtn.addEventListener('click', () => done(false));
    });
  }

  function debounce(fn, wait = 250) {
    let timer;
    return function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), wait);
    };
  }

  function markdownToHtml(md) {
    const lines = String(md || '').replace(/\r\n/g, '\n').split('\n');
    const out = [];
    let inCode = false;
    let codeLang = '';
    let codeBuf = [];
    let listType = null;
    let inTable = false;
    let tableRows = [];

    const closeList = () => {
      if (listType) {
        out.push(`</${listType}>`);
        listType = null;
      }
    };
    const closeTable = () => {
      if (inTable && tableRows.length) {
        let html = '<div class="table-wrap"><table>';
        tableRows.forEach((row, idx) => {
          if (idx === 1 && row.every((c) => /^:?-+:?$/.test(c.trim()))) return;
          const tag = idx === 0 ? 'th' : 'td';
          if (idx === 0) html += '<thead>';
          if (idx === 2 || (idx === 1 && !tableRows[1].every((c) => /^:?-+:?$/.test(c.trim())))) {
            html += '<tbody>';
          }
          html += '<tr>' + row.map((c) => `<${tag}>${inlineMd(c.trim())}</${tag}>`).join('') + '</tr>';
          if (idx === 0) html += '</thead>';
        });
        html += '</tbody></table></div>';
        out.push(html);
      }
      inTable = false;
      tableRows = [];
    };

    function inlineMd(text) {
      let s = esc(text);
      s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
      s = s.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, src) => {
        const safe = /^(https?:|data:image\/|\.\/|#)/i.test(src.trim()) ? esc(src.trim()) : '';
        return safe ? `<img src="${safe}" alt="${alt}" style="max-width:100%;border-radius:6px;" />` : alt;
      });
      s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, href) => {
        const safe = /^(https?:|mailto:|#|\.\/)/i.test(href.trim()) ? esc(href.trim()) : '#';
        return `<a href="${safe}" target="_blank" rel="noopener noreferrer">${label}</a>`;
      });
      s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      s = s.replace(/__([^_]+)__/g, '<strong>$1</strong>');
      s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
      s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');
      return s;
    }

    lines.forEach((raw, lineIdx) => {
      if (raw.startsWith('```')) {
        closeList();
        closeTable();
        if (!inCode) {
          inCode = true;
          codeLang = raw.slice(3).trim();
          codeBuf = [];
        } else {
          out.push(`<pre><code class="lang-${esc(codeLang)}">${esc(codeBuf.join('\n'))}</code></pre>`);
          inCode = false;
        }
        return;
      }
      if (inCode) {
        codeBuf.push(raw);
        return;
      }
      if (/^\|(.+)\|\s*$/.test(raw.trim())) {
        closeList();
        inTable = true;
        tableRows.push(raw.trim().slice(1, -1).split('|'));
        return;
      } else if (inTable) {
        closeTable();
      }
      if (/^---+$/.test(raw.trim()) || /^\*\*\*+$/.test(raw.trim())) {
        closeList();
        out.push('<hr/>');
        return;
      }
      const hm = raw.match(/^(#{1,6})\s+(.*)$/);
      if (hm) {
        closeList();
        const lvl = hm[1].length;
        out.push(`<h${lvl}>${inlineMd(hm[2])}</h${lvl}>`);
        return;
      }
      const bq = raw.match(/^>\s?(.*)$/);
      if (bq) {
        closeList();
        out.push(`<blockquote>${inlineMd(bq[1])}</blockquote>`);
        return;
      }
      const task = raw.match(/^\s*[-*]\s+\[( |x|X)\]\s+(.*)$/);
      if (task) {
        if (listType !== 'ul') {
          closeList();
          out.push('<ul class="md-checklist">');
          listType = 'ul';
        }
        const checked = task[1].toLowerCase() === 'x';
        out.push(
          `<li class="md-task-item"><label><input type="checkbox" data-md-line="${lineIdx}" ${checked ? 'checked' : ''} /> <span class="${checked ? 'done' : ''}">${inlineMd(task[2])}</span></label></li>`
        );
        return;
      }
      const ul = raw.match(/^\s*[-*+]\s+(.*)$/);
      if (ul) {
        if (listType !== 'ul') {
          closeList();
          out.push('<ul>');
          listType = 'ul';
        }
        out.push(`<li>${inlineMd(ul[1])}</li>`);
        return;
      }
      const ol = raw.match(/^\s*\d+\.\s+(.*)$/);
      if (ol) {
        if (listType !== 'ol') {
          closeList();
          out.push('<ol>');
          listType = 'ol';
        }
        out.push(`<li>${inlineMd(ol[1])}</li>`);
        return;
      }
      closeList();
      if (raw.trim() === '') {
        out.push('');
      } else {
        out.push(`<p>${inlineMd(raw)}</p>`);
      }
    });
    if (inCode) {
      out.push(`<pre><code>${esc(codeBuf.join('\n'))}</code></pre>`);
    }
    closeList();
    closeTable();
    return out.join('\n');
  }

  function htmlToMarkdown(html) {
    const div = document.createElement('div');
    div.innerHTML = html || '';
    function walk(node) {
      if (node.nodeType === 3) return node.textContent;
      if (node.nodeType !== 1) return '';
      const tag = node.tagName.toLowerCase();
      const children = Array.from(node.childNodes).map(walk).join('');
      switch (tag) {
        case 'h1': return `\n# ${children.trim()}\n\n`;
        case 'h2': return `\n## ${children.trim()}\n\n`;
        case 'h3': return `\n### ${children.trim()}\n\n`;
        case 'h4': return `\n#### ${children.trim()}\n\n`;
        case 'h5': return `\n##### ${children.trim()}\n\n`;
        case 'h6': return `\n###### ${children.trim()}\n\n`;
        case 'p': return `${children.trim()}\n\n`;
        case 'br': return '\n';
        case 'strong':
        case 'b': return `**${children}**`;
        case 'em':
        case 'i': return `*${children}*`;
        case 'del':
        case 's': return `~~${children}~~`;
        case 'code': return node.parentElement && node.parentElement.tagName === 'PRE' ? children : `\`${children}\``;
        case 'pre': return `\n\`\`\`\n${node.textContent}\n\`\`\`\n\n`;
        case 'blockquote': return `> ${children.trim().replace(/\n/g, '\n> ')}\n\n`;
        case 'hr': return '\n---\n\n';
        case 'li': {
          const isOl = node.parentElement && node.parentElement.tagName === 'OL';
          if (isOl) {
            const idx = Array.from(node.parentElement.children).indexOf(node) + 1;
            return `${idx}. ${children.trim()}\n`;
          }
          return `- ${children.trim()}\n`;
        }
        case 'ul':
        case 'ol': return `${children}\n`;
        case 'a': return `[${children}](${node.getAttribute('href') || ''})`;
        case 'tr': {
          const cells = Array.from(node.children).map((c) => walk(c).trim());
          return `| ${cells.join(' | ')} |\n`;
        }
        case 'table': {
          const rows = Array.from(node.querySelectorAll('tr'));
          if (!rows.length) return '';
          const firstCols = rows[0].children.length || 1;
          const header = walk(rows[0]);
          const sep = `| ${Array(firstCols).fill('---').join(' | ')} |\n`;
          const rest = rows.slice(1).map(walk).join('');
          return `\n${header}${sep}${rest}\n`;
        }
        default: return children;
      }
    }
    return walk(div).replace(/\n{3,}/g, '\n\n').trim();
  }

  function sanitizeHtml(rawHtml) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawHtml || '', 'text/html');
    const forbidden = doc.querySelectorAll('script, iframe, object, embed, link, meta, form, base');
    forbidden.forEach((el) => el.remove());
    doc.querySelectorAll('*').forEach((el) => {
      Array.from(el.attributes).forEach((attr) => {
        const name = attr.name.toLowerCase();
        const val = attr.value.trim().toLowerCase();
        if (name.startsWith('on')) el.removeAttribute(attr.name);
        if ((name === 'href' || name === 'src') && val.startsWith('javascript:')) {
          el.removeAttribute(attr.name);
        }
      });
    });
    return doc.body.innerHTML;
  }

  function countTextStats(text) {
    const clean = String(text || '').trim();
    const chars = clean.length;
    const charsNoSpace = clean.replace(/\s+/g, '').length;
    // Word splitting that handles both Latin and Devanagari Unicode cleanly
    const words = clean ? clean.split(/[\s\u0964\u0965,;:!?()[\]{}"'“”‘’]+/).filter(Boolean).length : 0;
    const paragraphs = clean ? clean.split(/\n+/).filter((p) => p.trim().length > 0).length : 0;
    const minutes = Math.max(words ? 1 : 0, Math.ceil(words / 180));
    return { words, chars, charsNoSpace, paragraphs, minutes };
  }

  return {
    esc,
    uid,
    formatBytes,
    downloadBlob,
    downloadText,
    downloadBytes,
    readFileAsArrayBuffer,
    readFileAsText,
    readFileAsDataURL,
    getExt,
    baseName,
    safeFilename,
    toast,
    copyText,
    showModal,
    closeModal,
    promptDialog,
    confirmDialog,
    debounce,
    markdownToHtml,
    htmlToMarkdown,
    sanitizeHtml,
    countTextStats,
  };
})();
