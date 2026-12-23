// Comprovante em tela cheia, no ritmo de um Pix: a tela pisca branca a partir do botão, o check
// aparece, e o recibo sai impresso por uma fenda. Só transform/opacity; roda uma vez e para.
import { Check, Copy, Share2 } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Gato, type Item } from '@/gato'
import { brl } from '@/lib/fmt'

export type Comprovante = {
  titulo: string
  /** nome do recibo, em letra miúda no topo do papel */
  tipo: string
  valor: number
  /** o que aparece no lugar do valor quando ele é zero */
  semValor?: string
  linhas: [string, string | null | undefined][]
  /** linhas que ficam só na tela, fora do texto compartilhado */
  internas?: [string, string | null | undefined][]
  item?: Item
}

const ACAO = 'inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full px-6 text-[15px] font-bold transition active:scale-[.97] [&_svg]:size-[18px]'

let mostrar: (c: Comprovante) => void = () => {}
export const abrirComprovante = (c: Comprovante) => mostrar(c)

const cheias = (l: Comprovante['linhas'] = []) => l.filter((x): x is [string, string] => Boolean(x[1]))
const texto = (c: Comprovante) => [`FiriDev · ${c.tipo}`, '', c.valor ? `Valor: ${brl(c.valor)}` : c.semValor, ...cheias(c.linhas).map(([r, v]) => `${r}: ${v}`)].filter((x) => x !== undefined).join('\n')

export function ComprovanteHost() {
  const [c, setC] = useState<(Comprovante & { n: number }) | null>(null)
  const [saindo, setSaindo] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const caixa = useRef<HTMLDivElement>(null)
  const voltar = useRef<HTMLElement | null>(null)
  useEffect(() => {
    mostrar = (x) => {
      voltar.current = document.activeElement as HTMLElement | null
      setSaindo(false); setCopiado(false); setC({ ...x, n: Date.now() })
      try { navigator.vibrate?.([16, 60, 30]) } catch { /* sem vibração */ }
    }
    return () => { mostrar = () => {} }
  }, [])
  useEffect(() => {
    if (!c) return
    // a janela do formulário devolve o foco ao fechar; o comprovante pega o foco logo depois
    const f = setTimeout(() => caixa.current?.focus(), 260)
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSaindo(true)
      if (e.key !== 'Tab' || !caixa.current) return
      const b = [...caixa.current.querySelectorAll<HTMLElement>('button')], i = b.indexOf(document.activeElement as HTMLElement)
      e.preventDefault(); b[(i + (e.shiftKey ? b.length - 1 : 1) + (i < 0 && e.shiftKey ? 1 : 0)) % b.length]?.focus()
    }
    addEventListener('keydown', tecla)
    return () => { clearTimeout(f); removeEventListener('keydown', tecla) }
  }, [c])
  useEffect(() => {
    if (!saindo) return
    const t = setTimeout(() => { setC(null); if (voltar.current?.isConnected) voltar.current.focus() }, 300)
    return () => clearTimeout(t)
  }, [saindo])
  if (!c) return null

  async function compartilhar() {
    if (!c) return
    const text = texto(c)
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share({ text })
      await navigator.clipboard.writeText(text)
      setCopiado(true)
    } catch { /* a pessoa fechou o menu de compartilhar */ }
  }
  const celular = 'share' in navigator && matchMedia('(pointer: coarse)').matches
  const linha = ([r, v]: [string, string], i: number) => (
    <div key={r} className="comp-linha flex items-baseline justify-between gap-5 border-t border-dashed border-black/20 py-2.5 text-[14px]" style={{ '--i': i } as CSSProperties}>
      <dt className="shrink-0 text-black/60">{r}</dt><dd className="m-0 min-w-0 text-right font-semibold break-words">{v}</dd>
    </div>
  )
  const publicas = cheias(c.linhas), internas = cheias(c.internas)

  return (
    <div key={c.n} ref={caixa} tabIndex={-1} role="dialog" aria-modal="true" aria-label={c.titulo} data-glass-skip=""
      className={`comp entrada-cores fixed inset-0 z-[100] overflow-x-hidden overflow-y-auto overscroll-contain bg-[#111113] text-[#f4f4f6] outline-none ${saindo ? 'comp-sai' : ''}`}>
      <span className="comp-luz pointer-events-none fixed rounded-full bg-[#f4f4f6]" aria-hidden />
      <span className="comp-preto pointer-events-none fixed rounded-full bg-[#111113]" aria-hidden />
      <div className="relative mx-auto grid min-h-full w-[min(400px,calc(100%-2rem))] content-center justify-items-center py-6">
        {/* gato surgindo de trás da fenda, com o check na frente */}
        <div className="relative h-[112px] w-full" aria-hidden>
          <span className="absolute inset-x-0 top-0 bottom-0 grid place-items-end justify-center overflow-hidden">
            <span className="comp-gato block"><Gato humor="olhando" item={c.item} tamanho={132} className="-mb-[14px] block" /></span>
          </span>
        </div>
        <span className="comp-check absolute z-[3] grid size-[52px] place-items-center rounded-full bg-[#b8f34a]" aria-hidden>
          <svg viewBox="0 0 60 60" className="size-[30px]" fill="none" stroke="#0a0a0b" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round"><path className="festa-check" d="M15 31 L26 42 L46 19" pathLength={1} /></svg>
        </span>
        <span className="comp-fenda relative z-[2] block h-[10px] w-full rounded-full border border-white/25 bg-[#1b1b1f]" aria-hidden />
        <div className="-mt-[5px] w-[calc(100%-28px)] overflow-hidden">
          <div className="comp-papel bg-[#f4f4f6] px-5 pt-8 pb-9 text-[#0a0a0b]">
            <h2 className="m-0 text-center text-[22px] font-extrabold tracking-[-0.04em] leading-tight text-balance">{c.titulo}</h2>
            <p className="mt-2.5 mb-5 text-center text-[40px] leading-none font-black tracking-[-0.05em] tabular-nums">{c.valor ? brl(c.valor) : <span className="text-[24px]">{c.semValor}</span>}</p>
            <dl className="m-0">{[...publicas, ...internas].map(linha)}</dl>
            <div className="mt-1 flex items-center justify-between gap-3 border-t border-dashed border-black/20 pt-4">
              <span className="flex items-center gap-2 text-[13px] font-semibold"><Gato soCabeca tamanho={28} />FiriDev</span>
              <span className="font-mono text-[11px] text-black/60">{c.tipo}</span>
            </div>
          </div>
        </div>
        <div className="comp-acoes mt-6 flex w-full gap-2.5 *:flex-1">
          <button type="button" onClick={compartilhar} className={`${ACAO} bg-white/12 text-[#f4f4f6] hover:bg-white/20`}>
            {copiado ? <><Check />Copiado</> : celular ? <><Share2 />Compartilhar</> : <><Copy />Copiar</>}
          </button>
          <button type="button" onClick={() => setSaindo(true)} className={`${ACAO} bg-[#b8f34a] text-[#111113] hover:brightness-105`}>Concluir</button>
        </div>
        <span role="status" className="sr-only">{copiado ? 'Comprovante copiado' : c.titulo}</span>
      </div>
    </div>
  )
}
