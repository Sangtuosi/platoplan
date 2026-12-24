import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { LegalPage, isLegalPath } from './LegalPage.tsx'
import { registerSW } from 'virtual:pwa-register'

// Instalada en el móvil, la app puede pasar días sin cerrarse: al volver a ella se busca la versión nueva
registerSW({
  immediate: true,
  onRegisteredSW: (_url, registration) => document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') registration?.update().catch(() => {})
  }),
})

const path = window.location.pathname

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isLegalPath(path) ? <LegalPage path={path} /> : <App />}
  </StrictMode>,
)
