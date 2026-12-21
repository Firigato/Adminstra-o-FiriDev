// Esconder valores: uma classe no <html> borra tudo que é dinheiro; a escolha fica salva no aparelho.
import { useSyncExternalStore } from 'react'

const CHAVE = 'firidev-oculto', EVENTO = 'firidev-oculto'
const ler = () => document.documentElement.classList.contains('oculto')

export function iniciarOculto() {
  try { document.documentElement.classList.toggle('oculto', localStorage.getItem(CHAVE) === '1') } catch { /* modo privado */ }
}
export function alternarOculto() {
  const novo = !ler()
  document.documentElement.classList.toggle('oculto', novo)
  try { localStorage.setItem(CHAVE, novo ? '1' : '0') } catch { /* modo privado */ }
  window.dispatchEvent(new Event(EVENTO))
}
export const useOculto = () => useSyncExternalStore((f) => { addEventListener(EVENTO, f); return () => removeEventListener(EVENTO, f) }, ler)
