// Controles do painel: botão, abas, campo de texto e janela. Tudo liso (só CSS), sem vidro WebGL:
// preto e branco, com mola curta no toque. O comportamento (foco, teclado, Escape) vem do UI SDK.
import { X } from 'lucide-react'
import { AlertDialog, AlertDialogBackdrop, AlertDialogClose, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from '@ui-sdk/react/alert-dialog'
import { Button } from '@ui-sdk/react/button'
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@ui-sdk/react/dialog'
import {
  createContext, useContext, useId, useLayoutEffect, useRef, type ComponentProps, type InputHTMLAttributes, type ReactNode,
} from 'react'

// ---------------------------------------------------------------- botões
export type Tom = 'claro' | 'principal' | 'verde' | 'perigo'
export type Tamanho = 'sm' | 'md' | 'lg'
const BASE = 'botao inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full font-semibold whitespace-nowrap no-underline select-none outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tinta disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:opacity-40 [&_svg]:shrink-0'
const TAM: Record<Tamanho, string> = {
  sm: 'h-8 gap-1.5 px-3.5 text-[13px] [&_svg]:size-3.5',
  md: 'h-10 gap-2 px-[18px] text-[14px] [&_svg]:size-4',
  lg: 'h-12 gap-2 px-6 text-[15px] [&_svg]:size-[18px]',
}
const TONS: Record<Tom, string> = {
  claro: 'bg-btn text-tinta hover:bg-btn-h',
  principal: 'bg-tinta text-contra hover:bg-tinta/88',
  // ação boa (marcar pago, WhatsApp): o neon fica só no ícone
  verde: 'bg-btn text-tinta ring-1 ring-inset ring-tinta/20 hover:bg-btn-h [&_svg]:text-neon-tx [&_svg]:!stroke-[2.5]',
  perigo: 'bg-btn text-alerta hover:bg-alerta/15',
}
export const classeBotao = (tom: Tom = 'claro', size: Tamanho = 'md') => `${BASE} ${TAM[size]} ${TONS[tom]}`

export function Botao({ tom = 'claro', size = 'md', className = '', type = 'button', ...p }: { tom?: Tom; size?: Tamanho; className?: string } & Omit<ComponentProps<typeof Button>, 'className' | 'render'>) {
  return <Button type={type} className={`${classeBotao(tom, size)} ${className}`} {...p} />
}
export function BotaoLink({ href, children, tom = 'claro', size = 'md', externo, className = '' }: { href: string; children: ReactNode; tom?: Tom; size?: Tamanho; externo?: boolean; className?: string }) {
  return <a href={href} className={`${classeBotao(tom, size)} ${className}`} {...(externo ? { target: '_blank', rel: 'noopener' } : {})}>{children}</a>
}

// ---------------------------------------------------------------- abas
// Rádios de verdade por baixo (setas do teclado funcionam sozinhas); a pílula desliza até a escolhida.
export function Abas<T extends string>({ options, value, onValueChange, className = '', 'aria-label': rotulo }: {
  options: readonly { value: T; label: ReactNode; icon?: ReactNode }[]; value: T; onValueChange: (v: T) => void; className?: string; 'aria-label': string
}) {
  const nome = useId()
  const caixa = useRef<HTMLDivElement>(null)
  const pilula = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const c = caixa.current, p = pilula.current
    if (!c || !p) return
    const medir = () => {
      const a = c.querySelector<HTMLElement>('[data-ativa="true"]')
      if (!a) { p.style.opacity = '0'; return }
      p.style.opacity = '1'; p.style.width = `${a.offsetWidth}px`; p.style.transform = `translateX(${a.offsetLeft}px)`
    }
    medir()
    const ro = new ResizeObserver(medir) // fonte carregou, tela girou...
    for (const el of c.children) ro.observe(el)
    return () => ro.disconnect()
  }, [value, options])
  return (
    <div ref={caixa} role="radiogroup" aria-label={rotulo} className={`relative inline-flex items-center rounded-full bg-btn p-1 ${className}`}>
      <span ref={pilula} aria-hidden className="abas-pilula absolute top-1 left-0 h-8 rounded-full bg-tinta" />
      {options.map((o) => {
        const ativa = o.value === value
        return (
          <label key={o.value} data-ativa={ativa}
            className={`relative inline-flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold whitespace-nowrap transition-colors duration-200 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-tinta [&_svg]:size-4 [&_svg]:shrink-0 ${ativa ? 'text-contra' : 'text-tinta/60 hover:text-tinta'}`}>
            <input type="radio" name={nome} value={o.value} checked={ativa} onChange={() => onValueChange(o.value)} className="absolute inset-0 cursor-pointer appearance-none opacity-0" />
            {o.icon}{o.label}
          </label>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------- campo de texto com ícone
export function Entrada({ inicio, fim, limpar, className = '', ...p }: { inicio?: ReactNode; fim?: ReactNode; /** mostra um X quando tem texto */ limpar?: () => void } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <span className={`flex h-11 items-center gap-2.5 rounded-[14px] border border-tinta/12 bg-campo px-3.5 text-[15px] text-tinta transition-colors hover:border-tinta/25 focus-within:!border-tinta/60 ${className}`}>
      {inicio && <span className="flex shrink-0 text-tinta/45">{inicio}</span>}
      <input {...p} className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-tinta/40" />
      {limpar && p.value ? <button type="button" aria-label="Limpar busca" onClick={limpar} className="-mr-1.5 grid size-7 shrink-0 cursor-pointer place-items-center rounded-full text-tinta/50 hover:bg-tinta/10 hover:text-tinta"><X className="size-4" /></button> : null}
      {fim}
    </span>
  )
}

// ---------------------------------------------------------------- janela
// No computador sobe no meio da tela; no celular é uma folha que sobe de baixo, como nos apps de banco.
const JANELA = { Fundo: DialogBackdrop, Conteudo: DialogContent, Titulo: DialogTitle, Texto: DialogDescription, Fechar: DialogClose }
const ALERTA: typeof JANELA = { Fundo: AlertDialogBackdrop, Conteudo: AlertDialogContent, Titulo: AlertDialogTitle, Texto: AlertDialogDescription, Fechar: AlertDialogClose }
const Partes = createContext(JANELA)

export function Dialogo({ alerta, open, onOpenChange, children }: { alerta?: boolean; open: boolean; onOpenChange: (aberto: boolean) => void; children: ReactNode }) {
  return alerta
    ? <AlertDialog open={open} onOpenChange={(o) => onOpenChange(o)}><Partes.Provider value={ALERTA}>{children}</Partes.Provider></AlertDialog>
    : <Dialog open={open} onOpenChange={(o) => onOpenChange(o)}>{children}</Dialog>
}
export function DialogoConteudo({ children, className = '' }: { children: ReactNode; className?: string }) {
  const { Fundo, Conteudo } = useContext(Partes)
  return (
    <>
      <Fundo data-glass-skip="" className="fixed inset-0 m-0 size-auto border-0 bg-black/60 p-0 transition-opacity duration-200 ease-out data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
      <Conteudo data-glass-skip="" render={<div className={`dialogo fixed inset-0 m-auto flex h-fit max-h-[calc(100dvh-2rem)] flex-col gap-4 overflow-visible rounded-[24px] border border-tinta/14 bg-sup p-6 text-[15px] text-tinta outline-none max-sm:mb-0 max-sm:!w-full max-sm:!max-w-full max-sm:rounded-b-none max-sm:border-x-0 max-sm:border-b-0 max-sm:px-5 max-sm:pb-[max(1.25rem,env(safe-area-inset-bottom))] ${className}`} />}>
        {children}
      </Conteudo>
    </>
  )
}
export function DialogoTitulo({ children, className = '' }: { children: ReactNode; className?: string }) {
  const { Titulo } = useContext(Partes)
  return <Titulo className={`titulo m-0 text-[20px] leading-tight text-pretty ${className}`}>{children}</Titulo>
}
export function DialogoTexto({ children, className = '' }: { children: ReactNode; className?: string }) {
  const { Texto } = useContext(Partes)
  return <Texto className={`m-0 -mt-2 text-[14px] leading-relaxed text-pretty text-tinta/65 ${className}`}>{children}</Texto>
}
export function DialogoAcoes({ children, empilhar }: { children: ReactNode; empilhar?: boolean }) {
  return <div className={`mt-1 flex gap-2.5 ${empilhar ? 'flex-col-reverse' : 'flex-wrap-reverse *:grow *:basis-[calc(50%-5px)]'}`}>{children}</div>
}
export function DialogoFechar({ tom = 'claro', className = '', ...p }: { tom?: Tom; className?: string } & Omit<ComponentProps<typeof DialogClose>, 'className' | 'render'>) {
  const { Fechar } = useContext(Partes)
  return <Fechar className={`${classeBotao(tom, 'lg')} ${className}`} {...p} />
}
