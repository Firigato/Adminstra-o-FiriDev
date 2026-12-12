import { Search, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import { API } from '@/lib/api'
import { Botao, Carregando, Cartao, classeCampo, Falha, Topo, useDados } from '@/ui'
import { formAcesso, GradeAcessos } from './comum'

let salvo = { busca: '', cliente: '' }

export function Acessos() {
  const [busca, setBusca] = useState(salvo.busca)
  const [termo, setTermo] = useState(busca)
  const [cliente, setCliente] = useState(salvo.cliente)
  useEffect(() => { const t = setTimeout(() => setTermo(busca), 250); return () => clearTimeout(t) }, [busca])
  salvo = { busca, cliente }
  const clientes = useDados(() => API.listarClientes({}), [])
  const d = useDados(() => API.listarAcessos({ busca: termo, cliente_id: cliente || undefined }), [termo, cliente])

  return (
    <>
      <Topo titulo="Acessos" acoes={<Botao tom="principal" onClick={() => formAcesso({}, undefined, d.recarregar)}><Plus />Novo acesso</Botao>} />
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <GlassInput aria-label="Buscar acesso" placeholder="Buscar acesso, usuário ou link" value={busca} onValueChange={(v: string) => setBusca(v)}
          start={<Search className="size-4 text-tinta/45" />} clearLabel="Limpar busca" className="w-full sm:w-80" />
        <select aria-label="Filtrar por cliente" value={cliente} onChange={(e) => setCliente(e.target.value)} className={`${classeCampo} !w-auto min-w-[220px] !rounded-full max-sm:flex-1`}>
          <option value="">Todos os clientes</option>
          {((clientes.data as any[]) || []).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
      </div>
      <p className="mb-4 text-[13px] text-tinta/50">As senhas ficam criptografadas. Cada vez que alguém vê ou copia uma senha, fica registrado.</p>
      <Cartao>
        {d.carregando && !d.data ? <Carregando /> : d.error ? <Falha erro={d.error} tentar={d.recarregar} /> : <GradeAcessos lista={d.data as any[]} comCliente depois={d.recarregar} />}
      </Cartao>
    </>
  )
}
