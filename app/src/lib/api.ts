// =====================================================================
// Camada de dados do painel. A tela só chama estas funções.
// Toda função devolve { data, error } e nunca lança erro.
// Sem CONFIG preenchido, usa dados de exemplo em memória (modo prévia).
// =====================================================================
// @ts-nocheck
// Camada de dados (portada do front antigo). Toda função devolve { data, error }.
import { createClient } from '@supabase/supabase-js'
import { CONFIG } from './config'

export const API: any = (() => {
  const DEMO = new URLSearchParams(location.search).has('demo') || !CONFIG.SUPABASE_URL || CONFIG.SUPABASE_URL.startsWith('COLE')
            || !CONFIG.SUPABASE_PUBLISHABLE_KEY || CONFIG.SUPABASE_PUBLISHABLE_KEY.startsWith('COLE');

  // ---------- erros em português ----------
  function traduz(err) {
    const msg = (err && (err.message || err.error_description)) || '';
    const code = err && err.code;
    if (/Invalid login credentials/i.test(msg)) return 'E-mail ou senha incorretos.';
    if (/Email not confirmed/i.test(msg)) return 'E-mail ainda não confirmado no Supabase.';
    if (/documento_valido/.test(msg)) return 'CPF precisa ter 11 dígitos e CNPJ 14.';
    if (/uf_check/.test(msg)) return 'UF precisa ter 2 letras (ex.: SP).';
    if (/pagamento_coerente/.test(msg)) return 'Para marcar como pago, informe a data e o valor.';
    if (/agenda_horario/.test(msg)) return 'O horário de fim precisa ser depois do início (e compromisso com horário fica num dia só).';
    if (/agenda_fim_depois/.test(msg)) return 'O último dia precisa ser igual ou depois do primeiro.';
    if (/agenda_repeticao/.test(msg)) return 'A repetição precisa terminar depois do primeiro dia.';
    if (/table 'public\.agenda'|relation "?(public\.)?agenda"? does not exist/.test(msg)) return 'Falta criar a tabela da agenda no Supabase (migração 20261220000007_agenda.sql).';
    if (/public\.ideias|relation .*ideias/.test(msg)) return 'Falta criar as tabelas da lousa de ideias no Supabase (migração 20261212000006_ideias.sql).';
    if (/public\.tarefas|relation .*tarefas/.test(msg)) return 'Falta criar a tabela de tarefas no Supabase (migração 20261211000005_tarefas.sql).';
    if (code === '23514') return 'Algum campo está com valor inválido.';
    if (code === '23503') return 'Esse registro está ligado a outro e não pode ser salvo assim.';
    if (code === '42501') return 'Sem permissão.';
    if (/Failed to fetch|NetworkError/i.test(msg)) return 'Sem conexão. Tente de novo.';
    return msg || 'Algo deu errado. Tente de novo.';
  }
  async function wrap(promise) {
    try {
      const { data, error } = await promise;
      return { data: error ? null : data, error: error ? { message: traduz(error) } : null };
    } catch (e) {
      return { data: null, error: { message: traduz(e) } };
    }
  }

  const hoje = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  const limpa = (obj) => {
    const o = {};
    for (const [k, v] of Object.entries(obj)) o[k] = (v === '' || v === undefined) ? null : v;
    return o;
  };

  // =================================================================
  // Supabase de verdade
  // =================================================================
  function real() {
    const sb = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_PUBLISHABLE_KEY);
    let socio = null;

    return {
      demo: false,

      // ---- login ----
      async login(email, senha) {
        const r = await wrap(sb.auth.signInWithPassword({ email, password: senha }));
        if (r.error) return r;
        return this.quemSouEu();
      },
      async logout() { socio = null; return wrap(sb.auth.signOut()); },
      async quemSouEu() {
        const { data: { session } } = await sb.auth.getSession();
        if (!session) return { data: null, error: null };
        const r = await wrap(sb.from('admins').select('user_id, nome').eq('user_id', session.user.id).maybeSingle());
        if (r.error) return r;
        if (!r.data) {
          await sb.auth.signOut();
          return { data: null, error: { message: 'Esse login não está liberado no painel. Peça para adicionar na tabela admins.' } };
        }
        socio = r.data;
        return { data: socio, error: null };
      },
      listarSocios() { return wrap(sb.from('admins').select('user_id, nome').order('nome')); },

      // ---- clientes ----
      listarClientes({ busca, status } = {}) {
        let q = sb.from('clientes').select('*, projetos(id, nome, url, dominio)').order('nome');
        if (status) q = q.eq('status', status);
        if (busca) {
          const b = busca.replace(/[%,()]/g, ' ').trim();
          q = q.or(`nome.ilike.%${b}%,razao_social.ilike.%${b}%,email.ilike.%${b}%,whatsapp.ilike.%${b.replace(/\D/g, '') || b}%`);
        }
        return wrap(q);
      },
      obterCliente(id) {
        return wrap(sb.from('clientes').select('*, projetos(*), assinaturas(*)').eq('id', id).single());
      },
      salvarCliente(c) {
        const { id, projetos, assinaturas, created_at, updated_at, created_by, ...dados } = c;
        const d = limpa(dados);
        return wrap(id ? sb.from('clientes').update(d).eq('id', id).select().single()
                       : sb.from('clientes').insert(d).select().single());
      },
      apagarCliente(id) { return wrap(sb.from('clientes').delete().eq('id', id)); },

      // ---- sites ----
      salvarProjeto(p) {
        const { id, created_at, updated_at, ...dados } = p;
        const d = limpa(dados);
        return wrap(id ? sb.from('projetos').update(d).eq('id', id).select().single()
                       : sb.from('projetos').insert(d).select().single());
      },
      apagarProjeto(id) { return wrap(sb.from('projetos').delete().eq('id', id)); },

      // ---- mensalidades ----
      salvarAssinatura(a) {
        const { id, created_at, updated_at, ...dados } = a;
        const d = limpa(dados);
        return wrap(id ? sb.from('assinaturas').update(d).eq('id', id).select().single()
                       : sb.from('assinaturas').insert(d).select().single());
      },

      // ---- cobranças ----
      listarCobrancas({ situacao, de, ate, cliente_id } = {}) {
        let q = sb.from('cobrancas_situacao').select('*').order('vencimento', { ascending: true });
        if (situacao) q = q.eq('situacao', situacao);
        if (de) q = q.gte('vencimento', de);
        if (ate) q = q.lte('vencimento', ate);
        if (cliente_id) q = q.eq('cliente_id', cliente_id);
        return wrap(q);
      },
      salvarCobranca(c) {
        const { id, ...dados } = c;
        const d = limpa({ ...dados, tipo: 'avulsa' });
        return wrap(id ? sb.from('cobrancas').update(limpa(dados)).eq('id', id).select().single()
                       : sb.from('cobrancas').insert(d).select().single());
      },
      marcarPago(id, { pago_em, forma, valor_pago } = {}) {
        return wrap(sb.rpc('marcar_pago', limpa({ p_cobranca_id: id, p_pago_em: pago_em, p_forma: forma, p_valor_pago: valor_pago })));
      },
      // soma de tudo que já entrou (meta do porquinho)
      async totalRecebido() {
        const r = await wrap(sb.from('cobrancas').select('valor_pago').eq('status', 'pago'));
        return r.error ? r : { data: (r.data || []).reduce((t, k) => t + Number(k.valor_pago || 0), 0), error: null };
      },
      reabrirCobranca(id) { return wrap(sb.rpc('reabrir_cobranca', { p_cobranca_id: id })); },
      cancelarCobranca(id) { return wrap(sb.rpc('cancelar_cobranca', { p_cobranca_id: id })); },
      // para a mensalidade (as cobranças pendentes dela somem pelo gatilho do banco)
      pararAssinatura(id, ativa = false) { return wrap(sb.from('assinaturas').update({ ativa }).eq('id', id).select().single()); },
      async apagarAssinatura(id) {
        const k = await wrap(sb.from('cobrancas').delete().eq('assinatura_id', id).neq('status', 'pago'));
        if (k.error) return k;
        return wrap(sb.from('assinaturas').delete().eq('id', id));
      },
      // apaga TODAS as cobranças e mensalidades do cliente (sites e acessos ficam)
      async zerarFinanceiro(cliente_id) {
        const a = await wrap(sb.from('assinaturas').update({ ativa: false }).eq('cliente_id', cliente_id));
        if (a.error) return a;
        const k = await wrap(sb.from('cobrancas').delete().eq('cliente_id', cliente_id));
        if (k.error) return k;
        return wrap(sb.from('assinaturas').delete().eq('cliente_id', cliente_id));
      },
      apagarCobranca(id) { return wrap(sb.from('cobrancas').delete().eq('id', id)); },

      // ---- acessos ----
      listarAcessos({ cliente_id, busca } = {}) {
        let q = sb.from('acessos').select('*, clientes(nome), projetos(nome)').order('titulo');
        if (cliente_id) q = q.eq('cliente_id', cliente_id);
        if (busca) {
          const b = busca.replace(/[%,()]/g, ' ').trim();
          q = q.or(`titulo.ilike.%${b}%,usuario.ilike.%${b}%,url.ilike.%${b}%`);
        }
        return wrap(q);
      },
      async salvarAcesso(a, senha) {
        const { id, clientes, projetos, tem_senha, created_at, updated_at, ...dados } = a;
        const d = limpa(dados);
        const r = await wrap(id ? sb.from('acessos').update(d).eq('id', id).select().single()
                                : sb.from('acessos').insert(d).select().single());
        if (r.error || senha === undefined || senha === null) return r;
        const s = await wrap(sb.rpc('definir_senha_acesso', { p_acesso_id: r.data.id, p_senha: senha }));
        return s.error ? s : r;
      },
      apagarAcesso(id) { return wrap(sb.from('acessos').delete().eq('id', id)); },
      revelarSenha(id) { return wrap(sb.rpc('revelar_senha_acesso', { p_acesso_id: id })); },

      // ---- dashboard e lucro ----
      painelResumo() { return wrap(sb.rpc('painel_resumo')); },
      resumoMensal(de, ate) { return wrap(sb.rpc('resumo_mensal', { p_de: de, p_ate: ate })); },
      lucroPorCliente(de, ate) { return wrap(sb.rpc('lucro_por_cliente', { p_de: de, p_ate: ate })); },

      // ---- manutenções ----
      listarManutencoes({ de, ate, cliente_id } = {}) {
        let q = sb.from('manutencoes').select('*, clientes(nome), projetos(nome), cobrancas(status)')
                  .order('data', { ascending: false }).order('created_at', { ascending: false });
        if (de) q = q.gte('data', de);
        if (ate) q = q.lte('data', ate);
        if (cliente_id) q = q.eq('cliente_id', cliente_id);
        return wrap(q);
      },
      registrarManutencao(m) {
        return wrap(sb.rpc('registrar_manutencao', limpa({
          p_titulo: m.titulo, p_cliente_id: m.cliente_id, p_projeto_id: m.projeto_id, p_descricao: m.descricao,
          p_data: m.data, p_horas: m.horas, p_valor: m.valor || 0, p_cobrar: Boolean(m.cobrar), p_vencimento: m.vencimento
        })));
      },
      salvarManutencao(m) {
        const { id, clientes, projetos, cobrancas, cobrar, vencimento, created_at, updated_at, ...dados } = m;
        return wrap(sb.from('manutencoes').update(limpa(dados)).eq('id', id).select().single());
      },
      apagarManutencao(id) { return wrap(sb.from('manutencoes').delete().eq('id', id)); },

      // ---- ideias (lousa) ----
      async listarIdeias() {
        const [i, l] = await Promise.all([wrap(sb.from('ideias').select('*').order('created_at')), wrap(sb.from('ideias_ligacoes').select('*'))]);
        return i.error || l.error ? { data: null, error: i.error || l.error } : { data: { ideias: i.data, ligacoes: l.data }, error: null };
      },
      salvarIdeia(i) {
        const { id, created_at, updated_at, criado_por, ...dados } = i;
        return wrap(id ? sb.from('ideias').update(dados).eq('id', id).select().single()
                       : sb.from('ideias').insert(dados).select().single());
      },
      apagarIdeia(id) { return wrap(sb.from('ideias').delete().eq('id', id)); },
      ligarIdeias(de, para) { return wrap(sb.from('ideias_ligacoes').insert({ de, para }).select().single()); },
      desligarIdeias(id) { return wrap(sb.from('ideias_ligacoes').delete().eq('id', id)); },

      // ---- agenda (calendário) ----
      // tudo que pode aparecer entre "de" e "ate": os normais que encostam no período e as repetições ainda vivas
      listarEventos(de, ate) {
        return wrap(sb.from('agenda').select('*, clientes(nome)').lte('dia', ate)
          .or(`dia_fim.gte.${de},and(dia_fim.is.null,dia.gte.${de}),and(repetir.neq.nao,or(repetir_ate.is.null,repetir_ate.gte.${de}))`)
          .order('dia'));
      },
      salvarEvento(e) {
        const { id, clientes, cobranca, created_at, updated_at, criado_por, ...dados } = e;
        const d = limpa(dados);
        if (d.excecoes === null) d.excecoes = [];
        return wrap(id ? sb.from('agenda').update(d).eq('id', id).select('*, clientes(nome)').single()
                       : sb.from('agenda').insert(d).select('*, clientes(nome)').single());
      },
      apagarEvento(id) { return wrap(sb.from('agenda').delete().eq('id', id)); },

      // ---- tarefas (quadro do dia) ----
      listarTarefas(dia) {
        let q = sb.from('tarefas').select('*, clientes(nome)').order('ordem');
        // no quadro de hoje, o que ficou pendente de dias anteriores também aparece
        q = dia === hoje() ? q.or(`dia.eq.${dia},and(dia.lt.${dia},status.neq.feito)`) : q.eq('dia', dia);
        return wrap(q);
      },
      salvarTarefa(t) {
        const { id, clientes, created_at, updated_at, concluida_em, criado_por, ...dados } = t;
        const d = limpa(dados);
        return wrap(id ? sb.from('tarefas').update(d).eq('id', id).select('*, clientes(nome)').single()
                       : sb.from('tarefas').insert(d).select('*, clientes(nome)').single());
      },
      moverTarefa(id, campos) { return wrap(sb.from('tarefas').update(campos).eq('id', id)); },
      apagarTarefa(id) { return wrap(sb.from('tarefas').delete().eq('id', id)); },

      // ---- custos ----
      listarCustos({ de, ate } = {}) {
        let q = sb.from('custos').select('*, clientes(nome)').order('data');
        if (de) q = q.gte('data', de);
        if (ate) q = q.lte('data', ate);
        return wrap(q);
      },
      salvarCusto(c) {
        const { id, clientes, created_at, updated_at, ...dados } = c;
        const d = limpa(dados);
        return wrap(id ? sb.from('custos').update(d).eq('id', id).select().single()
                       : sb.from('custos').insert(d).select().single());
      },
      apagarCusto(id) { return wrap(sb.from('custos').delete().eq('id', id)); },
      listarCustosRecorrentes() { return wrap(sb.from('custos_recorrentes').select('*, clientes(nome)').order('descricao')); },
      salvarCustoRecorrente(c) {
        const { id, clientes, created_at, updated_at, ...dados } = c;
        const d = limpa(dados);
        return wrap(id ? sb.from('custos_recorrentes').update(d).eq('id', id).select().single()
                       : sb.from('custos_recorrentes').insert(d).select().single());
      }
    };
  }

  // =================================================================
  // Modo prévia: dados de exemplo em memória
  // =================================================================
  function demo() {
    const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2));
    const ok = (data) => Promise.resolve({ data: structuredClone(data), error: null });
    const erro = (message) => Promise.resolve({ data: null, error: { message } });
    const mes = hoje().slice(0, 7);
    const dia = (d) => `${mes}-${String(d).padStart(2, '0')}`;
    const eu = { user_id: 'demo-fabio', nome: 'Fabio' };
    let logado = false;

    const db = {
      clientes: [
        { id: 'c1', nome: 'Padaria Pão Bom', tipo_pessoa: 'PJ', documento: '12345678000190', razao_social: 'Pão Bom LTDA', nome_contato: 'Carla', email: 'contato@paobom.com', whatsapp: '11999998888', cidade: 'São Paulo', uf: 'SP', status: 'ativo', origem: 'Indicação', cliente_desde: '2026-03-10', observacoes: 'Prefere contato à tarde.' },
        { id: 'c2', nome: 'Studio Bella', tipo_pessoa: 'PF', documento: '12345678901', email: 'bella@studio.com', whatsapp: '21988887777', cidade: 'Rio de Janeiro', uf: 'RJ', status: 'ativo', origem: 'Instagram', cliente_desde: '2026-08-01' },
        { id: 'c3', nome: 'Oficina do Zé', tipo_pessoa: 'PF', whatsapp: '31977776666', status: 'pausado', cliente_desde: '2025-11-20' }
      ],
      projetos: [
        { id: 'p1', cliente_id: 'c1', nome: 'Site Pão Bom', tipo: 'site', url: 'https://paobom.com.br', dominio: 'paobom.com.br', dominio_vencimento: '2027-03-10', hospedagem: 'Netlify', banco_dados: 'Supabase', status: 'ativo' },
        { id: 'p2', cliente_id: 'c2', nome: 'Loja Studio Bella', tipo: 'loja', url: 'https://studiobella.com', dominio: 'studiobella.com', hospedagem: 'Hostinger', status: 'ativo' }
      ],
      assinaturas: [
        { id: 'a1', cliente_id: 'c1', projeto_id: 'p1', descricao: 'Mensalidade', valor: 150, intervalo_meses: 1, dia_vencimento: 5, inicio: '2026-03-10', ativa: true },
        { id: 'a2', cliente_id: 'c2', projeto_id: 'p2', descricao: 'Mensalidade', valor: 200, intervalo_meses: 1, dia_vencimento: 25, inicio: '2026-08-01', ativa: true }
      ],
      cobrancas: [
        { id: 'k1', cliente_id: 'c1', projeto_id: 'p1', assinatura_id: 'a1', tipo: 'recorrente', descricao: `Mensalidade ${mes.slice(5)}/${mes.slice(0, 4)}`, valor: 150, vencimento: dia(5), status: 'pago', pago_em: dia(4), valor_pago: 150, forma_pagamento: 'pix' },
        { id: 'k2', cliente_id: 'c2', projeto_id: 'p2', assinatura_id: 'a2', tipo: 'recorrente', descricao: `Mensalidade ${mes.slice(5)}/${mes.slice(0, 4)}`, valor: 200, vencimento: dia(25), status: 'pendente' },
        { id: 'k3', cliente_id: 'c3', tipo: 'avulsa', descricao: 'Criação do site', valor: 800, vencimento: dia(1), status: 'pendente' },
        { id: 'k4', cliente_id: 'c2', projeto_id: 'p2', tipo: 'avulsa', descricao: 'Nova seção de produtos', valor: 650, vencimento: dia(3), status: 'pago', pago_em: dia(3), valor_pago: 650, forma_pagamento: 'pix' }
      ],
      acessos: [
        { id: 'x1', cliente_id: 'c1', projeto_id: 'p1', categoria: 'hospedagem', titulo: 'Netlify', url: 'https://app.netlify.com', usuario: 'contato@paobom.com', tem_senha: true },
        { id: 'x2', cliente_id: 'c1', projeto_id: 'p1', categoria: 'supabase', titulo: 'Supabase Pão Bom', url: 'https://supabase.com/dashboard', usuario: 'firidev', tem_senha: true },
        { id: 'x3', cliente_id: null, projeto_id: null, categoria: 'git', titulo: 'GitHub FiriDev', url: 'https://github.com', usuario: 'Firigato', tem_senha: false }
      ]
    };
    const senhas = { x1: 'senha-exemplo-123', x2: 'outra-senha-456' };

    // histórico de exemplo: 5 meses anteriores, para o gráfico
    function mesMais(ym, n) { const d = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; }
    function fimDe(ym) { const d = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0); return `${ym}-${String(d.getDate()).padStart(2, '0')}`; }
    db.custos_recorrentes = [{ id: 'r1', descricao: 'Netlify Pro', categoria: 'hospedagem', valor: 100, intervalo_meses: 1, dia_vencimento: 3, inicio: '2026-01-01', ativo: true }];
    db.custos = [
      { id: 'g0', descricao: `Netlify Pro ${mes.slice(5)}/${mes.slice(0, 4)}`, categoria: 'hospedagem', valor: 100, data: dia(3), custo_recorrente_id: 'r1' },
      { id: 'g1', descricao: 'Domínio paobom.com.br', categoria: 'dominio', valor: 40, data: dia(2), cliente_id: 'c1' }
    ];
    db.ideias = [
      { id: 'i0', titulo: 'Plano FiriDev 2027', texto: '', cor: 'branco', tipo: 'titulo', feito: false, x: 40, y: 20, largura: 420 },
      { id: 'i1', titulo: 'Pacote "site + manutenção"', texto: 'Vender site já com 12 meses de manutenção.\nLigado com [[Meta R$ 10 mil]].', cor: 'amarelo', tipo: 'nota', feito: false, x: 60, y: 140, largura: 250 },
      { id: 'i2', titulo: 'Meta R$ 10 mil', texto: 'Fechar 8 sites até março.\n- 3 lojas\n- 5 landing pages', cor: 'lima', tipo: 'nota', feito: false, x: 420, y: 170, largura: 240 },
      { id: 'i3', titulo: 'Postar portfólio no Instagram', texto: '', cor: 'rosa', tipo: 'tarefa', feito: false, x: 120, y: 400, largura: 240 },
      { id: 'i4', titulo: 'Template de cardápio', texto: 'Base pra padarias e restaurantes.', cor: 'azul', tipo: 'nota', feito: false, x: 470, y: 430, largura: 230 },
    ];
    db.ligacoes = [{ id: 'l1', de: 'i1', para: 'i2' }, { id: 'l2', de: 'i4', para: 'i2' }];
    {
      // agenda de exemplo em volta de hoje
      const h = hoje(), mais = (n) => { const x = new Date(`${h}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
      const sem = new Date(`${h}T12:00:00Z`).getUTCDay();
      const terca = mais(((2 - sem) + 7) % 7 || 7);
      db.agenda = [
        { id: 'g1', titulo: 'Reunião com a Padaria Pão Bom', descricao: 'Mostrar o banner de Natal e falar do cardápio novo.', local: 'https://meet.google.com/abc-defg-hij', dia: terca, hora_inicio: '14:00', hora_fim: '15:00', cor: 'lima', repetir: 'nao', excecoes: [], cliente_id: 'c1', responsavel: null },
        { id: 'g2', titulo: 'Alinhamento da semana', dia: mais(-sem + 1 - 14), hora_inicio: '09:00', hora_fim: '09:30', cor: 'grafite', repetir: 'semanal', excecoes: [], responsavel: null },
        { id: 'g3', titulo: 'Entrega do site Studio Bella', dia: mais(3), cor: 'roxo', repetir: 'nao', excecoes: [], cliente_id: 'c2', responsavel: 'demo-enzo' },
        { id: 'g4', titulo: 'Férias de fim de ano', dia: mais(8), dia_fim: mais(11), cor: 'laranja', repetir: 'nao', excecoes: [] },
        { id: 'g5', titulo: 'Ligar pro Zé (orçamento)', dia: h, hora_inicio: '10:30', hora_fim: '11:00', cor: 'azul', repetir: 'nao', excecoes: [], cliente_id: 'c3', responsavel: 'demo-fabio' },
        { id: 'g6', titulo: 'Gravar vídeo do portfólio', dia: h, hora_inicio: '10:00', hora_fim: '12:00', cor: 'rosa', repetir: 'nao', excecoes: [], responsavel: 'demo-enzo' },
        { id: 'g7', titulo: 'Fechar o mês (custos e lucro)', dia: `${h.slice(0, 8)}28`, hora_inicio: '18:00', hora_fim: '19:00', cor: 'grafite', repetir: 'mensal', excecoes: [], responsavel: null },
      ];
    }
    db.tarefas = [
      { id: 't1', titulo: 'Responder orçamento da Oficina do Zé', dia: new Date(Date.now() - 864e5).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }), status: 'a_fazer', prioridade: 'alta', ordem: 1, cliente_id: 'c3', responsavel: 'demo-fabio' },
      { id: 't2', titulo: 'Trocar fotos do cardápio', descricao: 'Fotos novas no WhatsApp', dia: hoje(), status: 'a_fazer', prioridade: 'normal', ordem: 2, cliente_id: 'c1', responsavel: 'demo-enzo' },
      { id: 't3', titulo: 'Revisar layout da loja', dia: hoje(), status: 'fazendo', prioridade: 'normal', ordem: 3, cliente_id: 'c2', responsavel: 'demo-enzo' },
      { id: 't4', titulo: 'Renovar domínio paobom.com.br', dia: hoje(), status: 'feito', prioridade: 'baixa', ordem: 4, cliente_id: 'c1', responsavel: 'demo-fabio' }
    ];
    db.manutencoes = [
      { id: 'm1', cliente_id: 'c1', projeto_id: 'p1', data: dia(2), titulo: 'Trocar banner de Natal', descricao: 'Banner novo na home', feito_por: 'demo-enzo', horas: 1.5, valor: 80, cobranca_id: null },
      { id: 'm2', cliente_id: 'c2', projeto_id: 'p2', data: dia(1), titulo: 'Atualizar preços', feito_por: 'demo-fabio', horas: 0.5, valor: 0, cobranca_id: null }
    ];
    [[-5, 950, 100], [-4, 1350, 160], [-3, 350, 100], [-2, 1200, 230], [-1, 700, 100]].forEach(([n, rec, cus], i) => {
      const m = mesMais(mes, n);
      db.cobrancas.push({ id: `h${i}`, cliente_id: i % 2 ? 'c1' : 'c2', tipo: 'avulsa', descricao: 'Recebimentos do mês', valor: rec, vencimento: `${m}-10`,
                          status: 'pago', pago_em: `${m}-10`, valor_pago: rec, forma_pagamento: 'pix' });
      db.custos.push({ id: `hc${i}`, descricao: 'Custos do mês', categoria: 'ferramenta', valor: cus, data: `${m}-05` });
    });

    const cliente = (id) => db.clientes.find((c) => c.id === id);
    const projeto = (id) => db.projetos.find((p) => p.id === id);
    const situacao = (k) => {
      const atrasado = k.status === 'pendente' && k.vencimento < hoje();
      const dias = atrasado ? Math.round((new Date(hoje()) - new Date(k.vencimento)) / 864e5) : 0;
      return { ...k, cliente_nome: cliente(k.cliente_id)?.nome, cliente_whatsapp: cliente(k.cliente_id)?.whatsapp,
               projeto_nome: projeto(k.projeto_id)?.nome || null, situacao: atrasado ? 'atrasado' : k.status, dias_atraso: dias };
    };
    const tem = (txt, b) => (txt || '').toLowerCase().includes(b.toLowerCase());
    const upsert = (tabela, obj) => {
      const d = limpa(obj);
      if (d.projeto_id) d.cliente_id = projeto(d.projeto_id)?.cliente_id || d.cliente_id;
      if (d.id) {
        const i = db[tabela].findIndex((r) => r.id === d.id);
        db[tabela][i] = { ...db[tabela][i], ...d };
        return db[tabela][i];
      }
      d.id = uid();
      db[tabela].push(d);
      return d;
    };

    return {
      demo: true,
      login(email, senha) {
        if (!email || !senha) return erro('Preencha e-mail e senha.');
        logado = true; return ok(eu);
      },
      logout() { logado = false; return ok(null); },
      quemSouEu() { return ok(logado ? eu : null); },
      listarSocios() { return ok([eu, { user_id: 'demo-enzo', nome: 'Enzo' }]); },

      // ---- ideias ----
      listarIdeias() { return ok({ ideias: db.ideias, ligacoes: db.ligacoes }); },
      salvarIdeia(i) {
        const atual = i.id && db.ideias.find((x) => x.id === i.id);
        if (atual) { Object.assign(atual, i); return ok(atual); }
        const nova = { id: uid(), titulo: '', texto: '', cor: 'amarelo', tipo: 'nota', feito: false, x: 0, y: 0, largura: 240, created_at: new Date().toISOString(), ...i };
        db.ideias.push(nova); return ok(nova);
      },
      apagarIdeia(id) { db.ideias = db.ideias.filter((x) => x.id !== id); db.ligacoes = db.ligacoes.filter((l) => l.de !== id && l.para !== id); return ok(null); },
      ligarIdeias(de, para) {
        if (de === para) return erro('Não dá pra ligar uma nota nela mesma.');
        if (db.ligacoes.some((l) => l.de === de && l.para === para)) return erro('Essas notas já estão ligadas.');
        const l = { id: uid(), de, para }; db.ligacoes.push(l); return ok(l);
      },
      desligarIdeias(id) { db.ligacoes = db.ligacoes.filter((l) => l.id !== id); return ok(null); },

      // ---- agenda ----
      listarEventos(de, ate) {
        const l = db.agenda.filter((e) => e.dia <= ate && ((e.dia_fim || e.dia) >= de || (e.repetir !== 'nao' && (!e.repetir_ate || e.repetir_ate >= de))))
          .map((e) => ({ ...e, clientes: e.cliente_id ? { nome: cliente(e.cliente_id)?.nome } : null }));
        return ok(l);
      },
      salvarEvento(e) {
        const { clientes, cobranca, ...d } = e;
        if (d.hora_inicio && d.hora_fim && d.hora_fim <= d.hora_inicio) return erro('O horário de fim precisa ser depois do início (e compromisso com horário fica num dia só).');
        if (d.dia_fim && d.dia_fim < d.dia) return erro('O último dia precisa ser igual ou depois do primeiro.');
        const r = upsert('agenda', d.id ? d : { cor: 'grafite', repetir: 'nao', ...d, excecoes: d.excecoes || [] });
        return ok({ ...r, clientes: r.cliente_id ? { nome: cliente(r.cliente_id)?.nome } : null });
      },
      apagarEvento(id) { db.agenda = db.agenda.filter((e) => e.id !== id); return ok(null); },

      // ---- tarefas ----
      listarTarefas(d) {
        const l = db.tarefas.filter((t) => t.dia === d || (d === hoje() && t.dia < d && t.status !== 'feito'))
          .map((t) => ({ ...t, clientes: t.cliente_id ? { nome: cliente(t.cliente_id)?.nome } : null }))
          .sort((a, b) => a.ordem - b.ordem);
        return ok(l);
      },
      salvarTarefa(t) {
        const { clientes, ...d } = t;
        if (!d.id) { d.status = d.status || 'a_fazer'; d.dia = d.dia || hoje(); d.prioridade = d.prioridade || 'normal'; d.ordem = d.ordem ?? Date.now(); }
        const r = upsert('tarefas', d);
        return ok({ ...r, clientes: r.cliente_id ? { nome: cliente(r.cliente_id)?.nome } : null });
      },
      moverTarefa(id, campos) { const t = db.tarefas.find((x) => x.id === id); Object.assign(t, campos); return ok(t); },
      apagarTarefa(id) { db.tarefas = db.tarefas.filter((t) => t.id !== id); return ok(null); },

      listarClientes({ busca, status } = {}) {
        let l = db.clientes.map((c) => ({ ...c, projetos: db.projetos.filter((p) => p.cliente_id === c.id) }));
        if (status) l = l.filter((c) => c.status === status);
        if (busca) l = l.filter((c) => tem(c.nome, busca) || tem(c.razao_social, busca) || tem(c.email, busca) || tem(c.whatsapp, busca.replace(/\D/g, '') || busca));
        return ok(l.sort((a, b) => a.nome.localeCompare(b.nome)));
      },
      obterCliente(id) {
        const c = cliente(id);
        if (!c) return erro('Cliente não encontrado.');
        return ok({ ...c, projetos: db.projetos.filter((p) => p.cliente_id === id), assinaturas: db.assinaturas.filter((a) => a.cliente_id === id) });
      },
      salvarCliente(c) {
        const { projetos, assinaturas, ...d } = c;
        for (const k of ['documento', 'whatsapp', 'telefone', 'cep']) if (d[k]) d[k] = String(d[k]).replace(/\D/g, '');
        if (d.documento && ![11, 14].includes(d.documento.length)) return erro('CPF precisa ter 11 dígitos e CNPJ 14.');
        if (!d.id) { d.status = d.status || 'ativo'; d.cliente_desde = d.cliente_desde || hoje(); }
        return ok(upsert('clientes', d));
      },
      apagarCliente(id) {
        for (const t of ['clientes']) db[t] = db[t].filter((r) => r.id !== id);
        for (const t of ['projetos', 'assinaturas', 'cobrancas', 'acessos']) db[t] = db[t].filter((r) => r.cliente_id !== id);
        return ok(null);
      },
      salvarProjeto(p) { return ok(upsert('projetos', p)); },
      apagarProjeto(id) { db.projetos = db.projetos.filter((p) => p.id !== id); return ok(null); },
      salvarAssinatura(a) {
        const nova = !a.id;
        const r = upsert('assinaturas', { ativa: true, descricao: 'Mensalidade', intervalo_meses: 1, inicio: hoje(), ...a, valor: Number(a.valor), dia_vencimento: Number(a.dia_vencimento) });
        const venc = dia(Math.min(r.dia_vencimento, 28));
        if (nova && r.ativa && venc >= r.inicio) {
          db.cobrancas.push({ id: uid(), cliente_id: r.cliente_id, projeto_id: r.projeto_id, assinatura_id: r.id, tipo: 'recorrente',
                              descricao: `${r.descricao} ${mes.slice(5)}/${mes.slice(0, 4)}`, valor: r.valor, vencimento: venc, status: 'pendente' });
        }
        return ok(r);
      },
      listarCobrancas({ situacao: s, de, ate, cliente_id } = {}) {
        let l = db.cobrancas.map(situacao);
        if (s) l = l.filter((k) => k.situacao === s);
        if (de) l = l.filter((k) => k.vencimento >= de);
        if (ate) l = l.filter((k) => k.vencimento <= ate);
        if (cliente_id) l = l.filter((k) => k.cliente_id === cliente_id);
        return ok(l.sort((a, b) => a.vencimento.localeCompare(b.vencimento)));
      },
      salvarCobranca(c) { return ok(upsert('cobrancas', { status: 'pendente', ...c, tipo: c.tipo || 'avulsa', valor: Number(c.valor) })); },
      marcarPago(id, { pago_em, forma, valor_pago } = {}) {
        const k = db.cobrancas.find((x) => x.id === id);
        if (!k) return erro('Cobrança não encontrada.');
        if (k.status === 'pago') return ok({ ok: true, message: 'Essa cobrança já estava paga.' });
        if (k.status === 'cancelado') return erro('Cobrança cancelada não pode ser paga. Reabra antes.');
        Object.assign(k, { status: 'pago', pago_em: pago_em || hoje(), valor_pago: Number(valor_pago) || k.valor, forma_pagamento: forma || k.forma_pagamento });
        return ok({ ok: true, message: 'Pagamento registrado.' });
      },
      totalRecebido() { return ok(db.cobrancas.filter((k) => k.status === 'pago').reduce((t, k) => t + Number(k.valor_pago || 0), 0)); },
      reabrirCobranca(id) {
        const k = db.cobrancas.find((x) => x.id === id);
        Object.assign(k, { status: 'pendente', pago_em: null, valor_pago: null });
        return ok({ ok: true, message: 'Cobrança reaberta.' });
      },
      cancelarCobranca(id) {
        const k = db.cobrancas.find((x) => x.id === id);
        Object.assign(k, { status: 'cancelado', pago_em: null, valor_pago: null });
        return ok({ ok: true, message: 'Cobrança cancelada.' });
      },
      apagarCobranca(id) { db.cobrancas = db.cobrancas.filter((k) => k.id !== id); return ok(null); },
      pararAssinatura(id, ativa = false) {
        const a = db.assinaturas.find((x) => x.id === id); if (!a) return erro('Mensalidade não encontrada.');
        a.ativa = ativa; if (!ativa) db.cobrancas = db.cobrancas.filter((k) => !(k.assinatura_id === id && k.status === 'pendente'));
        return ok(a);
      },
      apagarAssinatura(id) {
        db.cobrancas = db.cobrancas.filter((k) => !(k.assinatura_id === id && k.status !== 'pago'));
        db.assinaturas = db.assinaturas.filter((a) => a.id !== id); return ok(null);
      },
      zerarFinanceiro(cliente_id) {
        db.cobrancas = db.cobrancas.filter((k) => k.cliente_id !== cliente_id);
        db.assinaturas = db.assinaturas.filter((a) => a.cliente_id !== cliente_id); return ok(null);
      },
      listarAcessos({ cliente_id, busca } = {}) {
        let l = db.acessos.map((a) => ({ ...a, clientes: a.cliente_id ? { nome: cliente(a.cliente_id)?.nome } : null,
                                         projetos: a.projeto_id ? { nome: projeto(a.projeto_id)?.nome } : null }));
        if (cliente_id) l = l.filter((a) => a.cliente_id === cliente_id);
        if (busca) l = l.filter((a) => tem(a.titulo, busca) || tem(a.usuario, busca) || tem(a.url, busca));
        return ok(l.sort((a, b) => a.titulo.localeCompare(b.titulo)));
      },
      salvarAcesso(a, senha) {
        const { clientes, projetos, ...d } = a;
        const r = upsert('acessos', d);
        if (senha !== undefined && senha !== null) {
          if (senha === '') { delete senhas[r.id]; r.tem_senha = false; } else { senhas[r.id] = senha; r.tem_senha = true; }
        }
        return ok(r);
      },
      apagarAcesso(id) { db.acessos = db.acessos.filter((a) => a.id !== id); return ok(null); },
      revelarSenha(id) { return senhas[id] ? ok(senhas[id]) : erro('Este acesso não tem senha salva.'); },

      painelResumo() {
        const ini = `${mes}-01`, fim = fimDe(mes), ant = mesMais(mes, -1);
        const rec = (a, b) => db.cobrancas.filter((k) => k.status === 'pago' && k.pago_em >= a && k.pago_em <= b).reduce((s, k) => s + Number(k.valor_pago), 0);
        const cus = (a, b) => db.custos.filter((c) => c.data >= a && c.data <= b).reduce((s, c) => s + Number(c.valor), 0);
        const r = rec(ini, fim), c = cus(ini, fim), ra = rec(`${ant}-01`, fimDe(ant)), ca = cus(`${ant}-01`, fimDe(ant));
        const pend = db.cobrancas.filter((k) => k.status === 'pendente');
        return ok({
          mes: ini, receita: r, custos: c, lucro: r - c, lucro_por_socio: Math.round((r - c) / 2 * 100) / 100, numero_socios: 2,
          receita_mes_anterior: ra, custos_mes_anterior: ca, lucro_mes_anterior: ra - ca,
          a_receber_mes: pend.filter((k) => k.vencimento >= hoje() && k.vencimento <= fim).reduce((s, k) => s + k.valor, 0),
          atrasado_total: pend.filter((k) => k.vencimento < hoje()).reduce((s, k) => s + k.valor, 0),
          atrasado_qtd: pend.filter((k) => k.vencimento < hoje()).length,
          receita_recorrente_mensal: db.assinaturas.filter((a) => a.ativa).reduce((s, a) => s + a.valor / a.intervalo_meses, 0),
          clientes_ativos: db.clientes.filter((x) => x.status === 'ativo').length,
          clientes_novos_mes: db.clientes.filter((x) => x.cliente_desde >= ini && x.cliente_desde <= fim).length,
          clientes_novos_mes_anterior: db.clientes.filter((x) => x.cliente_desde >= `${ant}-01` && x.cliente_desde <= fimDe(ant)).length
        });
      },
      resumoMensal(de, ate) {
        const out = [];
        for (let m = de.slice(0, 7); m <= ate.slice(0, 7); m = mesMais(m, 1)) {
          const receita = db.cobrancas.filter((k) => k.status === 'pago' && k.pago_em?.startsWith(m)).reduce((s, k) => s + Number(k.valor_pago), 0);
          const custos = db.custos.filter((c) => c.data.startsWith(m)).reduce((s, c) => s + Number(c.valor), 0);
          out.push({ mes: `${m}-01`, receita, custos, lucro: receita - custos, lucro_por_socio: Math.round((receita - custos) / 2 * 100) / 100 });
        }
        return ok(out);
      },
      lucroPorCliente(de, ate) {
        const l = db.clientes.map((c) => {
          const receita = db.cobrancas.filter((k) => k.cliente_id === c.id && k.status === 'pago' && k.pago_em >= de && k.pago_em <= ate).reduce((s, k) => s + Number(k.valor_pago), 0);
          const custos = db.custos.filter((x) => x.cliente_id === c.id && x.data >= de && x.data <= ate).reduce((s, x) => s + Number(x.valor), 0);
          return { cliente_id: c.id, cliente_nome: c.nome, receita, custos, lucro: receita - custos };
        }).filter((x) => x.receita || x.custos);
        return ok(l.sort((a, b) => b.lucro - a.lucro));
      },

      listarManutencoes({ de, ate, cliente_id } = {}) {
        let l = db.manutencoes.map((m) => ({ ...m, clientes: { nome: cliente(m.cliente_id)?.nome }, projetos: m.projeto_id ? { nome: projeto(m.projeto_id)?.nome } : null,
                                             cobrancas: m.cobranca_id ? { status: db.cobrancas.find((k) => k.id === m.cobranca_id)?.status } : null }));
        if (de) l = l.filter((m) => m.data >= de);
        if (ate) l = l.filter((m) => m.data <= ate);
        if (cliente_id) l = l.filter((m) => m.cliente_id === cliente_id);
        return ok(l.sort((a, b) => b.data.localeCompare(a.data)));
      },
      registrarManutencao(m) {
        if (!m.cliente_id && !m.projeto_id) return erro('Escolha o cliente ou o site.');
        if (m.cobrar && !(Number(m.valor) > 0)) return erro('Para cobrar, informe um valor maior que zero.');
        const r = upsert('manutencoes', { titulo: m.titulo, descricao: m.descricao, cliente_id: m.cliente_id, projeto_id: m.projeto_id,
                                          data: m.data || hoje(), horas: m.horas, valor: Number(m.valor) || 0, feito_por: eu.user_id });
        if (m.cobrar) {
          const k = { id: uid(), cliente_id: r.cliente_id, projeto_id: r.projeto_id, tipo: 'avulsa', descricao: `Manutenção: ${r.titulo}`,
                      valor: r.valor, vencimento: m.vencimento || hoje(), status: 'pendente' };
          db.cobrancas.push(k); r.cobranca_id = k.id;
        }
        return ok({ ok: true, id: r.id, cobranca_id: r.cobranca_id || null });
      },
      salvarManutencao(m) {
        const { clientes, projetos, cobrancas, cobrar, vencimento, ...d } = m;
        return ok(upsert('manutencoes', d));
      },
      apagarManutencao(id) { db.manutencoes = db.manutencoes.filter((m) => m.id !== id); return ok(null); },

      listarCustos({ de, ate } = {}) {
        let l = db.custos.map((c) => ({ ...c, clientes: c.cliente_id ? { nome: cliente(c.cliente_id)?.nome } : null }));
        if (de) l = l.filter((c) => c.data >= de);
        if (ate) l = l.filter((c) => c.data <= ate);
        return ok(l.sort((a, b) => a.data.localeCompare(b.data)));
      },
      salvarCusto(c) { const { clientes, ...d } = c; return ok(upsert('custos', { ...d, valor: Number(d.valor) })); },
      apagarCusto(id) { db.custos = db.custos.filter((c) => c.id !== id); return ok(null); },
      listarCustosRecorrentes() {
        return ok(db.custos_recorrentes.map((c) => ({ ...c, clientes: c.cliente_id ? { nome: cliente(c.cliente_id)?.nome } : null })));
      },
      salvarCustoRecorrente(c) {
        const { clientes, ...d } = c;
        const nova = !d.id;
        const r = upsert('custos_recorrentes', { ativo: true, intervalo_meses: 1, dia_vencimento: 1, inicio: hoje(), ...d, valor: Number(d.valor) });
        if (nova && r.ativo) db.custos.push({ id: uid(), descricao: `${r.descricao} ${mes.slice(5)}/${mes.slice(0, 4)}`, categoria: r.categoria, valor: r.valor,
                                             data: dia(Math.min(r.dia_vencimento, 28)), cliente_id: r.cliente_id, custo_recorrente_id: r.id });
        return ok(r);
      }
    };
  }

  const api = DEMO ? demo() : real();
  api.hoje = hoje;
  return api;
})();
