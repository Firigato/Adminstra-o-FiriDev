import { Plus } from 'lucide-react'
import { useState } from 'react'
import { GlassTabs } from '@/components/liquid-glass'
import { API } from '@/lib/api'
import { brl, fimMes, hoje, somaMes } from '@/lib/fmt'
import { Botao, Carregando, Cartao, Falha, Grade, Kpi, NavMes, Topo, useDados, Vazio } from '@/ui'
import { formCobranca, TabelaCobrancas } from './comum'

const FILTROS = [{ value: 'todas', label: 'Todas' }, { value: 'pendente', label: 'A vencer' }, { value: 'atrasado', label: 'Atrasadas' }, { value: 'pago', label: 'Pagas' }, { value: 'cancelado', label: 'Canceladas' }]
let salvo = { filtro: 'todas', ym: '' }

export function Cobrancas() {
  const [filtro, setFiltro] = useState(salvo.filtro)
  const [ym, setYm] = useState(salvo.ym || hoje().slice(0, 7))
  salvo = { filtro, ym }
  const d = useDados(async () => {
    const [doMes, atrasadas] = await Promise.all([API.listarCobrancas({ de: `${ym}-01`, ate: fimMes(ym) }), API.listarCobrancas({ situacao: 'atrasado' })])
    const error = doMes.error || atrasadas.error
    return { data: error ? null : { m: doMes.data as any[], at: atrasadas.data as any[] }, error }
  }, [ym])
  const soma = (l: any[], c = 'valor') => l.reduce((s, k) => s + Number(k[c] || 0), 0)

  return (
    <>
      <Topo titulo="Cobranças" acoes={<Botao tom="principal" onClick={() => formCobranca(undefined, d.recarregar)}><Plus />Cobrança avulsa</Botao>} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="-m-1.5 max-w-[calc(100%+12px)] p-1.5 max-sm:overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"><GlassTabs aria-label="Situação" value={filtro} onValueChange={setFiltro} options={FILTROS} highlightClassName="bg-tinta/90" className="[&_[aria-checked=true]]:text-contra" /></div>
        <span className="flex-1" />
        {filtro === 'atrasado' ? <span className="text-[13px] text-tinta/50">Todas as atrasadas, de qualquer mês</span> : <NavMes ym={ym} mudar={(n) => setYm(somaMes(ym, n))} />}
      </div>
      {d.carregando && !d.data ? <Carregando /> : d.error || !d.data ? <Cartao><Falha erro={d.error!} tentar={d.recarregar} /></Cartao> : (() => {
        const { m, at } = d.data
        const lista = filtro === 'atrasado' ? at : filtro === 'todas' ? m : m.filter((k) => k.situacao === filtro)
        return (
          <div className="grid gap-4">
            <Grade>
              <Kpi destaque rotulo="Recebido (vencimento no mês)" valor={brl(soma(m.filter((k) => k.situacao === 'pago'), 'valor_pago'))} />
              <Kpi rotulo="A vencer no mês" valor={brl(soma(m.filter((k) => k.situacao === 'pendente')))} />
              <Kpi alerta rotulo="Atrasado (total)" valor={brl(soma(at))} />
              <Kpi rotulo="Cobranças no mês" valor={m.filter((k) => k.situacao !== 'cancelado').length} />
            </Grade>
            <Cartao>
              {lista.length ? <TabelaCobrancas lista={lista} comCliente depois={d.recarregar} />
                : <Vazio gato={filtro === 'atrasado' ? 'feliz' : 'dormindo'} item={filtro === 'atrasado' ? 'coracao' : 'moeda'}>{filtro === 'atrasado' ? 'Nenhuma cobrança atrasada.' : 'Nenhuma cobrança aqui.'}</Vazio>}
            </Cartao>
          </div>
        )
      })()}
    </>
  )
}
