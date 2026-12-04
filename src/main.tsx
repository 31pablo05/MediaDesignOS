import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'
import { captureInstallPrompt } from './lib/install'
import { applyTheme, watchSystemTheme } from './lib/theme'

captureInstallPrompt()
applyTheme()
watchSystemTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
