import { Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { API } from '@/lib/api'
import { brl, data, fimMes, hoje, maiuscula, MESES, opcoes, ROTULOS, somaMes } from '@/lib/fmt'
import {
  abrirJanela, fecharJanela, avisar, Botao, Campos, Carregando, Cartao, confirmar, Falha, Grade, Kpi, lerForm, NavMes, Selo, TD, TH, Topo, TR, useDados, Vazio, type Campo,
} from '@/ui'
import { carregarSocios } from './comum'
import { Item } from './Clientes'

const camposCusto = (clientes: any[]): Campo[] => [
  { n: 'descricao', l: 'Descrição', req: true, cheio: true, ph: 'Domínio, plugin, anúncio...' },
  { n: 'categoria', l: 'Categoria', t: 'select', op: opcoes(ROTULOS.categoria_custo), padrao: 'outro' },
  { n: 'valor', l: 'Valor (R$)', t: 'number', req: true, min: 0.01 },
  { n: 'data', l: 'Data', t: 'date', req: true, padrao: hoje() },
  { n: 'cliente_id', l: 'Cliente (se for custo de um cliente)', t: 'select', op: [['', 'FiriDev (geral)'], ...clientes.map((c) => [c.id, c.nome] as [string, string])] },
  { n: 'observacoes', l: 'Observações', t: 'textarea', cheio: true },
]
const camposFixo = (clientes: any[]): Campo[] => [
  { n: 'descricao', l: 'Descrição', req: true, cheio: true, ph: 'Netlify Pro, Supabase, Canva...' },
  { n: 'categoria', l: 'Categoria', t: 'select', op: opcoes(ROTULOS.categoria_custo), padrao: 'ferramenta' },
  { n: 'valor', l: 'Valor (R$)', t: 'number', req: true, min: 0.01 },
  { n: 'intervalo_meses', l: 'Repete', t: 'select', op: opcoes(ROTULOS.intervalo) },
  { n: 'dia_vencimento', l: 'Dia', t: 'number', req: true, padrao: 1, min: 1, max: 31, step: '1' },
  { n: 'cliente_id', l: 'Cliente (opcional)', t: 'select', op: [['', 'FiriDev (geral)'], ...clientes.map((c) => [c.id, c.nome] as [string, string])] },
  { n: 'inicio', l: 'Começa em', t: 'date', padrao: hoje() },
  { n: 'fim', l: 'Termina em (opcional)', t: 'date' },
  { n: 'ativo', l: 'Ativo (lança sozinho todo período)', t: 'checkbox', padrao: true, cheio: true },
  { n: 'observacoes', l: 'Observações', t: 'textarea', cheio: true },
]
let salvoYm = ''

export function Custos() {
  const [ym, setYm] = useState(salvoYm || hoje().slice(0, 7))
  salvoYm = ym
  const ano = ym.slice(0, 4)
  const d = useDados(async () => {
    const [mes, anoR, custos, fixos, porCli, cli, socios] = await Promise.all([
      API.resumoMensal(`${ym}-01`, fimMes(ym)), API.resumoMensal(`${ano}-01-01`, `${ano}-12-31`), API.listarCustos({ de: `${ym}-01`, ate: fimMes(ym) }),
      API.listarCustosRecorrentes(), API.lucroPorCliente(`${ym}-01`, fimMes(ym)), API.listarClientes({}), carregarSocios(),
    ])
    const error = mes.error || anoR.error || custos.error || fixos.error || porCli.error || cli.error
    return { data: error ? null : { mes: mes.data[0], ano: anoR.data as any[], custos: custos.data as any[], fixos: fixos.data as any[], porCli: porCli.data as any[], clientes: cli.data as any[], socios }, error }
  }, [ym])
  const r = d.recarregar

  const formCusto = (c: any = {}) => {
    const defs = camposCusto(d.data?.clientes || [])
    abrirJanela({
      titulo: c.id ? 'Editar custo' : 'Novo custo',
      corpo: <>
        <Campos defs={defs} valores={c} />
        {c.id && <button type="button" className="justify-self-start text-sm text-tinta/45 underline hover:text-red-600 dark:hover:text-red-400" onClick={async () => {
          if (!await confirmar('Apagar custo', `Apagar "${c.descricao}" de ${brl(c.valor)}?`, 'Apagar')) return
          const { error } = await API.apagarCusto(c.id)
          if (error) return avisar(error.message, 'erro')
          fecharJanela(); avisar('Custo apagado.'); r()
        }}>Apagar este custo</button>}
      </>,
      aoEnviar: async (f) => {
        const { error } = await API.salvarCusto({ ...lerForm(f, defs), id: c.id })
        if (error) return error.message
        avisar('Custo salvo.'); r()
      },
    })
  }
  const formFixo = (c: any = {}) => {
    const defs = camposFixo(d.data?.clientes || [])
    abrirJanela({
      titulo: c.id ? 'Editar custo fixo' : 'Novo custo fixo',
      descricao: c.id ? 'Mudanças valem do mês atual em diante. Custos de meses passados não mudam.' : 'O custo deste mês e o do próximo são lançados na hora.',
      corpo: <Campos defs={defs} valores={c} />,
      aoEnviar: async (f) => {
        const { error } = await API.salvarCustoRecorrente({ ...lerForm(f, defs), id: c.id })
        if (error) return error.message
        avisar('Custo fixo salvo.'); r()
      },
    })
  }

  return (
    <>
      <Topo titulo="Custos e lucro" acoes={<><Botao onClick={() => formFixo()}><Plus />Custo fixo</Botao><Botao tom="principal" onClick={() => formCusto()}><Plus />Custo</Botao></>} />
      <div className="mb-4 flex justify-end"><NavMes ym={ym} mudar={(n) => setYm(somaMes(ym, n))} /></div>
      {d.carregando && !d.data ? <Carregando /> : d.error || !d.data ? <Cartao><Falha erro={d.error!} tentar={r} /></Cartao> : (() => {
        const { mes, ano: meses, custos, fixos, porCli, socios } = d.data
        const m = mes || { receita: 0, custos: 0, lucro: 0, lucro_por_socio: 0 }
        const tot = meses.reduce((a, x) => ({ receita: a.receita + Number(x.receita), custos: a.custos + Number(x.custos), lucro: a.lucro + Number(x.lucro), socio: a.socio + Number(x.lucro_por_socio) }), { receita: 0, custos: 0, lucro: 0, socio: 0 })
        return (
          <div className="grid gap-4">
            <Grade>
              <Kpi rotulo="Recebido" valor={brl(m.receita)} />
              <Kpi rotulo="Custos" valor={brl(m.custos)} />
              <Kpi alerta={Number(m.lucro) < 0} rotulo="Lucro" valor={brl(m.lucro)} />
              <Kpi destaque rotulo="Cada sócio leva" valor={brl(m.lucro_por_socio)} extra={socios.map((s) => s.nome).join(' · ')} />
            </Grade>
            <Grade cols="2">
              <Cartao titulo="Custos do mês">
                {custos.length ? <div className="grid gap-2.5">{custos.map((c) => (
                  <Item key={c.id} acao={<><strong className="valor whitespace-nowrap">{brl(c.valor)}</strong><Botao size="sm" onClick={() => formCusto(c)}><Pencil />Editar</Botao></>}>
                    <div className="font-semibold">{c.descricao}</div>
                    <div className="text-[13px] text-tinta/45">{data(c.data)} · {ROTULOS.categoria_custo[c.categoria] || c.categoria}{c.clientes?.nome ? ` · ${c.clientes.nome}` : ''}{c.custo_recorrente_id ? ' · fixo' : ''}</div>
                  </Item>
                ))}</div> : <Vazio item="moeda">Nenhum custo neste mês.</Vazio>}
              </Cartao>
              <Cartao titulo="Custos fixos">
                {fixos.length ? <div className="grid gap-2.5">{fixos.map((c) => (
                  <Item key={c.id} acao={<><strong className="valor whitespace-nowrap">{brl(c.valor)}</strong><Botao size="sm" onClick={() => formFixo(c)}><Pencil />Editar</Botao></>}>
                    <div className="flex flex-wrap items-center gap-2 font-semibold">{c.descricao} {!c.ativo && <Selo v="encerrado" mapa={{ encerrado: 'Parado' }} />}</div>
                    <div className="text-[13px] text-tinta/45">{ROTULOS.intervalo[c.intervalo_meses]}, dia {c.dia_vencimento}{c.clientes?.nome ? ` · ${c.clientes.nome}` : ''}</div>
                  </Item>
                ))}</div> : <Vazio>Cadastre aqui o que você paga todo mês (hospedagem, ferramentas). Eles entram sozinhos nos custos.</Vazio>}
              </Cartao>
            </Grade>
            <Cartao titulo="Lucro por cliente no mês">
              {porCli.length ? (
                <div className="overflow-x-auto"><table className="w-full border-collapse text-tinta">
                  <thead className="max-md:hidden"><tr><th className={TH}>Cliente</th><th className={`${TH} text-right`}>Recebido</th><th className={`${TH} text-right`}>Custos</th><th className={`${TH} text-right`}>Lucro</th></tr></thead>
                  <tbody>{porCli.map((x) => (
                    <tr key={x.cliente_id} className={TR}>
                      <td className={`${TD} max-md:col-span-2`}><a className="font-semibold hover:underline" href={`#/clientes/${x.cliente_id}`}>{x.cliente_nome}</a></td>
                      <td className={`${TD} text-right`}><span className="text-tinta/45 md:hidden">Recebido </span><span className="valor inline-block">{brl(x.receita)}</span></td>
                      <td className={`${TD} text-right`}><span className="text-tinta/45 md:hidden">Custos </span><span className="valor inline-block">{brl(x.custos)}</span></td>
                      <td className={`${TD} text-right font-semibold`}><span className="font-normal text-tinta/45 md:hidden">Lucro </span><span className="valor inline-block">{brl(x.lucro)}</span></td>
                    </tr>
                  ))}</tbody>
                </table></div>
              ) : <Vazio>Nenhum recebimento ou custo de cliente neste mês.</Vazio>}
              <p className="mt-3 text-[13px] text-tinta/45">Custos gerais da FiriDev (sem cliente) entram no lucro do mês, mas não aparecem aqui.</p>
            </Cartao>
            <Cartao titulo={`Resumo de ${ano}`}>
              <div className="overflow-x-auto"><table className="w-full min-w-[520px] border-collapse text-tinta">
                <thead><tr><th className={TH}>Mês</th><th className={`${TH} text-right`}>Recebido</th><th className={`${TH} text-right`}>Custos</th><th className={`${TH} text-right`}>Lucro</th><th className={`${TH} text-right`}>Cada sócio</th></tr></thead>
                <tbody>
                  {meses.map((x) => {
                    const atual = x.mes.slice(0, 7) === ym
                    const td = `px-3 py-2.5 border-b border-tinta/5 text-right ${atual ? 'bg-tinta/5 font-semibold' : ''}`
                    return (
                      <tr key={x.mes}>
                        <td className={`${td} !text-left`}>{maiuscula(MESES[Number(x.mes.slice(5, 7)) - 1])}</td>
                        <td className={td}><span className="valor inline-block">{brl(x.receita)}</span></td><td className={td}><span className="valor inline-block">{brl(x.custos)}</span></td><td className={td}><span className="valor inline-block">{brl(x.lucro)}</span></td><td className={`${td} font-semibold`}><span className="valor inline-block">{brl(x.lucro_por_socio)}</span></td>
                      </tr>
                    )
                  })}
                  <tr className="font-bold [&>td]:border-t [&>td]:border-tinta/20 [&>td]:px-3 [&>td]:py-3 [&>td]:text-right">
                    <td className="!text-left">Total</td><td><span className="valor inline-block">{brl(tot.receita)}</span></td><td><span className="valor inline-block">{brl(tot.custos)}</span></td><td><span className="valor inline-block">{brl(tot.lucro)}</span></td><td><span className="valor inline-block">{brl(tot.socio)}</span></td>
                  </tr>
                </tbody>
              </table></div>
            </Cartao>
          </div>
        )
      })()}
    </>
  )
}
