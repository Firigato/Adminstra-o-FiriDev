// Contas da Agenda: datas (sempre 'AAAA-MM-DD', horário de Brasília), repetições
// e a arrumação dos compromissos na tela (faixas do mês, colunas da semana).

export type Repetir = 'nao' | 'diario' | 'semanal' | 'mensal' | 'anual'
export type Cor = 'grafite' | 'lima' | 'azul' | 'roxo' | 'rosa' | 'laranja'
export type Evento = {
  id: string; titulo: string; descricao?: string | null; local?: string | null
  dia: string; dia_fim?: string | null; hora_inicio?: string | null; hora_fim?: string | null
  cor: Cor; repetir: Repetir; repetir_ate?: string | null; excecoes?: string[] | null
  cliente_id?: string | null; responsavel?: string | null; clientes?: { nome: string } | null
  // vencimento de cobrança mostrado na agenda (só leitura)
  cobranca?: { valor: number; situacao: string; cliente_nome: string; descricao: string } | null
}
/** Uma vez em que o compromisso acontece (o mesmo evento repetido gera várias). */
export type Ocorrencia = { ev: Evento; dia: string; fim: string; chave: string }

// ---------------------------------------------------------------- datas
const D = (d: string) => new Date(`${d}T12:00:00Z`)
const iso = (x: Date) => x.toISOString().slice(0, 10)
export const somaDias = (d: string, n: number) => { const x = D(d); x.setUTCDate(x.getUTCDate() + n); return iso(x) }
export const diaSemana = (d: string) => D(d).getUTCDay() // 0 = domingo
export const diffDias = (a: string, b: string) => Math.round((D(a).getTime() - D(b).getTime()) / 864e5) // a - b
export const inicioSemana = (d: string) => somaDias(d, -diaSemana(d))
export const inicioMes = (d: string) => `${d.slice(0, 7)}-01`
export const somaMeses = (d: string, n: number) => {
  const y = Number(d.slice(0, 4)), m = Number(d.slice(5, 7)) - 1 + n
  const ano = y + Math.floor(m / 12), mes = ((m % 12) + 12) % 12
  const ultimo = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate()
  return `${ano}-${String(mes + 1).padStart(2, '0')}-${String(Math.min(Number(d.slice(8, 10)), ultimo)).padStart(2, '0')}`
}
/** As 6 semanas (42 dias, de domingo a sábado) que aparecem na grade do mês. */
export const gradeMes = (d: string) => { const ini = inicioSemana(inicioMes(d)); return Array.from({ length: 42 }, (_, i) => somaDias(ini, i)) }

export const DIAS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado']
export const DIAS_CURTO = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
export const MESES_CURTO = ['jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.']
const nDia = (d: string) => Number(d.slice(8, 10))
const nMes = (d: string) => Number(d.slice(5, 7)) - 1
export const diaLongo = (d: string, ano = true) => `${DIAS[diaSemana(d)]}, ${nDia(d)} de ${MESES[nMes(d)]}${ano ? ` de ${d.slice(0, 4)}` : ''}`
export const diaMedio = (d: string) => `${nDia(d)} de ${MESES_CURTO[nMes(d)]}`

/** "14:00:00" -> "14:00" */
export const hora = (h?: string | null) => (h ? h.slice(0, 5) : '')
export const minutos = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5))
export const deMinutos = (m: number) => { const x = Math.max(0, Math.min(23 * 60 + 59, Math.round(m))); return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}` }

/** Agora em Brasília: { dia, min } */
export function agora() {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date()).reduce((o, x) => ({ ...o, [x.type]: x.value }), {} as Record<string, string>)
  return { dia: `${p.year}-${p.month}-${p.day}`, min: Number(p.hour) * 60 + Number(p.minute) }
}

// ---------------------------------------------------------------- repetição
export const diaInteiro = (e: Evento) => !e.hora_inicio
export const duracaoDias = (e: Evento) => Math.max(0, diffDias(e.dia_fim || e.dia, e.dia))

/** Datas de início de cada vez que o evento acontece entre "de" e "ate" (inclusive). */
function inicios(e: Evento, de: string, ate: string): string[] {
  const dur = duracaoDias(e)
  const limite = e.repetir_ate && e.repetir_ate < ate ? e.repetir_ate : ate
  if (e.repetir === 'nao') return e.dia <= ate && somaDias(e.dia, dur) >= de ? [e.dia] : []
  const fora = new Set(e.excecoes || [])
  const r: string[] = []
  const quer = (d: string) => { if (!fora.has(d) && somaDias(d, dur) >= de) r.push(d) }
  if (e.repetir === 'diario' || e.repetir === 'semanal') {
    const passo = e.repetir === 'diario' ? 1 : 7
    const k0 = Math.max(0, Math.floor((diffDias(de, e.dia) - dur) / passo))
    for (let k = k0, d = somaDias(e.dia, k0 * passo); d <= limite && k < k0 + 400; k++, d = somaDias(d, passo)) quer(d)
  } else {
    // todo mês / todo ano no mesmo dia; meses sem esse dia (ex.: 31) ficam de fora, como no Google
    const meses = e.repetir === 'mensal' ? 1 : 12
    const dist = (Number(de.slice(0, 4)) - Number(e.dia.slice(0, 4))) * 12 + nMes(de) - nMes(e.dia)
    const k0 = Math.max(0, Math.floor(dist / meses) - 1 - Math.ceil(dur / 28))
    for (let k = k0; k < k0 + 400; k++) {
      const d = somaMeses(e.dia, k * meses)
      if (d > limite) break
      if (nDia(d) === nDia(e.dia)) quer(d)
    }
  }
  return r
}

/** Todas as ocorrências entre "de" e "ate", em ordem (dia inteiro primeiro, depois por horário). */
export function expandir(evs: Evento[], de: string, ate: string): Ocorrencia[] {
  const l: Ocorrencia[] = []
  for (const ev of evs) for (const d of inicios(ev, de, ate)) l.push({ ev, dia: d, fim: somaDias(d, duracaoDias(ev)), chave: `${ev.id}@${d}` })
  return l.sort(ordem)
}
export function ordem(a: Ocorrencia, b: Ocorrencia) {
  return a.dia.localeCompare(b.dia)
    || Number(!diaInteiro(a.ev)) - Number(!diaInteiro(b.ev))
    || (diaInteiro(a.ev) ? diffDias(b.fim, b.dia) - diffDias(a.fim, a.dia) : 0)
    || (a.ev.hora_inicio || '').localeCompare(b.ev.hora_inicio || '')
    || a.ev.titulo.localeCompare(b.ev.titulo)
}
export const noDia = (o: Ocorrencia, d: string) => o.dia <= d && o.fim >= d

export function textoRepeticao(e: Evento) {
  const base = {
    nao: '', diario: 'Todo dia',
    semanal: `Toda semana, ${['aos domingos', 'às segundas', 'às terças', 'às quartas', 'às quintas', 'às sextas', 'aos sábados'][diaSemana(e.dia)]}`,
    mensal: `Todo mês, no dia ${nDia(e.dia)}`,
    anual: `Todo ano, em ${nDia(e.dia)} de ${MESES[nMes(e.dia)]}`,
  }[e.repetir]
  return base && e.repetir_ate ? `${base}, até ${e.repetir_ate.split('-').reverse().join('/')}` : base
}

export function textoQuando(o: Ocorrencia) {
  const e = o.ev
  if (diaInteiro(e)) return o.fim > o.dia ? `${diaMedio(o.dia)} – ${diaMedio(o.fim)} de ${o.fim.slice(0, 4)} · dia inteiro` : `${diaLongo(o.dia)} · dia inteiro`
  return `${diaLongo(o.dia)} · ${hora(e.hora_inicio)}${e.hora_fim ? ` – ${hora(e.hora_fim)}` : ''}`
}

// ---------------------------------------------------------------- arrumação na tela
/** Faixas de dia inteiro de uma semana: cada uma ganha uma linha (lane) sem bater nas outras. */
export function faixasDaSemana(ocs: Ocorrencia[], dias: string[]) {
  const ini = dias[0], fim = dias[dias.length - 1]
  const faixas = ocs.filter((o) => diaInteiro(o.ev) && o.dia <= fim && o.fim >= ini)
    .map((o) => ({ o, de: Math.max(0, diffDias(o.dia, ini)), ate: Math.min(dias.length - 1, diffDias(o.fim, ini)), linha: 0 }))
    .sort((a, b) => a.de - b.de || (b.ate - b.de) - (a.ate - a.de) || ordem(a.o, b.o))
  const ocupado: number[][] = [] // ocupado[linha] = colunas usadas
  for (const f of faixas) {
    let l = 0
    while (ocupado[l]?.some((c) => c >= f.de && c <= f.ate)) l++
    f.linha = l
    ;(ocupado[l] ||= []).push(...Array.from({ length: f.ate - f.de + 1 }, (_, i) => f.de + i))
  }
  return faixas
}

/** Compromissos com horário de um dia, em colunas lado a lado quando se encontram (como no Google). */
export function colunasDoDia(ocs: Ocorrencia[]) {
  const itens = ocs.filter((o) => !diaInteiro(o.ev)).map((o) => {
    const ini = minutos(o.ev.hora_inicio!)
    const fim = Math.max(ini + 30, o.ev.hora_fim ? minutos(o.ev.hora_fim) : ini + 60)
    return { o, ini, fim, col: 0, cols: 1 }
  }).sort((a, b) => a.ini - b.ini || b.fim - a.fim)
  let grupo: typeof itens = [], fimGrupo = -1
  const fecha = () => { const n = Math.max(...grupo.map((g) => g.col)) + 1; grupo.forEach((g) => (g.cols = n)); grupo = [] }
  for (const it of itens) {
    if (grupo.length && it.ini >= fimGrupo) fecha()
    const usadas = new Set(grupo.filter((g) => g.fim > it.ini).map((g) => g.col))
    let c = 0; while (usadas.has(c)) c++
    it.col = c; grupo.push(it); fimGrupo = Math.max(fimGrupo, it.fim)
  }
  if (grupo.length) fecha()
  return itens
}

// ---------------------------------------------------------------- cores
export const CORES: Record<Cor, { nome: string; forte: string; texto: string }> = {
  grafite: { nome: 'Grafite', forte: 'rgb(var(--tinta-rgb))', texto: 'rgb(var(--contra-rgb))' },
  lima: { nome: 'Lima', forte: '#8fd61f', texto: '#16200a' },
  azul: { nome: 'Azul', forte: '#3b82f6', texto: '#ffffff' },
  roxo: { nome: 'Roxo', forte: '#8b5cf6', texto: '#ffffff' },
  rosa: { nome: 'Rosa', forte: '#ec4899', texto: '#ffffff' },
  laranja: { nome: 'Laranja', forte: '#f59e0b', texto: '#241500' },
}
const COR_COBRANCA: Record<string, { nome: string; forte: string; texto: string }> = {
  atrasado: { nome: 'Atrasado', forte: '#ef4444', texto: '#ffffff' },
  pago: { nome: 'Pago', forte: '#10b981', texto: '#ffffff' },
  pendente: { nome: 'A vencer', forte: 'rgb(var(--tinta-rgb) / .55)', texto: 'rgb(var(--contra-rgb))' },
}
export const corDe = (e: Evento) => (e.cobranca ? COR_COBRANCA[e.cobranca.situacao] || COR_COBRANCA.pendente : CORES[e.cor] || CORES.grafite)
