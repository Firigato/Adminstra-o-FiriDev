// =====================================================================
// Camada de dados do painel. A tela só chama estas funções.
// Toda função devolve { data, error } e nunca lança erro.
// Sem CONFIG preenchido, usa dados de exemplo em memória (modo prévia).
// =====================================================================
const API = (() => {
  const DEMO = !CONFIG.SUPABASE_URL || CONFIG.SUPABASE_URL.startsWith('COLE')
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
    const sb = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_PUBLISHABLE_KEY);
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
      reabrirCobranca(id) { return wrap(sb.rpc('reabrir_cobranca', { p_cobranca_id: id })); },
      cancelarCobranca(id) { return wrap(sb.rpc('cancelar_cobranca', { p_cobranca_id: id })); },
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
      revelarSenha(id) { return wrap(sb.rpc('revelar_senha_acesso', { p_acesso_id: id })); }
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
        { id: 'k3', cliente_id: 'c3', tipo: 'avulsa', descricao: 'Criação do site', valor: 800, vencimento: dia(1), status: 'pendente' }
      ],
      acessos: [
        { id: 'x1', cliente_id: 'c1', projeto_id: 'p1', categoria: 'hospedagem', titulo: 'Netlify', url: 'https://app.netlify.com', usuario: 'contato@paobom.com', tem_senha: true },
        { id: 'x2', cliente_id: 'c1', projeto_id: 'p1', categoria: 'supabase', titulo: 'Supabase Pão Bom', url: 'https://supabase.com/dashboard', usuario: 'firidev', tem_senha: true },
        { id: 'x3', cliente_id: null, projeto_id: null, categoria: 'git', titulo: 'GitHub FiriDev', url: 'https://github.com', usuario: 'Firigato', tem_senha: false }
      ]
    };
    const senhas = { x1: 'senha-exemplo-123', x2: 'outra-senha-456' };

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
        if (nova && r.ativa) {
          const venc = dia(Math.min(r.dia_vencimento, 28));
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
      revelarSenha(id) { return senhas[id] ? ok(senhas[id]) : erro('Este acesso não tem senha salva.'); }
    };
  }

  const api = DEMO ? demo() : real();
  api.hoje = hoje;
  return api;
})();
