import { StrictMode, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/plus-jakarta-sans'
import '@fontsource-variable/jetbrains-mono'
import './styles/index.css'
import App from './App.jsx'

let DesignLabPage;
if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('design_lab')) {
  const pages = import.meta.glob('./__design_lab/page.jsx')
  const load = pages['./__design_lab/page.jsx']
  if (load) DesignLabPage = lazy(load)
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {DesignLabPage ? (
      <Suspense fallback={null}>
        <DesignLabPage />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
)
