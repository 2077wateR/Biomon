const { app, BrowserWindow, ipcMain, nativeTheme, screen, session } = require('electron')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const page = path.join(__dirname, '..', 'dist', 'index.html')
const pageUrl = pathToFileURL(page).href
const icon = path.join(__dirname, '..', 'dist', 'biomon.png')
let window

function statePath() {
  return path.join(app.getPath('userData'), 'window.json')
}

function readWindowState() {
  try {
    return JSON.parse(fs.readFileSync(statePath(), 'utf8')) ?? {}
  } catch {
    return {}
  }
}

function saveWindowState() {
  try {
    const destination = statePath()
    fs.mkdirSync(path.dirname(destination), { recursive: true })
    fs.writeFileSync(`${destination}.tmp`, JSON.stringify({ bounds: window.getNormalBounds(), pinned: window.isAlwaysOnTop() }))
    fs.renameSync(`${destination}.tmp`, destination)
  } catch (error) {
    console.warn('Could not save Biomon window preferences:', error.message)
  }
}

function createWindow() {
  const saved = readWindowState()
  const bounds = saved.bounds
  const hasBounds = bounds && ['x', 'y', 'width', 'height'].every(key => Number.isFinite(bounds[key]))
  const display = hasBounds ? screen.getDisplayMatching(bounds) : screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
  const area = display.workArea
  const width = Math.min(area.width, Math.max(340, Math.min(bounds?.width || 420, 640)))
  const height = Math.min(area.height, Math.max(500, bounds?.height || 900))
  const x = hasBounds ? Math.max(area.x, Math.min(bounds.x, area.x + area.width - width)) : Math.max(area.x, area.x + area.width - width - 22)
  const y = hasBounds ? Math.max(area.y, Math.min(bounds.y, area.y + area.height - height)) : area.y + Math.max(0, Math.round((area.height - height) / 2))

  window = new BrowserWindow({
    x, y, width, height,
    minWidth: Math.min(340, area.width), minHeight: Math.min(500, area.height), maxWidth: 640,
    title: 'Biomon', icon, show: false, frame: false, maximizable: false, fullscreenable: false,
    alwaysOnTop: saved.pinned === true, backgroundColor: '#101113',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false },
  })
  if (process.platform === 'linux') {
    // Refresh Chromium's caption actions before showing the window.
    window.setMaximizable(false)
    window.setResizable(false)
    window.setResizable(true)
  }
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (event, url) => {
    if (url !== pageUrl) event.preventDefault()
  })
  window.once('ready-to-show', () => window.show())
  window.on('close', saveWindowState)
  window.on('closed', () => { window = undefined })
  window.loadFile(page).catch(error => {
    console.error('Could not load Biomon:', error)
    app.quit()
  })
}

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!window) return
    if (window.isMinimized()) window.restore()
    window.show()
    window.focus()
  })
  app.whenReady().then(() => {
    nativeTheme.themeSource = 'dark'
    session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
    session.defaultSession.setPermissionCheckHandler(() => false)
    session.defaultSession.webRequest.onHeadersReceived({ urls: ['file:///*'] }, (details, callback) => {
      if (details.url !== pageUrl) return callback({ responseHeaders: details.responseHeaders })
      callback({
        responseHeaders: {
          ...details.responseHeaders,
          'Content-Security-Policy': ["default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src https://data-api.binance.vision wss://data-stream.binance.vision https://fapi.binance.com https://dapi.binance.com wss://fstream.binance.com wss://dstream.binance.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"],
        },
      })
    })
    ipcMain.handle('biomon:window', (event, action) => {
      if (!window || event.sender !== window.webContents || event.senderFrame?.url !== pageUrl) return
      if (action === 'pinned') return window.isAlwaysOnTop()
      if (action === 'pin') {
        window.setAlwaysOnTop(!window.isAlwaysOnTop())
        return window.isAlwaysOnTop()
      }
      if (action === 'minimize') window.minimize()
      if (action === 'close') window.close()
    })
    createWindow()
    app.on('activate', () => { if (!window) createWindow() })
  })
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
}
