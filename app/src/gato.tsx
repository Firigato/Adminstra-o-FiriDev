// Mascote da FiriDev: o gatinho de óculos, com as carinhas da folha enviada pelo Firi (gato-tracos.ts).
// Sempre preto com traço branco, nos dois temas.
// Humores: olhando (segue o mouse), digitando, tampando (patinhas nos óculos, com a senha à mostra),
// curioso (espia por cima dos óculos), feliz, rindo (festa com dinheiro), triste, dormindo.
// Itens: moeda, chave, ferramenta, notebook, coracao, estrela, foguete.
// Tudo em SVG + CSS (só transform/opacity), leve e sem biblioteca.
import { useEffect, useId, useRef } from 'react'
import { CONTORNO, ROSTOS, type Rosto } from './gato-tracos'

export type Humor = 'olhando' | 'digitando' | 'tampando' | 'curioso' | 'feliz' | 'rindo' | 'triste' | 'dormindo'
export type Item = 'moeda' | 'chave' | 'ferramenta' | 'notebook' | 'coracao' | 'estrela' | 'foguete'

// corpo preto (aberto embaixo, como um adesivo saindo da borda)
const CORPO = 'M39 214 V88 C39 68 50 42 60 31 Q65 24 71 31 L88 52 Q100 47 112 52 L129 31 Q135 24 140 31 C150 42 161 68 161 88 V214 Z'

function Carinha({ rosto, reflexo, className = '' }: { rosto: Rosto; /** id do recorte: liga o brilho que passa nos óculos */ reflexo?: string; className?: string }) {
  return (
    <g className={`gato-rosto ${className}`} fill="var(--gato-det)">
      {rosto.olhos && <path d={rosto.olhos} />}
      {rosto.oculos && <g className="gato-oculos">
        <path d={rosto.oculos} />
        {reflexo && <g clipPath={`url(#${reflexo})`}><path className="gato-reflexo" d="M22 116 L38 86 H48 L32 116 Z" fill="var(--gato-acento)" /></g>}
      </g>}
      {rosto.sobr && <path className="gato-sobr" d={rosto.sobr} />}
      <path className="gato-boca" d={rosto.boca} />
    </g>
  )
}

export function Gato({ humor = 'olhando', tamanho = 200, soCabeca = false, item, className = '', rotulo, oculosCaem = false }: {
  humor?: Humor; tamanho?: number; soCabeca?: boolean; item?: Item; className?: string; rotulo?: string
  /** óculos caem do céu e encaixam nos olhos (ações com dinheiro). Atraso via CSS --cai. */
  oculosCaem?: boolean
}) {
  const ref = useRef<SVGSVGElement>(null)
  const id = useId().replace(/:/g, '')

  // segue o ponteiro: cabeça inclina e os olhos olham (só variáveis CSS, 1x por quadro)
  useEffect(() => {
    const svg = ref.current
    if (!svg || humor === 'dormindo' || oculosCaem) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let q = 0
    const mover = (e: PointerEvent) => {
      cancelAnimationFrame(q)
      q = requestAnimationFrame(() => {
        const r = svg.getBoundingClientRect()
        if (!r.width) return
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * 0.4)
        const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 320)
        const ux = (dx / d) * k, uy = (dy / d) * k
        svg.style.setProperty('--hx', `${(ux * 3).toFixed(2)}px`)
        svg.style.setProperty('--hy', `${(uy * 2).toFixed(2)}px`)
        svg.style.setProperty('--hr', `${(ux * 4).toFixed(2)}deg`)
        svg.style.setProperty('--ox', `${(ux * 3.2).toFixed(2)}px`)
        svg.style.setProperty('--oy', `${(uy * 2.2).toFixed(2)}px`)
      })
    }
    addEventListener('pointermove', mover, { passive: true })
    return () => { removeEventListener('pointermove', mover); cancelAnimationFrame(q) }
  }, [humor, oculosCaem])

  // Movimentos "de vez em quando": marca data-tique no <svg> por um instante (ver index.css).
  // O relógio dorme com o gato fora da tela ou com a aba escondida, para não pesar no notebook.
  useEffect(() => {
    const svg = ref.current
    if (!svg || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const opcoes = humor === 'digitando' ? ['digita']
      : humor === 'feliz' || humor === 'rindo' ? (oculosCaem ? [] : ['brilhos', 'reflexo'])
        : humor === 'dormindo' ? ['zzz', 'zzz', 'suspiro']
          : humor === 'olhando' ? (oculosCaem ? [] : ['reflexo', 'reflexo', ...(soCabeca ? [] : ['espia']), 'suspiro']) : []
    if (item) opcoes.push('pulo')
    if (!opcoes.length) return
    let visivel = true, t = 0, fim = 0, ultimo = ''
    const io = new IntersectionObserver(([e]) => { visivel = e.isIntersecting })
    io.observe(svg)
    const proximo = (ms: number) => {
      t = window.setTimeout(() => {
        if (visivel && !document.hidden) {
          const outras = opcoes.filter((o) => o !== ultimo)
          const lista = outras.length ? outras : opcoes
          ultimo = lista[Math.floor(Math.random() * lista.length)]
          svg.dataset.tique = ultimo
          clearTimeout(fim)
          fim = window.setTimeout(() => svg.removeAttribute('data-tique'), ultimo === 'zzz' ? 4700 : 2950)
        }
        proximo(ultimo === 'zzz' ? 5600 : 3400 + Math.random() * 1800)
      }, ms)
    }
    proximo(humor === 'olhando' ? 1400 : 350)
    return () => { clearTimeout(t); clearTimeout(fim); io.disconnect(); svg.removeAttribute('data-tique') }
  }, [humor, item, oculosCaem, soCabeca])

  const vb = soCabeca ? '30 16 140 134' : item && item !== 'notebook' ? '0 0 236 222' : '20 0 160 226'
  const [, , w, h] = vb.split(' ').map(Number)
  // nas ações com dinheiro ele cai na risada quando os óculos encaixam; na logo usa a carinha pequena
  const rosto: Rosto = oculosCaem ? ROSTOS.rindo : soCabeca && humor === 'olhando' ? ROSTOS.logo : ROSTOS[humor]

  const svg = (
    <svg ref={ref} viewBox={vb} width={tamanho} height={(tamanho * h) / w}
      role={rotulo ? 'img' : undefined} aria-label={rotulo} aria-hidden={rotulo ? undefined : true}
      className={oculosCaem ? `gato gato-${humor} gato-cai block` : `gato gato-${humor} ${className}`} style={{ overflow: 'visible' }}>
      <defs>
        <clipPath id={`${id}l`}><path d={rosto.oculos ?? ''} /></clipPath>
      </defs>

      {item && item !== 'notebook' && <ItemDesenho item={item} />}

      <g className="gato-tudo">
        <path d={CORPO} fill="var(--gato-corpo)" stroke="var(--gato-corpo)" strokeWidth="7" strokeLinejoin="round" />
        <g className="gato-cabeca"><g className="gato-humor" key={humor}>
          <Carinha rosto={rosto} reflexo={`${id}l`} />
          {/* de vez em quando troca de cara e espia por cima dos óculos */}
          {humor === 'olhando' && !soCabeca && !oculosCaem && <Carinha rosto={ROSTOS.curioso} className="gato-espiada" />}
          {oculosCaem && <g className="gato-espera">
            <g fill="var(--gato-det)"><ellipse cx="80" cy="92" rx="4" ry="6.5" /><ellipse cx="120" cy="92" rx="4" ry="6.5" /></g>
            <ellipse cx="100" cy="124" rx="6" ry="7.5" fill="none" stroke="var(--gato-det)" strokeWidth="5" />
          </g>}
        </g></g>

        {/* impacto quando os óculos encaixam */}
        {oculosCaem && <g className="gato-impacto" fill="none" stroke="var(--gato-acento)" strokeWidth="6" strokeLinecap="round">
          <path d="M34 96 H18" /><path d="M38 78 L26 66" /><path d="M166 96 H182" /><path d="M162 78 L174 66" /><path d="M100 62 V46" />
        </g>}
        {oculosCaem && <path className="gato-estrelinha" d="M140 96 l3.5 -9 l3.5 9 l9 3.5 l-9 3.5 l-3.5 9 l-3.5 -9 l-9 -3.5 z" fill="var(--gato-acento)" />}

        {/* contorno por cima de tudo */}
        <path className="gato-contorno" d={CONTORNO} fill="var(--gato-det)" />
      </g>

      {item === 'notebook' && <ItemDesenho item={item} />}
      {humor === 'dormindo' && (
        <g className="gato-zzz" fill="var(--gato-z)" fontWeight="800" fontFamily="inherit">
          <text x="150" y="40" fontSize="20">z</text><text x="164" y="22" fontSize="15">z</text><text x="176" y="8" fontSize="11">z</text>
        </g>
      )}
      {(humor === 'feliz' || humor === 'rindo') && (
        <g className="gato-brilhos" fill="var(--gato-acento)">
          <path d="M28 40 l4 -10 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4 z" />
          <path d="M166 22 l3 -7 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 z" />
          <path d="M176 92 l2.5 -6 l2.5 6 l6 2.5 l-6 2.5 l-2.5 6 l-2.5 -6 l-6 -2.5 z" />
        </g>
      )}
    </svg>
  )
  if (!oculosCaem) return svg
  // Os óculos caem numa camada HTML própria (animada pela GPU, não trava),
  // e no fim da queda trocam pelos óculos do desenho.
  const [vx, vy] = vb.split(' ').map(Number), k = tamanho / w
  return (
    <span className={`gato-cai-caixa relative block ${className}`} style={{ width: tamanho }}>
      {svg}
      <svg viewBox="44 86 112 30" aria-hidden className="oculos-voando pointer-events-none absolute"
        style={{ left: (44 - vx) * k, top: (86 - vy) * k, width: 112 * k, height: 30 * k, overflow: 'visible' }}>
        <path d={ROSTOS.rindo.oculos} fill="var(--gato-det)" stroke="var(--gato-corpo)" strokeWidth="7" strokeLinejoin="round" paintOrder="stroke" />
      </svg>
    </span>
  )
}

// Gato saindo de uma "borda" (a linha do chão esconde a base do corpo)
export function GatoNaBorda({ tamanho = 110, className = '', ...p }: Parameters<typeof Gato>[0] & { tamanho?: number }) {
  return (
    <div className={`relative overflow-hidden px-3 ${className}`}>
      <Gato tamanho={tamanho} {...p} className="relative -mb-[14%] block" />
      <span className="absolute inset-x-0 bottom-0 h-[3px] rounded-full bg-tinta/15" />
    </div>
  )
}

// Itens que o gato mostra ao lado (mesmo traço do gato)
function ItemDesenho({ item }: { item: Item }) {
  const L = { fill: 'none', stroke: 'var(--gato-linha)', strokeWidth: 7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  const A = 'var(--gato-acento)'
  return (
    <g className={`gato-item gato-item-${item}`}>
      {item === 'moeda' && <g>
        <circle cx="196" cy="150" r="26" {...L} fill={A} />
        <path d="M204 139 q-6 -5 -12 -2 q-7 4 0 9 l8 4 q7 5 0 9 q-6 3 -12 -2 M196 132 v36" {...L} strokeWidth={5.5} />
        <circle className="gato-item-2" cx="210" cy="98" r="12" {...L} fill={A} strokeWidth={5} />
      </g>}
      {item === 'chave' && <g>
        <circle cx="192" cy="128" r="17" {...L} fill={A} />
        <circle cx="192" cy="128" r="5" fill="var(--gato-corpo)" />
        <path d="M192 145 V196 M192 174 h12 M192 188 h9" {...L} />
      </g>}
      {item === 'ferramenta' && <g>
        <path d="M176 196 L206 132" {...L} strokeWidth={11} />
        <path d="M200 116 a16 16 0 1 0 20 20 l-9 -2 l-6 -6 l-2 -9 z" {...L} fill={A} />
      </g>}
      {item === 'notebook' && <g>
        <rect x="34" y="166" width="132" height="58" rx="10" {...L} stroke="var(--gato-det)" fill="var(--gato-corpo)" />
        <text x="100" y="202" textAnchor="middle" fontSize="20" fontWeight="800" fill={A} fontFamily="ui-monospace, Menlo, monospace" className="gato-logo">&lt;/&gt;</text>
      </g>}
      {item === 'coracao' && <path d="M196 176 C170 156 172 128 190 128 C196 128 196 134 196 134 C196 134 196 128 202 128 C220 128 222 156 196 176 Z" {...L} fill={A} />}
      {item === 'estrela' && <path d="M196 116 l9 19 l21 3 l-15 14 l4 21 l-19 -10 l-19 10 l4 -21 l-15 -14 l21 -3 z" {...L} fill={A} />}
      {item === 'foguete' && <g>
        <path d="M196 96 C212 112 214 140 206 164 H186 C178 140 180 112 196 96 Z" {...L} fill={A} />
        <circle cx="196" cy="130" r="7" fill="var(--gato-corpo)" stroke="var(--gato-linha)" strokeWidth="5" />
        <path className="gato-fogo" d="M188 172 q8 26 16 0" fill="#ff8f5a" stroke="var(--gato-linha)" strokeWidth="5" strokeLinejoin="round" />
      </g>}
    </g>
  )
}

// Confete rápido (quando todas as tarefas são concluídas). Some sozinho.
const CORES = ['#b8f34a', '#ff8fab', '#7cc8ff', '#ffd166', 'var(--tinta)']
export function Confete({ disparo, quantos = 22 }: { disparo: number; quantos?: number }) {
  if (!disparo) return null
  return (
    <span key={disparo} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
      {Array.from({ length: quantos }, (_, i) => {
        const ang = (i / quantos) * Math.PI * 2 + (i % 3) * 0.2
        const dist = 50 + ((i * 37) % 60)
        return <i key={i} className="confete" style={{
          background: CORES[i % CORES.length], left: '50%', top: '50%',
          ['--dx' as string]: `${Math.cos(ang) * dist}px`, ['--dy' as string]: `${Math.sin(ang) * dist - 30}px`,
          ['--r' as string]: `${(i * 67) % 360}deg`, animationDelay: `${(i % 5) * 18}ms`,
          borderRadius: i % 2 ? '2px' : '50%',
        }} />
      })}
    </span>
  )
}
