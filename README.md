<!-- Header Banner -->
<div align="center">
  <img src="https://capsule-render.vercel.app/api?type=waving&color=0:B45309,50:D84315,100:880E4F&height=180&section=header&text=Shri%20Karyalaya&fontSize=38&fontColor=FFFFFF&fontAlignY=38&desc=Offline-First%20Open-Source%20Office%20Suite%20%7C%20%E0%A4%B6%E0%A5%8D%E0%A4%B0%E0%A5%80%20%E0%A4%95%E0%A4%BE%E0%A4%B0%E0%A5%8D%E0%A4%AF%E0%A4%BE%E0%A4%B2%E0%A4%AF%E0%A4%83&descAlignY=64&descSize=16&animation=fadeIn" width="100%" alt="Shri Karyalaya Banner" />
</div>

<br/>

<div align="center">
  <a href="https://shriradhakrishnasharnam-informatics.github.io/shri-karyalaya/">
    <img src="https://img.shields.io/badge/Live_Application-GitHub_Pages-B45309?style=for-the-badge" alt="Live Application" />
  </a>
  <a href="./LICENSE">
    <img src="https://img.shields.io/badge/License-GNU_AGPLv3-D84315?style=for-the-badge" alt="GNU AGPLv3 License" />
  </a>
  <a href="#architecture-and-privacy">
    <img src="https://img.shields.io/badge/Architecture-Offline--First_PWA-0F766E?style=for-the-badge" alt="Offline-First PWA" />
  </a>
  <a href="#trilingual-interface">
    <img src="https://img.shields.io/badge/UI-Hindi_%7C_English_%7C_Sanskrit-374151?style=for-the-badge" alt="Trilingual UI" />
  </a>
</div>

<br/>

---

## Executive Overview

**Shri Karyalaya** (**श्री कार्यालय | श्री कार्यालयः**) is an open-source, ad-free, 100% offline-first Progressive Web App (PWA) engineered as an all-in-one office suite, universal file reader, media player, archive manager, and document utility workstation for Smartphone, Tablet, Chromebook, Googlebook, Laptop, Desktop & Cloud.

Built for academic, administrative, and everyday productivity across India, every single operation — parsing, editing, calculating, converting, playing media, and encrypting files — runs directly in your browser with zero cloud uploads, zero telemetry, zero ads, and zero login walls.

* **Live Application:** [https://shriradhakrishnasharnam-informatics.github.io/shri-karyalaya/](https://shriradhakrishnasharnam-informatics.github.io/shri-karyalaya/)
* **Source Code (GNU AGPLv3):** [https://github.com/Shriradhakrishnasharnam-Informatics/shri-karyalaya](https://github.com/Shriradhakrishnasharnam-Informatics/shri-karyalaya)

---

## Complete Workstation Modules (10 Modules)

| # | Module | Primary Capabilities | Supported Formats |
| :-: | :--- | :--- | :--- |
| **0** | **Workspace Hub & Launcher** | Universal "Open Any File" auto-router, IndexedDB file manager, folders/tags, recent files, rename/duplicate/delete, and 1-tap Export/Import Workspace JSON archive | All supported formats, `.json` archive |
| **1** | **Document Studio** | Rich-text editor (H1–H4, formatting, alignment, lists, tables, blockquotes, images, Find/Replace, Undo/Redo), A4 Page View, starter templates, live word/char/paragraph/reading-time counter (Latin & Devanagari) | `.docx`, `.odt`, `.html`, `.md`, `.txt`, `.pdf` (A4 print/export) |
| **2** | **Spreadsheet Workspace** | Multi-sheet calculation grid, freeze header row, formatting & Indian `₹` currency, formula engine (`SUM`, `AVERAGE`, `MIN`, `MAX`, `COUNT`, `IF`, ranges & arithmetic), sorting, filtering | `.xlsx`, `.csv`, `.tsv`, `.json` |
| **3** | **Presentation Studio** | Visual slide deck builder, thumbnail rail, reorder/duplicate/delete, 5 layouts, 3 themes (Saffron Classic, Academic Slate, High-Contrast Dark), speaker notes, full-screen presentation with keyboard/touch navigation | `.pptx`, `.pdf` (handout) |
| **4** | **Notes, Markdown & JSON Studio** | Split-screen Markdown editor + live preview with interactive checklists & tags; JSON/XML/Code workbench with Validate, Pretty-Print, Minify, collapsible Tree Viewer, and JSON ↔ CSV converter | `.md`, `.txt`, `.json`, `.xml`, `.csv` |
| **5** | **Universal Reader** | Offline `.epub` reader (TOC drawer, font-size/line-height sliders, Light/Sepia/Dark/Grayscale themes, IndexedDB bookmarking), `.pdf` viewer with zoom & full-screen mode, image lightbox with rotate/zoom | `.epub`, `.pdf`, `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`, `.svg` |
| **6** | **Offline Media Player** | Local audio/video player with playlist queue, `0.5x–2.5x` speed, A–B repeat loop, ±10s skip, `.vtt` / automatic `.srt` → `.vtt` subtitles, Picture-in-Picture, Media Session lock-screen controls, and MKV codec guidance | `.mp3`, `.wav`, `.ogg`, `.m4a`, `.mp4`, `.webm`, `.mkv` |
| **7** | **ZIP Archive & Format Converter** | Client-side ZIP inspector, in-app preview, individual/batch extraction, multi-file ZIP creator with compression options, and 1-tap offline Format Converter Hub (DOCX/ODT/MD/HTML/TXT/XLSX/CSV/JSON/Images→PDF/Files→ZIP) | `.zip`, `.docx`, `.odt`, `.xlsx`, `.md`, `.html`, `.txt`, `.csv`, `.json`, images, `.pdf` |
| **8** | **Shri Lipi-Setu & PDF Toolkit** | Bidirectional Devanagari Unicode ↔ Kruti Dev 010 & Unicode ↔ Chanakya converter, invisible-char/danda text cleaner; local PDF Merge, Split/Extract pages, Rotate pages, and Images-to-PDF builder | Unicode, Kruti Dev 010, Chanakya, `.pdf`, images |
| **9** | **Smart Office Utilities** | Scientific calculator with history tape, Indian GST calculator (`5%/12%/18%/28%`), Unit converter, Date/Age difference, side-by-side Text Diff comparator, offline QR Code generator (SVG/PNG), and AES-256-GCM `.shrienc` file encryptor/decryptor | Plain text, `.md`, `.json`, `.svg`, `.png`, `.shrienc` |

---

## Trilingual Interface

Every visible label, menu item, toolbar tooltip, tab, dialog, status message, empty state, date, and weekday switches instantaneously via the top-bar language switcher and persists in `localStorage`:

| Language | Localized Application Name |
| :--- | :--- |
| **हिन्दी (Hindi)** | श्री कार्यालय |
| **English** | Shri Karyalaya |
| **संस्कृतम् (Classical Sanskrit)** | श्री कार्यालयः |

---

## Architecture and Privacy

* **100% Client-Side Execution:** All ZIP packaging (`ShriZip`), OOXML/ODF/EPUB parsing & export, spreadsheet formulas, PDF processing (`ShriPdf`), QR generation (`ShriQR`), script conversion, media playback, and AES-256-GCM encryption execute locally in your browser with zero external backend dependencies.
* **Local Persistence:** Documents, sheets, decks, notes, EPUB reading positions, recent files, and folders are stored locally in **IndexedDB (`SRK_Karyalaya_DB`)** and preferences in `localStorage`.
* **Complete Data Ownership:** Single-tap **Export Workspace JSON** and **Import Workspace JSON** provide full offline backup and device migration.
* **Installable Offline PWA:** Uses relative paths (`./`), `manifest.json`, and a versioned Service Worker (`sw.js`) for reliable subpath hosting and offline execution on GitHub Pages.
* **Zero Telemetry:** Zero ads, zero analytics trackers, zero cloud uploads, and zero login walls.

---

## Typography and Accessibility

* **Devanagari Precision:** Configured with `Noto Serif Devanagari` and `Noto Sans Devanagari` with generous line-height so Hindi and Classical Sanskrit matras and conjuncts never clip.
* **Adaptive Display Modes:** Supports **Light Mode**, **Dark Mode**, and strict high-contrast styling legible in **Grayscale** mode.
* **Responsive Design:** Ergonomic layouts across Smartphone, Tablet, Chromebook, Googlebook, Laptop, Desktop & Cloud.

---

## Local Deployment

Shri Karyalaya is a pure static PWA requiring no backend server or build pipeline.

```bash
git clone https://github.com/Shriradhakrishnasharnam-Informatics/shri-karyalaya.git
cd shri-karyalaya
python3 -m http.server 8000
```

Then open `http://localhost:8000` in your browser.

---

## Licensing, Legal & Contributing

* **License:** [`LICENSE`](./LICENSE) — **GNU Affero General Public License, Version 3.0 (GNU AGPLv3)** (or later)
* **Trademark, Dual-Licensing & Legal Notice:** [`NOTICE.md`](./NOTICE.md) (and [`NOTICE`](./NOTICE))
* **Contributor License Agreement:** [`CLA.md`](https://github.com/Shriradhakrishnasharnam-Informatics/.github)

---

<div align="center">
  <p>
    <strong>A Shriradhakrishnasharnam Informatics Initiative</strong><br/>
    श्रीराधाकृष्णशरणम् इन्फॉर्मेटिक्स का एक उपक्रम<br/>
    श्रीराधाकृष्णशरणम् इन्फॉर्मेटिक्स इत्यस्य उपक्रमः
  </p>
  <p>
    <a href="https://github.com/Shriradhakrishnasharnam-Informatics/shri-karyalaya">Source Code (GNU AGPLv3)</a> ·
    <a href="https://shriradhakrishnasharnam-informatics.github.io/">Official Portal</a>
  </p>
</div>
