import { createRoot } from 'react-dom/client'
import { Theme } from '@astryxdesign/core/theme'
import '@astryxdesign/core/reset.css'
import '@astryxdesign/core/astryx.css'
import '@fontsource-variable/inter/wght.css'
import '@fontsource-variable/jetbrains-mono/wght.css'
import { defaultThemeSlug, themes } from './astryx-themes'
import { App } from './App'
import './style.css'

if (window.biomonDesktop) document.documentElement.dataset.desktop = 'true'

createRoot(document.getElementById('root')!).render(
  <Theme theme={themes[defaultThemeSlug]} mode="dark"><App/></Theme>,
)
