import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'
import { captureInstallPrompt } from './lib/install'
import { applyTheme, watchSystemTheme } from './lib/theme'

// La página de aprobación del cliente siempre se ve en modo claro y no ofrece instalar la app
if (!window.location.pathname.startsWith('/aprobar/')) {
  captureInstallPrompt()
  applyTheme()
  watchSystemTheme()
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
