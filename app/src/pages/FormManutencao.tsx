// Janela da manutenção: o valor vem primeiro, como na tela de um Pix, e o resto é o mínimo.
import { ChevronDown } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { data, hoje } from '@/lib/fmt'
import { classeCampo } from '@/ui'

const daquiA7 = () => { const [a, m, d] = hoje().split('-').map(Number); return new Date(Date.UTC(a, m - 1, d + 7)).toISOString().slice(0, 10) }
const Rotulo = ({ t, children, className = '' }: { t: string; children: ReactNode; className?: string }) => (
  <label className={`grid min-w-0 content-start gap-1.5 text-[13px] font-medium text-tinta/65 ${className}`}>{t}{children}</label>
)

export function FormManutencao({ m, clientes, clienteFixo }: { m: any; clientes: any[]; clienteFixo?: string }) {
  const nova = !m.id
  const [centavos, setCentavos] = useState(Math.round(Number(m.valor || 0) * 100))
  const [cliente, setCliente] = useState<string>(m.cliente_id || clienteFixo || '')
  const sitesDe = (id: string): any[] => clientes.find((c) => c.id === id)?.projetos || []
  const unico = (id: string) => (sitesDe(id).length === 1 ? sitesDe(id)[0].id : '')
  const [site, setSite] = useState<string>(m.projeto_id || (nova ? unico(cliente) : ''))
  const [cobrar, setCobrar] = useState(false)
  const [mais, setMais] = useState(!nova)
  const [dia, setDia] = useState<string>(m.data || hoje())
  const sites = sitesDe(cliente)
  const cobrando = cobrar && centavos > 0

  return (
    <div className="grid gap-4">
      <div className="grid justify-items-center gap-1 rounded-[18px] bg-tinta px-4 py-5 text-contra">
        <label htmlFor="man-valor" className="text-[13px] font-medium opacity-65">Valor da manutenção</label>
        <span className="tabular-nums tracking-[-0.04em] flex max-w-full items-baseline justify-center gap-2 font-bold">
          <span className="text-[20px]">R$</span>
          {/* digita como no banco: os números entram pelos centavos */}
          <input id="man-valor" autoFocus={nova} inputMode="numeric" autoComplete="off" value={(centavos / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            onChange={(e) => setCentavos(Number(e.target.value.replace(/\D/g, '').slice(-9)))}
            // o cursor fica sempre no fim: tocar no meio do valor embaralharia os centavos
            onSelect={(e) => { const i = e.currentTarget, n = i.value.length; if (i.selectionStart === i.selectionEnd && i.selectionEnd !== n) i.setSelectionRange(n, n) }}
            className="man-valor min-w-[3.2ch] border-0 bg-transparent p-0 text-[42px] leading-none text-contra caret-current outline-none" />
        </span>
        <span className="text-[12px] opacity-65">{centavos ? 'Entra no valor cobrado do mês' : 'Deixe zerado se foi de graça'}</span>
        <input type="hidden" name="valor" value={centavos / 100} />
      </div>

      {nova && (
        <div className={`rounded-[16px] border border-tinta/12 px-4 py-3 transition-opacity ${centavos ? '' : 'opacity-50'}`}>
          <label className="flex cursor-pointer items-center justify-between gap-3 text-[15px] font-semibold text-tinta">
            Cobrar do cliente
            <input type="checkbox" role="switch" name="cobrar" checked={cobrando} disabled={!centavos} onChange={(e) => setCobrar(e.target.checked)} className="chave" />
          </label>
          {cobrando && (
            <Rotulo t="Vence em" className="mt-3 animate-[aparece_.25s_ease-out]"><input type="date" name="vencimento" defaultValue={daquiA7()} className={classeCampo} /></Rotulo>
          )}
        </div>
      )}

      <Rotulo t="O que foi feito"><input name="titulo" defaultValue={m.titulo || ''} placeholder="Trocar banner, corrigir formulário..." className={classeCampo} /></Rotulo>
      <div className={`grid gap-3 ${sites.length ? 'sm:grid-cols-2' : ''}`}>
        <Rotulo t="Cliente">
          <select name="cliente_id" value={cliente} onChange={(e) => { setCliente(e.target.value); setSite(unico(e.target.value)) }} className={classeCampo}>
            <option value="">Escolha...</option>
            {clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </Rotulo>
        {sites.length > 0 && (
          <Rotulo t="Site">
            <select name="projeto_id" value={site} onChange={(e) => setSite(e.target.value)} className={classeCampo}>
              <option value="">Nenhum</option>
              {sites.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
            </select>
          </Rotulo>
        )}
      </div>

      <button type="button" aria-expanded={mais} onClick={() => setMais(!mais)} className="flex cursor-pointer items-center justify-between rounded-full py-1 text-[14px] text-tinta/65 hover:text-tinta">
        <span>{dia === hoje() ? 'Hoje' : data(dia)}, horas e detalhes</span><ChevronDown className={`size-4 transition-transform ${mais ? 'rotate-180' : ''}`} />
      </button>
      {/* fechado, os campos continuam no formulário */}
      <div className={mais ? 'grid grid-cols-2 gap-3' : 'hidden'}>
        <Rotulo t="Data"><input type="date" name="data" value={dia} onChange={(e) => setDia(e.target.value)} className={classeCampo} /></Rotulo>
        <Rotulo t="Horas gastas"><input type="number" name="horas" min={0} step="any" defaultValue={m.horas ?? ''} className={classeCampo} /></Rotulo>
        <Rotulo t="Detalhes" className="col-span-2"><textarea name="descricao" defaultValue={m.descricao || ''} className={`${classeCampo} min-h-20`} /></Rotulo>
      </div>
    </div>
  )
}
