import { Plus } from 'lucide-react'
import { useState } from 'react'
import { API } from '@/lib/api'
import { brl, fimMes, hoje, somaMes } from '@/lib/fmt'
import { Botao, Carregando, Cartao, classeCampo, Falha, Grade, Kpi, NavMes, Topo, useDados } from '@/ui'
import { carregarSocios, formManutencao, TabelaManutencoes } from './comum'

let salvo = { ym: '', cliente: '' }

export function Manutencoes() {
  const [ym, setYm] = useState(salvo.ym || hoje().slice(0, 7))
  const [cliente, setCliente] = useState(salvo.cliente)
  salvo = { ym, cliente }
  const clientes = useDados(() => API.listarClientes({}), [])
  const d = useDados(async () => {
    const [r, socios] = await Promise.all([API.listarManutencoes({ de: `${ym}-01`, ate: fimMes(ym), cliente_id: cliente || undefined }), carregarSocios()])
    return { data: r.error ? null : { lista: r.data as any[], socios }, error: r.error }
  }, [ym, cliente])

  return (
    <>
      <Topo titulo="Manutenções" figura="skate" acoes={<Botao tom="principal" onClick={() => formManutencao({}, cliente || undefined, d.recarregar)}><Plus />Manutenção</Botao>} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <select aria-label="Filtrar por cliente" value={cliente} onChange={(e) => setCliente(e.target.value)} className={`${classeCampo} !w-auto min-w-[220px] !rounded-full max-sm:flex-1`}>
          <option value="">Todos os clientes</option>
          {((clientes.data as any[]) || []).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
        <span className="flex-1" />
        <NavMes ym={ym} mudar={(n) => setYm(somaMes(ym, n))} />
      </div>
      {d.carregando && !d.data ? <Carregando /> : d.error || !d.data ? <Cartao><Falha erro={d.error!} tentar={d.recarregar} /></Cartao> : (() => {
        const { lista, socios } = d.data
        return (
          <div className="grid gap-4">
            <Grade>
              <Kpi destaque rotulo="Manutenções no mês" valor={lista.length} extra={socios.map((s) => `${s.nome}: ${lista.filter((m) => m.feito_por === s.user_id).length}`).join(' · ')} />
              <Kpi rotulo="Horas" valor={lista.reduce((s, m) => s + Number(m.horas || 0), 0).toLocaleString('pt-BR')} />
              <Kpi rotulo="Valor cobrado" valor={brl(lista.reduce((s, m) => s + Number(m.valor || 0), 0))} />
              <Kpi rotulo="Sem cobrança" valor={lista.filter((m) => !Number(m.valor)).length} />
            </Grade>
            <Cartao><TabelaManutencoes lista={lista} comCliente depois={d.recarregar} /></Cartao>
          </div>
        )
      })()}
    </>
  )
}
