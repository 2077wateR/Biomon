<picture>
  <img src="public/biomon.png" width="64" height="64" alt="Biomon pulse mark">
</picture>

# Biomon

Biomon is an Electron desktop market monitor for Binance spot and perpetual futures, including stock-linked contracts. It shows live quotes, price charts, and volume bars in a compact Chinese-language window that can stay on top.

[![MIT license](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)

## Requirements

- Node.js 22.13 or later and npm.
- Linux with a graphical session for the desktop app. The bundled Linux and Debian package targets are x86-64.
- Access to Binance's public REST and WebSocket endpoints for live market data.

## Installation

```sh
git clone https://github.com/2077wateR/Biomon.git
cd Biomon
npm ci
```

## Quick start

```sh
npm run build
npm start
```

Press <kbd>Ctrl</kbd>+<kbd>K</kbd> to search by instrument symbol or Chinese company name. Use the star to add an instrument to a watchlist. Watchlist groups, pins, and the selected chart period are saved locally.

For browser development, run `npm run dev` and open the local URL printed by Vite. Live quotes use public endpoints and require no API key.

## Linux packaging

Run `npm run package:deb` on a Debian-based system with `dpkg-deb`. The resulting `release/biomon_<version>_amd64.deb` installs a Biomon entry in the application menu.

`npm run package:linux` builds an unpacked Electron bundle in `release/Biomon-linux-x64/` and replaces any existing bundle at that path.

## Testing

```sh
npm run check
npm test
```

## License

The Biomon source code is available under the [MIT License](LICENSE). Third-party marks belong to their respective owners. Stock-linked instruments use letter icons when local artwork is unavailable.
