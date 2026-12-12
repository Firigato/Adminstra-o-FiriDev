// Mascote da FiriDev: um gatinho dev atrás do notebook, de óculos.
// Os olhos seguem o mouse, ele pisca, mexe a orelha e o rabo, digita, tampa os olhos
// quando você digita a senha (e espia quando a senha aparece), comemora e dorme.
// Tudo em SVG + CSS (só transform/opacity), leve e sem biblioteca.
import { useEffect, useRef } from 'react'

export type Humor = 'olhando' | 'digitando' | 'tampando' | 'espiando' | 'feliz' | 'triste' | 'dormindo'

export function Gato({ humor = 'olhando', tamanho = 220, soCabeca = false, className = '', rotulo }: {
  humor?: Humor; tamanho?: number; soCabeca?: boolean; className?: string; rotulo?: string
}) {
  const ref = useRef<SVGSVGElement>(null)

  // olhos seguem o ponteiro (sem re-render: só variáveis CSS, 1x por quadro)
  useEffect(() => {
    const svg = ref.current
    if (!svg || humor === 'dormindo' || humor === 'feliz') return
    let quadro = 0
    const mover = (e: PointerEvent) => {
      cancelAnimationFrame(quadro)
      quadro = requestAnimationFrame(() => {
        const r = svg.getBoundingClientRect()
        const cx = r.left + r.width / 2, cy = r.top + r.height * (soCabeca ? 0.55 : 0.36)
        const dx = e.clientX - cx, dy = e.clientY - cy
        const d = Math.hypot(dx, dy) || 1
        const k = Math.min(1, d / 260)
        svg.style.setProperty('--ox', `${((dx / d) * 3.4 * k).toFixed(2)}px`)
        svg.style.setProperty('--oy', `${((dy / d) * 2.6 * k).toFixed(2)}px`)
      })
    }
    addEventListener('pointermove', mover, { passive: true })
    return () => { removeEventListener('pointermove', mover); cancelAnimationFrame(quadro) }
  }, [humor, soCabeca])

  const fechado = humor === 'dormindo' || humor === 'feliz'
  const altura = soCabeca ? tamanho * (128 / 152) : tamanho * (200 / 240)
  return (
    <svg ref={ref} viewBox={soCabeca ? '44 2 152 128' : '0 6 240 200'} width={tamanho} height={altura}
      role={rotulo ? 'img' : undefined} aria-label={rotulo} aria-hidden={rotulo ? undefined : true}
      className={`gato gato-${humor} ${className}`} style={{ overflow: 'visible' }}>
      {/* rabo, atrás de tudo */}
      {!soCabeca && <path className="gato-rabo" d="M184 168 C 214 160, 222 128, 206 104 C 200 95, 210 86, 218 94" fill="none" stroke="var(--gato-pelo)" strokeWidth="11" strokeLinecap="round" />}

      <g className="gato-cabeca">
        {/* orelhas */}
        <g className="gato-orelha-e"><path d="M70 62 L66 14 Q67 8 73 11 L108 38 Z" fill="var(--gato-pelo)" strokeLinejoin="round" /><path d="M76 50 L74 24 L96 40 Z" fill="var(--gato-rosa)" opacity=".55" /></g>
        <g className="gato-orelha-d"><path d="M170 62 L174 14 Q173 8 167 11 L132 38 Z" fill="var(--gato-pelo)" /><path d="M164 50 L166 24 L144 40 Z" fill="var(--gato-rosa)" opacity=".55" /></g>
        {/* cabeça */}
        <ellipse cx="120" cy="82" rx="63" ry="54" fill="var(--gato-pelo)" />
        {/* topete */}
        <path d="M112 30 q4 -9 9 -1 q4 -8 8 1" fill="none" stroke="var(--gato-pelo)" strokeWidth="5" strokeLinecap="round" />

        {/* olhos */}
        {fechado ? (
          <g fill="none" stroke="var(--gato-olho)" strokeWidth="3.4" strokeLinecap="round">
            {humor === 'feliz'
              ? <><path d="M89 84 q9 -11 18 0" /><path d="M133 84 q9 -11 18 0" /></>
              : <><path d="M89 82 q9 8 18 0" /><path d="M133 82 q9 8 18 0" /></>}
          </g>
        ) : (
          <g className="gato-olhos">
            {[98, 142].map((x) => (
              <g key={x} className="gato-olho">
                <ellipse cx={x} cy="81" rx="9.5" ry={humor === 'triste' ? 8 : 10.5} fill="var(--gato-olho)" />
                <g className="gato-pupila">
                  <ellipse cx={x} cy="82" rx="3.3" ry="7.6" fill="#101012" />
                  <circle cx={x + 2.6} cy="77.5" r="1.9" fill="#fff" />
                </g>
              </g>
            ))}
          </g>
        )}
        {humor === 'triste' && <g stroke="var(--gato-pelo)" strokeWidth="5" strokeLinecap="round"><path d="M86 66 l16 6" /><path d="M154 66 l-16 6" /></g>}

        {/* óculos de dev */}
        <g fill="none" stroke="var(--gato-linha)" strokeWidth="2.6">
          <circle cx="98" cy="81" r="17" />
          <circle cx="142" cy="81" r="17" />
          <path d="M115 79 q5 -4 10 0" />
          <path d="M81 78 L60 72" /><path d="M159 78 L180 72" />
        </g>

        {/* nariz, boca e bigodes */}
        <path d="M115.5 99 h9 l-4.5 5 z" fill="var(--gato-rosa)" strokeLinejoin="round" />
        <path className="gato-boca" d={humor === 'triste' ? 'M112 113 q8 -6 16 0' : humor === 'feliz' ? 'M110 106 q5 9 10 0 q5 9 10 0' : 'M112 106 q4 5 8 0 q4 5 8 0'} fill="none" stroke="var(--gato-linha)" strokeWidth="2.2" strokeLinecap="round" />
        <g stroke="var(--gato-linha)" strokeWidth="1.6" strokeLinecap="round" opacity=".55">
          <path d="M84 100 L52 96" /><path d="M84 105 L54 108" />
          <path d="M156 100 L188 96" /><path d="M156 105 L186 108" />
        </g>
        {humor === 'feliz' && <g fill="var(--gato-rosa)" opacity=".5"><ellipse cx="80" cy="99" rx="7" ry="4" /><ellipse cx="160" cy="99" rx="7" ry="4" /></g>}
      </g>

      {!soCabeca && <>
        {/* notebook (visto por trás) */}
        <g className="gato-notebook">
          <rect x="48" y="118" width="144" height="64" rx="11" fill="var(--gato-note)" />
          <rect x="48" y="118" width="144" height="64" rx="11" fill="none" stroke="var(--gato-note-borda)" strokeWidth="1.5" />
          <text className="gato-logo" x="120" y="156" textAnchor="middle" fontSize="19" fontWeight="800" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fill="var(--gato-olho)">&lt;/&gt;</text>
          <rect x="34" y="181" width="172" height="8" rx="4" fill="var(--gato-note-borda)" />
        </g>
        {/* patinhas */}
        <g className="gato-pata-e"><ellipse cx="90" cy="119" rx="15" ry="10" fill="var(--gato-pelo)" stroke="var(--gato-linha)" strokeOpacity=".22" strokeWidth="1.4" /><path d="M84 114 v6 M90 113 v7 M96 114 v6" stroke="var(--gato-linha)" strokeWidth="1.4" strokeLinecap="round" opacity=".45" /></g>
        <g className="gato-pata-d"><ellipse cx="150" cy="119" rx="15" ry="10" fill="var(--gato-pelo)" stroke="var(--gato-linha)" strokeOpacity=".22" strokeWidth="1.4" /><path d="M144 114 v6 M150 113 v7 M156 114 v6" stroke="var(--gato-linha)" strokeWidth="1.4" strokeLinecap="round" opacity=".45" /></g>
      </>}

      {humor === 'dormindo' && (
        <g className="gato-zzz" fill="var(--gato-z)" fontWeight="800" fontFamily="inherit">
          <text x="186" y="40" fontSize="16">z</text><text x="198" y="24" fontSize="12">z</text><text x="208" y="12" fontSize="9">z</text>
        </g>
      )}
    </svg>
  )
}

// Confete rápido (para quando tudo é concluído). Some sozinho.
const CORES = ['#b8f34a', '#ff8fab', '#7cc8ff', '#ffd166', 'var(--tinta)']
export function Confete({ disparo }: { disparo: number }) {
  if (!disparo) return null
  return (
    <span key={disparo} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
      {Array.from({ length: 22 }, (_, i) => {
        const ang = (i / 22) * Math.PI * 2 + (i % 3) * 0.2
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
