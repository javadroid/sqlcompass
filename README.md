# SQLCompass

<div align="center">
  <img src="build/icon.png" width="128" height="128" alt="SQLCompass Logo" />
  <h3>A modern MongoDB Compass-styled GUI for PostgreSQL, MySQL, and SQLite</h3>
  <p><strong>Connection-string first • Document & Table views • Multi-mode data transfer & sync • Foreign Key constraint bypass toggle</strong></p>

  <p align="center">
    <a href="https://github.com/javadroid/sqlcompass/releases/latest">
      <img src="https://img.shields.io/badge/Download-Windows%20Installer%20(.exe)-00ED64?style=for-the-badge&logo=windows&logoColor=001E2B" alt="Download Windows Installer" />
    </a>
    <a href="https://github.com/javadroid/sqlcompass/releases/latest">
      <img src="https://img.shields.io/badge/Download-Portable%20(.exe)-0498EC?style=for-the-badge&logo=windows&logoColor=white" alt="Download Portable" />
    </a>
  </p>

  [![License: MIT](https://img.shields.io/badge/License-MIT-00ED64.svg?style=flat-square)](LICENSE)
  [![Blood](https://img.shields.io/badge/Blood-v0.0.23-00ED64?style=flat-square)](https://github.com/anomalyco/blood)
  [![Electron](https://img.shields.io/badge/Electron-33.x-001E2B?style=flat-square&logo=electron)](https://www.electronjs.org/)
  [![React](https://img.shields.io/badge/React-18.x-00ED64?style=flat-square&logo=react)](https://react.dev/)
  [![TypeScript](https://img.shields.io/badge/TypeScript-5.x-0498EC?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
  [![Platform](https://img.shields.io/badge/Platform-Windows%20x64-889397?style=flat-square&logo=windows)](https://github.com/javadroid/sqlcompass/releases)
</div>

---

## 📥 Download SQLCompass (Windows x64)

Get the latest release for Windows 10 and 11:

| Package Type | Architecture | File Size | Features | Direct Download |
| :--- | :--- | :--- | :--- | :--- |
| 🩸 **Native Blood Edition (`blood` branch)** | `x64` | **~3.53 MB** | **96% smaller!** Zero Electron/React/WebView2. GPU-accelerated native Win32 / Direct3D 12 / DirectWrite UI + pure Blood PostgreSQL client. | [Build from source (`blood/README.md`)](blood/README.md) |
| 🚀 **Go Ultra-Light Edition** | `x64` | **~13.2 MB** | **84% smaller!** Native Windows WebView2 runtime + embedded React frontend + pure Go drivers. Instant startup. | [**Download Go Edition (.exe)**](https://github.com/javadroid/sqlcompass/releases/download/v1.0.0/SQLCompass-go.exe) |
| 🪟 **Setup Installer (Electron)** | `x64` | ~92 MB | **Standard.** Desktop & Start Menu shortcuts, custom Compass icon, and clean uninstaller. | [**Download Installer (.exe)**](https://github.com/javadroid/sqlcompass/releases/download/v1.0.0/SQLCompass-Setup-1.0.0.exe) |
| ⚡ **Portable Executable (Electron)** | `x64` | ~82 MB | Zero installation required. Bundles full Chromium engine. | [**Download Portable (.exe)**](https://github.com/javadroid/sqlcompass/releases/download/v1.0.0/SQLCompass-1.0.0.exe) |

> 📦 *All releases and release notes are also available on the [GitHub Releases page](https://github.com/javadroid/sqlcompass/releases).*

---

### ⚡ Size & Performance Comparison

| Metric | Electron Version | Go Ultra-Light Edition | Native Blood Edition |
| :--- | :--- | :--- | :--- |
| **Binary Size** | ~82.2 MB - 92.1 MB | **13.2 MB** | **3.53 MB** (~96% smaller) |
| **Idle Memory (RAM)** | ~180 MB - 250 MB | **~45 MB - 60 MB** | Native Direct3D 12 (no browser/WebView) |
| **Cold Launch Time** | ~1.5s - 2.5s | **< 0.2s** | Instant native Win32 startup |
| **Underlying Engine** | Bundled Chromium + Node.js | Windows Evergreen WebView2 + Pure Go | Win32 / D3D12 / DirectWrite + Pure Blood (`pkg/ui`, `pkg/pg`) |

---

## 🩸 Native Blood Edition (`blood/`)

This branch includes a full native Windows desktop rebuild of SQLCompass written in [Blood](https://github.com/anomalyco/blood) (`v0.0.23`), producing a standalone **3.53 MB** executable (`dist/SQLCompass-blood.exe`) with zero Electron, React, or WebView2 runtime dependency.

* **Non-Blocking Background DB Worker**: Dedicated OS thread (`std.tasks.PoolTasks` + `std.sync.Channel`) with a persistent 2-slot LRU `pg.Conn` cache and automatic reconnect on stale sockets — keeps the Win32 UI responsive with an animated **Loading** banner (no "(Not Responding)").
* **Fast `pg_catalog` & Multi-Statement Batching**: Metadata, structure, and foreign-key queries hit `pg_catalog` directly; connect and table loads batch queries into single `simple_query` round-trips, and **Indexes** / **Foreign Keys** lazy-load when opened.
* **MongoDB-Style JSON `WHERE` Filter**: Filter with JSON objects by default (e.g. `{"status": "active", "age": {"$gte": 18}}`, `$ne`, `$in`, `$nin`, `$like`, `$ilike`, `$regex`, `$is_null`, `$exists`, `$and`, `$or`, `$not`), with inline validation, compiled SQL preview, and a **Switch to SQL / JSON** toggle.
* **Multi-Row Selection & Bulk Actions**: Checkboxes across Table/JSON/Cards views, **Shift+Click** range selection, select-all/clear, **Batch Edit Column**, and **Delete Selected** on a single connection.
* **Native Win32 Right-Click Context Menus**: Right-click menus on tabs, sidebar tables, data rows, and saved connection cards (dismiss with click outside or `Esc`).
* **Multi-DB Tabs & Double-Click Tables**: Open independent tabs across databases (`Ctrl+T`, `Ctrl+W`, `Ctrl+Tab`), double-click a table (or click `+`) to open it in a new tab, and share `%USERPROFILE%\.sqlcompass\sqlcompass_connections.json` with the Electron & Go editions.

> See [`blood/README.md`](blood/README.md) for prerequisites, build/test commands, module layout, and CLI flags (`--version`, `--test-pg`).

---

## 🌟 Overview

Most relational database tools (pgAdmin, DBeaver, MySQL Workbench) feel heavy, cluttered, and dated. Meanwhile, MongoDB Compass is loved by developers for its clean visual query bar, multi-mode data views, dark LeafyGreen aesthetic, and intuitive interactions.

**SQLCompass** brings the modern MongoDB Compass workflow and design system to relational databases—starting with PostgreSQL, with MySQL and SQLite support.

---

## ✨ Key Features

### 1. MongoDB Compass Design System
* **LeafyGreen Palette**: Built with official MongoDB Compass design tokens (`#00ED64` emerald green, `#001E2B` deep slate, `#1C2D38` container dark).
* **Frameless Title Bar**: Native window control overlay with live connection status, host indicators, and latency counters.
* **Universal Dual Runtime**: Runs seamlessly as a **native Electron desktop application** OR in any **standard web browser** at `http://localhost:5173`.

### 2. Connection-String First & Environment Safety Badges
* **Instant URI Connect**: Connect with standard connection URIs (`postgresql://user:pass@host:port/db`, `mysql://`, `sqlite://`).
* **Environment Tags & Color Coding**:
  * 🔴 **Production** (`production`, red badge)
  * 🟠 **Staging** (`staging`, amber badge)
  * 🟢 **Development** (`development`, emerald badge)
  * 🟣 **Testing** (`testing`, purple badge)
* **Persistent Safety Status**: The TitleBar and Sidebar header continuously display the colored environment tag so you never accidentally modify a production database.
* **Auto-Deduplication**: Saved connections are automatically deduplicated by normalized connection string.

### 3. 3-Way Result Explorer
* **Table Grid View** (`LayoutGrid`): High-performance AG Grid Quartz Dark table with sortable, filterable, and resizable columns.
* **Document / List View** (`AlignJustify`): MongoDB Compass-style document cards with expandable fields, type badges, and action bars.
* **Record Inspector** (`Braces`): Field-by-field vertical inspector with pagination for inspecting wide records.

### 4. Double-Click Inline Editing with ENUM Dropdowns
* **Double-Click to Edit**: Double-click any cell in Table View or any field value in Document View to edit inline.
* **ENUM & Boolean Dropdowns**: Automatically introspects PostgreSQL custom `ENUM` types and `BOOLEAN` columns, rendering an interactive dropdown selector (`agSelectCellEditor` / `<select>`) with all valid values.
* **Type-Safe Persistence**: Saves changes directly to the database with driver-level type casting (`$1::text::udt_name`).

### 5. Row Deletion & Safety Gates
* **Table View**: Dedicated Actions column with trash icon on every row, plus right-click cell context menu (`Delete Row`).
* **Document View**: One-click trash button on every document header.
* **Safety Confirmation**: Displays the exact primary key of the target row in a danger confirmation modal before permanent deletion.

### 6. One-Click Clone & Smart "Add Data"
* **One-Click Clone**: Click the **Clone Document** (`CopyPlus`) icon on any document card or select **Clone / Duplicate Row** from the table context menu.
* **Paste from Clipboard**: Click **Paste from Clipboard** in the Add Data modal to instantly parse and populate copied JSON.
* **Dual-Mode Add Data**: Switch between interactive **Form View** (with ENUM & Boolean dropdowns) and **`{ }` JSON Editor** (supports inserting single objects or batch arrays `[...]`).
* **Auto-Generated PK Bypass**: Automatically strips auto-increment / serial primary keys so duplicate key collisions are prevented.

### 7. Multi-Mode Database Dump, Clone & Sync Engine
* **6 Dump & Sync Modes**:
  1. **Full Replace (Wipe & Restore)**: Truncates destination tables before inserting source data.
  2. **Append Only**: Inserts source records into destination without clearing existing data.
  3. **Sync (Source Head)**: Updates matching destination rows to mirror the source database.
  4. **Sync (Destination Head)**: Preserves destination values for conflicts, inserting only missing rows.
  5. **Bidirectional Merge**: Merges records using timestamp heuristics.
  6. **Schema Only**: Replicates DDL structure, indexes, and constraints without copying rows.
* **Foreign Key Constraint Bypass Toggle**:
  * PostgreSQL: `SET session_replication_role = 'replica';`
  * MySQL: `SET FOREIGN_KEY_CHECKS = 0;`
  * SQLite: `PRAGMA foreign_keys = OFF;`

### 8. Right-Click Sidebar Context Menu
Right-click any table in the sidebar to:
* **View Data** (Data tab)
* **View Structure** (Columns, types, PKs, nullability, defaults)
* **Rename Table...** (Modal dialog executing `ALTER TABLE ... RENAME TO`)
* **Copy Table Name**
* **Show Table Info** (Estimated rows, disk size, schema)
* **Open in SQL Console**
* **Dump / Sync Table...**
* **Truncate Table** (with confirmation)
* **Drop Table** (with danger confirmation)

---

## 🚀 Getting Started

### Prerequisites
* [Node.js](https://nodejs.org/) (v18.0.0 or higher)
* [npm](https://www.npmjs.com/) (v9.0.0 or higher)

### Installation from Source

```bash
# Clone the repository
git clone https://github.com/javadroid/sqlcompass.git
cd sqlcompass

# Install dependencies
npm install

# Start development mode (Electron app + Vite HMR)
npm run dev
```

### Building the Windows Installer (`.exe`)

```bash
# Build the NSIS Windows Installer (with Desktop shortcut & Icon)
npm run package:installer

# Output will be located in:
# dist/SQLCompass-Setup-1.0.0.exe
```

### Building the Portable Executable

```bash
# Build the single-file Portable executable
npm run package:portable

# Output will be located in:
# dist/SQLCompass 1.0.0.exe
```

---

## 🛠️ Tech Stack

* **Shell**: [Electron 33](https://www.electronjs.org/) (Frameless dark titlebar, IPC context bridge)
* **Frontend**: [React 18](https://react.dev/), [TypeScript](https://www.typescriptlang.org/), [Tailwind CSS](https://tailwindcss.com/)
* **State Management**: [Zustand 5](https://github.com/pmndrs/zustand)
* **Grid**: [AG Grid Community 32](https://www.ag-grid.com/) (Quartz Dark theme)
* **SQL Editor**: [Monaco Editor](https://microsoft.github.io/monaco-editor/)
* **Icons**: [Lucide React](https://lucide.dev/)
* **Database Drivers**: [node-postgres (`pg`)](https://node-postgres.com/), connection string parser
* **Bundler & Packaging**: [electron-vite](https://electron-vite.org/), [electron-builder](https://www.electron.build/)

---

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
