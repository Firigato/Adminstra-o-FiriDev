// Tema claro/escuro: CLARO por padrão (pedido do Firi); a escolha fica salva no aparelho.
// A chave mudou (v3) para todo mundo começar no claro, mesmo quem tinha escolhido o preto antes.
export type Tema = 'claro' | 'escuro'
const CHAVE = 'firidev-tema-v3'

export function temaAtual(): Tema {
  return document.documentElement.classList.contains('dark') ? 'escuro' : 'claro'
}
export function aplicarTema(t: Tema, salvar = false) {
  const el = document.documentElement
  el.classList.toggle('dark', t === 'escuro')
  el.dataset.theme = t === 'escuro' ? 'dark' : 'light'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'escuro' ? '#0b0b0d' : '#ffffff')
  window.dispatchEvent(new Event('firidev-tema'))
  if (salvar) try { localStorage.setItem(CHAVE, t) } catch { /* modo privado */ }
}
export function iniciarTema() {
  let salvo: string | null = null
  try { salvo = localStorage.getItem(CHAVE) } catch { /* modo privado */ }
  aplicarTema(salvo === 'escuro' ? 'escuro' : 'claro')
}
