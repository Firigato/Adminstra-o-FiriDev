import { Search, MessageCircle, Pencil, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { GlassTabs } from '@/components/liquid-glass'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import { API } from '@/lib/api'
import { celebrar } from '@/festa'
import { brl, data, doc, fone, linkSeguro, ROTULOS, zap } from '@/lib/fmt'
import {
  abrirJanela, fecharJanela, avisar, Botao, BotaoLink, Campos, Carregando, Cartao, confirmar, Falha, Grade, Kpi, lerForm, Selo, TD, TH, Topo, TR, useDados, Vazio,
} from '@/ui'
import {
  CAMPOS_CLIENTE, CAMPOS_PROJETO, camposAssinatura, carregarSocios, formAcesso, formCobranca, formManutencao, GradeAcessos, TabelaCobrancas, TabelaManutencoes,
} from './comum'

const FILTROS = [{ value: 'ativo', label: 'Ativos' }, { value: 'pausado', label: 'Pausados' }, { value: 'encerrado', label: 'Encerrados' }, { value: 'todos', label: 'Todos' }]
let filtroSalvo = { status: 'ativo', busca: '' }

function formCliente(c: any = {}, depois?: () => void) {
  abrirJanela({
    titulo: c.id ? 'Editar cliente' : 'Novo cliente', corpo: <Campos defs={CAMPOS_CLIENTE} valores={c} />,
    aoEnviar: async (f) => {
      const d = lerForm(f, CAMPOS_CLIENTE)
      if (d.uf) d.uf = String(d.uf).toUpperCase()
      const { data: salvo, error } = await API.salvarCliente({ ...d, id: c.id })
      if (error) return error.message
      if (c.id) { avisar('Cliente salvo.'); depois?.() }
      else { location.hash = `#/clientes/${salvo.id}`; celebrar({ titulo: 'Cliente novo na área!', sub: `${salvo.nome || d.nome} agora faz parte da FiriDev.`, item: 'estrela', dinheiro: true }) }
    },
  })
}

export function Clientes() {
  const [status, setStatus] = useState(filtroSalvo.status)
  const [busca, setBusca] = useState(filtroSalvo.busca)
  const [termo, setTermo] = useState(busca)
  useEffect(() => { const t = setTimeout(() => setTermo(busca), 250); return () => clearTimeout(t) }, [busca])
  useEffect(() => { filtroSalvo = { status, busca } }, [status, busca])
  const d = useDados(() => API.listarClientes({ busca: termo, status: status === 'todos' ? undefined : status }), [termo, status])

  return (
    <>
      <Topo titulo="Clientes" acoes={<Botao tom="principal" onClick={() => formCliente()}><Plus />Novo cliente</Botao>} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <GlassInput aria-label="Buscar cliente" placeholder="Buscar nome, e-mail ou WhatsApp" value={busca} onValueChange={(v: string) => setBusca(v)}
          start={<Search className="size-4 text-tinta/45" />} clearLabel="Limpar busca" className="w-full sm:w-80" />
        <GlassTabs aria-label="Status" value={status} onValueChange={setStatus} options={FILTROS} highlightClassName="bg-tinta/90" className="[&_[aria-checked=true]]:text-contra" />
      </div>
      <Cartao>
        {d.carregando && !d.data ? <Carregando /> : d.error ? <Falha erro={d.error} tentar={d.recarregar} />
          : !(d.data as any[]).length ? <Vazio gato={termo ? 'curioso' : 'dormindo'} item={termo ? undefined : 'estrela'} acao={<Botao tom="principal" onClick={() => formCliente()}><Plus />Cadastrar cliente</Botao>}>{termo ? 'Nenhum cliente encontrado.' : 'Nenhum cliente aqui ainda.'}</Vazio>
          : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-tinta">
                <thead className="max-md:hidden"><tr><th className={TH}>Cliente</th><th className={TH}>Contato</th><th className={TH}>Sites</th><th className={TH}>Status</th></tr></thead>
                <tbody>{(d.data as any[]).map((c) => (
                  <tr key={c.id} tabIndex={0} className={`${TR} cursor-pointer`} onClick={() => { location.hash = `#/clientes/${c.id}` }}
                    onKeyDown={(e) => { if (e.key === 'Enter') location.hash = `#/clientes/${c.id}` }}>
                    <td className={TD}><div className="font-semibold">{c.nome}</div><div className="text-[13px] text-tinta/45">{c.razao_social || doc(c.documento)}</div></td>
                    <td className={TD}>{fone(c.whatsapp)}<div className="text-[13px] text-tinta/45">{c.email}</div></td>
                    <td className={`${TD} text-[13px] text-tinta/55 max-md:col-span-2`}>{(c.projetos || []).map((p: any) => p.dominio || p.nome).join(', ') || '—'}</td>
                    <td className={TD}><Selo v={c.status} mapa={ROTULOS.status} /></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
      </Cartao>
    </>
  )
}

export function FichaCliente({ id }: { id: string }) {
  const d = useDados(async () => {
    const [cli, cobs, acs, mans] = await Promise.all([API.obterCliente(id), API.listarCobrancas({ cliente_id: id }),
      API.listarAcessos({ cliente_id: id }), API.listarManutencoes({ cliente_id: id }), carregarSocios()])
    return { data: cli.error ? null : { c: cli.data, cobs, acs, mans }, error: cli.error }
  }, [id])
  if (d.carregando && !d.data) return <><Topo titulo="Cliente" voltar={{ href: '#/clientes', texto: 'Clientes' }} /><Carregando /></>
  if (d.error || !d.data) return <><Topo titulo="Cliente" voltar={{ href: '#/clientes', texto: 'Clientes' }} /><Cartao><Falha erro={d.error!} tentar={d.recarregar} /></Cartao></>
  const { c, cobs, acs, mans } = d.data
  const r = d.recarregar
  const cobrancas: any[] = cobs.data || []
  const emAberto = cobrancas.filter((k) => k.situacao === 'pendente' || k.situacao === 'atrasado').reduce((s, k) => s + Number(k.valor), 0)
  const pago = cobrancas.filter((k) => k.situacao === 'pago').reduce((s, k) => s + Number(k.valor_pago), 0)
  const mensal = (c.assinaturas || []).filter((a: any) => a.ativa).reduce((s: number, a: any) => s + Number(a.valor) / a.intervalo_meses, 0)
  const end = [c.logradouro && `${c.logradouro}${c.numero ? `, ${c.numero}` : ''}`, c.complemento, c.bairro, c.cidade && `${c.cidade}${c.uf ? `/${c.uf}` : ''}`, c.cep].filter(Boolean).join(' · ')
  const info: [string, React.ReactNode][] = ([
    ['Status', <Selo v={c.status} mapa={ROTULOS.status} />], ['Tipo', c.tipo_pessoa === 'PJ' ? 'Empresa' : 'Pessoa física'], ['CPF / CNPJ', doc(c.documento)],
    ['Razão social', c.razao_social], ['Contato', c.nome_contato], ['WhatsApp', fone(c.whatsapp)], ['Telefone', fone(c.telefone)], ['E-mail', c.email],
    ['Instagram', c.instagram && `@${c.instagram}`], ['Endereço', end], ['Aniversário', data(c.data_nascimento)], ['Como chegou', c.origem],
    ['Cliente desde', data(c.cliente_desde)], ['Observações', c.observacoes],
  ] as [string, React.ReactNode][]).filter(([, v]) => v)

  const formProjeto = (p: any = {}) => abrirJanela({
    titulo: p.id ? 'Editar site' : 'Novo site',
    corpo: <>
      <Campos defs={CAMPOS_PROJETO} valores={p} />
      {p.id && <button type="button" className="justify-self-start text-sm text-tinta/45 underline hover:text-red-600 dark:hover:text-red-400" onClick={async () => {
        if (!await confirmar('Apagar site', `Apagar o site ${p.nome}? Os acessos ligados a ele também serão apagados.`, 'Apagar')) return
        const { error } = await API.apagarProjeto(p.id)
        if (error) return avisar(error.message, 'erro')
        fecharJanela(); avisar('Site apagado.'); r()
      }}>Apagar este site</button>}
    </>,
    aoEnviar: async (f) => {
      const { error } = await API.salvarProjeto({ ...lerForm(f, CAMPOS_PROJETO), id: p.id, cliente_id: c.id })
      if (error) return error.message
      avisar('Site salvo.'); r()
    },
  })
  const formAssinatura = (a: any = {}) => {
    const defs = camposAssinatura(c.projetos || [])
    abrirJanela({
      titulo: a.id ? 'Editar mensalidade' : 'Nova mensalidade',
      descricao: a.id ? 'Mudar valor ou dia refaz as cobranças pendentes deste mês em diante. As pagas não mudam.' : 'A cobrança deste mês e a do próximo são criadas na hora.',
      corpo: <Campos defs={defs} valores={a} />,
      aoEnviar: async (f) => {
        const { error } = await API.salvarAssinatura({ ...lerForm(f, defs), id: a.id, cliente_id: c.id })
        if (error) return error.message
        avisar('Mensalidade salva.'); r()
      },
    })
  }

  return (
    <>
      <Topo titulo={c.nome} voltar={{ href: '#/clientes', texto: 'Clientes' }} acoes={<>
        {c.whatsapp && <BotaoLink tom="verde" href={zap(c.whatsapp)} externo><MessageCircle />WhatsApp</BotaoLink>}
        <Botao onClick={() => formCliente(c, r)}><Pencil />Editar</Botao>
        <Botao onClick={async () => {
          if (!await confirmar('Apagar cliente', `Apagar ${c.nome}? Os sites, mensalidades, cobranças e acessos dele também serão apagados. Para só parar de cobrar, mude o status para Encerrado.`, 'Apagar tudo')) return
          const { error } = await API.apagarCliente(c.id)
          if (error) return avisar(error.message, 'erro')
          avisar('Cliente apagado.'); location.hash = '#/clientes'
        }}>Apagar</Botao>
      </>} />
      <div className="grid gap-4">
        <Grade>
          <Kpi destaque rotulo="Mensalidade" valor={brl(mensal)} />
          <Kpi rotulo="Em aberto" valor={brl(emAberto)} />
          <Kpi rotulo="Já pagou (total)" valor={brl(pago)} />
          <Kpi rotulo="Sites" valor={(c.projetos || []).length} />
        </Grade>
        <Cartao titulo="Dados">
          <dl className="m-0 grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-x-5 gap-y-4 text-tinta">
            {info.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-xs text-tinta/45">{k}</dt><dd className="m-0 mt-0.5 [overflow-wrap:anywhere]">{v}</dd></div>)}
          </dl>
        </Cartao>
        <Grade cols="2">
          <Cartao titulo="Sites" acao={<Botao size="sm" onClick={() => formProjeto()}><Plus />Site</Botao>}>
            {!(c.projetos || []).length ? <Vazio gato={false}>Nenhum site cadastrado.</Vazio> : <div className="grid gap-2.5">{c.projetos.map((p: any) => (
              <Item key={p.id} acao={<Botao size="sm" onClick={() => formProjeto(p)}><Pencil />Editar</Botao>}>
                <div className="flex flex-wrap items-center gap-2 font-semibold">{p.nome} <Selo v={p.status} mapa={ROTULOS.status} /></div>
                {linkSeguro(p.url) && <a href={linkSeguro(p.url)} target="_blank" rel="noopener" className="text-[13px] text-tinta/55 hover:text-tinta">{p.url}</a>}
                <div className="text-[13px] text-tinta/45">{[p.hospedagem && `Hospedagem: ${p.hospedagem}`, p.banco_dados && `Banco: ${p.banco_dados}`, p.dominio_vencimento && `Domínio vence ${data(p.dominio_vencimento)}`].filter(Boolean).join(' · ')}</div>
              </Item>
            ))}</div>}
          </Cartao>
          <Cartao titulo="Mensalidades" acao={<Botao size="sm" onClick={() => formAssinatura()}><Plus />Mensalidade</Botao>}>
            {!(c.assinaturas || []).length ? <Vazio gato={false}>Nenhuma mensalidade.</Vazio> : <div className="grid gap-2.5">{c.assinaturas.map((a: any) => {
              const p = (c.projetos || []).find((x: any) => x.id === a.projeto_id)
              return (
                <Item key={a.id} acao={<div className="flex flex-wrap gap-1.5">
                  <Botao size="sm" onClick={() => formAssinatura(a)}><Pencil />Editar</Botao>
                  <Botao size="sm" onClick={async () => {
                    if (a.ativa && !await confirmar('Parar mensalidade', `Parar "${a.descricao}" de ${brl(a.valor)}? Ela para de contar e as cobranças pendentes dela somem. As pagas ficam.`, 'Parar')) return
                    const { error } = await API.pararAssinatura(a.id, !a.ativa)
                    if (error) return avisar(error.message, 'erro')
                    avisar(a.ativa ? 'Mensalidade parada.' : 'Mensalidade retomada.'); r()
                  }}>{a.ativa ? 'Parar' : 'Retomar'}</Botao>
                  <Botao size="sm" onClick={async () => {
                    if (!await confirmar('Apagar mensalidade', `Apagar "${a.descricao}"? As cobranças não pagas dela também somem. Não dá para desfazer.`, 'Apagar')) return
                    const { error } = await API.apagarAssinatura(a.id)
                    if (error) return avisar(error.message, 'erro')
                    avisar('Mensalidade apagada.'); r()
                  }}>Apagar</Botao>
                </div>}>
                  <div className="flex flex-wrap items-center gap-2 font-semibold">{a.descricao} · <span className="valor">{brl(a.valor)}</span> {!a.ativa && <Selo v="encerrado" mapa={{ encerrado: 'Parada' }} />}</div>
                  <div className="text-[13px] text-tinta/45">{ROTULOS.intervalo[a.intervalo_meses]}, vence dia {a.dia_vencimento}{p ? ` · ${p.nome}` : ''}{a.fim ? ` · até ${data(a.fim)}` : ''}</div>
                </Item>
              )
            })}</div>}
          </Cartao>
        </Grade>
        <Cartao titulo="Cobranças" acao={<div className="flex flex-wrap gap-1.5">
          {(cobrancas.length > 0 || (c.assinaturas || []).length > 0) && <Botao size="sm" onClick={async () => {
            if (!await confirmar('Zerar valores do cliente', `Apagar TODAS as cobranças (inclusive as pagas) e mensalidades de ${c.nome}? Os sites, acessos e dados do cliente ficam. O que já foi pago sai do lucro e do porquinho. Não dá para desfazer.`, 'Zerar tudo')) return
            const { error } = await API.zerarFinanceiro(c.id)
            if (error) return avisar(error.message, 'erro')
            avisar('Valores zerados. Agora é só registrar de novo.'); r()
          }}>Zerar valores</Botao>}
          <Botao size="sm" onClick={() => formCobranca(c.id, r)}><Plus />Cobrança avulsa</Botao>
        </div>}>
          {cobs.error ? <Falha erro={cobs.error} /> : <TabelaCobrancas lista={cobrancas.slice().reverse()} comCliente={false} depois={r} />}
        </Cartao>
        <Cartao titulo="Acessos" acao={<Botao size="sm" onClick={() => formAcesso({}, c.id, r)}><Plus />Acesso</Botao>}>
          {acs.error ? <Falha erro={acs.error} /> : <GradeAcessos lista={acs.data} comCliente={false} depois={r} />}
        </Cartao>
        <Cartao titulo="Manutenções" acao={<Botao size="sm" onClick={() => formManutencao({}, c.id, r)}><Plus />Manutenção</Botao>}>
          {mans.error ? <Falha erro={mans.error} /> : <TabelaManutencoes lista={mans.data} comCliente={false} depois={r} />}
        </Cartao>
      </div>
    </>
  )
}

export function Item({ children, acao }: { children: React.ReactNode; acao?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-[18px] border border-tinta/10 bg-[#f8f8f9] dark:bg-[#2a2a2c] px-4 py-3 text-tinta shadow-[inset_0_1px_0_rgb(var(--tinta-rgb)/.06)]">
      <div className="min-w-[180px] flex-1">{children}</div>{acao}
    </div>
  )
}
