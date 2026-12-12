// Porquinho da meta: um cofrinho de traço grosso (mesmo estilo do gato) que enche de verde-lima.
// Moedas caem pela fenda, ele "engole" cada uma com um pulinho e o nível sobe de `de` até `ate`.
// Tudo SVG + CSS (transform/opacity), sem biblioteca.
import { useId, type CSSProperties } from 'react'

// área interna do corpo (o nível fica recortado aqui dentro)
const TOPO = 46, ALTURA = 132

export function Porquinho({ de = 0, ate = de, moedas = 0, inicio = 0, tamanho = 240, cheio = false, className = '' }: {
  /** nível antes e depois (0 a 1) */
  de?: number; ate?: number
  /** quantas moedas caem na fenda */
  moedas?: number
  /** quando as moedas começam a cair (s) */
  inicio?: number
  tamanho?: number
  /** meta batida: porquinho brilha */
  cheio?: boolean
  className?: string
}) {
  const id = useId().replace(/:/g, '')
  const lim = (v: number) => Math.max(0, Math.min(1, v))
  const y0 = TOPO + ALTURA * (1 - lim(de)) + (de > 0 && de < 1 ? 0 : de >= 1 ? -8 : 6)
  const y1 = TOPO + ALTURA * (1 - lim(ate)) + (ate > 0 && ate < 1 ? 0 : ate >= 1 ? -8 : 6)
  const passo = 0.17
  const enche = inicio + Math.max(1, moedas) * passo * 0.5
  const st = {
    '--y0': `${y0}px`, '--y1': `${y1}px`, '--enche': `${enche}s`,
    '--engole': `${inicio + 0.5}s`, '--n': Math.max(1, moedas),
  } as CSSProperties
  const L = { fill: 'none', stroke: 'var(--gato-linha)', strokeWidth: 7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }

  return (
    <svg viewBox="0 0 270 210" width={tamanho} height={(tamanho * 210) / 270} aria-hidden
      className={`porco ${moedas ? 'porco-engole' : ''} ${cheio ? 'porco-cheio' : ''} ${className}`} style={{ ...st, overflow: 'visible' }}>
      <defs>
        <clipPath id={`${id}b`}><ellipse cx="128" cy="112" rx="92" ry="66" /></clipPath>
      </defs>

      {/* moedas caindo na fenda (atrás do corpo, somem dentro dele) */}
      {Array.from({ length: moedas }, (_, i) => (
        <g key={i} className="porco-moeda" style={{ animationDelay: `${inicio + i * passo}s` } as CSSProperties}>
          <g transform="translate(128 40)">
            <circle r="17" fill="#ffd166" stroke="var(--gato-linha)" strokeWidth="5" />
            <circle r="10" fill="none" stroke="#e0a92e" strokeWidth="3" />
            <path d="M4.5 -4.5 q-3 -3 -6 -1.2 q-3.5 2 0 4 l3.5 1.8 q3.5 2 0 4 q-3 1.8 -6.5 -1.2 M0 -9.5 v19" fill="none" stroke="var(--gato-linha)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </g>
      ))}

      <g className="porco-corpo">
        {/* rabinho enrolado */}
        <path d="M38 104 q-18 -4 -16 -18 q2 -12 13 -8 q9 4 0 12 q-8 6 -18 -2" {...L} strokeWidth={6} />
        {/* patinhas */}
        {[72, 104, 150, 182].map((x) => <rect key={x} x={x - 13} y="158" width="26" height="34" rx="9" fill="var(--porco-pele)" stroke="var(--gato-linha)" strokeWidth="7" />)}
        {/* orelha de trás */}
        <path d="M150 60 L160 26 Q164 20 170 26 L186 56" {...L} fill="var(--porco-pele)" />
        {/* corpo + nível */}
        <ellipse cx="128" cy="112" rx="92" ry="66" fill="var(--porco-pele)" />
        <g clipPath={`url(#${id}b)`}>
          <g className="porco-nivel">
            <g className="porco-onda">
              <path d="M-40 0 q15 -9 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 V200 H-40 Z" fill="#b8f34a" />
              <path d="M-40 0 q15 -9 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0" fill="none" stroke="#8fd12a" strokeWidth="4" />
            </g>
            {/* bolhinhas */}
            <circle className="porco-bolha" cx="90" cy="40" r="4" fill="#ffffff" opacity=".7" />
            <circle className="porco-bolha" cx="150" cy="60" r="3" fill="#ffffff" opacity=".7" style={{ animationDelay: '.7s' }} />
          </g>
          {/* brilho do plástico */}
          <path d="M70 70 q20 -18 50 -20" fill="none" stroke="#ffffff" strokeWidth="7" strokeLinecap="round" opacity=".55" />
        </g>
        <ellipse cx="128" cy="112" rx="92" ry="66" {...L} />
        {/* fenda */}
        <rect x="104" y="40" width="48" height="10" rx="5" fill="var(--gato-linha)" />
        {/* focinho */}
        <ellipse cx="222" cy="114" rx="20" ry="24" fill="var(--porco-pele)" stroke="var(--gato-linha)" strokeWidth="7" />
        <ellipse cx="216" cy="107" rx="3.5" ry="5" fill="var(--gato-linha)" />
        <ellipse cx="228" cy="107" rx="3.5" ry="5" fill="var(--gato-linha)" />
        {/* olho e bochecha */}
        <path className="porco-olho" d="M182 86 v8" stroke="var(--gato-linha)" strokeWidth="8" strokeLinecap="round" />
        <circle cx="190" cy="124" r="7" fill="#ff8fab" opacity=".8" />
        {/* orelha da frente */}
        <path d="M164 58 L178 30 Q182 24 187 31 L196 64" {...L} fill="var(--porco-pele)" />
      </g>
    </svg>
  )
}
