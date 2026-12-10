<div align="center">

<img src="assets/screenshots/gp-hero.jpg" width="100%" alt="GravityPrism — Optical UI, Motion & Productivity Suite for Antigravity" />

<br />

# GravityPrism

**Optical Dark Graphite UI, Canvas Motion Physics & Productivity Suite for Antigravity**

**English** · [Türkçe](./README.tr.md) · [Changelog](./CHANGELOG.md) · [Releases](https://github.com/hypsunk/GravityPrism/releases)

<p>
  <a href="https://github.com/hypsunk/GravityPrism/releases/latest"><img src="https://img.shields.io/badge/Version-v2.0.10-2563eb?style=for-the-badge&logo=github" alt="GravityPrism v2.0.10" /></a>
  <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-1e293b?style=for-the-badge" alt="Platform" />
  <img src="https://img.shields.io/badge/Node-%3E%3D22.0.0-0f172a?style=for-the-badge&logo=node.js&logoColor=white" alt="Node >= 22" />
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-GPL--3.0-6366f1?style=for-the-badge" alt="License: GPL-3.0" /></a>
</p>

<br />

<img src="assets/screenshots/gp-showcase.webp" width="100%" alt="GravityPrism Live Showcase — Dark Graphite, Abyssal Iris, Warm Obsidian, Monochrome themes and 7 animated Canvas Effort Sliders" />
<sub><b>Live Capture</b> · Real-time theme switching (Dark Graphite, Abyssal Iris, Warm Obsidian, Monochrome) and all 7 animated Canvas Effort Sliders inside the Model Selector.</sub>

</div>

---

## Workspace Overview

GravityPrism elevates Antigravity with a layered **Dark Graphite** glass aesthetic, a `900px` twin-glass conversation layout, hover-reactive ASCII ambient backdrops, live pool telemetry, and zero-jank performance across single and split-pane workflows.

<div align="center">
  <img src="assets/screenshots/gp-workspace.png" width="100%" alt="GravityPrism Dark Graphite workspace with twin-glass chat card, live telemetry bar, and Overview panel" />
</div>

<br />

| Surface | Design & Behavior |
| :--- | :--- |
| **Layered Dark Graphite** | Replaces harsh pitch-black surfaces with calibrated graphite elevation (`#121318` sidebar · `#16171D` shell · `#191B22` content · `#21232C` glass cards), blended top-right aux-sidebar controls, plus **Daylight Crystal** & **Alabaster** light presets. |
| **Twin-Glass 900px Layout** | Centers both the conversation stream and floating composer in matching specular glass cards with clean fullscreen artifact floating composer pills, synchronized Overview alignment, and unclipped Markdown tables. |
| **4-Color Gemini Spark** | Zero-layout GPU-composited 4-color prismatic Spark icon on Gemini & Orchestrator models with single-icon deduplication (`Antigravity v2.38.0+`), unclipped full model names, and symmetrical `28×28` icon pills. |
| **Zero-Jank 240Hz Typing & Hover** | Isolates composer input mutations and Base UI / Floating UI portals (`#ag-prism-portal-host`) to eliminate full-document `BODY` style recalcs during rapid sidebar HoverCard sweeps and keep idle SVG layout overhead at zero. |

---

## Optical Motion, Effort Sliders & Live Telemetry

Choose from **7 animated HTML5 Canvas effort sliders** with real-time previews, monitor live **5-hour (`5h`)** and **7-day (`7d`)** remaining quota percentages directly on the composer bar, and track context fill in a frosted **512K WebGL2 liquid vial**.

<div align="center">
  <img src="assets/screenshots/gp-composer-effort.png" width="92%" alt="GravityPrism Model Selector, Supernova Canvas Effort Slider, 4-color Gemini Spark, and live 5h/7d telemetry" />
</div>

- **7 Animated Canvas Effort Sliders (+ Classic):** `Classic` plus `Prism Beam`, `Ferrofluid`, `Gravity Well`, `Oscilloscope`, `Plasma Arc`, `Supernova`, and `Firefly Swarm` — switchable with live dark/light previews, `60 / 120 / 180 / native` target-FPS pacing, and explicit Prism motion support even when OS reduced-motion is enabled.
- **Color-Coded Live Pool Quota:** Compact `c %` cache readout alongside live `5h` and `7d` quota gauges that automatically shift to amber below `35%` and crimson below `15%`, expanding into a pool breakdown on click.
- **Per-Model Effort Memory:** Remembers your preferred reasoning effort level independently for every model and Orchestrator profile.

---

## Persistent Project Pinning, Hiding & Control Center

Organize busy workspaces effortlessly without touching Antigravity's internal storage, and tune every visual, motion, and utility module from a single collapsible Control Center inside **Settings → Appearance → GravityPrism**.

<table>
  <tr>
    <td width="35%" align="center" valign="top">
      <img src="assets/screenshots/gp-sidebar-pin.png" width="100%" alt="GravityPrism Sidebar Project Pin, Hide, and Hidden Projects glass popover" />
      <br />
      <sub><b>Persistent Pin, Hide &amp; Drag-and-Drop</b></sub>
    </td>
    <td width="65%" align="center" valign="top">
      <img src="assets/screenshots/gp-settings-modules.png" width="100%" alt="GravityPrism Control Center with 7 animated Effort Slider previews and module toggles" />
      <br />
      <sub><b>GravityPrism Control Center &amp; Live Slider Preview</b></sub>
    </td>
  </tr>
</table>

- **Pin Projects & One-Click Chat Unpin:** Pin favorite projects to the top of the sidebar with native expand/collapse preserved (unpinning restores original order), hover pinned conversations for a direct **Unpin** button in place of Archive while keeping unpinned rows and `⋮` menu actions intact, and release pointer focus automatically so hover action icons never stay stuck after pin/hide/menu actions (while preserving keyboard `Tab` navigation).
- **0px Virtualized Hiding, Always-Visible Actions & Smooth Drag:** Hide unused projects with zero layout gaps, restore via the `👁 N` glass popover beside the always-visible **Create New Project** button, and reorder smoothly with a floating drag ghost. State persists atomically in the plugin's own `sidebar-projects.json`.
- **Antigravity v2.38.0+ Compatibility:** Preserves native inline toggle switches and hover contrast inside Customize Sidebar menus (`menuitemcheckbox` / `role="switch"`), deduplicates model selector icons, and keeps all 9 locale Channel 1 bundles under `580 KB`.
- **Universal Inline Diff:** Preview unified diffs directly inside chat steps for **both Git and non-Git / `.gemini` files** via `getCodeActionDiff`, with automatic sidebar fallback when no diff payload exists.
- **Omni Media & Workspace Tools:** Streamed previews for PDF, SVG, CSV, and video files, automatic long code-block folding, conversation outline navigator, smooth typing caret, and `/btw` context menu.

---

## Installation

### Prebuilt Installers & Packages (Recommended)

Download your platform package from the [**Latest Release**](https://github.com/hypsunk/GravityPrism/releases/latest) page (with `SHA256SUMS.txt` integrity hashes included in every release):

- **Windows:** `gravity-prism-installer.exe` (one-click standalone installer)
- **macOS (Universal):** `Obsidian-Prism-macOS-universal.dmg`
- **Linux (Portable):** `obsidian-prism-linux-portable.tar.gz`

### Install from Source

> Prerequisite: **Node.js `>= 22.0.0`**

```bash
git clone https://github.com/hypsunk/GravityPrism.git
cd GravityPrism

# Install plugin into ~/.gemini/config/plugins/obsidian-prism and start daemon
npm run install:plugin

# Verify installation and daemon status
node tools/install-plugin.cjs --status
```

Open **Settings → Appearance → GravityPrism** inside Antigravity to customize themes, effort sliders, telemetry, and workspace modules.

### Uninstall

```bash
npm run remove
```

### Build Windows Installer Locally

```bash
npm run build:installer
```

---

## Color Palette Reference

| Token | Hex | Surface |
| :--- | :--- | :--- |
| `--sidebar` | `#121318` | Left navigation & projects rail |
| `--background` | `#16171D` | Main window & workspace shell |
| `--content` | `#191B22` | Secondary panels & split views |
| `--card` / `--muted` | `#21232C` | Floating chat card, composer & dialogs |
| `--bubble` / `--elevated` | `#20222B` · `#282B36` | User message bubbles & elevated surfaces |

---

## License

GravityPrism is free and open-source software distributed under the **[GNU General Public License v3.0 (`GPL-3.0-only`)](./LICENSE)**.

<details>
<summary>Open-Source Notices &amp; Independent Project Disclaimer</summary>

<br />

> GravityPrism is an independent open-source project and is not affiliated with or endorsed by Google LLC.
> Obsidian Prism is an independent open-source project and is not affiliated with or endorsed by Google LLC.

Full copyright, attribution, and third-party component notices are preserved in [`NOTICE`](./NOTICE) and [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md):

1. [0DNANCY/agy-claude-style](https://github.com/0DNANCY/agy-claude-style) (`MIT`)
2. [ATtacK030130/antigrative-dashboard](https://github.com/ATtacK030130/antigrative-dashboard) (`MIT`)
3. [LLYSH-HANNARI/antigravity-Codex-Claude-effort-slider](https://github.com/LLYSH-HANNARI/antigravity-Codex-Claude-effort-slider) (`MIT`)
4. [yiheng8023/antigravity-chinese](https://github.com/yiheng8023/antigravity-chinese) (`MIT`)
5. [Nwflower/dsh-claude-style](https://github.com/Nwflower/dsh-claude-style)
6. [Microqian2th/dsh-codex-effort-slider](https://github.com/Microqian2th/dsh-codex-effort-slider)
7. [mobius/dsh-performance-slider](https://github.com/mobius/dsh-performance-slider)
8. [claudenoshujin/claude-web](https://github.com/claudenoshujin/claude-web)
9. [wp3171216237/dsh-TUI](https://github.com/wp3171216237/dsh-TUI) (`MIT`)

</details>
