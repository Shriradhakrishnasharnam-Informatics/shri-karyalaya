/*
 * Shriradhakrishnasharnam Informatics — Shri Software Ecosystem
 * Copyright (C) 2026 B. R. Shriradhakrishnasharnam / Shriradhakrishnasharnam Informatics
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * See LICENSE for full AGPLv3 terms and NOTICE for trademark & commercial licensing.
 */

window.ShriDocStudio = (function () {
  'use strict';

  const t = (k) => ShriI18n.t(k);
  let containerEl = null;
  let currentId = null;
  let docName = 'Untitled Document';
  let pageView = true;
  let findVisible = false;
  let editorHtml = '<h1>श्री कार्यालय — Document Studio</h1><p>Start typing in Hindi (हिन्दी), English, or Classical Sanskrit (संस्कृतम्). Everything is stored 100% locally in your browser.</p>';

  const TEMPLATES = {
    academic: () => `
      <h1 style="text-align:center;">Research Paper Title / शोध-पत्र शीर्षक</h1>
      <p style="text-align:center;"><strong>Author Name</strong> · Institution / संस्थान · ${ShriI18n.formatDate(new Date())}</p>
      <hr/>
      <h2>1. Abstract / सारांश</h2>
      <p>Summarize the research problem, methodology, key results, and conclusions concisely.</p>
      <h2>2. Introduction / प्रस्तावना</h2>
      <p>Provide historical and scholarly background with appropriate references.</p>
      <h2>3. Methodology &amp; Analysis / अध्ययन-पद्धति</h2>
      <table><thead><tr><th>Parameter</th><th>Observation</th><th>Notes</th></tr></thead><tbody><tr><td>Sample A</td><td>—</td><td>—</td></tr><tr><td>Sample B</td><td>—</td><td>—</td></tr></tbody></table>
      <h2>4. Conclusion / निष्कर्ष</h2>
      <p>Present the principal findings and future directions.</p>
    `,
    letter: () => `
      <p><strong>To / प्रति,</strong><br/>The Principal / Officer Name<br/>Institution / Office Address</p>
      <p><strong>Date / दिनांक:</strong> ${ShriI18n.formatDate(new Date())}</p>
      <p><strong>Subject / विषय:</strong> Application regarding ________________________</p>
      <p>Respected Sir/Madam / महोदय,</p>
      <p>With due respect, I wish to bring to your kind notice that ...</p>
      <p>I therefore kindly request you to grant approval for the above.</p>
      <p>Yours faithfully / भवदीय,<br/><strong>Your Name</strong><br/>Contact / संपर्क</p>
    `,
    minutes: () => `
      <h1>Meeting Minutes / बैठक कार्यवृत्त</h1>
      <p><strong>Date / दिनांक:</strong> ${ShriI18n.formatDate(new Date())} · <strong>Venue / स्थान:</strong> ____________</p>
      <h2>Agenda / कार्यसूची</h2>
      <ol><li>Opening remarks and confirmation of previous minutes</li><li>Project progress review</li><li>Action items &amp; deadlines</li></ol>
      <h2>Decisions &amp; Action Items / निर्णय एवं कार्य</h2>
      <table><thead><tr><th>Task</th><th>Responsible</th><th>Due Date</th></tr></thead><tbody><tr><td>Prepare quarterly report</td><td>—</td><td>—</td></tr></tbody></table>
    `,
    resume: () => `
      <h1>Full Name / पूरा नाम</h1>
      <p>City, India · email@example.com · +91-00000-00000</p>
      <hr/>
      <h2>Professional Summary / परिचय</h2>
      <p>Dedicated educator / engineer / administrator focused on open-source, accessible productivity.</p>
      <h2>Education / शिक्षा</h2>
      <ul><li><strong>Degree</strong> — University Name (Year)</li></ul>
      <h2>Experience &amp; Skills / अनुभव एवं कौशल</h2>
      <ul><li>Key achievement or technical skill</li></ul>
    `,
  };

  function render() {
    if (!containerEl) containerEl = document.getElementById('view-doc');
    if (!containerEl) return;

    containerEl.innerHTML = `
      <div class="module-header">
        <div class="row" style="flex:1;min-width:220px;">
          <h1>${ShriUI.esc(t('doc.title'))}</h1>
          <input type="text" id="doc-name-input" class="input input-inline" value="${ShriUI.esc(docName)}" style="max-width:260px;font-weight:700;" />
        </div>
        <div class="module-actions">
          <button type="button" class="btn btn-sm" id="doc-new-btn">${ShriUI.esc(t('common.new'))}</button>
          <button type="button" class="btn btn-primary btn-sm" id="doc-save-btn">${ShriUI.esc(t('common.save'))}</button>
          <button type="button" class="btn btn-sm" id="doc-open-btn">${ShriUI.esc(t('doc.importFile'))}</button>
          <input type="file" id="doc-file-input" accept=".docx,.odt,.html,.htm,.md,.txt" style="display:none" />
          <select id="doc-export-sel" class="select select-inline" aria-label="Export">
            <option value="">${ShriUI.esc(t('common.export'))}...</option>
            <option value="docx">.docx (Word OOXML)</option>
            <option value="odt">.odt (LibreOffice ODF)</option>
            <option value="html">.html (Web Page)</option>
            <option value="md">.md (Markdown)</option>
            <option value="txt">.txt (Plain Text)</option>
            <option value="pdf">${ShriUI.esc(t('doc.exportPdf'))}</option>
          </select>
        </div>
      </div>

      <div class="toolbar">
        <select id="doc-block-sel" class="select select-inline" style="padding:0.25rem 0.4rem;font-size:0.82rem;">
          <option value="P">${ShriUI.esc(t('doc.heading'))}</option>
          <option value="H1">H1</option>
          <option value="H2">H2</option>
          <option value="H3">H3</option>
          <option value="H4">H4</option>
          <option value="BLOCKQUOTE">Quote</option>
        </select>
        <div class="tool-sep"></div>
        <button type="button" class="tool-btn" data-cmd="bold" title="Bold"><strong>B</strong></button>
        <button type="button" class="tool-btn" data-cmd="italic" title="Italic"><em>I</em></button>
        <button type="button" class="tool-btn" data-cmd="underline" title="Underline"><u>U</u></button>
        <button type="button" class="tool-btn" data-cmd="strikeThrough" title="Strike"><s>S</s></button>
        <div class="tool-sep"></div>
        <button type="button" class="tool-btn" data-cmd="justifyLeft" title="Left">≡</button>
        <button type="button" class="tool-btn" data-cmd="justifyCenter" title="Center">≣</button>
        <button type="button" class="tool-btn" data-cmd="justifyRight" title="Right">⇥</button>
        <button type="button" class="tool-btn" data-cmd="justifyFull" title="Justify">▤</button>
        <div class="tool-sep"></div>
        <button type="button" class="tool-btn" data-cmd="insertUnorderedList" title="Bullets">•≡</button>
        <button type="button" class="tool-btn" data-cmd="insertOrderedList" title="Numbers">1≡</button>
        <button type="button" class="tool-btn" data-cmd="insertHorizontalRule" title="Rule">—</button>
        <button type="button" class="tool-btn" id="doc-insert-table">${ShriUI.esc(t('doc.insertTable'))}</button>
        <button type="button" class="tool-btn" id="doc-insert-img">${ShriUI.esc(t('doc.insertImage'))}</button>
        <input type="file" id="doc-img-input" accept="image/*" style="display:none" />
        <div class="tool-sep"></div>
        <button type="button" class="tool-btn" data-cmd="undo" title="Undo">↶</button>
        <button type="button" class="tool-btn" data-cmd="redo" title="Redo">↷</button>
        <button type="button" class="tool-btn ${findVisible ? 'active' : ''}" id="doc-find-toggle">${ShriUI.esc(t('doc.findReplace'))}</button>
        <button type="button" class="tool-btn ${pageView ? 'active' : ''}" id="doc-a4-toggle">${ShriUI.esc(t('doc.pageView'))}</button>
        <select id="doc-tpl-sel" class="select select-inline" style="padding:0.25rem 0.4rem;font-size:0.82rem;">
          <option value="">${ShriUI.esc(t('doc.templates'))}...</option>
          <option value="academic">${ShriUI.esc(t('doc.tplAcademic'))}</option>
          <option value="letter">${ShriUI.esc(t('doc.tplLetter'))}</option>
          <option value="minutes">${ShriUI.esc(t('doc.tplMinutes'))}</option>
          <option value="resume">${ShriUI.esc(t('doc.tplResume'))}</option>
        </select>
      </div>

      ${findVisible ? `
        <div class="find-bar">
          <input type="text" id="doc-find-input" class="input input-inline" placeholder="${ShriUI.esc(t('doc.findPlaceholder'))}" />
          <input type="text" id="doc-replace-input" class="input input-inline" placeholder="${ShriUI.esc(t('doc.replacePlaceholder'))}" />
          <button type="button" class="btn btn-sm btn-primary" id="doc-replace-all">${ShriUI.esc(t('doc.replaceAll'))}</button>
        </div>
      ` : ''}

      <div class="doc-canvas-wrap">
        <div id="doc-editor" class="doc-editor ${pageView ? 'a4-page' : ''}" contenteditable="true" spellcheck="true">${editorHtml}</div>
      </div>

      <div class="status-bar">
        <div id="doc-stats"></div>
        <span class="muted">IndexedDB · Offline A4 Ready</span>
      </div>
    `;

    bindEvents();
    updateStats();
  }

  function updateStats() {
    const ed = document.getElementById('doc-editor');
    const stEl = document.getElementById('doc-stats');
    if (!ed || !stEl) return;
    const st = ShriUI.countTextStats(ed.innerText || '');
    stEl.textContent = `${st.words} ${t('common.words')} · ${st.chars} ${t('common.chars')} · ${st.paragraphs} ${t('common.paragraphs')} · ~${st.minutes} ${t('common.minRead')}`;
  }

  function bindEvents() {
    const editor = document.getElementById('doc-editor');
    const nameInput = document.getElementById('doc-name-input');

    nameInput.addEventListener('input', () => { docName = nameInput.value; });
    editor.addEventListener('input', () => {
      editorHtml = editor.innerHTML;
      updateStats();
    });

    containerEl.querySelectorAll('[data-cmd]').forEach((btn) => {
      btn.addEventListener('click', () => {
        editor.focus();
        document.execCommand(btn.getAttribute('data-cmd'), false, null);
        editorHtml = editor.innerHTML;
        updateStats();
      });
    });

    document.getElementById('doc-block-sel').addEventListener('change', (e) => {
      editor.focus();
      document.execCommand('formatBlock', false, e.target.value);
      editorHtml = editor.innerHTML;
    });

    document.getElementById('doc-insert-table').addEventListener('click', () => {
      editor.focus();
      const tbl = '<table><thead><tr><th>Header 1</th><th>Header 2</th><th>Header 3</th></tr></thead><tbody><tr><td>Data 1</td><td>Data 2</td><td>Data 3</td></tr><tr><td>Data 4</td><td>Data 5</td><td>Data 6</td></tr></tbody></table><p></p>';
      document.execCommand('insertHTML', false, tbl);
      editorHtml = editor.innerHTML;
    });

    const imgInput = document.getElementById('doc-img-input');
    document.getElementById('doc-insert-img').addEventListener('click', () => imgInput.click());
    imgInput.addEventListener('change', async () => {
      const f = imgInput.files[0];
      if (!f) return;
      const dataUrl = await ShriUI.readFileAsDataURL(f);
      editor.focus();
      document.execCommand('insertHTML', false, `<img src="${dataUrl}" alt="${ShriUI.esc(f.name)}" />`);
      editorHtml = editor.innerHTML;
      imgInput.value = '';
    });

    document.getElementById('doc-find-toggle').addEventListener('click', () => {
      editorHtml = editor.innerHTML;
      findVisible = !findVisible;
      render();
    });
    const repBtn = document.getElementById('doc-replace-all');
    if (repBtn) {
      repBtn.addEventListener('click', () => {
        const find = document.getElementById('doc-find-input').value;
        const rep = document.getElementById('doc-replace-input').value;
        if (!find) return;
        const escaped = find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(escaped, 'g');
        const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
        let count = 0;
        let node;
        while ((node = walker.nextNode())) {
          const matches = node.nodeValue.match(re);
          if (matches) {
            count += matches.length;
            node.nodeValue = node.nodeValue.replace(re, rep);
          }
        }
        editorHtml = editor.innerHTML;
        updateStats();
        ShriUI.toast(`${count} replaced`, 'info');
      });
    }

    document.getElementById('doc-a4-toggle').addEventListener('click', () => {
      pageView = !pageView;
      editor.classList.toggle('a4-page', pageView);
      document.getElementById('doc-a4-toggle').classList.toggle('active', pageView);
    });

    document.getElementById('doc-tpl-sel').addEventListener('change', (e) => {
      const key = e.target.value;
      if (key && TEMPLATES[key]) {
        editorHtml = TEMPLATES[key]();
        editor.innerHTML = editorHtml;
        updateStats();
      }
      e.target.value = '';
    });

    document.getElementById('doc-new-btn').addEventListener('click', newDoc);
    document.getElementById('doc-save-btn').addEventListener('click', saveDoc);

    const fileInput = document.getElementById('doc-file-input');
    document.getElementById('doc-open-btn').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', () => {
      if (fileInput.files[0]) openFile(fileInput.files[0]);
      fileInput.value = '';
    });

    document.getElementById('doc-export-sel').addEventListener('change', async (e) => {
      const fmt = e.target.value;
      e.target.value = '';
      if (!fmt) return;
      editorHtml = editor.innerHTML;
      const fname = ShriUI.safeFilename(docName, 'document');
      try {
        if (fmt === 'docx') {
          const blob = await ShriOOXML.exportDocx(editorHtml, docName);
          ShriUI.downloadBlob(blob, `${fname}.docx`);
        } else if (fmt === 'odt') {
          const blob = await ShriOOXML.exportOdt(editorHtml, docName);
          ShriUI.downloadBlob(blob, `${fname}.odt`);
        } else if (fmt === 'html') {
          const full = `<!DOCTYPE html><html lang="${ShriI18n.getLang()}"><head><meta charset="UTF-8"><title>${ShriUI.esc(docName)}</title><style>body{font-family:'Noto Serif Devanagari',serif;max-width:800px;margin:2rem auto;padding:0 1rem;line-height:1.8;}table{border-collapse:collapse;width:100%;}th,td{border:1px solid #999;padding:6px 10px;}blockquote{border-left:4px solid #D84315;padding-left:1rem;color:#555;}</style></head><body>${editorHtml}</body></html>`;
          ShriUI.downloadText(full, `${fname}.html`, 'text/html;charset=utf-8');
        } else if (fmt === 'md') {
          ShriUI.downloadText(ShriUI.htmlToMarkdown(editorHtml), `${fname}.md`, 'text/markdown;charset=utf-8');
        } else if (fmt === 'txt') {
          ShriUI.downloadText(editor.innerText || '', `${fname}.txt`);
        } else if (fmt === 'pdf') {
          containerEl.classList.add('print-target');
          window.print();
          setTimeout(() => containerEl.classList.remove('print-target'), 500);
          return;
        }
        ShriUI.toast(t('msg.exported'), 'success');
      } catch (err) {
        ShriUI.toast(err.message, 'error');
      }
    });
  }

  function newDoc() {
    currentId = null;
    docName = t('common.untitled') + ' Doc';
    editorHtml = '<p></p>';
    render();
    const ed = document.getElementById('doc-editor');
    if (ed) ed.focus();
  }

  async function saveDoc() {
    const ed = document.getElementById('doc-editor');
    if (ed) editorHtml = ed.innerHTML;
    const saved = await ShriDB.saveFile({
      id: currentId || undefined,
      name: docName.trim() || t('common.untitled'),
      type: 'doc',
      content: editorHtml,
      size: new TextEncoder().encode(editorHtml).length,
    });
    currentId = saved.id;
    ShriUI.toast(t('msg.saved'), 'success');
  }

  function loadRecord(record) {
    currentId = record.id;
    docName = record.name;
    editorHtml = ShriUI.sanitizeHtml(record.content || '');
    render();
  }

  async function openFile(file) {
    const ext = ShriUI.getExt(file.name);
    try {
      let html = '';
      if (ext === 'docx') html = await ShriOOXML.importDocx(await ShriUI.readFileAsArrayBuffer(file));
      else if (ext === 'odt') html = await ShriOOXML.importOdt(await ShriUI.readFileAsArrayBuffer(file));
      else if (ext === 'html' || ext === 'htm') html = ShriUI.sanitizeHtml(await ShriUI.readFileAsText(file));
      else if (ext === 'md' || ext === 'markdown') html = ShriUI.markdownToHtml(await ShriUI.readFileAsText(file));
      else html = (await ShriUI.readFileAsText(file)).split('\n').map((l) => `<p>${ShriUI.esc(l)}</p>`).join('');
      currentId = null;
      docName = ShriUI.baseName(file.name);
      editorHtml = html || '<p></p>';
      render();
      ShriUI.toast(`${t('msg.imported')}: ${file.name}`, 'success');
    } catch (err) {
      ShriUI.toast(`${t('msg.invalidFile')}: ${err.message}`, 'error');
    }
  }

  return { render, newDoc, saveDoc, loadRecord, openFile };
})();
