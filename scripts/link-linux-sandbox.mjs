import { renameSync, statSync, symlinkSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const chromeSandbox = '/opt/google/chrome/chrome-sandbox'
const packagedSandbox = fileURLToPath(new URL('../release/Biomon-linux-x64/chrome-sandbox', import.meta.url))

function isInstalledSandbox(path) {
  const info = statSync(path, { throwIfNoEntry: false })
  return info?.isFile() && info.uid === 0 && (info.mode & 0o4122) === 0o4100
}

// Ubuntu's AppArmor policy may require an installed Chromium sandbox helper.
if (process.platform === 'linux' && isInstalledSandbox(chromeSandbox) && !isInstalledSandbox(packagedSandbox)) {
  const temporaryLink = packagedSandbox + '.' + process.pid
  symlinkSync(chromeSandbox, temporaryLink)
  renameSync(temporaryLink, packagedSandbox)
}
