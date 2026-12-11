<div align="center">

<picture>
  <img src="public/biomon.png" width="76" height="76" alt="Biomon logo">
</picture>

# Biomon

**A compact, always-on-top desktop market monitor for Binance spot, perpetual futures, and stock-linked contracts.**

[简体中文](README.md) · **English**

[![MIT License](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)
[![Electron](https://img.shields.io/badge/Electron-45-47848F?style=flat-square&logo=electron&logoColor=white)](https://www.electronjs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Platform](https://img.shields.io/badge/Linux-x64%20%7C%20.deb-FCC624?style=flat-square&logo=linux&logoColor=black)](#linux-packaging)

<br>

<img src="docs/images/showcase.png" alt="Biomon UI overview: stock perpetuals, crypto spot monitor, and quick search" width="100%">

</div>

---

## Features

- **Real-time multi-market feeds**: Connects directly to Binance's public REST and WebSocket endpoints with **no API key required**, covering crypto spot, USDⓈ-M perpetuals, and COIN-M perpetuals with automatic polling fallback and one-click reconnect.
- **Stock-linked perpetuals & Chinese search**: Bundles 200+ company and crypto logos and lets you search by instrument symbol or Chinese company name (e.g., `英伟达`, `特斯拉`, `苹果`) via <kbd>Ctrl</kbd>+<kbd>K</kbd>.
- **Compact always-on-top window**: Frameless dark Chinese-language UI tuned for narrow side-by-side monitoring (`340px–640px`), with one-click window pinning and persistent bounds.
- **Interactive price & volume chart**: Switch across `1m`, `5m`, `15m`, `1H`, `4H`, `1D`, and `7D` intervals with pointer/keyboard inspection and proportional quote-volume bars.
- **Custom watchlist groups & reordering**: Create, rename, and delete watchlist groups, pin favorites, sort by symbol / price / 24h change, or reorder directly via drag-and-drop or <kbd>Alt</kbd>+<kbd>↑</kbd>/<kbd>↓</kbd>.
- **Sandboxed desktop shell**: Runs with Electron `sandbox`, `contextIsolation`, single-instance lock, and a strict CSP restricted to Binance public market endpoints.

---

## Screenshots

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/images/crypto-monitor.png" alt="Crypto spot monitor with live chart and sparklines" width="100%">
      <br>
      <strong>Crypto Spot Monitor</strong>
      <br>
      <sub>Live quotes, 24h stats, interactive price & volume chart, and watchlist sparklines</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/images/stock-perpetuals.png" alt="Stock-linked perpetuals watchlist featuring NVDAUSDT" width="100%">
      <br>
      <strong>Stock-Linked Perpetuals</strong>
      <br>
      <sub>Local company logos, Chinese company names, and dedicated watchlist groups</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/images/quick-search.png" alt="Ctrl+K search dialog matching Chinese company names" width="100%">
      <br>
      <strong>Instant Symbol & Name Search</strong>
      <br>
      <sub>Press <code>Ctrl+K</code> to search by ticker or Chinese name and star into watchlists</sub>
    </td>
  </tr>
</table>

---

## Requirements

- Node.js 22.13 or later and npm.
- Linux with a graphical session for the desktop app (x86-64 bundle and `.deb` packaging targets included).
- Network access to Binance's public REST and WebSocket endpoints.

## Installation & Quick Start

```sh
git clone https://github.com/2077wateR/Biomon.git
cd Biomon
npm ci
npm run build
npm start
```

For browser development, run `npm run dev` and open the local URL printed by Vite.

## Linux Packaging

Build a `.deb` package (requires `dpkg-deb` on Debian-based systems):

```sh
npm run package:deb
```

The resulting `release/biomon_<version>_amd64.deb` installs a **Biomon** entry in the desktop application menu.

To build a standalone unpacked bundle in `release/Biomon-linux-x64/`:

```sh
npm run package:linux
```

## Testing

```sh
npm run check
npm test
```

## License

The Biomon source code is available under the [MIT License](LICENSE). Third-party marks belong to their respective owners. Stock-linked instruments use letter icons when local artwork is unavailable.
