import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'
import { iniciarTema } from './lib/tema'
import { iniciarOculto } from './lib/oculto'

iniciarTema()
iniciarOculto()

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
