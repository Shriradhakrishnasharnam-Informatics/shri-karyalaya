/*
 * Shriradhakrishnasharnam Informatics — Shri Software Ecosystem
 * Copyright (C) 2026 B. R. Shriradhakrishnasharnam / Shriradhakrishnasharnam Informatics
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * See LICENSE for full AGPLv3 terms and NOTICE for trademark & commercial licensing.
 */

window.ShriDB = (function () {
  'use strict';

  const DB_NAME = 'SRK_Karyalaya_DB';
  const DB_VERSION = 1;
  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('files')) {
          const store = db.createObjectStore('files', { keyPath: 'id' });
          store.createIndex('type', 'type', { unique: false });
          store.createIndex('folder', 'folder', { unique: false });
          store.createIndex('updatedAt', 'updatedAt', { unique: false });
        }
        if (!db.objectStoreNames.contains('folders')) {
          db.createObjectStore('folders', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('bookmarks')) {
          db.createObjectStore('bookmarks', { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  async function tx(storeName, mode, fn) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const t = db.transaction(storeName, mode);
      const store = t.objectStore(storeName);
      let req;
      try {
        req = fn(store);
      } catch (err) {
        reject(err);
        return;
      }
      t.oncomplete = () => resolve(req && 'result' in req ? req.result : undefined);
      t.onerror = () => reject(t.error || (req && req.error));
      t.onabort = () => reject(t.error || new Error('Transaction aborted'));
    });
  }

  async function listFiles(type = null) {
    const all = await tx('files', 'readonly', (s) => s.getAll());
    const rows = Array.isArray(all) ? all : [];
    const filtered = type ? rows.filter((f) => f.type === type) : rows;
    return filtered.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }

  async function getFile(id) {
    return tx('files', 'readonly', (s) => s.get(id));
  }

  async function saveFile(file) {
    const now = Date.now();
    const record = {
      id: file.id || ShriUI.uid('f'),
      name: file.name || 'Untitled',
      type: file.type || 'doc', // doc | sheet | slide | note | json | epub | pdf | image
      folder: file.folder || 'general',
      tags: Array.isArray(file.tags) ? file.tags : [],
      content: file.content != null ? file.content : '',
      size: file.size != null ? file.size : JSON.stringify(file.content || '').length,
      mime: file.mime || '',
      createdAt: file.createdAt || now,
      updatedAt: now,
    };
    await tx('files', 'readwrite', (s) => s.put(record));
    return record;
  }

  async function deleteFile(id) {
    return tx('files', 'readwrite', (s) => s.delete(id));
  }

  async function duplicateFile(id) {
    const src = await getFile(id);
    if (!src) return null;
    return saveFile({
      ...src,
      id: ShriUI.uid('f'),
      name: `${src.name} (Copy)`,
      createdAt: Date.now(),
    });
  }

  async function renameFile(id, newName) {
    const src = await getFile(id);
    if (!src) return null;
    src.name = newName;
    src.updatedAt = Date.now();
    await tx('files', 'readwrite', (s) => s.put(src));
    return src;
  }

  async function listFolders() {
    const list = await tx('folders', 'readonly', (s) => s.getAll());
    return Array.isArray(list) ? list : [];
  }

  async function saveFolder(name) {
    const folder = { id: ShriUI.uid('dir'), name: name.trim(), createdAt: Date.now() };
    await tx('folders', 'readwrite', (s) => s.put(folder));
    return folder;
  }

  async function deleteFolder(id) {
    return tx('folders', 'readwrite', (s) => s.delete(id));
  }

  async function setBookmark(key, data) {
    return tx('bookmarks', 'readwrite', (s) => s.put({ key, ...data, updatedAt: Date.now() }));
  }

  async function getBookmark(key) {
    return tx('bookmarks', 'readonly', (s) => s.get(key));
  }

  async function setMeta(key, value) {
    return tx('meta', 'readwrite', (s) => s.put({ key, value }));
  }

  async function getMeta(key) {
    const row = await tx('meta', 'readonly', (s) => s.get(key));
    return row ? row.value : undefined;
  }

  async function exportWorkspace() {
    const [files, folders, bookmarks, meta] = await Promise.all([
      tx('files', 'readonly', (s) => s.getAll()),
      tx('folders', 'readonly', (s) => s.getAll()),
      tx('bookmarks', 'readonly', (s) => s.getAll()),
      tx('meta', 'readonly', (s) => s.getAll()),
    ]);
    return {
      app: 'Shri Karyalaya',
      dbName: DB_NAME,
      schemaVersion: DB_VERSION,
      exportedAt: new Date().toISOString(),
      preferences: {
        lang: localStorage.getItem('srk_lang') || 'hi',
        theme: localStorage.getItem('srk_theme') || 'light',
      },
      files: files || [],
      folders: folders || [],
      bookmarks: bookmarks || [],
      meta: meta || [],
    };
  }

  async function importWorkspace(archive, merge = true) {
    if (!archive || !Array.isArray(archive.files)) {
      throw new Error('Invalid Shri Karyalaya workspace JSON archive');
    }
    if (!merge) {
      await Promise.all([
        tx('files', 'readwrite', (s) => s.clear()),
        tx('folders', 'readwrite', (s) => s.clear()),
        tx('bookmarks', 'readwrite', (s) => s.clear()),
      ]);
    }
    const db = await open();
    const t = db.transaction(['files', 'folders', 'bookmarks', 'meta'], 'readwrite');
    archive.files.forEach((f) => {
      if (f && f.id) t.objectStore('files').put(f);
    });
    (archive.folders || []).forEach((d) => {
      if (d && d.id) t.objectStore('folders').put(d);
    });
    (archive.bookmarks || []).forEach((b) => {
      if (b && b.key) t.objectStore('bookmarks').put(b);
    });
    (archive.meta || []).forEach((m) => {
      if (m && m.key) t.objectStore('meta').put(m);
    });
    return new Promise((resolve, reject) => {
      t.oncomplete = () => resolve({ count: archive.files.length });
      t.onerror = () => reject(t.error);
    });
  }

  async function getStorageStats() {
    const files = await listFiles();
    const totalBytes = files.reduce((sum, f) => sum + (Number(f.size) || 0), 0);
    return { count: files.length, totalBytes };
  }

  return {
    DB_NAME,
    open,
    listFiles,
    getFile,
    saveFile,
    deleteFile,
    duplicateFile,
    renameFile,
    listFolders,
    saveFolder,
    deleteFolder,
    setBookmark,
    getBookmark,
    setMeta,
    getMeta,
    exportWorkspace,
    importWorkspace,
    getStorageStats,
  };
})();
