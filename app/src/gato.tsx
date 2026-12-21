// Mascote da FiriDev: a cabeça da logo (gato-raposa de traço afiado, olhos em losango).
// Sempre preto, como a logo: cabeça preta sólida com traço branco, nos dois temas.
// Humores: olhando (segue o mouse, pisca e desconfia), digitando, tampando (fecha os olhos e
// abaixa as orelhas), espiando (cobre os olhos com as patinhas), feliz (de óculos escuros, cabeça de lado e raios), triste, dormindo.
// Itens: moeda, chave, ferramenta, notebook, coracao, estrela, foguete.
// Tudo em SVG + CSS (só transform/opacity), leve e sem biblioteca.
import { useEffect, useId, useRef } from 'react'
import { BOCHECHAS, MIOLO, MIOLO_ORELHA_D, MIOLO_ORELHA_E, OLHO_D, OLHO_E, ORELHA_D, ORELHA_E, TOPO } from './logo-tracos'

export type Humor = 'olhando' | 'digitando' | 'tampando' | 'espiando' | 'feliz' | 'triste' | 'dormindo'
export type Item = 'moeda' | 'chave' | 'ferramenta' | 'notebook' | 'coracao' | 'estrela' | 'foguete'

// espelha um desenho do olho esquerdo para o direito (x -> 200 - x; só comandos absolutos)
const espelha = (d: string) => {
  let i = 0
  return d.replace(/-?\d+(\.\d+)?/g, (n) => (i++ % 2 === 0 ? String(+(200 - +n).toFixed(1)) : n))
}
// olhos de cada humor (o esquerdo; o direito é o espelho)
const OLHOS: Partial<Record<Humor, string>> = {
  // olhar de vilão satisfeito: lâmina curvada pra cima
  feliz: 'M40 158 Q61 143 81 166 Q76 162 68 159 Q55 155 40 158 Z',
  // tristinho: canto de fora caído
  triste: 'M42 171 Q50 156 66 152 Q76 151 82 156 Q74 158 66 161 Q54 166 42 171 Z',
  // dormindo: risquinho curvado pra baixo
  dormindo: 'M42 158 Q61 175 81 164 Q61 170 42 158 Z',
}
// óculos escuros afiados (caem do céu nas ações com dinheiro)
const LENTE_E = 'M28 139 L95 151 L90 167 Q87 176 77 176 L58 175 Q45 173 39 162 Z'
const OCULOS = `${LENTE_E} ${espelha(LENTE_E)} M94 151 H106 V157 H94 Z`
// patinha (esquerda; a direita é o espelho)
const PATA = 'M34 240 L36 168 Q37 142 60 137 Q84 141 88 168 L90 240 Z'
const DEDOS = 'M50 141 L52 152 M61 138 L61 150 M72 141 L70 152'
// raio (faísca de energia) centrado em 0 0
const RAIO = 'M3 -16 L-8 3 H-1 L-4 16 L9 -4 H2 L6 -16 Z'
const LISTRAS = 'M44 178 L64 140 H72 L52 178 Z M60 178 L80 140 H84 L64 178 Z M120 178 L140 140 H148 L128 178 Z M136 178 L156 140 H160 L140 178 Z'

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
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * 0.6)
        const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 320)
        const ux = (dx / d) * k, uy = (dy / d) * k
        svg.style.setProperty('--hr', `${(ux * 4).toFixed(2)}deg`)
        svg.style.setProperty('--ox', `${(ux * 3.6).toFixed(2)}px`)
        svg.style.setProperty('--oy', `${(uy * 2.4).toFixed(2)}px`)
      })
    }
    addEventListener('pointermove', mover, { passive: true })
    return () => { removeEventListener('pointermove', mover); cancelAnimationFrame(q) }
  }, [humor, oculosCaem])

  const vb = soCabeca ? '0 16 200 210' : item === 'notebook' ? '0 14 200 226' : item ? '0 14 270 212' : '0 14 200 212'
  const [vx, vy, w, h] = vb.split(' ').map(Number)
  const olhoE = OLHOS[humor] ?? OLHO_E
  const olhoD = OLHOS[humor] ? espelha(OLHOS[humor]!) : OLHO_D
  // traço branco com uma borda preta por baixo: o gato fica preto sólido em qualquer fundo
  const deOculos = oculosCaem || humor === 'feliz' || humor === 'dormindo'
  const cor = { fill: 'var(--gato-traco)', stroke: 'var(--gato-corpo)', strokeWidth: 9, strokeLinejoin: 'round' as const, paintOrder: 'stroke' }

  const svg = (
    <svg ref={ref} viewBox={vb} width={tamanho} height={(tamanho * h) / w}
      role={rotulo ? 'img' : undefined} aria-label={rotulo} aria-hidden={rotulo ? undefined : true}
      className={oculosCaem ? `gato gato-${humor} gato-cai block` : `gato gato-${humor} ${className}`} style={{ overflow: 'visible' }}>
      <defs>
        {/* metades (um pouquinho sobrepostas, pra não aparecer emenda no meio) */}
        <clipPath id={`${id}e`}><rect x="-60" y="-60" width="160.6" height="340" /></clipPath>
        <clipPath id={`${id}d`}><rect x="99.4" y="-60" width="160.6" height="340" /></clipPath>
        <clipPath id={`${id}oe`}><path d={olhoE} /></clipPath>
        <clipPath id={`${id}od`}><path d={olhoD} /></clipPath>
        <clipPath id={`${id}p`}><rect x="-60" y="-60" width="320" height="286" /></clipPath>
      </defs>

      {item && item !== 'notebook' && <ItemDesenho item={item} />}

      <g className="gato-tudo">
        <path d={MIOLO} fill="var(--gato-corpo)" />
        {/* orelhas e contorno de cima: cada metade gira pelo topo da cabeça (primeiro o preto, depois os traços) */}
        {(['e', 'd'] as const).map((l) => (
          <g key={l} className={`gato-orelha gato-orelha-${l}`}>
            <g className="gato-orelha-entra"><g className="gato-orelha-tique">
              <path d={l === 'e' ? MIOLO_ORELHA_E : MIOLO_ORELHA_D} fill="var(--gato-corpo)" />
            </g></g>
          </g>
        ))}
        {(['e', 'd'] as const).map((l) => (
          <g key={l} className={`gato-orelha gato-orelha-${l}`} clipPath={`url(#${id}${l})`}>
            <g className="gato-orelha-entra"><g className="gato-orelha-tique">
              <path d={TOPO} {...cor} />
              <path className="gato-orelha-marca" d={l === 'e' ? ORELHA_E : ORELHA_D} {...cor} />
            </g></g>
          </g>
        ))}
        {/* bochechas e bigodes: cada metade gira pelo queixo */}
        {(['e', 'd'] as const).map((l) => (
          <g key={l} className={`gato-bigode gato-bigode-${l}`} clipPath={`url(#${id}${l})`}>
            <g className="gato-bigode-entra"><g className="gato-bigode-tique"><path d={BOCHECHAS} {...cor} /></g></g>
          </g>
        ))}
        {/* olhos em losango: seguem o ponteiro, piscam e brilham */}
        <g className="gato-olhos">
          {([['e', olhoE], ['d', olhoD]] as const).map(([l, d]) => (
            <g key={l} className="gato-olho-abre"><g className={`gato-olho gato-olho-${l}`}>
              <path d={d} fill="var(--gato-det)" />
              <g clipPath={`url(#${id}o${l})`}>
                <path className="gato-reflexo" d="M18 182 L40 136 H47 L25 182 Z" fill="var(--gato-acento)" />
              </g>
            </g></g>
          ))}
        </g>

        {/* patinhas que sobem e cobrem os olhos (quando a senha aparece) */}
        <g clipPath={`url(#${id}p)`}>
          {(['e', 'd'] as const).map((l) => (
            <g key={l} className={`gato-pata gato-pata-${l}`}>
              <g className="gato-pata-sobe">
                <path d={l === 'e' ? PATA : espelha(PATA)} fill="var(--gato-corpo)" stroke="var(--gato-traco)" strokeWidth="5" strokeLinejoin="round" />
                <path d={l === 'e' ? DEDOS : espelha(DEDOS)} stroke="var(--gato-traco)" strokeWidth="3.5" strokeLinecap="round" />
              </g>
            </g>
          ))}
        </g>

        {/* óculos escuros (no desenho; os que caem do céu ficam numa camada HTML) */}
        {deOculos && (
          <g className="gato-oculos">
            <path d={OCULOS} fill="var(--gato-oculos)" stroke="var(--gato-traco)" strokeWidth="4" strokeLinejoin="round" />
            <clipPath id={`${id}l`}><path d={OCULOS} /></clipPath>
            <path d={LISTRAS} fill="var(--gato-oculos-brilho)" clipPath={`url(#${id}l)`} />
          </g>
        )}
        {oculosCaem && <g className="gato-impacto" fill="none" stroke="var(--gato-acento)" strokeWidth="6" strokeLinecap="round">
          <path d="M22 152 H6" /><path d="M28 128 L16 116" /><path d="M178 152 H194" /><path d="M172 128 L184 116" /><path d="M100 132 V116" />
        </g>}
        {oculosCaem && <path className="gato-estrelinha" d="M150 150 l3.5 -9 l3.5 9 l9 3.5 l-9 3.5 l-3.5 9 l-3.5 -9 l-9 -3.5 z" fill="var(--gato-acento)" />}
      </g>

      {item === 'notebook' && <ItemDesenho item={item} />}
      {humor === 'dormindo' && (
        <g className="gato-zzz" fill="var(--gato-acento)" stroke="var(--gato-linha)" strokeWidth="1.5" paintOrder="stroke" fontWeight="900" fontStyle="italic" fontFamily="inherit">
          <text x="168" y="44" fontSize="22">z</text><text x="182" y="24" fontSize="16">z</text><text x="194" y="8" fontSize="12">z</text>
        </g>
      )}
      {humor === 'feliz' && (
        <g className="gato-brilhos" fill="var(--gato-acento)" stroke="var(--gato-linha)" strokeWidth="2.5" strokeLinejoin="round">
          <path d={RAIO} transform="translate(22 92) rotate(-18) scale(1.3)" />
          <path d={RAIO} transform="translate(196 50) rotate(16) scale(1.1)" />
          <path d={RAIO} transform="translate(186 118) rotate(28) scale(.8)" />
        </g>
      )}
    </svg>
  )
  if (!oculosCaem) return svg
  // Os óculos caem numa camada HTML própria (animada pela GPU, não trava),
  // e no fim da queda trocam pelos óculos do desenho.
  const k = tamanho / w
  return (
    <span className={`gato-cai-caixa relative block ${className}`} style={{ width: tamanho }}>
      {svg}
      <svg viewBox="26 136 148 44" aria-hidden className="oculos-voando pointer-events-none absolute"
        style={{ left: (26 - vx) * k, top: (136 - vy) * k, width: 148 * k, height: 44 * k, overflow: 'visible' }}>
        <defs><clipPath id={`${id}v`}><path d={OCULOS} /></clipPath></defs>
        <path d={OCULOS} fill="var(--gato-oculos)" stroke="var(--gato-traco)" strokeWidth="4" strokeLinejoin="round" />
        <path d={LISTRAS} fill="var(--gato-oculos-brilho)" clipPath={`url(#${id}v)`} />
      </svg>
    </span>
  )
}

// A logo da FiriDev: selo preto com a cabeça em traço branco (igual nos dois temas).
export function Logo({ tamanho = 40, className = '' }: { tamanho?: number; className?: string }) {
  return (
    <svg viewBox="-30 -8 260 260" width={tamanho} height={tamanho} aria-hidden className={`logo-firidev shrink-0 ${className}`}>
      <rect x="-30" y="-8" width="260" height="260" rx="64" fill="#0b0b0d" />
      <rect className="logo-borda" x="-27" y="-5" width="254" height="254" rx="61" fill="none" stroke="#f4f4f6" strokeOpacity=".14" strokeWidth="6" />
      <g fill="#f4f4f6">
        <path d={TOPO} /><path d={ORELHA_E} /><path d={ORELHA_D} /><path d={BOCHECHAS} />
        <g className="logo-olhos"><path d={OLHO_E} /><path d={OLHO_D} /></g>
      </g>
    </svg>
  )
}

// Gato saindo de uma "borda" (a linha do chão esconde o queixo)
export function GatoNaBorda({ tamanho = 110, className = '', ...p }: Parameters<typeof Gato>[0] & { tamanho?: number }) {
  return (
    <div className={`relative overflow-hidden px-3 ${className}`}>
      <Gato tamanho={tamanho} {...p} className="relative -mb-[12%] block" />
      <span className="absolute inset-x-0 bottom-0 h-[3px] rounded-full bg-tinta/15" />
    </div>
  )
}

// Itens que o gato mostra ao lado (traço afiado, como a logo)
function ItemDesenho({ item }: { item: Item }) {
  const L = { fill: 'none', stroke: 'var(--gato-linha)', strokeWidth: 6, strokeLinecap: 'round' as const, strokeLinejoin: 'miter' as const }
  const A = 'var(--gato-acento)'
  return (
    <g transform={item === 'notebook' ? undefined : 'translate(36 4)'}><g className={`gato-item gato-item-${item}`}>
      {item === 'moeda' && <g>
        <path d="M196 120 L222 135 V165 L196 180 L170 165 V135 Z" {...L} fill={A} />
        <path d="M204 139 q-6 -5 -12 -2 q-7 4 0 9 l8 4 q7 5 0 9 q-6 3 -12 -2 M196 132 v36" {...L} strokeWidth={5} strokeLinecap="round" />
        <path className="gato-item-2" d="M212 74 L224 81 V95 L212 102 L200 95 V81 Z" {...L} fill={A} strokeWidth={5} />
      </g>}
      {item === 'chave' && <g>
        <path d="M192 108 L209 125 L192 142 L175 125 Z" {...L} fill={A} />
        <path d="M192 120 L197 125 L192 130 L187 125 Z" fill="var(--gato-corpo)" />
        <path d="M192 142 V196 M192 172 h13 l-4 6 M192 186 h9" {...L} />
      </g>}
      {item === 'ferramenta' && <g>
        <path d="M176 196 L206 132" {...L} strokeWidth={10} strokeLinecap="round" />
        <path d="M200 116 a16 16 0 1 0 20 20 l-9 -2 l-6 -6 l-2 -9 z" {...L} fill={A} />
      </g>}
      {item === 'notebook' && <g>
        <path d="M44 196 H156 L150 236 H50 Z" {...L} stroke="var(--gato-linha)" fill="var(--gato-corpo)" />
        <text x="100" y="224" textAnchor="middle" fontSize="20" fontWeight="800" fill={A} fontFamily="ui-monospace, Menlo, monospace" className="gato-logo">&lt;/&gt;</text>
      </g>}
      {item === 'coracao' && <path d="M196 182 L170 150 L178 128 L196 136 L214 128 L222 150 Z" {...L} fill={A} />}
      {item === 'estrela' && <path d="M196 104 L205 139 L238 150 L205 161 L196 196 L187 161 L154 150 L187 139 Z" {...L} fill={A} />}
      {item === 'foguete' && <g>
        <path d="M196 92 L210 116 L210 164 H182 L182 116 Z" {...L} fill={A} />
        <path d="M182 146 L170 166 H182 M210 146 L222 166 H210" {...L} />
        <path d="M196 120 L202 128 L196 136 L190 128 Z" fill="var(--gato-corpo)" stroke="var(--gato-linha)" strokeWidth="4" />
        <path className="gato-fogo" d="M186 172 L196 200 L206 172 Z" fill="#ff8f5a" stroke="var(--gato-linha)" strokeWidth="4" strokeLinejoin="round" />
      </g>}
    </g></g>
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
