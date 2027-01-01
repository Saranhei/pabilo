import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/averia-serif-libre/latin-400.css'
import '@fontsource/averia-serif-libre/latin-700.css'
import '@fontsource/mansalva/latin-400.css'
import '@fontsource/homemade-apple/latin-400.css'
import '@fontsource/rye/latin-400.css'
import '@fontsource/gorditas/latin-400.css'
import './ui/styles.css'
import { App } from './ui/App'
import { paintBackdrops } from './ui/backdrops'

paintBackdrops()
createRoot(document.getElementById('app')!).render(<StrictMode><App /></StrictMode>)

// Le pide al navegador que no borre las velas si necesita espacio.
void navigator.storage?.persist?.()
if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register('sw.js')
