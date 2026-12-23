// Figurinhas: desenhos de linha fina, como feitos à mão. Se desenham uma vez ao aparecer e param.
import { EXTRAS } from './figurinhas-extras'
import { FIRIGATO_HALO, FIRIGATO_LETRAS, FIRIGATO_VB, STONKS } from './figurinhas-tracos'

const LINHA = { stroke: 'currentColor', strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }
const traco = (atraso: number) => ({ pathLength: 1, className: 'risca', style: { animationDelay: `${atraso}s` } })

/** "Firigato" em letra de grafite. `fundo` é a cor atrás das letras. */
export function Firigato({ className = '', fundo = 'var(--fundo)' }: { className?: string; fundo?: string }) {
  return (
    <svg viewBox={FIRIGATO_VB} aria-hidden className={`block h-auto ${className}`} {...LINHA} strokeWidth={1.7} fill={fundo} fillRule="evenodd">
      <path d={FIRIGATO_HALO} {...traco(0.1)} />
      {FIRIGATO_LETRAS.map((d, i) => <path key={i} d={d} {...traco(0.3 + i * 0.07)} />)}
    </svg>
  )
}

/** O gato de terno com a seta subindo. */
export function GatoStonks({ className = '', fundo = 'var(--fundo)' }: { className?: string; fundo?: string }) {
  const S = STONKS
  return (
    <svg viewBox="-52 -2 366 304" aria-hidden className={`block h-auto ${className}`} {...LINHA} strokeWidth={2} fill="none">
      <path d={S.grade} opacity={0.35} {...traco(0.1)} />
      <path d={S.seta} fill={fundo} {...traco(0.9)} className="risca text-neon-tx" stroke="currentColor" />
      <path d={S.corpo} fill={fundo} {...traco(0.3)} />
      <path d={S.terno} {...traco(0.45)} />
      <path d={S.cabecaFundo} fill={fundo} stroke="none" />
      {[S.cabeca, S.rostoE, S.rostoD, S.orelhas, S.olhos, S.focinho].map((d, i) => <path key={i} d={d} {...traco(0.35 + i * 0.06)} />)}
    </svg>
  )
}

export type NomeFigurinha = keyof typeof EXTRAS

/** Figurinhas na vibe Firigato: alien de fone, dinheiro, brilhos e skate. */
export function Figurinha({ nome, className = '', fundo = 'var(--fundo)' }: { nome: NomeFigurinha; className?: string; fundo?: string }) {
  const { vb, camadas } = EXTRAS[nome]
  return (
    <svg viewBox={vb} aria-hidden className={`block h-auto ${className}`} {...LINHA} strokeWidth={2.4}>
      {camadas.map(([estilo, d], i) => {
        const t = traco(0.1 + i * 0.1)
        return <path key={i} d={d} {...t} fill={estilo.includes('f') ? fundo : 'none'} className={estilo.includes('n') ? 'risca text-neon-tx' : 'risca'} />
      })}
    </svg>
  )
}
