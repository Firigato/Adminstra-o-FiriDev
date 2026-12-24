// Partes usadas em mais de uma tela: campos dos formulários, tabela de cobranças, acessos, manutenções.
import { MessageCircle, Pencil, EyeOff, Eye, Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { API } from '@/lib/api'
import { brl, data, hoje, linkSeguro, opcoes, ROTULOS, zap } from '@/lib/fmt'
import { abrirComprovante } from '@/comprovante'
import { celebrar } from '@/festa'
import { META } from '@/lib/meta'
import { abrirJanela, avisar, Botao, BotaoLink, Campos, confirmar, fecharJanela, lerForm, Selo, TD, TH, TR, Vazio, type Campo } from '@/ui'
import { FormManutencao } from './FormManutencao'

// ---------------------------------------------------------------- sócios (cache)
let socios: { user_id: string; nome: string }[] = []
export async function carregarSocios() {
  if (!socios.length) { const r = await API.listarSocios(); socios = r.data || [] }
  return socios
}
export const nomeSocio = (id?: string) => socios.find((s) => s.user_id === id)?.nome || ''
export const nomesSocios = () => socios.map((s) => s.nome)

// ---------------------------------------------------------------- campos
export const CAMPOS_CLIENTE: Campo[] = [
  { h: 'Identificação' },
  { n: 'nome', l: 'Nome', req: true, cheio: true },
  { n: 'tipo_pessoa', l: 'Tipo', t: 'select', op: [['PF', 'Pessoa física'], ['PJ', 'Empresa']] },
  { n: 'documento', l: 'CPF / CNPJ', ph: 'Só números ou com pontos' },
  { n: 'razao_social', l: 'Razão social' },
  { n: 'nome_contato', l: 'Pessoa de contato' },
  { n: 'status', l: 'Status', t: 'select', op: [['ativo', 'Ativo'], ['pausado', 'Pausado'], ['encerrado', 'Encerrado']] },
  { n: 'cliente_desde', l: 'Cliente desde', t: 'date' },
  { h: 'Contato' },
  { n: 'whatsapp', l: 'WhatsApp', t: 'tel', ph: '(11) 99999-8888' },
  { n: 'telefone', l: 'Telefone', t: 'tel' },
  { n: 'email', l: 'E-mail', t: 'email' },
  { n: 'instagram', l: 'Instagram', ph: '@perfil' },
  { h: 'Endereço' },
  { n: 'cep', l: 'CEP' }, { n: 'logradouro', l: 'Rua' }, { n: 'numero', l: 'Número' }, { n: 'complemento', l: 'Complemento' },
  { n: 'bairro', l: 'Bairro' }, { n: 'cidade', l: 'Cidade' }, { n: 'uf', l: 'UF' },
  { h: 'Outros' },
  { n: 'data_nascimento', l: 'Aniversário', t: 'date' },
  { n: 'origem', l: 'Como chegou', ph: 'Indicação, Instagram...' },
  { n: 'observacoes', l: 'Observações', t: 'textarea', cheio: true },
]
export const CAMPOS_PROJETO: Campo[] = [
  { n: 'nome', l: 'Nome do site', req: true, cheio: true },
  { n: 'tipo', l: 'Tipo', t: 'select', op: opcoes(ROTULOS.tipo_projeto) },
  { n: 'status', l: 'Status', t: 'select', op: [['ativo', 'Ativo'], ['em_desenvolvimento', 'Em desenvolvimento'], ['pausado', 'Pausado'], ['encerrado', 'Encerrado']] },
  { n: 'url', l: 'Endereço (URL)', t: 'url', ph: 'https://', cheio: true },
  { h: 'Domínio' },
  { n: 'dominio', l: 'Domínio', ph: 'cliente.com.br' },
  { n: 'dominio_registrador', l: 'Onde foi registrado', ph: 'Registro.br, Hostinger...' },
  { n: 'dominio_vencimento', l: 'Vencimento do domínio', t: 'date' },
  { h: 'Hospedagem e banco' },
  { n: 'hospedagem', l: 'Hospedagem', ph: 'Netlify, Hostinger, Vercel...' },
  { n: 'hospedagem_plano', l: 'Plano' },
  { n: 'hospedagem_vencimento', l: 'Vencimento da hospedagem', t: 'date' },
  { n: 'banco_dados', l: 'Banco de dados', ph: 'Supabase...' },
  { n: 'repositorio', l: 'Repositório (GitHub)', t: 'url', cheio: true },
  { h: 'Projeto' },
  { n: 'data_inicio', l: 'Início', t: 'date' },
  { n: 'data_entrega', l: 'Entrega', t: 'date' },
  { n: 'valor_desenvolvimento', l: 'Valor do desenvolvimento (R$)', t: 'number', min: 0 },
  { n: 'observacoes', l: 'Observações', t: 'textarea', cheio: true },
]
export const camposAssinatura = (projetos: any[]): Campo[] => [
  { n: 'descricao', l: 'Descrição', padrao: 'Mensalidade', req: true },
  { n: 'valor', l: 'Valor (R$)', t: 'number', req: true, min: 0.01 },
  { n: 'intervalo_meses', l: 'Cobrança', t: 'select', op: opcoes(ROTULOS.intervalo) },
  { n: 'dia_vencimento', l: 'Dia do vencimento', t: 'number', req: true, min: 1, max: 31, step: '1' },
  { n: 'projeto_id', l: 'Site', t: 'select', op: [['', 'Nenhum'], ...projetos.map((p) => [p.id, p.nome] as [string, string])] },
  { n: 'inicio', l: 'Começa em', t: 'date', padrao: hoje() },
  { n: 'fim', l: 'Termina em (opcional)', t: 'date' },
  { n: 'ativa', l: 'Ativa (gera cobrança todo período)', t: 'checkbox', padrao: true, cheio: true },
  { n: 'observacoes', l: 'Observações', t: 'textarea', cheio: true },
]
export const camposCobranca = (clientes: any[] | null): Campo[] => [
  ...(clientes ? [{ n: 'cliente_id', l: 'Cliente', t: 'select', req: true, cheio: true, op: [['', 'Escolha...'], ...clientes.map((c) => [c.id, c.nome])] } as Campo] : []),
  { n: 'descricao', l: 'Descrição', req: true, cheio: true, ph: 'Criação do site, ajuste extra...' },
  { n: 'valor', l: 'Valor (R$)', t: 'number', req: true, min: 0.01 },
  { n: 'vencimento', l: 'Vencimento', t: 'date', req: true, padrao: hoje() },
  { n: 'observacoes', l: 'Observações', t: 'textarea', cheio: true },
]
export const camposAcesso = (clientes: any[], editando: boolean): Campo[] => [
  { n: 'titulo', l: 'Nome do acesso', req: true, ph: 'Netlify, Registro.br, Supabase...' },
  { n: 'categoria', l: 'Categoria', t: 'select', op: opcoes(ROTULOS.categoria) },
  { n: 'cliente_id', l: 'Cliente', t: 'select', op: [['', 'FiriDev (interno)'], ...clientes.map((c) => [c.id, c.nome] as [string, string])] },
  { n: 'projeto_id', l: 'Site', t: 'select', op: [['', 'Nenhum'], ...clientes.flatMap((c) => (c.projetos || []).map((p: any) => [p.id, `${c.nome} · ${p.nome}`] as [string, string]))] },
  { n: 'url', l: 'Link de login', t: 'url', ph: 'https://', cheio: true },
  { n: 'usuario', l: 'Usuário / e-mail' },
  { n: 'senha', l: editando ? 'Nova senha (vazio = manter)' : 'Senha', t: 'password' },
  ...(editando ? [{ n: 'apagar_senha', l: 'Apagar a senha salva', t: 'checkbox', cheio: true } as Campo] : []),
  { n: 'observacoes', l: 'Observações (não coloque senhas aqui)', t: 'textarea', cheio: true },
]
// só nomes e tipos, para ler o formulário (o desenho está em FormManutencao.tsx)
const camposManutencao = (nova: boolean): Campo[] => [
  { n: 'cliente_id' }, { n: 'projeto_id' }, { n: 'titulo' }, { n: 'descricao' }, { n: 'data' }, { n: 'horas', t: 'number' }, { n: 'valor', t: 'number' },
  ...(nova ? [{ n: 'vencimento' }, { n: 'cobrar', t: 'checkbox' }] as Campo[] : []),
]

// ---------------------------------------------------------------- formulários que várias telas abrem
export function formCobranca(clienteFixo: string | undefined, depois: () => void) {
  const abrir = (clientes: any[] | null) => {
    const defs = camposCobranca(clientes)
    abrirJanela({
      titulo: 'Nova cobrança avulsa', corpo: <Campos defs={defs} />,
      aoEnviar: async (f) => {
        const d = lerForm(f, defs)
        const { error } = await API.salvarCobranca({ ...d, cliente_id: clienteFixo || d.cliente_id })
        if (error) return error.message
        depois()
        celebrar({ titulo: 'Cobrança criada!', valor: Number(d.valor) || 0, sub: d.descricao ? `${d.descricao} · vence ${data(d.vencimento)}` : undefined, item: 'foguete', dinheiro: true })
      },
    })
  }
  if (clienteFixo) return abrir(null)
  API.listarClientes({}).then((r: any) => {
    if (r.error) return avisar(r.error.message, 'erro')
    if (!r.data.length) return avisar('Cadastre um cliente antes.', 'erro')
    abrir(r.data)
  })
}
export function formManutencao(m: any, clienteFixo: string | undefined, depois: () => void) {
  Promise.all([API.listarClientes({}), carregarSocios(), API.quemSouEu()]).then(([r, , { data: eu }]: any[]) => {
    if (r.error) return avisar(r.error.message, 'erro')
    if (!r.data.length) return avisar('Cadastre um cliente antes.', 'erro')
    const defs = camposManutencao(!m.id)
    abrirJanela({
      titulo: m.id ? 'Editar manutenção' : 'Nova manutenção', estreita: true,
      corpo: <>
        <FormManutencao m={m} clientes={r.data} clienteFixo={clienteFixo} />
        {m.id && <button type="button" className="cursor-pointer justify-self-start text-sm text-tinta/45 underline hover:text-red-600 dark:hover:text-red-400" onClick={async () => {
          if (!await confirmar('Apagar manutenção', `Apagar "${m.titulo}"? Se gerou cobrança, ela continua em Cobranças.`, 'Apagar')) return
          const { error } = await API.apagarManutencao(m.id)
          if (error) return avisar(error.message, 'erro')
          fecharJanela(); avisar('Manutenção apagada.'); depois()
        }}>Apagar esta manutenção</button>}
      </>,
      aoEnviar: async (f) => {
        const d = lerForm(f, defs)
        const falta = (n: string, msg: string) => { (f.elements.namedItem(n) as HTMLElement | null)?.focus(); return msg }
        if (!d.titulo) return falta('titulo', 'Escreva o que foi feito.')
        if (!d.cliente_id) return falta('cliente_id', 'Escolha o cliente.')
        d.data ||= hoje()
        d.valor ||= 0
        d.projeto_id ??= null
        const { error } = m.id ? await API.salvarManutencao({ ...d, id: m.id }) : await API.registrarManutencao(d)
        if (error) return error.message
        depois()
        const c = r.data.find((x: any) => x.id === d.cliente_id)
        abrirComprovante({
          titulo: m.id ? 'Manutenção atualizada' : 'Manutenção registrada', tipo: 'Manutenção', valor: Number(d.valor), semValor: 'Sem custo', item: 'ferramenta',
          linhas: [
            ['Serviço', d.titulo], ['Cliente', c?.nome], ['Site', c?.projetos?.find((p: any) => p.id === d.projeto_id)?.nome],
            ['Data', data(d.data)], ['Cobrança vence', d.cobrar ? data(d.vencimento) : null],
          ],
          internas: [['Horas', d.horas ? `${Number(d.horas).toLocaleString('pt-BR')}h` : null], ['Feito por', nomeSocio(m.id ? m.feito_por : eu?.user_id)]],
        })
      },
    })
  })
}
export function formAcesso(a: any, clienteFixo: string | undefined, depois: () => void) {
  API.listarClientes({}).then((r: any) => {
    if (r.error) return avisar(r.error.message, 'erro')
    const defs = camposAcesso(r.data, Boolean(a.id))
    abrirJanela({
      titulo: a.id ? 'Editar acesso' : 'Novo acesso',
      corpo: <>
        <Campos defs={defs} valores={{ ...a, cliente_id: a.id ? a.cliente_id : clienteFixo || '' }} />
        {a.id && <button type="button" className="justify-self-start text-sm text-tinta/45 underline hover:text-red-600 dark:hover:text-red-400" onClick={async () => {
          if (!await confirmar('Apagar acesso', `Apagar o acesso ${a.titulo} e a senha salva?`, 'Apagar')) return
          const { error } = await API.apagarAcesso(a.id)
          if (error) return avisar(error.message, 'erro')
          fecharJanela(); avisar('Acesso apagado.'); depois()
        }}>Apagar este acesso</button>}
      </>,
      aoEnviar: async (f) => {
        const { senha, apagar_senha, ...d } = lerForm(f, defs)
        const { error } = await API.salvarAcesso({ ...d, id: a.id }, apagar_senha ? '' : senha || undefined)
        if (error) return error.message
        depois()
        if (a.id) avisar('Acesso salvo.')
        else celebrar({ titulo: 'Acesso guardado no cofre!', sub: senha ? `${d.titulo}: senha criptografada` : d.titulo, item: 'chave' })
      },
    })
  })
}

// ---------------------------------------------------------------- cobranças
function formPagamento(k: any, depois: () => void) {
  const defs: Campo[] = [
    { n: 'pago_em', l: 'Pago em', t: 'date', req: true, padrao: hoje() },
    { n: 'valor_pago', l: 'Valor recebido (R$)', t: 'number', req: true, padrao: k.valor, min: 0.01 },
    { n: 'forma', l: 'Forma de pagamento', t: 'select', op: opcoes(ROTULOS.forma), padrao: 'pix', cheio: true },
  ]
  abrirJanela({
    titulo: 'Registrar pagamento', descricao: `${k.cliente_nome || ''} · ${k.descricao} · ${brl(k.valor)}`, textoBotao: 'Confirmar pagamento',
    corpo: <Campos defs={defs} />,
    aoEnviar: async (f) => {
      const pg = lerForm(f, defs)
      const { error } = await API.marcarPago(k.id, pg)
      if (error) return error.message
      depois()
      const valor = Number(pg.valor_pago) || Number(k.valor)
      // porquinho da meta: soma de tudo que já entrou, antes e depois deste pagamento
      const tot = await API.totalRecebido()
      const meta = tot.error ? undefined : { antes: Math.max(0, Number(tot.data) - valor), depois: Number(tot.data), alvo: META.valor }
      celebrar({ titulo: 'Pagamento recebido!', valor, sub: [k.cliente_nome, k.descricao].filter(Boolean).join(' · '), item: 'moeda', moedas: true, dinheiro: true, meta })
    },
  })
}
function AcoesCobranca({ k, depois }: { k: any; depois: () => void }) {
  if (k.situacao === 'pendente' || k.situacao === 'atrasado') {
    const msg = `Olá, ${k.cliente_nome || ''}! Passando para lembrar da ${k.descricao} no valor de ${brl(k.valor)}, com vencimento em ${data(k.vencimento)}. Qualquer dúvida, estou à disposição. FiriDev`
    return (
      <div className="flex flex-wrap justify-end gap-1.5 max-md:justify-start">
        <Botao tom="verde" size="sm" onClick={() => formPagamento(k, depois)}><Check />Marcar pago</Botao>
        {k.cliente_whatsapp && <BotaoLink size="sm" href={zap(k.cliente_whatsapp, msg)} externo><MessageCircle />Cobrar</BotaoLink>}
        <Botao size="sm" onClick={async () => {
          if (!await confirmar('Cancelar cobrança', `Cancelar "${k.descricao}" de ${brl(k.valor)}? Dá para reabrir depois.`, 'Cancelar cobrança')) return
          const { error } = await API.cancelarCobranca(k.id)
          if (error) return avisar(error.message, 'erro')
          avisar('Cobrança cancelada.')
          if (k.assinatura_id && await confirmar('Parar a mensalidade também?', 'Essa cobrança é de uma mensalidade. Se ela não vale mais, pare a mensalidade, senão ela continua contando no valor mensal e gera cobrança nova todo mês.', 'Parar mensalidade')) {
            const p = await API.pararAssinatura(k.assinatura_id)
            if (p.error) avisar(p.error.message, 'erro'); else avisar('Mensalidade parada.')
          }
          depois()
        }}>Cancelar</Botao>
      </div>
    )
  }
  return (
    <div className="flex flex-wrap justify-end gap-1.5 max-md:justify-start">
      {k.situacao === 'cancelado' && <Botao size="sm" onClick={async () => {
        if (!await confirmar('Apagar cobrança', `Apagar "${k.descricao}" de vez? Não dá para desfazer.`, 'Apagar')) return
        const { error } = await API.apagarCobranca(k.id)
        if (error) return avisar(error.message, 'erro')
        avisar('Cobrança apagada.'); depois()
      }}>Apagar</Botao>}
      <Botao size="sm" onClick={async () => {
        if (k.situacao === 'pago' && !await confirmar('Desfazer pagamento', `Voltar "${k.descricao}" para não pago?`, 'Desfazer', false)) return
        const { error } = await API.reabrirCobranca(k.id)
        if (error) return avisar(error.message, 'erro')
        avisar('Cobrança reaberta.'); depois()
      }}>{k.situacao === 'pago' ? 'Desfazer pagamento' : 'Reabrir'}</Botao>
    </div>
  )
}
export function TabelaCobrancas({ lista, comCliente, depois }: { lista: any[]; comCliente: boolean; depois: () => void }) {
  if (!lista.length) return <Vazio item="moeda">Nenhuma cobrança.</Vazio>
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-tinta">
        <thead className="max-md:hidden"><tr>
          {comCliente && <th className={TH}>Cliente</th>}<th className={TH}>Descrição</th><th className={TH}>Vencimento</th>
          <th className={`${TH} text-right`}>Valor</th><th className={TH}>Situação</th><th className={`${TH} text-right`}>Ações</th>
        </tr></thead>
        <tbody>{lista.map((k) => (
          <tr key={k.id} className={TR}>
            {comCliente && <td className={TD}><a href={`#/clientes/${k.cliente_id}`} className="font-semibold hover:underline">{k.cliente_nome}</a>
              {k.projeto_nome && <div className="text-[13px] text-tinta/45">{k.projeto_nome}</div>}</td>}
            <td className={TD}>{k.descricao}{k.situacao === 'pago' && <div className="text-[13px] text-tinta/45">Pago em {data(k.pago_em)}{k.forma_pagamento ? ` · ${ROTULOS.forma[k.forma_pagamento]}` : ''}</div>}</td>
            <td className={TD}>{data(k.vencimento)}{k.dias_atraso > 0 && <div className="text-[13px] text-red-600 dark:text-red-400">{k.dias_atraso} dia(s) de atraso</div>}</td>
            <td className={`${TD} text-right font-semibold whitespace-nowrap`}><span className="valor inline-block">{brl(k.situacao === 'pago' ? k.valor_pago : k.valor)}</span></td>
            <td className={TD}><Selo v={k.situacao} /></td>
            <td className={`${TD} max-md:col-span-2`}><AcoesCobranca k={k} depois={depois} /></td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  )
}

// ---------------------------------------------------------------- acessos
function CampoCopia({ texto, children, acoes }: { texto?: string; children: React.ReactNode; acoes: React.ReactNode }) {
  return (
    <div className="flex items-center gap-1.5 rounded-xl border border-tinta/6 bg-campo py-1.5 pr-1.5 pl-3" title={texto}>
      <code className="flex-1 truncate text-[13px] text-tinta">{children}</code>{acoes}
    </div>
  )
}
const MiniBotao = ({ rotulo, onClick, children }: { rotulo: string; onClick: () => void; children: React.ReactNode }) => (
  <button type="button" aria-label={rotulo} onClick={onClick}
    className="grid size-[30px] cursor-pointer place-items-center rounded-full text-[13px] text-tinta/80 transition hover:bg-tinta/12 active:scale-90">{children}</button>
)
async function copiar(texto: string) {
  try { await navigator.clipboard.writeText(texto); avisar('Copiado.') } catch { avisar('Não consegui copiar. Selecione e copie manualmente.', 'erro') }
}
function CartaoAcesso({ a, comCliente, depois }: { a: any; comCliente: boolean; depois: () => void }) {
  const [senha, setSenha] = useState<string | null>(null)
  const url = linkSeguro(a.url)
  const dono = comCliente ? (a.clientes?.nome || 'FiriDev (interno)') + (a.projetos?.nome ? ` · ${a.projetos.nome}` : '') : a.projetos?.nome || ''
  async function buscar() {
    const { data: s, error } = await API.revelarSenha(a.id)
    if (error) { avisar(error.message, 'erro'); return null }
    return s as string
  }
  return (
    <article className="grid gap-2.5 rounded-[22px] border border-tinta/10 bg-gradient-to-br from-tinta/[.08] to-tinta/[.02] p-4 text-tinta shadow-[inset_0_1px_0_rgb(var(--tinta-rgb)/.1)]">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="text-[11px] tracking-[.08em] text-tinta/45 uppercase">{ROTULOS.categoria[a.categoria] || a.categoria}</div>
          <div className="font-semibold">{a.titulo}</div>
          {dono && <div className="text-[13px] text-tinta/45">{dono}</div>}
        </div>
        <MiniBotao rotulo={`Editar ${a.titulo}`} onClick={() => formAcesso(a, undefined, depois)}><Pencil className="size-3.5" /></MiniBotao>
      </div>
      {url && <a href={url} target="_blank" rel="noopener" className="truncate text-[13px] text-tinta/55 hover:text-tinta">{a.url}</a>}
      {a.usuario && <CampoCopia texto={a.usuario} acoes={<MiniBotao rotulo="Copiar usuário" onClick={() => copiar(a.usuario)}><Copy className="size-3.5" /></MiniBotao>}>{a.usuario}</CampoCopia>}
      {a.tem_senha ? (
        <CampoCopia acoes={<>
          <MiniBotao rotulo={senha ? 'Esconder senha' : 'Mostrar senha'} onClick={async () => {
            if (senha) return setSenha(null)
            const s = await buscar(); if (s == null) return
            setSenha(s); setTimeout(() => setSenha(null), 30000)
          }}>{senha ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}</MiniBotao>
          <MiniBotao rotulo="Copiar senha" onClick={async () => { const s = senha ?? await buscar(); if (s != null) copiar(s) }}><Copy className="size-3.5" /></MiniBotao>
        </>}>{senha ?? '••••••••'}</CampoCopia>
      ) : <div className="text-[13px] text-tinta/40">Sem senha salva</div>}
      {a.observacoes && <div className="text-[13px] text-tinta/50">{a.observacoes}</div>}
    </article>
  )
}
export function GradeAcessos({ lista, comCliente, depois }: { lista: any[]; comCliente: boolean; depois: () => void }) {
  if (!lista.length) return <Vazio item="chave">Nenhum acesso salvo.</Vazio>
  return <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-3.5">{lista.map((a) => <CartaoAcesso key={a.id} a={a} comCliente={comCliente} depois={depois} />)}</div>
}

// ---------------------------------------------------------------- manutenções
export function TabelaManutencoes({ lista, comCliente, depois }: { lista: any[]; comCliente: boolean; depois: () => void }) {
  if (!lista.length) return <Vazio item="ferramenta">Nenhuma manutenção registrada.</Vazio>
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-tinta">
        <thead className="max-md:hidden"><tr>
          <th className={TH}>Data</th>{comCliente && <th className={TH}>Cliente</th>}<th className={TH}>O que foi feito</th><th className={TH}>Quem fez</th>
          <th className={`${TH} text-right`}>Horas</th><th className={`${TH} text-right`}>Valor</th><th className={TH} />
        </tr></thead>
        <tbody>{lista.map((m) => (
          <tr key={m.id} className={TR}>
            <td className={TD}>{data(m.data)}</td>
            {comCliente && <td className={TD}><a className="font-semibold hover:underline" href={`#/clientes/${m.cliente_id}`}>{m.clientes?.nome}</a>
              {m.projetos?.nome && <div className="text-[13px] text-tinta/45">{m.projetos.nome}</div>}</td>}
            <td className={`${TD} max-md:col-span-2`}><div className="font-semibold">{m.titulo}</div>{m.descricao && <div className="text-[13px] text-tinta/45">{m.descricao}</div>}</td>
            <td className={TD}>{nomeSocio(m.feito_por)}</td>
            <td className={`${TD} text-right`}>{m.horas ? `${Number(m.horas).toLocaleString('pt-BR')}h` : ''}</td>
            <td className={`${TD} text-right whitespace-nowrap`}>{Number(m.valor) ? <span className="valor inline-block">{brl(m.valor)}</span> : <span className="text-tinta/35">—</span>}
              {m.cobrancas?.status && <div className="mt-1"><Selo v={m.cobrancas.status} /></div>}</td>
            <td className={`${TD} text-right`}><Botao size="sm" onClick={() => formManutencao(m, undefined, depois)}><Pencil />Editar</Botao></td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  )
}
