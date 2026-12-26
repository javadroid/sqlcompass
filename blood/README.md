# SQLCompass — Native Blood Edition

A full native Windows desktop rebuild of **SQLCompass** written in [Blood](https://github.com/anomalyco/blood) (`v0.0.23`), using:

- **`pkg/ui` + `pkg/ui/app`** — GPU-accelerated native Win32 / Direct3D 12 / DirectWrite desktop UI (zero Electron, React, or WebView2).
- **`pkg/pg`** — Pure Blood PostgreSQL v3.0 wire-protocol client (with optional TLS 1.3 via `pkg/tls` and SCRAM-SHA-256).

> **Note:** Blood (`v0.0.23`) is early pre-alpha, Windows `pkg/ui` is experimental, and Blood's crypto/TLS are unaudited.

## Features

- **Side-by-side Connection Screen**: Left **Connect** form (connection name, environment tags, 7 badge colors, URI, **Connect**, **Save to List**, **Test Connection**, advanced SSL/timeout options) and right **Saved Connections** panel (search, tag/favorites filter chips, pin favorites, edit, delete, one-click connect).
- **Persistent Saved Connections**: Stored as deduplicated JSON at `%USERPROFILE%\.sqlcompass\sqlcompass_connections.json` (compatible with the Electron & Go editions).
- **Multi-Database Tabs**: Open multiple independent tabs across different databases with colored status dots, environment pills, rename, duplicate, close, and keyboard shortcuts (`Ctrl+T`, `Ctrl+W`, `Ctrl+Tab`).
- **Double-Click Table to Open in New Tab**: Single-click selects a table in the active tab; double-clicking a table (or clicking its `+` button) opens it in a new tab connected to the same database.
- **Workspace Views**: **Data** (`Table`, `JSON`, `Cards`), **Structure**, **Indexes**, **Foreign Keys**, and **SQL Console**.
- **MongoDB-Style JSON WHERE Filter**: Filter rows with JSON objects by default (e.g. `{"status": "active", "age": {"$gte": 18}}`, `$ne`, `$in`, `$nin`, `$like`, `$ilike`, `$regex`, `$is_null`, `$exists`, `$and`, `$or`, `$not`), with inline validation errors, compiled SQL preview, and a one-click **Switch to SQL / JSON** toggle.
- **Multi-Row Selection & Bulk Actions**: Checkboxes across Table/JSON/Cards views, **Shift+Click** range selection, select-all/clear, **Batch Edit Column**, and **Delete Selected** over a single DB connection.
- **Right-Click Context Menus**: Native Win32 right-click menus on tabs, sidebar tables, data rows, and saved connection cards (dismiss via click outside or `Esc`).
- **Single-Connection Batching & Loading Feedback**: Connecting, switching schemas, loading tables, and bulk operations each reuse a single `pg.Conn`; a top **Loading** banner and status bar indicator paint immediately before queries run (with Connect/Test buttons disabled while busy).
- **Query Bar & Pagination**: `FILTER (JSON)` / `WHERE (SQL)`, `SELECT`, `ORDER BY`, `LIMIT`, `OFFSET`, `Find`, `Reset`, `Prev`/`Next`.
- **CRUD & Dump/Sync**: Insert Row, Edit Row, Duplicate Row, Delete Row, Batch Edit/Delete, Truncate/Drop Table (with confirmation modals), and cross-database **Dump & Sync** transfer modal (Append, Full Replace, Sync, optional FK bypass).

## Prerequisites (Windows x64)

- **Blood `v0.0.23`**:
  ```powershell
  powershell -ExecutionPolicy Bypass -File install.ps1 -Version latest
  ```
- **LLVM (`clang.exe`, `lld-link.exe`)**:
  ```powershell
  winget install --id LLVM.LLVM --source winget
  ```
- **Visual Studio 2022 Build Tools (MSVC C++ x64) + Windows 11 SDK (`10.0.26100`)**:
  ```powershell
  winget install --id Microsoft.WindowsSDK.10.0.26100 --source winget
  ```

## Test, Check, Lint & Build

Run from an **x64 Native Tools Command Prompt** (or invoke `vcvars64.bat` so `clang.exe` finds MSVC/Windows SDK headers and libs):

```bat
"C:\Program Files\Microsoft Visual Studio\2022\Community\VC\Auxiliary\Build\vcvars64.bat"
set "PATH=%LOCALAPPDATA%\Programs\Blood\bin;C:\Program Files\LLVM\bin;%PATH%"
cd blood

blood check --all-errors
blood lint
blood test
blood build sqlcompass.main -o ..\dist\SQLCompass-blood.exe
powershell -ExecutionPolicy Bypass -File ..\scripts\embed-win-icon.ps1 -ExePath ..\dist\SQLCompass-blood.exe -IconPath ..\build\icon.ico
```

## Run

```powershell
.\dist\SQLCompass-blood.exe --version
.\dist\SQLCompass-blood.exe
```

## Module Layout

| File | Purpose |
|---|---|
| `package.blood` / `package.lock` | Blood manifest & locked deps (`ui`, `ui.app`, `pg`, grants) |
| `theme.blood` | LeafyGreen dark palette, badge colors, env tag helpers, UI styles |
| `models.blood` | JSON/DB/UI structs, tab lifecycle, `Msg` enum |
| `store.blood` | Saved connections JSON persistence, dedupe, search & sort |
| `pg_client.blood` | Pure SQL builders, JSON formatting, single-connection batched `pkg/pg` ops & transfer |
| `json_filter.blood` | MongoDB-style JSON WHERE filter compiler for PostgreSQL |
| `win_icon.c` / `win_icon.blood` | Win32 taskbar/titlebar icon & `WM_RBUTTONUP` right-click hook |
| `ui_chrome.blood` | Title bar, multi-DB tab bar, bottom status bar |
| `ui_connection.blood` | Side-by-side Connect / Saved Connections screen |
| `ui_workspace.blood` | Sidebar, Table/JSON/Cards/Structure/Indexes/FKs/SQL Console & modals |
| `main.blood` | CLI `--version`, root `draw`, `handle_msg`, `ui.app.run` |
| `sqlcompass_tests.blood` | Unit tests (`MemFs`, SQL builders, tabs) & headless GPU UI test |
