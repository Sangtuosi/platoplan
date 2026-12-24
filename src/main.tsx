import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { LegalPage, isLegalPath } from './LegalPage.tsx'

const path = window.location.pathname

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isLegalPath(path) ? <LegalPage path={path} /> : <App />}
  </StrictMode>,
)
