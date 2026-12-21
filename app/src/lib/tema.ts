// Tema claro/escuro: PRETO por padrão (pedido do Firi); a escolha fica salva no aparelho.
// A chave mudou (v2) para todo mundo começar no preto, mesmo quem tinha escolhido o claro antes.
export type Tema = 'claro' | 'escuro'
const CHAVE = 'firidev-tema-v2'

export function temaAtual(): Tema {
  return document.documentElement.classList.contains('dark') ? 'escuro' : 'claro'
}
export function aplicarTema(t: Tema, salvar = false) {
  const el = document.documentElement
  el.classList.toggle('dark', t === 'escuro')
  el.dataset.theme = t === 'escuro' ? 'dark' : 'light'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'escuro' ? '#000000' : '#ffffff')
  window.dispatchEvent(new Event('firidev-tema'))
  if (salvar) try { localStorage.setItem(CHAVE, t) } catch { /* modo privado */ }
}
export function iniciarTema() {
  let salvo: string | null = null
  try { salvo = localStorage.getItem(CHAVE) } catch { /* modo privado */ }
  aplicarTema(salvo === 'claro' ? 'claro' : 'escuro')
}
