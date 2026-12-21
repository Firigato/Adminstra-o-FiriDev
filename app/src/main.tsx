import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'
import { iniciarOculto } from './lib/oculto'
import { iniciarTema } from './lib/tema'

iniciarTema()
iniciarOculto()

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
