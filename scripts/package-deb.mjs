import { execFileSync } from 'node:child_process'
import { chmodSync, copyFileSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { packager } from '@electron/packager'

const root = fileURLToPath(new URL('../', import.meta.url))
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const release = join(root, 'release')
const filename = 'biomon_' + version + '_amd64.deb'

const dependencies = [
  'libasound2t64 | libasound2', 'libatk-bridge2.0-0t64 | libatk-bridge2.0-0',
  'libatk1.0-0t64 | libatk1.0-0', 'libatspi2.0-0t64 | libatspi2.0-0', 'libc6 (>= 2.35)',
  'libcairo2', 'libcups2t64 | libcups2', 'libdbus-1-3', 'libexpat1', 'libgbm1', 'libgcc-s1',
  'libglib2.0-0t64 | libglib2.0-0', 'libgtk-3-0t64 | libgtk-3-0', 'libnspr4', 'libnss3',
  'libpango-1.0-0', 'libudev1', 'libx11-6', 'libxcb1', 'libxcomposite1', 'libxdamage1',
  'libxext6', 'libxfixes3', 'libxkbcommon0', 'libxrandr2', 'hicolor-icon-theme',
]

mkdirSync(release, { recursive: true })
const staging = mkdtempSync(join(release, '.deb-'))
try {
  const [bundle] = await packager({
    dir: root, out: join(staging, 'bundle'), name: 'Biomon', platform: 'linux', arch: 'x64',
    asar: true, prune: false,
    ignore: /^\/(?!desktop(?:\/|$)|dist(?:\/|$)|package\.json$).+/,
  })

  const tree = join(staging, 'biomon')
  const app = join(tree, 'usr/lib/biomon')
  const applications = join(tree, 'usr/share/applications')
  const icons = join(tree, 'usr/share/icons/hicolor/256x256/apps')
  const control = join(tree, 'DEBIAN')
  for (const directory of [join(tree, 'usr/lib'), applications, icons, control]) {
    mkdirSync(directory, { recursive: true, mode: 0o755 })
  }
  renameSync(bundle, app)
  chmodSync(app, 0o755)
  const desktopEntry = join(applications, 'biomon.desktop')
  const icon = join(icons, 'biomon.png')
  copyFileSync(join(root, 'packaging/biomon.desktop'), desktopEntry)
  copyFileSync(join(root, 'public/biomon.png'), icon)
  for (const file of [desktopEntry, icon, join(app, 'resources/app.asar')]) {
    chmodSync(file, 0o644)
  }

  // dpkg installs Electron's own helper under a root-owned application directory.
  const sandbox = join(app, 'chrome-sandbox')
  if (!lstatSync(sandbox).isFile()) throw new Error('Electron sandbox helper must be a regular file')
  chmodSync(sandbox, 0o4755)

  const installedSize = execFileSync('du', ['-sk', tree], { encoding: 'utf8' }).split(/\s+/)[0]
  writeFileSync(join(control, 'control'), [
    'Package: biomon',
    'Version: ' + version,
    'Section: utils',
    'Priority: optional',
    'Architecture: amd64',
    'Maintainer: Biomon Packaging <biomon@localhost>',
    'Installed-Size: ' + installedSize,
    'Depends: ' + dependencies.join(', '),
    'Recommends: fonts-noto-cjk',
    'Description: Desktop cryptocurrency market monitor',
    ' A compact desktop watchlist with Binance spot and perpetual futures',
    ' prices and charts. Includes the Electron runtime.',
    '',
  ].join('\n'), { mode: 0o644 })

  const output = join(staging, filename)
  execFileSync('dpkg-deb', ['--root-owner-group', '--threads-max=2', '--build', tree, output], { stdio: 'inherit' })
  renameSync(output, join(release, filename))
  console.log('Built ' + join(release, filename))
} finally {
  rmSync(staging, { recursive: true })
}
