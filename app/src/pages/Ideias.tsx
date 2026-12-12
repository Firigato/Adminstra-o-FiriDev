// Ideias: lousa infinita dos sócios. Mistura de Miro (lousa que arrasta, dá zoom, notas
// coloridas ligadas por setas) com Obsidian (lista de notas, busca, links [[Título]] e
// "citado em"). Tudo com transform na GPU: arrastar e dar zoom não trava.
import { ArrowRight, CheckSquare, Copy, Hand, Link2, ListTree, Maximize, Minus, PanelLeft, Pencil, Plus, Search, StickyNote, Trash2, Type, X } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as PE, type ReactNode } from 'react'
import { API } from '@/lib/api'
import { GatoNaBorda } from '@/gato'
import { avisar, Botao, confirmar, Falha, Topo } from '@/ui'

type Cor = 'amarelo' | 'lima' | 'rosa' | 'azul' | 'roxo' | 'branco'
type Ideia = { id: string; titulo: string; texto: string; cor: Cor; tipo: 'nota' | 'tarefa' | 'titulo'; feito: boolean; x: number; y: number; largura: number; created_at?: string }
type Lig = { id: string; de: string; para: string }
type Vista = { x: number; y: number; z: number }
type Sel = { tipo: 'nota' | 'lig'; id: string } | null

const CORES: Record<Cor, string> = {
  amarelo: 'bg-[#fff3b0] dark:bg-[#3b3414] border-[#f1df7a] dark:border-[#5d5220]',
  lima: 'bg-[#e4fab4] dark:bg-[#26330f] border-[#c7ec7a] dark:border-[#3f5518]',
  rosa: 'bg-[#ffdbe5] dark:bg-[#3d1e28] border-[#f9b6c8] dark:border-[#5e2d3d]',
  azul: 'bg-[#d9ecff] dark:bg-[#142a3f] border-[#a9d2fb] dark:border-[#244766]',
  roxo: 'bg-[#ebdfff] dark:bg-[#29203f] border-[#cdb6fb] dark:border-[#433466]',
  branco: 'bg-white dark:bg-[#26262a] border-black/10 dark:border-white/15',
}
const BOLINHA: Record<Cor, string> = { amarelo: '#ffd84d', lima: '#b8f34a', rosa: '#ff8fab', azul: '#7cc8ff', roxo: '#b48cff', branco: '#e4e4e7' }
const MIN_Z = 0.25, MAX_Z = 2
const lim = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
// Enquanto as tabelas não existem no Supabase, a lousa guarda as notas neste aparelho.
const CHAVE = 'firidev-ideias-local'
const LOCAL = {
  ler(): { ideias: Ideia[]; ligacoes: Lig[] } { try { return JSON.parse(localStorage.getItem(CHAVE) || '') } catch { return { ideias: [], ligacoes: [] } } },
  gravar(d: { ideias: Ideia[]; ligacoes: Lig[] }) { localStorage.setItem(CHAVE, JSON.stringify(d)) },
  async listarIdeias() { return { data: LOCAL.ler(), error: null } },
  async salvarIdeia(i: any) {
    const d = LOCAL.ler(), atual = i.id && d.ideias.find((x) => x.id === i.id)
    if (atual) { Object.assign(atual, i); LOCAL.gravar(d); return { data: atual, error: null } }
    const nova = { id: crypto.randomUUID(), titulo: '', texto: '', cor: 'amarelo', tipo: 'nota', feito: false, x: 0, y: 0, largura: 240, created_at: new Date().toISOString(), ...i }
    d.ideias.push(nova); LOCAL.gravar(d); return { data: nova, error: null }
  },
  async apagarIdeia(id: string) { const d = LOCAL.ler(); d.ideias = d.ideias.filter((x) => x.id !== id); d.ligacoes = d.ligacoes.filter((l) => l.de !== id && l.para !== id); LOCAL.gravar(d); return { data: null, error: null } },
  async ligarIdeias(de: string, para: string) { const d = LOCAL.ler(), l = { id: crypto.randomUUID(), de, para }; d.ligacoes.push(l); LOCAL.gravar(d); return { data: l, error: null } },
  async desligarIdeias(id: string) { const d = LOCAL.ler(); d.ligacoes = d.ligacoes.filter((l) => l.id !== id); LOCAL.gravar(d); return { data: null, error: null } },
}
const links = (t: string) => [...t.matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1].trim().toLowerCase())

export function Ideias() {
  const [ideias, setIdeias] = useState<Ideia[]>([])
  const [ligs, setLigs] = useState<Lig[]>([])
  const [erro, setErro] = useState<{ message: string } | null>(null)
  const [carregado, setCarregado] = useState(false)
  const [vista, setVista] = useState<Vista>({ x: 0, y: 0, z: 1 })
  const [voando, setVoando] = useState(false)
  const [sel, setSel] = useState<Sel>(null)
  const [editando, setEditando] = useState<string | null>(null)
  const [ligando, setLigando] = useState<string | null>(null)
  const [busca, setBusca] = useState('')
  const [lista, setLista] = useState(() => typeof window !== 'undefined' && window.innerWidth >= 1024)
  const [alturas, setAlturas] = useState<Record<string, number>>({})
  const [novas, setNovas] = useState<Set<string>>(new Set())
  const [mouse, setMouse] = useState<{ x: number; y: number } | null>(null)
  const area = useRef<HTMLDivElement>(null)
  const vistaRef = useRef(vista); vistaRef.current = vista
  const ideiasRef = useRef(ideias); ideiasRef.current = ideias

  const [local, setLocal] = useState(false)
  const fonte: any = local ? LOCAL : API
  const carregar = useCallback(async () => {
    let r = await API.listarIdeias()
    if (r.error && /Falta criar as tabelas/.test(r.error.message)) { setLocal(true); r = await LOCAL.listarIdeias() }
    if (r.error) { setErro(r.error); setCarregado(true); return }
    setErro(null); setIdeias(r.data.ideias); setLigs(r.data.ligacoes); setCarregado(true)
  }, [])
  useEffect(() => { carregar() }, [carregar])

  // ---------- vista: converter tela <-> lousa
  const paraLousa = (cx: number, cy: number) => {
    const r = area.current!.getBoundingClientRect(), v = vistaRef.current
    return { x: (cx - r.left - v.x) / v.z, y: (cy - r.top - v.y) / v.z }
  }
  const zoomEm = (fator: number, cx?: number, cy?: number) => {
    const r = area.current!.getBoundingClientRect(), v = vistaRef.current
    const px = cx ?? r.left + r.width / 2, py = cy ?? r.top + r.height / 2
    const z = lim(v.z * fator, MIN_Z, MAX_Z), k = z / v.z
    setVista({ z, x: px - r.left - (px - r.left - v.x) * k, y: py - r.top - (py - r.top - v.y) * k })
  }
  const voar = (v: Vista) => { setVoando(true); setVista(v); setTimeout(() => setVoando(false), 520) }
  const encaixar = useCallback((animar = true) => {
    const el = area.current, l = ideiasRef.current
    if (!el) return
    const W = el.clientWidth, H = el.clientHeight
    if (!l.length) { (animar ? voar : setVista)({ x: W / 2 - 120, y: H / 2 - 80, z: 1 }); return }
    const x0 = Math.min(...l.map((i) => i.x)), y0 = Math.min(...l.map((i) => i.y))
    const x1 = Math.max(...l.map((i) => i.x + i.largura)), y1 = Math.max(...l.map((i) => i.y + (alturasRef.current[i.id] || 140)))
    // deixa espaço pra barra de ferramentas da esquerda e pro zoom embaixo
    const z = lim(Math.min((W - 150) / (x1 - x0 || 1), (H - 130) / (y1 - y0 || 1)), W < 600 ? 0.5 : MIN_Z, 1.1)
    const v = { z, x: 30 + W / 2 - ((x0 + x1) / 2) * z, y: H / 2 - 10 - ((y0 + y1) / 2) * z };
    (animar ? voar : setVista)(v)
  }, [])
  const alturasRef = useRef(alturas); alturasRef.current = alturas
  const primeira = useRef(true)
  useLayoutEffect(() => { if (carregado && primeira.current) { primeira.current = false; encaixar(false) } }, [carregado, encaixar])
  const centrar = (i: Ideia) => {
    const el = area.current!, z = Math.max(vistaRef.current.z, 0.9)
    voar({ z, x: el.clientWidth / 2 - (i.x + i.largura / 2) * z, y: el.clientHeight / 2 - (i.y + (alturas[i.id] || 120) / 2) * z })
    setSel({ tipo: 'nota', id: i.id })
    if (window.innerWidth < 1024) setLista(false)
  }

  // ---------- roda do mouse / trackpad: ctrl ou roda de mouse = zoom, dois dedos = arrastar
  useEffect(() => {
    const el = area.current
    if (!el) return
    const roda = (e: WheelEvent) => {
      if ((e.target as HTMLElement).closest('textarea, input, .ideia-rola')) return
      e.preventDefault()
      const mouseRoda = e.deltaMode === 1 || (Math.abs(e.deltaY) >= 50 && e.deltaX === 0 && Number.isInteger(e.deltaY))
      if (e.ctrlKey || e.metaKey || mouseRoda) zoomEm(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX, e.clientY)
      else setVista((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }))
    }
    el.addEventListener('wheel', roda, { passive: false })
    return () => el.removeEventListener('wheel', roda)
  })

  // ---------- arrastar a lousa (1 dedo / mouse) e pinça (2 dedos)
  const toques = useRef(new Map<number, { x: number; y: number }>())
  const pinca = useRef<{ d: number; z: number } | null>(null)
  const arrasto = useRef<{ x: number; y: number; vx: number; vy: number; mexeu: boolean } | null>(null)
  const fundoDown = (e: PE<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('[data-ideia], [data-ui]')) return
    area.current!.setPointerCapture(e.pointerId)
    toques.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (toques.current.size === 2) {
      const [a, b] = [...toques.current.values()]
      pinca.current = { d: Math.hypot(a.x - b.x, a.y - b.y), z: vistaRef.current.z }
      arrasto.current = null
    } else {
      arrasto.current = { x: e.clientX, y: e.clientY, vx: vistaRef.current.x, vy: vistaRef.current.y, mexeu: false }
    }
  }
  const fundoMove = (e: PE<HTMLDivElement>) => {
    if (ligando) setMouse(paraLousa(e.clientX, e.clientY))
    if (!toques.current.has(e.pointerId)) return
    toques.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pinca.current && toques.current.size === 2) {
      const [a, b] = [...toques.current.values()]
      const d = Math.hypot(a.x - b.x, a.y - b.y)
      zoomEm((pinca.current.z * (d / pinca.current.d)) / vistaRef.current.z, (a.x + b.x) / 2, (a.y + b.y) / 2)
      return
    }
    const a = arrasto.current
    if (!a) return
    const dx = e.clientX - a.x, dy = e.clientY - a.y
    if (Math.abs(dx) + Math.abs(dy) > 3) a.mexeu = true
    if (a.mexeu) setVista((v) => ({ ...v, x: a.vx + dx, y: a.vy + dy }))
  }
  const fundoUp = (e: PE<HTMLDivElement>) => {
    toques.current.delete(e.pointerId)
    if (toques.current.size < 2) pinca.current = null
    const a = arrasto.current
    if (a && !a.mexeu && !(e.target as HTMLElement).closest('[data-ideia], [data-ui]')) { setSel(null); setLigando(null); setEditando(null) }
    arrasto.current = null
  }

  // ---------- criar, salvar, apagar
  const criar = async (parcial: Partial<Ideia>, editar = true) => {
    const el = area.current!
    const centro = paraLousa(el.getBoundingClientRect().left + el.clientWidth / 2, el.getBoundingClientRect().top + el.clientHeight / 2)
    const largura = parcial.tipo === 'titulo' ? 360 : 240
    const nova = { titulo: '', texto: '', cor: 'amarelo' as Cor, tipo: 'nota' as const, feito: false, largura,
      x: Math.round(centro.x - largura / 2 + (Math.random() - 0.5) * 40), y: Math.round(centro.y - 60 + (Math.random() - 0.5) * 40), ...parcial }
    const r = await fonte.salvarIdeia(nova)
    if (r.error) { avisar(r.error.message, 'erro'); return }
    setIdeias((l) => [...l, r.data]); setNovas((s) => new Set(s).add(r.data.id))
    setSel({ tipo: 'nota', id: r.data.id }); if (editar) setEditando(r.data.id)
    return r.data as Ideia
  }
  const salvar = async (id: string, campos: Partial<Ideia>) => {
    setIdeias((l) => l.map((i) => (i.id === id ? { ...i, ...campos } : i)))
    const r = await fonte.salvarIdeia({ id, ...campos })
    if (r.error) avisar(r.error.message, 'erro')
  }
  const apagar = async (id: string) => {
    const i = ideias.find((x) => x.id === id)
    if (i && (i.titulo || i.texto) && !(await confirmar('Apagar nota?', `"${i.titulo || 'Sem título'}" e as setas dela somem da lousa.`, 'Apagar'))) return
    const r = await fonte.apagarIdeia(id)
    if (r.error) return avisar(r.error.message, 'erro')
    setIdeias((l) => l.filter((x) => x.id !== id)); setLigs((l) => l.filter((x) => x.de !== id && x.para !== id))
    setSel(null); setEditando(null)
  }
  const ligar = async (de: string, para: string) => {
    setLigando(null); setMouse(null)
    if (de === para) return
    if (ligs.some((l) => (l.de === de && l.para === para))) return avisar('Essas notas já estão ligadas.')
    const r = await fonte.ligarIdeias(de, para)
    if (r.error) return avisar(r.error.message, 'erro')
    setLigs((l) => [...l, r.data]); setSel({ tipo: 'lig', id: r.data.id })
  }
  const desligar = async (id: string) => {
    const r = await fonte.desligarIdeias(id)
    if (r.error) return avisar(r.error.message, 'erro')
    setLigs((l) => l.filter((x) => x.id !== id)); setSel(null)
  }
  const irPara = async (titulo: string, perto?: Ideia) => {
    const alvo = ideias.find((i) => i.titulo.trim().toLowerCase() === titulo.trim().toLowerCase())
    if (alvo) return centrar(alvo)
    const nova = await criar({ titulo, ...(perto ? { x: perto.x + perto.largura + 60, y: perto.y } : {}) }, false)
    if (nova && perto) await ligar(perto.id, nova.id)
    if (nova) centrar(nova)
  }

  // ---------- teclado: Delete apaga, Esc cancela, N cria nota
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, [contenteditable], [role=dialog]')) return
      if (e.key === 'Escape') { setLigando(null); setSel(null); setEditando(null) }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { e.preventDefault(); sel.tipo === 'nota' ? apagar(sel.id) : desligar(sel.id) }
      else if (e.key.toLowerCase() === 'n' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); criar({}) }
      else if (e.key === '+' || e.key === '=') zoomEm(1.2)
      else if (e.key === '-') zoomEm(1 / 1.2)
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  })

  // ---------- alturas reais das notas (pras setas acharem a borda)
  const ro = useRef<ResizeObserver | null>(null)
  useEffect(() => {
    ro.current = new ResizeObserver((es) => setAlturas((a) => {
      const n = { ...a }; let mudou = false
      for (const e of es) { const id = (e.target as HTMLElement).dataset.ideia!; const h = (e.target as HTMLElement).offsetHeight; if (n[id] !== h) { n[id] = h; mudou = true } }
      return mudou ? n : a
    }))
    return () => ro.current?.disconnect()
  }, [])
  const medir = useCallback((el: HTMLElement | null) => { if (el) ro.current?.observe(el) }, [])

  const filtradas = useMemo(() => {
    const t = busca.trim().toLowerCase()
    return ideias.filter((i) => !t || i.titulo.toLowerCase().includes(t) || i.texto.toLowerCase().includes(t))
      .sort((a, b) => (a.titulo || '~').localeCompare(b.titulo || '~'))
  }, [ideias, busca])
  const selNota = sel?.tipo === 'nota' ? ideias.find((i) => i.id === sel.id) : undefined
  const citadoEm = selNota ? ideias.filter((i) => i.id !== selNota.id && selNota.titulo && links(i.texto).includes(selNota.titulo.trim().toLowerCase())) : []
  const ligadas = selNota ? ligs.filter((l) => l.de === selNota.id || l.para === selNota.id).map((l) => ideias.find((i) => i.id === (l.de === selNota.id ? l.para : l.de))).filter(Boolean) as Ideia[] : []

  const centro = (i: Ideia) => ({ x: i.x + i.largura / 2, y: i.y + (alturas[i.id] || 120) / 2, hw: i.largura / 2, hh: (alturas[i.id] || 120) / 2 })
  const borda = (c: ReturnType<typeof centro>, dx: number, dy: number, folga = 8) => {
    const t = Math.min((c.hw + folga) / (Math.abs(dx) || 1e-6), (c.hh + folga) / (Math.abs(dy) || 1e-6))
    return { x: c.x + dx * t, y: c.y + dy * t }
  }
  // curva suave entre dois pontos + ponta da seta desenhada na mão (segue a cor da linha)
  const caminho = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const dx = b.x - a.x, dy = b.y - a.y, k = 0.12
    const c = { x: (a.x + b.x) / 2 - dy * k, y: (a.y + b.y) / 2 + dx * k }
    const ang = Math.atan2(b.y - c.y, b.x - c.x), L = 13, W = 6.5
    const ux = Math.cos(ang), uy = Math.sin(ang)
    const base = { x: b.x - ux * L, y: b.y - uy * L }
    return {
      d: `M${a.x},${a.y} Q${c.x},${c.y} ${base.x + ux * 2},${base.y + uy * 2}`,
      ponta: `M${b.x},${b.y} L${base.x - uy * W},${base.y + ux * W} L${base.x + uy * W},${base.y - ux * W} Z`,
    }
  }

  const tamanhoGrade = 26 * vista.z
  const estiloArea = { backgroundSize: `${tamanhoGrade}px ${tamanhoGrade}px`, backgroundPosition: `${vista.x}px ${vista.y}px` } as CSSProperties
  const origem = ligando ? ideias.find((i) => i.id === ligando) : undefined

  return (
    <>
      <Topo titulo="Ideias" acoes={<>
        <Botao onClick={() => setLista((v) => !v)}><PanelLeft />Notas</Botao>
        <Botao tom="principal" onClick={() => criar({})}><Plus />Nova nota</Botao>
      </>} />
      <div className="relative flex h-[calc(100dvh-190px)] min-h-[440px] gap-3 sm:h-[calc(100dvh-170px)]">
        {/* lista de notas (o lado Obsidian) */}
        <aside data-ui className={`ideias-lista z-20 flex w-[270px] shrink-0 flex-col gap-3 rounded-[26px] border border-black/[.05] bg-white p-3.5 shadow-[0_16px_36px_rgba(0,0,0,.08)] dark:border-white/15 dark:bg-[#232325]
          max-lg:absolute max-lg:top-0 max-lg:bottom-0 max-lg:left-0 ${lista ? 'ideias-lista-aberta' : 'max-lg:pointer-events-none max-lg:-translate-x-[110%] max-lg:opacity-0 lg:hidden'}`}>
          <div className="flex items-center justify-between px-1">
            <span className="flex items-center gap-2 text-[15px] font-extrabold tracking-[-0.02em]"><ListTree className="size-[18px]" />Notas <span className="rounded-full bg-tinta/8 px-2 text-[12px] font-bold text-tinta/60">{ideias.length}</span></span>
            <button type="button" aria-label="Fechar lista" onClick={() => setLista(false)} className="grid size-8 place-items-center rounded-full text-tinta/50 hover:bg-tinta/8 hover:text-tinta"><X className="size-4" /></button>
          </div>
          <label className="relative block">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-tinta/35" />
            <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar nas notas" aria-label="Buscar nas notas"
              className="w-full rounded-full border border-tinta/10 bg-tinta/[.04] py-2 pr-3 pl-9 text-[14px] text-tinta outline-none placeholder:text-tinta/35 focus:border-tinta/35" />
          </label>
          <div className="ideia-rola -mx-1 grid min-h-0 flex-1 content-start gap-1 overflow-y-auto px-1">
            {filtradas.map((i) => (
              <button key={i.id} type="button" onClick={() => centrar(i)}
                className={`flex items-center gap-2.5 rounded-[12px] px-2.5 py-2 text-left text-[14px] transition-colors ${sel?.id === i.id ? 'bg-tinta text-contra' : 'text-tinta/80 hover:bg-tinta/[.06]'}`}>
                <span className="size-2.5 shrink-0 rounded-full" style={{ background: BOLINHA[i.cor] }} />
                <span className={`min-w-0 flex-1 truncate ${i.tipo === 'tarefa' && i.feito ? 'line-through opacity-50' : ''} ${i.tipo === 'titulo' ? 'font-extrabold' : 'font-medium'}`}>{i.titulo || 'Sem título'}</span>
                {i.tipo === 'tarefa' && <CheckSquare className="size-3.5 shrink-0 opacity-50" />}
              </button>
            ))}
            {!filtradas.length && <p className="px-2 py-3 text-[13px] text-tinta/45">{busca ? 'Nada com esse nome.' : 'Nenhuma nota ainda.'}</p>}
          </div>
          {selNota && (
            <div key={selNota.id} className="ideias-painel grid max-h-[40%] gap-2 overflow-y-auto border-t border-tinta/8 pt-3 text-[13px]">
              <span className="text-[11px] font-semibold tracking-[.08em] text-tinta/45 uppercase">Ligações de "{selNota.titulo || 'Sem título'}"</span>
              {ligadas.length ? ligadas.map((i) => <button key={i.id} type="button" onClick={() => centrar(i)} className="flex items-center gap-1.5 truncate text-left font-medium hover:underline"><ArrowRight className="size-3.5 shrink-0 opacity-50" />{i.titulo || 'Sem título'}</button>)
                : <span className="text-tinta/40">Nenhuma seta ainda.</span>}
              {citadoEm.length > 0 && <>
                <span className="mt-1 text-[11px] font-semibold tracking-[.08em] text-tinta/45 uppercase">Citado em</span>
                {citadoEm.map((i) => <button key={i.id} type="button" onClick={() => centrar(i)} className="flex items-center gap-1.5 truncate text-left font-medium hover:underline"><Link2 className="size-3.5 shrink-0 opacity-50" />{i.titulo || 'Sem título'}</button>)}
              </>}
            </div>
          )}
        </aside>

        {/* lousa (o lado Miro) */}
        <div ref={area} onPointerDown={fundoDown} onPointerMove={fundoMove} onPointerUp={fundoUp} onPointerCancel={fundoUp}
          onDoubleClick={(e) => { if (!(e.target as HTMLElement).closest('[data-ideia], [data-ui]')) { const p = paraLousa(e.clientX, e.clientY); criar({ x: Math.round(p.x - 120), y: Math.round(p.y - 30) }) } }}
          className={`ideias-lousa relative min-w-0 flex-1 touch-none overflow-hidden rounded-[26px] border border-black/[.05] bg-[#fafafa] select-none dark:border-white/12 dark:bg-[#151517] ${voando ? 'ideias-voando' : ''} ${ligando ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}`}
          style={estiloArea}>
          <div className="ideias-mundo absolute top-0 left-0 origin-top-left" style={{ transform: `translate3d(${vista.x}px, ${vista.y}px, 0) scale(${vista.z})` }}>
            {/* setas */}
            <svg className="pointer-events-none absolute top-0 left-0 overflow-visible" width="1" height="1">
              {ligs.map((l) => {
                const a = ideias.find((i) => i.id === l.de), b = ideias.find((i) => i.id === l.para)
                if (!a || !b) return null
                const ca = centro(a), cb = centro(b), dx = cb.x - ca.x, dy = cb.y - ca.y
                const { d, ponta } = caminho(borda(ca, dx, dy, 4), borda(cb, -dx, -dy, 6))
                const ativa = sel?.tipo === 'lig' && sel.id === l.id
                return (
                  <g key={l.id} className={`ideia-seta ${ativa ? 'text-[#7cbf1e] dark:text-[#b8f34a]' : 'text-tinta/35'}`}>
                    <path d={d} fill="none" stroke="transparent" strokeWidth={18 / vista.z} className="pointer-events-auto cursor-pointer" data-ui
                      onPointerDown={(e) => { e.stopPropagation(); setSel({ tipo: 'lig', id: l.id }) }} />
                    <path d={d} fill="none" stroke="currentColor" strokeWidth={ativa ? 3.5 : 2.5} strokeLinecap="round" className="ideia-seta-linha" pathLength={1} />
                    <path d={ponta} fill="currentColor" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" className="ideia-seta-ponta" />
                  </g>
                )
              })}
              {origem && mouse && (() => {
                const c = centro(origem), { d, ponta } = caminho(borda(c, mouse.x - c.x, mouse.y - c.y, 4), mouse)
                return <g className="text-[#8fd61f]"><path d={d} fill="none" stroke="currentColor" strokeWidth={3} strokeDasharray="8 7" className="ideia-seta-viva" /><path d={ponta} fill="currentColor" /></g>
              })()}
            </svg>

            {ideias.map((i, n) => (
              <Nota key={i.id} i={i} n={n} z={vista.z} nova={novas.has(i.id)} medir={medir}
                selecionada={sel?.tipo === 'nota' && sel.id === i.id} editando={editando === i.id} ligando={!!ligando} origem={ligando === i.id}
                selecionar={() => { if (ligando) ligar(ligando, i.id); else { setSel({ tipo: 'nota', id: i.id }); if (editando !== i.id) setEditando(null) } }}
                editar={() => setEditando(i.id)} parar={() => setEditando(null)}
                mover={(x, y) => setIdeias((l) => l.map((k) => (k.id === i.id ? { ...k, x, y } : k)))}
                soltar={(x, y) => salvar(i.id, { x: Math.round(x), y: Math.round(y) })}
                redimensionar={(largura, fim) => { setIdeias((l) => l.map((k) => (k.id === i.id ? { ...k, largura } : k))); if (fim) salvar(i.id, { largura: Math.round(largura) }) }}
                salvar={(c) => salvar(i.id, c)} irPara={(t) => irPara(t, i)} />
            ))}

            {/* barra da nota selecionada */}
            {selNota && !ligando && (
              <div data-ui className="ideias-barra absolute z-30 flex items-center gap-1 rounded-full border border-black/10 bg-white p-1 shadow-[0_10px_30px_-8px_rgba(0,0,0,.35)] dark:border-white/15 dark:bg-[#2a2a2e]"
                style={{ left: selNota.x, top: selNota.y - 10, transform: `translateY(-100%) scale(${1 / vista.z})`, transformOrigin: 'bottom left' }}>
                {(Object.keys(CORES) as Cor[]).map((c) => (
                  <button key={c} type="button" aria-label={`Cor ${c}`} onClick={() => salvar(selNota.id, { cor: c })}
                    className={`size-6 rounded-full border-2 transition-transform hover:scale-110 ${selNota.cor === c ? 'border-tinta' : 'border-black/10 dark:border-white/20'}`} style={{ background: BOLINHA[c] }} />
                ))}
                <span className="mx-1 h-5 w-px bg-tinta/12" />
                <BotaoBarra rotulo="Editar" onClick={() => setEditando(selNota.id)}><Pencil /></BotaoBarra>
                <BotaoBarra rotulo="Ligar com outra nota (seta)" onClick={() => { setLigando(selNota.id); setEditando(null) }}><ArrowRight /></BotaoBarra>
                <BotaoBarra rotulo="Duplicar" onClick={() => { const { id, created_at, ...c } = selNota; void id; void created_at; criar({ ...c, x: selNota.x + 30, y: selNota.y + 30 }, false) }}><Copy /></BotaoBarra>
                <BotaoBarra rotulo="Apagar" perigo onClick={() => apagar(selNota.id)}><Trash2 /></BotaoBarra>
              </div>
            )}
          </div>

          {/* ferramentas (estilo Miro) */}
          <div data-ui className="ideias-ferramentas absolute top-1/2 left-3 z-20 grid -translate-y-1/2 gap-1 rounded-[20px] border border-black/10 bg-white p-1.5 shadow-[0_12px_30px_-10px_rgba(0,0,0,.3)] dark:border-white/15 dark:bg-[#2a2a2e]">
            <Ferramenta rotulo="Mover a lousa" ativo={!ligando} onClick={() => setLigando(null)}><Hand /></Ferramenta>
            <Ferramenta rotulo="Nota" onClick={() => criar({ cor: 'amarelo' })}><StickyNote /></Ferramenta>
            <Ferramenta rotulo="Tarefa" onClick={() => criar({ tipo: 'tarefa', cor: 'rosa' })}><CheckSquare /></Ferramenta>
            <Ferramenta rotulo="Título" onClick={() => criar({ tipo: 'titulo', cor: 'branco' })}><Type /></Ferramenta>
            <Ferramenta rotulo="Seta entre notas" ativo={!!ligando} onClick={() => { if (selNota) setLigando(selNota.id); else avisar('Toque numa nota e depois na seta (ou use a barrinha da nota).') }}><ArrowRight /></Ferramenta>
          </div>

          {/* zoom */}
          <div data-ui className="absolute right-3 bottom-3 z-20 flex items-center gap-1 rounded-full border border-black/10 bg-white p-1 shadow-[0_12px_30px_-10px_rgba(0,0,0,.3)] dark:border-white/15 dark:bg-[#2a2a2e]">
            <Ferramenta rotulo="Diminuir zoom" onClick={() => zoomEm(1 / 1.25)}><Minus /></Ferramenta>
            <button type="button" onClick={() => zoomEm(1 / vista.z)} className="min-w-[52px] rounded-full px-1 text-[13px] font-bold text-tinta/70 tabular-nums hover:text-tinta" aria-label="Zoom 100%">{Math.round(vista.z * 100)}%</button>
            <Ferramenta rotulo="Aumentar zoom" onClick={() => zoomEm(1.25)}><Plus /></Ferramenta>
            <Ferramenta rotulo="Ver tudo" onClick={() => encaixar()}><Maximize /></Ferramenta>
          </div>

          {local && (
            <div data-ui className="absolute top-3 right-3 z-20 max-w-[280px] rounded-[14px] border border-amber-400/30 bg-amber-50 px-3 py-2 text-[12px] leading-snug text-amber-900 shadow-sm dark:bg-amber-400/10 dark:text-amber-200">
              Salvando só neste aparelho. Quando as tabelas forem criadas no Supabase, a lousa passa a ser dividida com o sócio.
            </div>
          )}
          {ligando && (
            <div data-ui className="ideias-aviso absolute top-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#111113] px-4 py-2 text-[13px] font-semibold text-white shadow-lg">
              <ArrowRight className="size-4 text-[#b8f34a]" />Toque na nota que vai receber a seta
              <button type="button" onClick={() => { setLigando(null); setMouse(null) }} className="ml-1 rounded-full bg-white/15 px-2 py-0.5 text-[12px]">Cancelar</button>
            </div>
          )}

          {carregado && !erro && !ideias.length && (
            <div className="pointer-events-none absolute inset-0 grid place-items-center">
              <div className="ideias-vazio grid justify-items-center gap-2 text-center">
                <GatoNaBorda humor="dormindo" item="estrela" tamanho={130} />
                <strong className="text-[18px] tracking-[-0.02em]">Lousa vazia. Bora ter ideia?</strong>
                <span className="text-[13px] text-tinta/50">Clique duas vezes em qualquer lugar ou aperte N pra criar uma nota.</span>
              </div>
            </div>
          )}
          {erro && <div data-ui className="absolute inset-0 grid place-items-center bg-[var(--fundo)]/80 p-6"><div className="max-w-[420px]"><Falha erro={erro} tentar={carregar} /></div></div>}
        </div>
      </div>
    </>
  )
}

// ---------------------------------------------------------------- nota
function Nota({ i, n, z, nova, medir, selecionada, editando, ligando, origem, selecionar, editar, parar, mover, soltar, redimensionar, salvar, irPara }: {
  i: Ideia; n: number; z: number; nova: boolean; medir: (el: HTMLElement | null) => void
  selecionada: boolean; editando: boolean; ligando: boolean; origem: boolean
  selecionar: () => void; editar: () => void; parar: () => void
  mover: (x: number, y: number) => void; soltar: (x: number, y: number) => void
  redimensionar: (l: number, fim: boolean) => void; salvar: (c: Partial<Ideia>) => void; irPara: (t: string) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const arr = useRef<{ px: number; py: number; x: number; y: number; mexeu: boolean } | null>(null)
  const [titulo, setTitulo] = useState(i.titulo)
  const [texto, setTexto] = useState(i.texto)
  const [arrastando, setArrastando] = useState(false)
  useEffect(() => { if (!editando) { setTitulo(i.titulo); setTexto(i.texto) } }, [i.titulo, i.texto, editando])
  useEffect(() => { medir(ref.current) }, [medir])

  const down = (e: PE<HTMLDivElement>) => {
    if (editando || (e.target as HTMLElement).closest('button, input, textarea, a, [data-redim]')) return
    e.stopPropagation()
    ref.current!.setPointerCapture(e.pointerId)
    arr.current = { px: e.clientX, py: e.clientY, x: i.x, y: i.y, mexeu: false }
  }
  const move = (e: PE<HTMLDivElement>) => {
    const a = arr.current
    if (!a) return
    const dx = (e.clientX - a.px) / z, dy = (e.clientY - a.py) / z
    if (!a.mexeu && Math.abs(dx) + Math.abs(dy) < 4 / z) return
    if (!a.mexeu) { a.mexeu = true; setArrastando(true) }
    mover(a.x + dx, a.y + dy)
  }
  const up = (e: PE<HTMLDivElement>) => {
    const a = arr.current
    arr.current = null
    if (!a) return
    if (a.mexeu) { setArrastando(false); soltar(a.x + (e.clientX - a.px) / z, a.y + (e.clientY - a.py) / z) }
    else selecionar()
  }
  const fechar = () => {
    parar()
    if (titulo !== i.titulo || texto !== i.texto) salvar({ titulo: titulo.trim(), texto })
  }
  const redim = (e: PE<HTMLSpanElement>) => {
    e.stopPropagation()
    const x0 = e.clientX, l0 = i.largura
    const el = e.currentTarget; el.setPointerCapture(e.pointerId)
    const mv = (ev: PointerEvent) => redimensionar(lim(l0 + (ev.clientX - x0) / z, i.tipo === 'titulo' ? 160 : 160, 800), false)
    const fim = (ev: PointerEvent) => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', fim); redimensionar(lim(l0 + (ev.clientX - x0) / z, 160, 800), true) }
    el.addEventListener('pointermove', mv); el.addEventListener('pointerup', fim)
  }

  const titulo_ = i.tipo === 'titulo'
  return (
    <div ref={ref} data-ideia={i.id} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      onDoubleClick={(e) => { e.stopPropagation(); editar() }}
      className={`ideia absolute ${titulo_ ? 'ideia-titulo' : `rounded-[18px] border ${CORES[i.cor]} p-3.5 shadow-[0_2px_0_rgba(0,0,0,.04),0_14px_28px_-16px_rgba(0,0,0,.35)]`}
        ${selecionada ? 'ideia-sel' : ''} ${origem ? 'ideia-origem' : ''} ${ligando && !origem ? 'ideia-alvo' : ''} ${arrastando ? 'ideia-arrastando' : ''} ${nova ? 'ideia-nova' : 'ideia-entra'}
        ${editando ? 'cursor-text' : ligando ? 'cursor-pointer' : 'cursor-grab'} text-tinta`}
      style={{ transform: `translate3d(${i.x}px, ${i.y}px, 0)`, width: i.largura, animationDelay: nova ? '0s' : `${Math.min(n, 12) * 0.04}s` } as CSSProperties}>
      {editando ? (
        <div className="grid gap-2" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) fechar() }}>
          <input autoFocus value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder={titulo_ ? 'Título' : 'Título da nota'} maxLength={200}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); (e.currentTarget.nextElementSibling as HTMLElement | null)?.focus() } if (e.key === 'Escape') fechar() }}
            className={`w-full bg-transparent font-extrabold tracking-[-0.02em] outline-none placeholder:text-tinta/30 ${titulo_ ? 'text-[34px] leading-tight' : 'text-[16px]'}`} />
          {!titulo_ && (
            <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={Math.max(3, texto.split('\n').length + 1)} maxLength={20000}
              placeholder={'Escreva aqui...\n- lista com traço\n[[Outra nota]] cria um link'}
              onKeyDown={(e) => { if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) fechar() }}
              className="ideia-rola w-full resize-none bg-transparent text-[14px] leading-relaxed outline-none placeholder:text-tinta/30" />
          )}
          <span className="text-[11px] text-tinta/40">Clique fora (ou Ctrl+Enter) pra salvar</span>
        </div>
      ) : (
        <>
          <div className="flex items-start gap-2">
            {i.tipo === 'tarefa' && (
              <button type="button" aria-label={i.feito ? 'Desmarcar' : 'Marcar como feita'} onClick={() => salvar({ feito: !i.feito })}
                className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-[6px] border-2 transition ${i.feito ? 'ideia-feito border-tinta bg-tinta text-contra' : 'border-tinta/40 hover:border-tinta'}`}>
                {i.feito && <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M2.5 6.5 L5 9 L9.5 3.5" /></svg>}
              </button>
            )}
            <p className={`min-w-0 flex-1 break-words ${titulo_ ? 'text-[34px] leading-tight font-black tracking-[-0.04em]' : 'text-[16px] leading-snug font-extrabold tracking-[-0.02em]'} ${i.tipo === 'tarefa' && i.feito ? 'line-through opacity-50' : ''} ${!i.titulo ? 'text-tinta/35' : ''}`}>
              {i.titulo || (titulo_ ? 'Título' : 'Sem título')}
            </p>
          </div>
          {i.texto && !titulo_ && <div className="mt-1.5 grid gap-1 text-[14px] leading-relaxed text-tinta/75">{renderTexto(i.texto, irPara)}</div>}
          {!titulo_ && <span data-redim onPointerDown={redim} aria-hidden className="ideia-redim absolute right-1 bottom-1 size-4 cursor-ew-resize rounded-br-[14px] opacity-0" />}
        </>
      )}
    </div>
  )
}

function renderTexto(t: string, irPara: (titulo: string) => void) {
  const linha = (s: string, k: number): ReactNode[] => s.split(/(\[\[[^\]]+\]\])/g).map((p, j) => {
    const m = p.match(/^\[\[([^\]]+)\]\]$/)
    if (!m) return <span key={`${k}-${j}`}>{p}</span>
    return <button key={`${k}-${j}`} type="button" onClick={(e) => { e.stopPropagation(); irPara(m[1]) }}
      className="mx-0.5 inline rounded-[6px] bg-tinta/[.08] px-1.5 font-semibold text-tinta underline decoration-[#8fd61f] decoration-2 underline-offset-2 hover:bg-[#b8f34a]/40">{m[1]}</button>
  })
  return t.split('\n').map((l, k) => {
    if (/^\s*[-*] /.test(l)) return <div key={k} className="flex gap-2"><span className="mt-[9px] size-1.5 shrink-0 rounded-full bg-tinta/50" /><span className="min-w-0 break-words">{linha(l.replace(/^\s*[-*] /, ''), k)}</span></div>
    if (/^#+ /.test(l)) return <strong key={k} className="mt-1 block break-words text-tinta">{linha(l.replace(/^#+ /, ''), k)}</strong>
    if (!l.trim()) return <span key={k} className="h-1.5" />
    return <p key={k} className="break-words">{linha(l, k)}</p>
  })
}

function Ferramenta({ rotulo, ativo, onClick, children }: { rotulo: string; ativo?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" title={rotulo} aria-label={rotulo} onClick={onClick}
      className={`grid size-10 place-items-center rounded-[14px] transition-[background-color,color,transform] duration-200 active:scale-90 [&_svg]:size-[19px] ${ativo ? 'bg-tinta text-contra' : 'text-tinta/70 hover:bg-tinta/[.07] hover:text-tinta'}`}>
      {children}
    </button>
  )
}
function BotaoBarra({ rotulo, perigo, onClick, children }: { rotulo: string; perigo?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" title={rotulo} aria-label={rotulo} onClick={onClick}
      className={`grid size-8 place-items-center rounded-full transition-colors [&_svg]:size-4 ${perigo ? 'text-red-600 hover:bg-red-500/10 dark:text-red-400' : 'text-tinta/70 hover:bg-tinta/[.08] hover:text-tinta'}`}>
      {children}
    </button>
  )
}
