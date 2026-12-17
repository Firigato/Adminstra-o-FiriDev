// Nova venda: escolhe (ou cadastra) o cliente, o tipo da venda (única, recorrente mensal ou
// vitalícia), o site e o valor. Ao deslizar para confirmar, cria o site, a cobrança ou a
// mensalidade e, se o dinheiro já entrou, registra o pagamento (óculos do gato + porquinho).
import { Check, CalendarDays, Plus, Trash2, Globe, Infinity as Infinito, Repeat, Search, Sparkles, UserPlus, Users, Wallet, Zap } from 'lucide-react'
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { GlassSlideToConfirm } from '@/components/liquid-glass'
import { API } from '@/lib/api'
import { brl, hoje, ROTULOS } from '@/lib/fmt'
import { META } from '@/lib/meta'
import { celebrar } from '@/festa'
import { Gato } from '@/gato'
import { Porquinho } from '@/porquinho'
import { avisar, classeCampo, Topo, Vidro } from '@/ui'

type Tipo = 'unica' | 'recorrente'
type Plano = 'mensal' | 'vitalicia'
const PRAZOS = [3, 6, 12, 24]
const PARCELAS = [1, 2, 3, 4, 5, 6, 10, 12]
const TIPOS_SITE: [string, string][] = [['site', 'Site'], ['loja', 'Loja virtual'], ['landing_page', 'Landing page'], ['sistema', 'Sistema'], ['outro', 'Outro']]
const FORMAS: [string, string][] = [['pix', 'Pix'], ['cartao', 'Cartão'], ['boleto', 'Boleto'], ['transferencia', 'Transferência'], ['dinheiro', 'Dinheiro']]

// aceita 1.500,50 / 1500,50 / 1500.50 / 1.500
const num = (v: string) => {
  let t = String(v).trim()
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.')
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '')
  const n = Number(t)
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0
}
// mesma data n meses depois (31/01 + 1 mês = 28 ou 29/02)
const mesDepois = (d: string, n: number) => {
  const [a, m, dia] = d.split('-').map(Number)
  const ult = new Date(a, m + n, 0).getDate()
  const x = new Date(a, m - 1 + n, Math.min(dia, ult))
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}
// divide em n parcelas em centavos; a sobra dos centavos vai na 1ª
const dividir = (v: number, n: number) => {
  const c = Math.round(v * 100), base = Math.floor(c / n)
  return Array.from({ length: n }, (_, i) => (i === 0 ? base + (c - base * n) : base) / 100)
}
const dm = (d: string) => d.split('-').reverse().slice(0, 2).join('/')
const somaMeses = (d: string, n: number) => {
  const [a, m, dia] = d.split('-').map(Number)
  const x = new Date(a, m - 1 + n, dia - 1) // último dia do prazo
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}

export function Venda() {
  // cliente
  const [modo, setModo] = useState<'existente' | 'novo'>('existente')
  const [clientes, setClientes] = useState<any[] | null>(null)
  const [busca, setBusca] = useState('')
  const [clienteId, setClienteId] = useState('')
  const [novo, setNovo] = useState({ nome: '', tipo_pessoa: 'PF', documento: '', whatsapp: '', email: '', instagram: '', cidade: '', uf: '', origem: '' })
  // venda
  const [tipo, setTipo] = useState<Tipo>('unica')
  const [plano, setPlano] = useState<Plano>('mensal')
  const [prazo, setPrazo] = useState(12)
  const [site, setSite] = useState({ nome: '', tipo: 'site', dominio: '' })
  const [valor, setValor] = useState('')
  const [parcelas, setParcelas] = useState(1) // 0 = personalizado
  const [livres, setLivres] = useState<{ data: string; valor: string; pago: boolean }[]>([])
  const [inicioMensal, setInicioMensal] = useState('') // vazio = na data da venda
  const [mensal, setMensal] = useState('')
  const [data, setData] = useState(hoje())
  const [dia, setDia] = useState(Number(hoje().slice(8)))
  const [recebeu, setRecebeu] = useState(true)
  const [forma, setForma] = useState('pix')
  const [total, setTotal] = useState<number | null>(null)
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    API.listarClientes({}).then((r: any) => { setClientes(r.data || []); if (!r.data?.length) setModo('novo') })
    API.totalRecebido().then((r: any) => !r.error && setTotal(Number(r.data)))
  }, [])
  const inicioM = inicioMensal || data
  useEffect(() => { setDia(Math.min(28, Number(inicioM.slice(8)) || 1)) }, [inicioM])
  function escolherParcelas(p: number) {
    if (p === 0 && parcelas !== 0) { // personalizado começa com o que estava na tela
      const v = num(valor), n = Math.max(1, parcelas)
      setLivres(v > 0 ? dividir(v, n).map((x, i) => ({ data: mesDepois(data, i), valor: String(x).replace('.', ','), pago: recebeu && i === 0 }))
        : [{ data, valor: '', pago: recebeu }, { data: mesDepois(data, 1), valor: '', pago: false }])
    }
    setParcelas(p)
  }
  const mudarLivre = (i: number, m: Partial<{ data: string; valor: string; pago: boolean }>) => setLivres((l) => l.map((x, j) => (j === i ? { ...x, ...m } : x)))

  const lista = useMemo(() => {
    const t = busca.trim().toLowerCase()
    return (clientes || []).filter((c) => !t || c.nome.toLowerCase().includes(t) || (c.email || '').toLowerCase().includes(t) || (c.whatsapp || '').includes(t.replace(/\D/g, '') || '#'))
  }, [clientes, busca])
  const cliente = clientes?.find((c) => c.id === clienteId)
  const nomeCliente = modo === 'novo' ? novo.nome.trim() : cliente?.nome || ''

  const livre = parcelas === 0
  const vSite = livre ? Math.round(livres.reduce((t, x) => t + num(x.valor), 0) * 100) / 100 : num(valor), vMes = num(mensal)
  const partes = !livre && vSite > 0 ? dividir(vSite, parcelas) : []
  // todos os pagamentos do site: automáticos (uma por mês) ou com datas e valores livres
  const pagamentos = livre ? livres.map((x) => ({ data: x.data, valor: num(x.valor), pago: x.pago }))
    : partes.map((v, i) => ({ data: mesDepois(data, i), valor: v, pago: recebeu && i === 0 }))
  const parcelado = pagamentos.length > 1
  const pagaMensal = recebeu && tipo === 'recorrente' && inicioM <= data
  const entraAgora = pagamentos.filter((x) => x.pago).reduce((t, x) => t + x.valor, 0) + (pagaMensal ? vMes : 0)
  const textoParcelas = livre ? `${pagamentos.length} pagamento${pagamentos.length > 1 ? 's' : ''} com datas e valores livres`
    : parcelado ? (partes[0] === partes[parcelas - 1] ? `${parcelas}x de ${brl(partes[0])}` : `${parcelas}x (1ª de ${brl(partes[0])}, demais de ${brl(partes[parcelas - 1])})`) : ''
  const contrato = tipo === 'unica' ? vSite : plano === 'mensal' ? vSite + vMes * prazo : null
  const destaque = tipo === 'unica' ? vSite : vMes

  function validar() {
    if (modo === 'existente' && !cliente) return 'Escolha o cliente (ou cadastre um novo).'
    if (modo === 'novo' && !novo.nome.trim()) return 'Coloque o nome do cliente.'
    if (modo === 'novo' && novo.documento && ![11, 14].includes(novo.documento.replace(/\D/g, '').length)) return 'CPF precisa de 11 números e CNPJ de 14.'
    if (modo === 'novo' && novo.uf && !/^[a-zA-Z]{2}$/.test(novo.uf.trim())) return 'UF com 2 letras (ex.: SP).'
    if (!site.nome.trim()) return 'Dê um nome pro site.'
    if (livre && !livres.length) return 'Adicione pelo menos um pagamento.'
    if (livre && livres.some((x) => !x.data || num(x.valor) <= 0)) return 'Cada pagamento precisa de data e valor.'
    if (tipo === 'unica' && vSite <= 0) return 'Coloque o valor do site.'
    if (tipo === 'recorrente' && vMes <= 0) return 'Coloque o valor da mensalidade.'
    if (vSite < 0 || vMes < 0) return 'Valor não pode ser negativo.'
    if (!data) return 'Coloque a data da venda.'
    return ''
  }

  async function registrar() {
    const erro = validar()
    if (erro) { avisar(erro, 'erro'); throw new Error(erro) }
    const falhou = (msg: string, passo: string) => { const m = `${passo}: ${msg}`; avisar(m, 'erro'); throw new Error(m) }

    // 1. cliente
    let cid = clienteId
    if (modo === 'novo') {
      const r = await API.salvarCliente({ ...novo, nome: novo.nome.trim(), uf: novo.uf.trim().toUpperCase() || null, cliente_desde: data, status: 'ativo' })
      if (r.error) falhou(r.error.message, 'Cliente')
      cid = r.data.id
    }
    const salvos = modo === 'novo' ? ' (o cliente já foi salvo, confira na ficha dele)' : ''
    // 2. site
    const pr = await API.salvarProjeto({
      cliente_id: cid, nome: site.nome.trim(), tipo: site.tipo, dominio: site.dominio.trim() || null,
      status: 'ativo', data_inicio: data, valor_desenvolvimento: vSite > 0 ? vSite : null,
    })
    if (pr.error) falhou(pr.error.message + salvos, 'Site')
    const pid = pr.data.id
    let recebido = 0
    const pagar = async (id: string, v: number, quando = data) => {
      const r = await API.marcarPago(id, { pago_em: quando, forma, valor_pago: v })
      if (r.error) avisar(`Venda salva, mas o pagamento não foi registrado: ${r.error.message}`, 'erro')
      else recebido += v
    }
    // 3. dinheiro
    // uma cobrança por pagamento (à vista = 1); as marcadas como pagas já entram pagas
    const base = tipo === 'unica' ? `Site ${site.nome.trim()}` : `Criação do site ${site.nome.trim()}`
    const ordem = pagamentos.slice().sort((x, y) => x.data.localeCompare(y.data))
    for (let i = 0; i < ordem.length; i++) {
      const x = ordem[i]
      const k = await API.salvarCobranca({
        cliente_id: cid, projeto_id: pid, valor: x.valor, vencimento: x.data, forma_pagamento: forma,
        descricao: parcelado ? `${base} (parcela ${i + 1}/${ordem.length})` : base,
      })
      if (k.error) falhou(k.error.message + ` (o site${i ? ` e ${i} parcela${i > 1 ? 's' : ''}` : ''} já foi salvo, confira na ficha do cliente)`, parcelado ? `Parcela ${i + 1}` : 'Cobrança')
      if (x.pago) await pagar(k.data.id, x.valor, x.data)
    }
    if (tipo === 'recorrente') {
      const a = await API.salvarAssinatura({
        cliente_id: cid, projeto_id: pid, descricao: `Mensalidade ${site.nome.trim()}`, valor: vMes, intervalo_meses: 1,
        dia_vencimento: dia, inicio: inicioM, fim: plano === 'mensal' ? somaMeses(inicioM, prazo) : null, ativa: true,
        observacoes: plano === 'vitalicia' ? 'Plano vitalício (sem data para acabar)' : `Contrato de ${prazo} meses`,
      })
      if (a.error) falhou(a.error.message + ' (o site já foi salvo, confira na ficha do cliente)', 'Mensalidade')
      if (pagaMensal) {
        const ks = await API.listarCobrancas({ cliente_id: cid })
        const primeira = (ks.data || []).filter((k: any) => k.assinatura_id === a.data.id && k.status === 'pendente')
          .sort((x: any, y: any) => x.vencimento.localeCompare(y.vencimento))[0]
        if (primeira) await pagar(primeira.id, vMes)
        else avisar('A 1ª mensalidade ainda não foi gerada. Marque como paga quando ela aparecer em Cobranças.')
      }
    }

    // 4. festa: óculos caindo e, se entrou dinheiro, porquinho enchendo
    let meta
    if (recebido > 0) {
      const t = await API.totalRecebido()
      if (!t.error) meta = { antes: Math.max(0, Number(t.data) - recebido), depois: Number(t.data), alvo: META.valor }
    }
    const rotulo = (tipo === 'unica' ? 'venda única' : plano === 'mensal' ? `mensal por ${prazo} meses` : 'vitalícia') + (parcelado ? ` · site em ${pagamentos.length}x` : '')
    setTimeout(() => { location.hash = `#/clientes/${cid}` }, 350)
    celebrar({
      titulo: 'Venda fechada!', valor: recebido > 0 ? recebido : destaque,
      sub: `${nomeCliente} · ${site.nome.trim()} · ${rotulo}`, item: 'foguete', dinheiro: true, moedas: recebido > 0, meta,
    })
  }

  const passos = [
    { n: 1, ok: modo === 'novo' ? !!novo.nome.trim() : !!cliente },
    { n: 2, ok: true },
    { n: 3, ok: !!site.nome.trim() && (tipo === 'unica' ? vSite > 0 : vMes > 0) },
    { n: 4, ok: true },
  ]

  return (
    <>
      <Topo titulo="Nova venda" voltar={{ href: '#/dashboard', texto: 'Dashboard' }} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="cascata grid gap-4">
          {/* 1. cliente */}
          <Etapa n={1} ok={passos[0].ok} titulo="Quem comprou?" sub="Escolha um cliente ou cadastre na hora.">
            <Alternar valor={modo} mudar={(v) => setModo(v as typeof modo)} opcoes={[['existente', 'Cliente da casa', <Users key="u" />], ['novo', 'Cliente novo', <UserPlus key="n" />]]} />
            {modo === 'existente' ? (
              <div className="mt-4 grid gap-3">
                <label className="relative block">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-tinta/35" />
                  <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome, e-mail ou WhatsApp" className={`${classeCampo} pl-10`} aria-label="Buscar cliente" />
                </label>
                {clientes === null ? <p className="text-sm text-tinta/45">Carregando clientes...</p> : lista.length ? (
                  <div className="grid max-h-[248px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                    {lista.map((c) => (
                      <button key={c.id} type="button" onClick={() => setClienteId(c.id)} aria-pressed={c.id === clienteId}
                        className={`venda-opcao flex items-center gap-3 rounded-[16px] border px-3 py-2.5 text-left ${c.id === clienteId ? 'venda-sel border-tinta bg-tinta text-contra' : 'border-tinta/10 bg-tinta/[.03] text-tinta hover:border-tinta/25'}`}>
                        <span className={`grid size-9 shrink-0 place-items-center rounded-full text-sm font-extrabold ${c.id === clienteId ? 'bg-[#b8f34a] text-[#111113]' : 'bg-tinta/10'}`}>
                          {c.id === clienteId ? <Check className="venda-check size-[18px]" strokeWidth={3} /> : c.nome.slice(0, 1).toUpperCase()}
                        </span>
                        <span className="min-w-0"><b className="block truncate text-[14px]">{c.nome}</b><span className="block truncate text-[12px] opacity-55">{c.whatsapp ? `WhatsApp ${c.whatsapp}` : c.email || c.cidade || 'Sem contato salvo'}</span></span>
                      </button>
                    ))}
                  </div>
                ) : <p className="text-sm text-tinta/50">Nenhum cliente com esse nome. <button type="button" className="font-semibold underline" onClick={() => { setModo('novo'); setNovo((n) => ({ ...n, nome: busca })) }}>Cadastrar "{busca}"</button></p>}
                {cliente && (
                  <div key={cliente.id} className="venda-ficha grid gap-x-4 gap-y-1 rounded-[16px] border border-dashed border-tinta/15 p-3 text-[13px] sm:grid-cols-2">
                    <Info r="Documento" v={cliente.documento} /><Info r="WhatsApp" v={cliente.whatsapp} />
                    <Info r="E-mail" v={cliente.email} /><Info r="Cidade" v={[cliente.cidade, cliente.uf].filter(Boolean).join(' / ')} />
                    <Info r="Cliente desde" v={cliente.cliente_desde?.split('-').reverse().join('/')} /><Info r="Sites" v={String(cliente.projetos?.length || 0)} />
                  </div>
                )}
              </div>
            ) : (
              <div className="venda-ficha mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Rotulo t="Nome do cliente *" cheio><input value={novo.nome} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} className={classeCampo} placeholder="Ex.: Barbearia do Léo" /></Rotulo>
                <Rotulo t="Tipo">
                  <select value={novo.tipo_pessoa} onChange={(e) => setNovo({ ...novo, tipo_pessoa: e.target.value })} className={classeCampo}><option value="PF" className="bg-contra">Pessoa física</option><option value="PJ" className="bg-contra">Empresa</option></select>
                </Rotulo>
                <Rotulo t={novo.tipo_pessoa === 'PJ' ? 'CNPJ' : 'CPF'}><input value={novo.documento} onChange={(e) => setNovo({ ...novo, documento: e.target.value })} className={classeCampo} inputMode="numeric" placeholder="Só números ou com pontos" /></Rotulo>
                <Rotulo t="WhatsApp"><input value={novo.whatsapp} onChange={(e) => setNovo({ ...novo, whatsapp: e.target.value })} className={classeCampo} type="tel" placeholder="(11) 99999-8888" /></Rotulo>
                <Rotulo t="E-mail"><input value={novo.email} onChange={(e) => setNovo({ ...novo, email: e.target.value })} className={classeCampo} type="email" /></Rotulo>
                <Rotulo t="Instagram"><input value={novo.instagram} onChange={(e) => setNovo({ ...novo, instagram: e.target.value })} className={classeCampo} placeholder="@perfil" /></Rotulo>
                <Rotulo t="Como chegou"><input value={novo.origem} onChange={(e) => setNovo({ ...novo, origem: e.target.value })} className={classeCampo} placeholder="Indicação, Instagram..." /></Rotulo>
                <Rotulo t="Cidade"><input value={novo.cidade} onChange={(e) => setNovo({ ...novo, cidade: e.target.value })} className={classeCampo} /></Rotulo>
                <Rotulo t="UF"><input value={novo.uf} onChange={(e) => setNovo({ ...novo, uf: e.target.value })} className={classeCampo} maxLength={2} placeholder="SP" /></Rotulo>
              </div>
            )}
          </Etapa>

          {/* 2. tipo */}
          <Etapa n={2} ok titulo="Como vai ser a venda?" sub="Pagamento único ou recorrente.">
            <div className="grid gap-3 sm:grid-cols-2">
              <Opcao ativo={tipo === 'unica'} onClick={() => setTipo('unica')} icone={<Zap />} titulo="Venda única" texto="O cliente paga o site uma vez só." />
              <Opcao ativo={tipo === 'recorrente'} onClick={() => setTipo('recorrente')} icone={<Repeat />} titulo="Recorrente" texto="Entra uma mensalidade todo mês." />
            </div>
            <div className={`venda-abre grid ${tipo === 'recorrente' ? 'venda-aberto' : ''}`}>
              <div className="min-h-0 overflow-hidden">
                <div className="grid gap-3 pt-3 sm:grid-cols-2">
                  <Opcao pequeno ativo={plano === 'mensal'} onClick={() => setPlano('mensal')} icone={<CalendarDays />} titulo="Mensal" texto="Todo mês, por um prazo fechado." />
                  <Opcao pequeno ativo={plano === 'vitalicia'} onClick={() => setPlano('vitalicia')} icone={<Infinito />} titulo="Vitalícia" texto="Todo mês, sem data pra acabar." />
                </div>
                <div className={`venda-abre grid ${plano === 'mensal' ? 'venda-aberto' : ''}`}>
                  <div className="min-h-0 overflow-hidden">
                    <div className="flex flex-wrap items-center gap-2 pt-3">
                      <span className="mr-1 text-[13px] font-medium text-tinta/60">Prazo do contrato</span>
                      {PRAZOS.map((p) => <Chip key={p} ativo={prazo === p} onClick={() => setPrazo(p)}>{p} meses</Chip>)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </Etapa>

          {/* 3. site e valor */}
          <Etapa n={3} ok={passos[2].ok} titulo="O site e o valor" sub="O que foi vendido, quanto e quando.">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Rotulo t="Nome do site *" cheio><input value={site.nome} onChange={(e) => setSite({ ...site, nome: e.target.value })} className={classeCampo} placeholder="Ex.: Site da Barbearia do Léo" /></Rotulo>
              <div className="flex flex-wrap gap-2 sm:col-span-2">{TIPOS_SITE.map(([v, r]) => <Chip key={v} ativo={site.tipo === v} onClick={() => setSite({ ...site, tipo: v })}>{r}</Chip>)}</div>
              <Rotulo t="Domínio" cheio>
                <span className="relative block"><Globe className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-tinta/35" />
                  <input value={site.dominio} onChange={(e) => setSite({ ...site, dominio: e.target.value })} className={`${classeCampo} pl-10`} placeholder="barbeariadoleo.com.br" /></span>
              </Rotulo>
              {!livre && <Dinheiro t={tipo === 'unica' ? 'Valor do site *' : 'Valor do site (criação)'} v={valor} mudar={setValor} dica={tipo === 'recorrente' ? 'Opcional. Cobrado uma vez, na data da venda.' : undefined} />}
              {(
                
                <div className="grid gap-1.5 sm:col-span-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="mr-1 text-[13px] font-medium text-tinta/60">{tipo === 'unica' ? 'Pagamento do site' : 'Pagamento da criação'}</span>
                    {PARCELAS.map((p) => <Chip key={p} ativo={parcelas === p} onClick={() => escolherParcelas(p)}>{p === 1 ? 'À vista' : `${p}x`}</Chip>)}
                    <Chip ativo={livre} onClick={() => escolherParcelas(0)}>Personalizado</Chip>
                  </div>
                  {parcelado && !livre && <span className="text-[12px] text-tinta/45">{textoParcelas}, uma por mês: {partes.slice(0, 4).map((_, i) => dm(mesDepois(data, i))).join(', ')}{parcelas > 4 ? ` ... até ${dm(mesDepois(data, parcelas - 1))}` : ''}.</span>}
                </div>
              )}
              {livre && (
                <div className="venda-ficha grid gap-2 rounded-[18px] border border-dashed border-tinta/15 p-3 sm:col-span-2">
                  <span className="text-[12px] text-tinta/50">Coloque cada pagamento combinado com o cliente: a data e quanto. Marque "Pago" no que já entrou.</span>
                  {livres.map((x, i) => (
                    <div key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto] items-center gap-2">
                      <input type="date" value={x.data} onChange={(e) => mudarLivre(i, { data: e.target.value })} className={classeCampo} aria-label={`Data do pagamento ${i + 1}`} />
                      <span className="relative block">
                        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[13px] font-bold text-tinta/40">R$</span>
                        <input value={x.valor} onChange={(e) => mudarLivre(i, { valor: e.target.value.replace(/[^\d.,]/g, '') })} inputMode="decimal" placeholder="0,00"
                          className={`${classeCampo} pl-9 font-bold tabular-nums`} aria-label={`Valor do pagamento ${i + 1}`} />
                      </span>
                      <Chip ativo={x.pago} onClick={() => mudarLivre(i, { pago: !x.pago })}>{x.pago ? <span className="inline-flex items-center gap-1"><Check className="size-3.5" strokeWidth={3} />Pago</span> : 'Pago'}</Chip>
                      <button type="button" aria-label={`Tirar pagamento ${i + 1}`} onClick={() => setLivres((l) => l.filter((_, j) => j !== i))}
                        className="grid size-9 place-items-center rounded-full text-tinta/45 hover:bg-tinta/8 hover:text-red-600"><Trash2 className="size-4" /></button>
                    </div>
                  ))}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button type="button" onClick={() => setLivres((l) => [...l, { data: l.length ? mesDepois(l[l.length - 1].data || data, 1) : data, valor: '', pago: false }])}
                      className="inline-flex items-center gap-1.5 rounded-full border border-tinta/12 px-3.5 py-1.5 text-[13px] font-semibold text-tinta/70 hover:border-tinta/30 hover:text-tinta"><Plus className="size-4" />Adicionar pagamento</button>
                    <span className="text-[13px] font-semibold">Total do site: {brl(vSite)}</span>
                  </div>
                </div>
              )}
              {tipo === 'recorrente' && <Dinheiro t="Mensalidade *" v={mensal} mudar={setMensal} dica={plano === 'vitalicia' ? 'Todo mês, até vocês encerrarem.' : `Por ${prazo} meses.`} />}
              <Rotulo t="Data da venda *"><input type="date" value={data} onChange={(e) => setData(e.target.value)} className={classeCampo} /></Rotulo>
              {tipo === 'recorrente' && (
                <Rotulo t="1ª mensalidade em">
                  <input type="date" value={inicioM} onChange={(e) => setInicioMensal(e.target.value === data ? '' : e.target.value)} className={classeCampo} />
                </Rotulo>
              )}
              {tipo === 'recorrente' && (
                <Rotulo t="Dia de vencimento da mensalidade">
                  <select value={dia} onChange={(e) => setDia(Number(e.target.value))} className={classeCampo}>
                    {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => <option key={d} value={d} className="bg-contra">Todo dia {d}</option>)}
                  </select>
                </Rotulo>
              )}
            </div>
          </Etapa>

          {/* 4. pagamento */}
          <Etapa n={4} ok titulo="O dinheiro já entrou?" sub="Se sim, o porquinho da meta enche na hora.">
            <Alternar valor={recebeu ? 's' : 'n'} mudar={(v) => setRecebeu(v === 's')} opcoes={[['s', 'Já entrou', <Wallet key="w" />], ['n', 'Ainda não', <CalendarDays key="c" />]]} />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="mr-1 text-[13px] font-medium text-tinta/60">Forma</span>
              {FORMAS.map(([v, r]) => <Chip key={v} ativo={forma === v} onClick={() => setForma(v)}>{r}</Chip>)}
            </div>
            {livre && <p className="mt-3 text-[13px] text-tinta/55">Os pagamentos do site seguem o que você marcou como "Pago" no passo 3.{tipo === 'recorrente' ? ' Este botão vale só para a 1ª mensalidade.' : ''}</p>}
            {recebeu && !livre && (tipo === 'recorrente' || parcelado) && <p className="mt-3 text-[13px] text-tinta/55">
              Fica registrado como pago {[parcelado ? 'a 1ª parcela do site' : vSite > 0 && tipo === 'recorrente' ? 'o valor do site' : '', pagaMensal ? 'a 1ª mensalidade' : ''].filter(Boolean).join(' e ')}.
              {parcelado && ' As outras parcelas ficam pendentes em Cobranças, cada uma no seu mês.'}
            </p>}
            {recebeu && tipo === 'recorrente' && !pagaMensal && <p className="mt-2 text-[13px] text-tinta/55">A 1ª mensalidade é só em {dm(inicioM)}, então ela fica pendente até lá.</p>}
          </Etapa>
        </div>

        {/* resumo */}
        <div className="lg:sticky lg:top-6">
          <Vidro className="venda-resumo grid gap-4 overflow-hidden rounded-[28px] p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[12px] font-semibold tracking-[.08em] text-tinta/45 uppercase">Resumo da venda</span>
                <p className="mt-1 truncate text-[17px] font-bold">{site.nome.trim() || 'Site sem nome'}</p>
                <p className="truncate text-[13px] text-tinta/55">{nomeCliente || 'Escolha o cliente'}</p>
              </div>
              <Gato humor={passos.every((p) => p.ok) ? 'olhando' : 'digitando'} soCabeca tamanho={56} className="shrink-0" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#b8f34a] px-2.5 py-1 text-[12px] font-bold text-[#111113]">
                {tipo === 'unica' ? <><Zap className="size-3.5" />Venda única</> : plano === 'mensal' ? <><CalendarDays className="size-3.5" />Mensal · {prazo} meses</> : <><Infinito className="size-3.5" />Vitalícia</>}
              </span>
              <strong key={destaque} className="venda-valor mt-2 block text-[40px] leading-none font-black tracking-[-0.05em] tabular-nums">
                {brl(destaque)}{tipo === 'recorrente' && <span className="text-[17px] font-bold tracking-[-0.02em] text-tinta/40"> /mês</span>}
              </strong>
            </div>
            <div className="grid gap-1.5 border-t border-tinta/8 pt-3 text-[13px]">
              {tipo === 'recorrente' && <Linha r="Criação do site" v={vSite > 0 ? brl(vSite) : 'Sem taxa'} />}
              {parcelado && <Linha r="Parcelamento" v={textoParcelas} />}
              <Linha r="Total do contrato" v={contrato == null ? `${brl(vMes)} todo mês` : brl(contrato)} />
              <Linha r="Data da venda" v={data ? data.split('-').reverse().join('/') : '-'} />
              {tipo === 'recorrente' && <Linha r="Vencimento" v={`Todo dia ${dia}${inicioM !== data ? `, a partir de ${dm(inicioM)}` : ''}`} />}
              <Linha r="Entra agora" v={entraAgora > 0 ? `${brl(entraAgora)} · ${ROTULOS.forma[forma]}` : 'Nada ainda'} forte />
            </div>
            {total != null && (
              <div className="flex items-center gap-3 rounded-[18px] bg-tinta/[.04] p-3">
                <Porquinho key={Math.round(Math.min(1, (total + entraAgora) / META.valor) * 100)} de={Math.min(1, total / META.valor)} ate={Math.min(1, (total + entraAgora) / META.valor)} tamanho={78} />
                <p className="text-[13px] leading-snug">
                  {entraAgora > 0 ? <>Com essa venda o porquinho vai pra <b>{Math.floor(((total + entraAgora) / META.valor) * 100)}%</b> da meta de {brl(META.valor)}.</>
                    : <>O porquinho está em <b>{Math.floor((total / META.valor) * 100)}%</b>. Faltam {brl(Math.max(0, META.valor - total))}.</>}
                </p>
              </div>
            )}
            <GlassSlideToConfirm key={tentativa} onConfirm={registrar} onConfirmError={() => setTimeout(() => setTentativa((t) => t + 1), 1400)}
              pendingLabel="Registrando..." successLabel="Venda registrada!" errorLabel="Confere os campos" size="lg" fillClassName="bg-[#b8f34a] text-[#111113]" className="w-full">
              Deslize para registrar a venda
            </GlassSlideToConfirm>
            <p className="-mt-2 flex items-center justify-center gap-1.5 text-[12px] text-tinta/40"><Sparkles className="size-3.5" />Também dá pra usar Enter ou as setas do teclado</p>
          </Vidro>
        </div>
      </div>
    </>
  )
}

// ---------------------------------------------------------------- peças
function Etapa({ n, ok, titulo, sub, children }: { n: number; ok: boolean; titulo: string; sub: string; children: ReactNode }) {
  return (
    <Vidro className="rounded-[28px] p-5 sm:p-6">
      <div className="mb-4 flex items-center gap-3">
        <span className={`venda-num grid size-9 shrink-0 place-items-center rounded-full text-[15px] font-black ${ok ? 'bg-[#b8f34a] text-[#111113]' : 'bg-tinta/8 text-tinta/60'}`}>
          {ok ? <Check key="ok" className="venda-check size-[18px]" strokeWidth={3} /> : n}
        </span>
        <div><h2 className="text-[18px] leading-tight font-extrabold tracking-[-0.03em]">{titulo}</h2><p className="text-[13px] text-tinta/50">{sub}</p></div>
      </div>
      {children}
    </Vidro>
  )
}

function Alternar({ valor, mudar, opcoes }: { valor: string; mudar: (v: string) => void; opcoes: [string, string, ReactNode][] }) {
  const i = Math.max(0, opcoes.findIndex(([v]) => v === valor))
  return (
    <div role="radiogroup" className="relative grid rounded-full bg-tinta/[.06] p-1" style={{ gridTemplateColumns: `repeat(${opcoes.length}, minmax(0, 1fr))` }}>
      <span aria-hidden className="venda-pilula absolute top-1 bottom-1 left-1 rounded-full bg-tinta shadow-[0_6px_18px_-6px_rgba(0,0,0,.45)]"
        style={{ width: `calc((100% - 8px) / ${opcoes.length})`, transform: `translateX(${i * 100}%)` } as CSSProperties} />
      {opcoes.map(([v, r, ic]) => (
        <button key={v} type="button" role="radio" aria-checked={v === valor} onClick={() => mudar(v)}
          className={`relative z-[1] flex items-center justify-center gap-2 rounded-full px-3 py-2.5 text-[14px] font-semibold transition-colors duration-300 [&_svg]:size-[17px] ${v === valor ? 'text-contra' : 'text-tinta/60 hover:text-tinta'}`}>
          {ic}{r}
        </button>
      ))}
    </div>
  )
}

function Opcao({ ativo, onClick, icone, titulo, texto, pequeno }: { ativo: boolean; onClick: () => void; icone: ReactNode; titulo: string; texto: string; pequeno?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={ativo}
      className={`venda-opcao relative flex items-start gap-3 rounded-[20px] border text-left ${pequeno ? 'p-3.5' : 'p-4'} ${ativo ? 'venda-sel border-tinta bg-tinta text-contra' : 'border-tinta/10 bg-tinta/[.03] text-tinta hover:border-tinta/25'}`}>
      <span className={`grid shrink-0 place-items-center rounded-[14px] [&_svg]:size-5 ${pequeno ? 'size-10' : 'size-11'} ${ativo ? 'bg-[#b8f34a] text-[#111113]' : 'bg-tinta/8'}`}>{icone}</span>
      <span className="min-w-0 pr-6"><b className="block text-[15px]">{titulo}</b><span className="block text-[13px] opacity-60">{texto}</span></span>
      {ativo && <span className="venda-check absolute top-3 right-3 grid size-5 place-items-center rounded-full bg-[#b8f34a] text-[#111113]"><Check className="size-3.5" strokeWidth={3.5} /></span>}
    </button>
  )
}

function Chip({ ativo, onClick, children }: { ativo: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={ativo}
      className={`venda-opcao rounded-full border px-3.5 py-1.5 text-[13px] font-semibold ${ativo ? 'venda-sel border-tinta bg-tinta text-contra' : 'border-tinta/12 text-tinta/70 hover:border-tinta/30 hover:text-tinta'}`}>
      {children}
    </button>
  )
}

function Rotulo({ t, cheio, children }: { t: string; cheio?: boolean; children: ReactNode }) {
  return <label className={`grid gap-1.5 text-[13px] font-medium text-tinta/65 ${cheio ? 'sm:col-span-2' : ''}`}>{t}{children}</label>
}

function Dinheiro({ t, v, mudar, dica }: { t: string; v: string; mudar: (v: string) => void; dica?: string }) {
  return (
    <label className="grid gap-1.5 text-[13px] font-medium text-tinta/65">{t}
      <span className="relative block">
        <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[15px] font-bold text-tinta/40">R$</span>
        <input value={v} onChange={(e) => mudar(e.target.value.replace(/[^\d.,]/g, ''))} inputMode="decimal" placeholder="0,00"
          className={`${classeCampo} pl-11 text-[18px] font-bold tabular-nums`} />
      </span>
      {dica && <span className="text-[12px] font-normal text-tinta/45">{dica}</span>}
    </label>
  )
}

const Info = ({ r, v }: { r: string; v?: string | null }) => <span className="truncate"><span className="text-tinta/45">{r}: </span>{v || '-'}</span>
const Linha = ({ r, v, forte }: { r: string; v: string; forte?: boolean }) => (
  <div className="flex items-baseline justify-between gap-3"><span className="text-tinta/50">{r}</span><span className={`text-right ${forte ? 'font-bold' : 'font-medium'}`}>{v}</span></div>
)
