<!-- Header Banner -->
<div align="center">
  <img src="https://capsule-render.vercel.app/api?type=waving&color=0:B45309,50:D97706,100:1E1B4B&height=180&section=header&text=Shri%20Karyalaya&fontSize=38&fontColor=FFFFFF&fontAlignY=38&desc=Offline-First%20Open-Source%20Office%20Suite%20%7C%20%E0%A4%B6%E0%A5%8D%E0%A4%B0%E0%A5%80%20%E0%A4%95%E0%A4%BE%E0%A4%B0%E0%A5%8D%E0%A4%AF%E0%A4%BE%E0%A4%B2%E0%A4%AF%E0%A4%83&descAlignY=64&descSize=16&animation=fadeIn" width="100%" alt="Shri Karyalaya Banner" />
</div>

<br/>

<div align="center">
  <a href="https://shriradhakrishnasharnam-informatics.github.io/shri-karyalaya/">
    <img src="https://img.shields.io/badge/Live_Application-GitHub_Pages-B45309?style=for-the-badge" alt="Live Application" />
  </a>
  <a href="./LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-1E1B4B?style=for-the-badge" alt="MIT License" />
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

**Shri Karyalaya** (**श्री कार्यालय | श्री कार्यालयः**) is a lightweight, ad-free, offline-first Progressive Web App (PWA) engineered to serve as a complete browser-based office suite for smartphones, tablets, and desktop systems. Designed for academic, administrative, and everyday productivity across India, it delivers client-side document authoring, spreadsheets, presentations, structured notes, and Devanagari script utilities without cloud subscriptions, telemetry, or mandatory account registration.

* **Live Application:** [https://shriradhakrishnasharnam-informatics.github.io/shri-karyalaya/](https://shriradhakrishnasharnam-informatics.github.io/shri-karyalaya/)
* **Source Repository:** [https://github.com/Shriradhakrishnasharnam-Informatics/shri-karyalaya](https://github.com/Shriradhakrishnasharnam-Informatics/shri-karyalaya)

---

## Core Modules

| Module | Primary Capabilities | Supported Formats |
| :--- | :--- | :--- |
| **Document Editor** | Rich-text authoring, academic formatting, Unicode Devanagari typography, print-ready layout | `.docx`, `.html`, `.pdf` |
| **Spreadsheet Workspace** | Multi-sheet calculation grid, standard formulas, sorting, filtering, and tabular data entry | `.xlsx`, `.csv` |
| **Presentation Studio** | Structured slide decks, clean typography presets, and full-screen presentation mode | `.pptx`, `.pdf` |
| **Structured Notes** | Fast Markdown editor, checklists, tag organization, and instant client-side search | `.md`, `.txt` |
| **Shri Lipi-Setu** | Offline Devanagari Unicode to Kruti Dev / Chanakya conversion and local PDF utilities | Unicode, Legacy Fonts, `.pdf` |

---

## Trilingual Interface

Every menu item, toolbar control, modal dialog, status message, and date format switches instantaneously via the top-bar language selector and persists locally:

| Language | Localized Application Name |
| :--- | :--- |
| **Hindi (हिन्दी)** | श्री कार्यालय |
| **English** | Shri Karyalaya |
| **Classical Sanskrit (संस्कृतम्)** | श्री कार्यालयः |

---

## Architecture and Privacy

* **100% Client-Side Execution:** All document parsing, spreadsheet calculation, script conversion, and file export operations run directly inside the browser with zero server uploads.
* **Local Persistence:** Workspaces, drafts, and user preferences are stored locally in **IndexedDB (`SRK_Karyalaya_DB`)** and `localStorage`.
* **Complete Data Ownership:** Single-action **Export JSON Archive** and **Import JSON Archive** provide full offline backup and device migration.
* **Installable Offline PWA:** Powered by a versioned Service Worker (`sw.js`) and Web App Manifest (`manifest.json`) using relative paths (`./`) for reliable offline execution on GitHub Pages.
* **Zero Commercial Clutter:** No advertisements, no third-party analytics trackers, and no sign-in walls.

---

## Typography and Accessibility

* **Devanagari Precision:** Configured with `Noto Serif Devanagari` and `Noto Sans Devanagari` to prevent matra clipping across Hindi and Classical Sanskrit manuscripts.
* **Adaptive Display Modes:** Supports Light Mode, Dark Mode, and high-contrast legibility engineered for **Grayscale** reading mode.
* **Responsive Layout:** Optimized for both compact mobile screens and 12-inch tablet workstations.

---

## Local Deployment

Shri Karyalaya is a static web application requiring no backend server or proprietary build pipeline.

```bash
git clone [https://github.com/Shriradhakrishnasharnam-Informatics/shri-karyalaya.git](https://github.com/Shriradhakrishnasharnam-Informatics/shri-karyalaya.git)
cd shri-karyalaya
python3 -m http.server 8000
