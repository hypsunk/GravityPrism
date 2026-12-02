<div align="center">

<img src="assets/screenshots/gp-hero.jpg" width="100%" alt="GravityPrism — Optical UI, Motion & Productivity Suite for Antigravity" />

<br />

# GravityPrism

**Optical Dark Graphite UI, Canvas Motion Physics & Productivity Suite for Antigravity**

**English** · [Türkçe](./README.tr.md) · [Changelog](./CHANGELOG.md) · [Releases](https://github.com/hypsunk/GravityPrism/releases)

<p>
  <a href="https://github.com/hypsunk/GravityPrism/releases/latest"><img src="https://img.shields.io/badge/Version-v1.2.6-2563eb?style=for-the-badge&logo=github" alt="GravityPrism v1.2.6" /></a>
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
| **Layered Dark Graphite** | Replaces harsh pitch-black surfaces with calibrated graphite elevation (`#121318` sidebar · `#16171D` shell · `#191B22` content · `#21232C` glass cards) plus **Daylight Crystal** & **Alabaster** light presets. |
| **Twin-Glass 900px Layout** | Centers both the conversation stream and floating composer in matching specular glass cards with synchronized Overview panel alignment and unclipped Markdown tables. |
| **4-Color Gemini Spark** | Hardware-composited 4-color prismatic Spark icon on Gemini & Orchestrator models, paired with unclipped full model names and symmetrical `28×28` icon pills. |
| **Zero-Jank Typing & Hover** | Isolates composer input mutations, caches pointer walks, and guards dual-pane / floating composer frames so typing and sidebar navigation stay silky smooth. |

---

## Optical Motion, Effort Sliders & Live Telemetry

Choose from **7 animated HTML5 Canvas effort sliders** with real-time previews, monitor live **5-hour (`5h`)** and **7-day (`7d`)** remaining quota percentages directly on the composer bar, and track context fill in a frosted **512K WebGL2 liquid vial**.

<div align="center">
  <img src="assets/screenshots/gp-composer-effort.png" width="92%" alt="GravityPrism Model Selector, Supernova Canvas Effort Slider, 4-color Gemini Spark, and live 5h/7d telemetry" />
</div>

- **7 Selectable Canvas Effort Sliders:** `Classic`, `Prism Beam`, `Ferrofluid`, `Gravity Well`, `Oscilloscope`, `Plasma Arc`, `Supernova`, and `Firefly Swarm` — switchable with live previews inside Settings.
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

- **Pin & Collapse Cleanly:** Pin favorite projects to the top of the sidebar with native expand/collapse and child conversations preserved; unpinning restores their exact original position.
- **0px Virtualized Hiding & Smooth Drag:** Hide unused projects with zero layout gaps, restore individually or all at once via the `👁 N` glass popover, and reorder projects smoothly with a floating drag ghost. State persists atomically in the plugin's own `sidebar-projects.json`.
- **Universal Inline Diff:** Preview unified diffs directly inside chat steps for **both Git and non-Git / `.gemini` files** via `getCodeActionDiff`, with automatic sidebar fallback when no diff payload exists.
- **Omni Media & Workspace Tools:** Streamed previews for PDF, SVG, CSV, and video files, automatic long code-block folding, conversation outline navigator, smooth typing caret, and `/btw` context menu.

---

## Installation

### Windows One-Click Installer (Recommended)

Download **`gravity-prism-installer.exe`** from the [**Latest Release**](https://github.com/hypsunk/GravityPrism/releases/latest) page and run it. Integrity hashes are published in `SHA256SUMS.txt` alongside each release.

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
