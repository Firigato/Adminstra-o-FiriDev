import { API } from './api'

export const hoje = (): string => API.hoje()
export const brl = (v: unknown) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const data = (d?: string | null) => (d ? d.slice(0, 10).split('-').reverse().join('/') : '')
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
export const MES_CURTO = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
export const nomeMes = (ym: string) => `${MESES[Number(ym.slice(5, 7)) - 1]} de ${ym.slice(0, 4)}`
export const maiuscula = (s: string) => s.replace(/^./, (c) => c.toUpperCase())
export const somaMes = (ym: string, n: number) => {
  const d = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1 + n, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
export const fimMes = (ym: string) => {
  const d = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)
  return `${ym}-${String(d.getDate()).padStart(2, '0')}`
}
export const linkSeguro = (u?: string | null) => {
  if (!u) return ''
  const s = /^https?:\/\//i.test(u) ? u : `https://${u}`
  return /^https?:\/\/[^\s"'<>]+$/i.test(s) ? s : ''
}
export const zap = (num?: string | null, texto?: string) => {
  let n = String(num || '').replace(/\D/g, '')
  if (!n) return ''
  if (!(n.startsWith('55') && n.length >= 12)) n = `55${n}`
  return `https://wa.me/${n}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`
}
export const doc = (d?: string | null) =>
  !d ? '' : d.length === 11 ? d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
    : d.length === 14 ? d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5') : d
export const fone = (t?: string | null) => (!t ? '' : t.replace(/^55(?=\d{10,11}$)/, '').replace(/^(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3'))
export const curto = (v: number) => (Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}k` : String(Math.round(v)))

export const ROTULOS = {
  status: { ativo: 'Ativo', pausado: 'Pausado', encerrado: 'Encerrado', em_desenvolvimento: 'Em desenvolvimento' } as Record<string, string>,
  situacao: { pendente: 'Pendente', atrasado: 'Atrasado', pago: 'Pago', cancelado: 'Cancelado' } as Record<string, string>,
  tipo_projeto: { site: 'Site', loja: 'Loja virtual', landing_page: 'Landing page', sistema: 'Sistema', outro: 'Outro' } as Record<string, string>,
  intervalo: { 1: 'Mensal', 3: 'Trimestral', 6: 'Semestral', 12: 'Anual' } as Record<string, string>,
  forma: { pix: 'Pix', cartao: 'Cartão', boleto: 'Boleto', dinheiro: 'Dinheiro', transferencia: 'Transferência', outro: 'Outro' } as Record<string, string>,
  categoria: { hospedagem: 'Hospedagem', dominio: 'Domínio', banco_de_dados: 'Banco de dados', supabase: 'Supabase', git: 'Git / GitHub',
    email: 'E-mail', painel_admin: 'Painel admin', gateway_pagamento: 'Pagamento', rede_social: 'Rede social', api: 'API', outro: 'Outro' } as Record<string, string>,
  categoria_custo: { hospedagem: 'Hospedagem', dominio: 'Domínio', banco_de_dados: 'Banco de dados', ferramenta: 'Ferramenta',
    imposto: 'Imposto', marketing: 'Marketing', equipamento: 'Equipamento', outro: 'Outro' } as Record<string, string>,
}
export const opcoes = (m: Record<string, string>) => Object.entries(m) as [string, string][]
