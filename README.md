<div align="center">

<picture>
  <img src="public/biomon.png" width="76" height="76" alt="Biomon logo">
</picture>

# Biomon

**轻量级跨平台桌面行情盯盘窗口 — 实时追踪 Binance 现货、永续合约与股票挂钩永续合约**

*A compact, cross-platform, always-on-top desktop market monitor for Binance spot, perpetual futures, and stock-linked contracts.*

**简体中文** · [English](README.en.md)

[![GitHub Release](https://img.shields.io/github/v/release/2077wateR/Biomon?style=flat-square&color=faa13e)](https://github.com/2077wateR/Biomon/releases/latest)
[![Platforms](https://img.shields.io/badge/Platforms-Windows%20%7C%20macOS%20%7C%20Linux-2ea44f?style=flat-square)](#下载与安装)
[![MIT License](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)
[![Electron](https://img.shields.io/badge/Electron-45-47848F?style=flat-square&logo=electron&logoColor=white)](https://www.electronjs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

<br>

<img src="docs/images/showcase.png" alt="Biomon 界面总览：股票挂钩永续合约、主流币现货与快速搜索" width="100%">

</div>

---

## 核心特性

- **多平台桌面支持**：提供 **Windows (x64)**、**macOS (Apple Silicon / Intel)** 与 **Linux (Debian / Ubuntu `.deb`)** 预编译下载包，开箱即用，无需配置开发环境。
- **多市场实时行情**：直连 Binance 公开 REST 与 WebSocket 接口，**无需 API Key**。覆盖主流加密货币现货、U 本位永续（USDⓈ-M）与币本位永续（COIN-M），支持断线自动降级轮询与一键重连。
- **股票挂钩永续与中文搜索**：内置 200+ 股票与加密货币图标，支持通过交易对代码或中文公司名称（如「英伟达」「特斯拉」「苹果」）快速检索并加入自选。
- **紧凑置顶盯盘体验**：无边框深色窗口，针对 340px–640px 窄屏侧边盯盘场景优化；支持一键窗口置顶（Always-on-Top），自动记忆窗口尺寸、位置与置顶状态。
- **交互式价格走势与成交额图**：支持 `1m` / `5m` / `15m` / `1H` / `4H` / `1D` / `7D` 多周期切换，指针或键盘悬浮即可查看逐根 K 线价格与 USDT 成交额柱状图。
- **多分组关注列表与自由排序**：支持创建、重命名、删除多个自选分组，支持分组内条目置顶、按币种 / 现价 / 24h 涨跌幅排序，以及直接拖拽或键盘重排；所有偏好本地持久化。
- **安全隔离架构**：启用 Electron `sandbox` 与 `contextIsolation`，配置严格 CSP 白名单，仅允许与 Binance 公开行情端点通信。

---

## 界面一览

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/images/crypto-monitor.png" alt="主流加密货币实时行情与多周期走势图" width="100%">
      <br>
      <strong>主流币现货盯盘</strong>
      <br>
      <sub>实时价格、24h 涨跌、多周期走势与成交额柱状图、迷你趋势线</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/images/stock-perpetuals.png" alt="美股永续合约分组与英伟达实时行情" width="100%">
      <br>
      <strong>股票挂钩永续合约</strong>
      <br>
      <sub>内置公司徽标与中文简称，轻松按「美股永续」等自定义分组管理</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/images/quick-search.png" alt="Ctrl+K 快速检索币种与中文公司名称" width="100%">
      <br>
      <strong>秒速中英文检索</strong>
      <br>
      <sub>按下 <code>Ctrl+K</code> 输入代码或中文名，一键星标加入当前分组</sub>
    </td>
  </tr>
</table>

---

## 快捷操作

| 操作 / 快捷键 | 说明 |
| :--- | :--- |
| <kbd>Ctrl</kbd>+<kbd>K</kbd>（macOS 为 <kbd>Cmd</kbd>+<kbd>K</kbd>） | 打开「查找币种和合约」弹窗，支持代码与中文名称搜索 |
| 窗口右上角图钉图标 | 切换窗口置顶（Always-on-Top） |
| 拖拽自选行 / <kbd>Alt</kbd>+<kbd>↑</kbd> <kbd>↓</kbd> | 调整关注列表内标的顺序（置顶条目保持在顶部） |
| <kbd>Esc</kbd> | 取消当前拖拽或关闭搜索弹窗 |
| 点击表头「币种 / 现价 / 涨跌幅」 | 按对应列升序、降序或恢复自定义顺序 |

---

## 下载与安装

前往 [GitHub Releases](https://github.com/2077wateR/Biomon/releases/latest) 下载对应系统的最新版本，无需安装 Node.js：

| 系统与架构 | 安装包 | 启动 / 安装方式 |
| :--- | :--- | :--- |
| **Windows (x64)** | `Biomon-<version>-windows-x64.zip` | 解压 ZIP 后运行 `Biomon.exe` |
| **macOS · Apple 芯片 (arm64)** | `Biomon-<version>-macos-arm64.zip` | 解压 ZIP 后打开 `Biomon.app` |
| **macOS · Intel (x64)** | `Biomon-<version>-macos-x64.zip` | 解压 ZIP 后打开 `Biomon.app` |
| **Linux · Debian / Ubuntu (amd64)** | `biomon_<version>_amd64.deb` | `sudo apt install ./biomon_<version>_amd64.deb` |

> **系统安全提示**：Windows 版目前未签署发行者证书，macOS 版为临时签名且未经 Apple 公证；首次打开时如遇系统安全拦截，请按系统提示允许运行。

---

## 从源码运行

### 环境要求

- **Node.js** 22.13 或更高版本及 npm
- **Windows / macOS / Linux** 桌面环境
- 可访问 Binance 公开 REST / WebSocket 行情接口的网络环境

### 安装与启动

```sh
git clone https://github.com/2077wateR/Biomon.git
cd Biomon
npm ci
```

构建并启动桌面应用：

```sh
npm run build
npm start
```

如需在浏览器中进行前端开发调试：

```sh
npm run dev
```

打开 Vite 输出的本地地址即可预览，实时行情直接调用公开接口，无需任何密钥配置。

---

## 本地打包

### 构建 Debian / Ubuntu 安装包（`.deb`）

在具备 `dpkg-deb` 的 Debian 系发行版上运行：

```sh
npm run package:deb
```

构建完成后会在 `release/biomon_<version>_amd64.deb` 生成安装包，安装后会自动在系统应用菜单中创建 **Biomon** 启动入口。

### 构建免安装 Linux 目录包

```sh
npm run package:linux
```

会在 `release/Biomon-linux-x64/` 生成独立运行的 Electron 程序目录（重复执行会覆盖该目录）。

---

## 类型检查与测试

```sh
npm run check
npm test
```

---

## 技术栈

- **桌面壳**：Electron 45（无边框窗口、单实例锁、沙盒隔离）
- **前端框架**：React 19 + TypeScript + Vite 8
- **界面组件与字体**：Astryx Design、Lucide Icons、Inter、JetBrains Mono
- **行情数据源**：Binance Public REST & WebSocket APIs（Spot / USDⓈ-M / COIN-M）

---

## 开源协议

Biomon 源码基于 [MIT License](LICENSE) 开源。第三方品牌名称与图标归其各自所有者所有；当本地未包含对应图标时，股票挂钩合约会自动回退为字母徽标。
