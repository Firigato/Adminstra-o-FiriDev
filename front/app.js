// =====================================================================
// Painel FiriDev: telas. Dados só pelo API (api.js).
// =====================================================================
(() => {
  // ---------------------------------------------------------------
  // utilitários
  // ---------------------------------------------------------------
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const data = (d) => (d ? d.slice(0, 10).split('-').reverse().join('/') : '');
  const hoje = () => API.hoje();
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const nomeMes = (ym) => `${MESES[Number(ym.slice(5, 7)) - 1]} de ${ym.slice(0, 4)}`;
  const somaMes = (ym, n) => { const d = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
  const fimMes = (ym) => { const d = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0); return `${ym}-${String(d.getDate()).padStart(2, '0')}`; };
  const linkSeguro = (u) => { if (!u) return ''; const s = /^https?:\/\//i.test(u) ? u : `https://${u}`; return /^https?:\/\/[^\s"'<>]+$/i.test(s) ? s : ''; };
  const zap = (num, texto) => {
    let n = String(num || '').replace(/\D/g, '');
    if (!n) return '';
    if (!(n.startsWith('55') && n.length >= 12)) n = `55${n}`;
    return `https://wa.me/${n}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`;
  };
  const doc = (d) => !d ? '' : d.length === 11 ? d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
                                : d.length === 14 ? d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5') : d;
  const fone = (t) => !t ? '' : t.replace(/^55(?=\d{10,11}$)/, '').replace(/^(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3');

  const ROTULOS = {
    status: { ativo: 'Ativo', pausado: 'Pausado', encerrado: 'Encerrado', em_desenvolvimento: 'Em desenvolvimento' },
    situacao: { pendente: 'Pendente', atrasado: 'Atrasado', pago: 'Pago', cancelado: 'Cancelado' },
    tipo_projeto: { site: 'Site', loja: 'Loja virtual', landing_page: 'Landing page', sistema: 'Sistema', outro: 'Outro' },
    intervalo: { 1: 'Mensal', 3: 'Trimestral', 6: 'Semestral', 12: 'Anual' },
    forma: { pix: 'Pix', cartao: 'Cartão', boleto: 'Boleto', dinheiro: 'Dinheiro', transferencia: 'Transferência', outro: 'Outro' },
    categoria: { hospedagem: 'Hospedagem', dominio: 'Domínio', banco_de_dados: 'Banco de dados', supabase: 'Supabase', git: 'Git / GitHub',
                 email: 'E-mail', painel_admin: 'Painel admin', gateway_pagamento: 'Pagamento', rede_social: 'Rede social', api: 'API', outro: 'Outro' }
  };
  const opcoes = (mapa) => Object.entries(mapa);
  const selo = (valor, mapa = ROTULOS.situacao) => `<span class="selo selo-${esc(valor)}">${esc(mapa[valor] || valor)}</span>`;

  function toast(msg, tipo) {
    const t = $('#toast');
    t.textContent = msg;
    t.className = `toast visivel ${tipo === 'erro' ? 'erro' : ''}`;
    clearTimeout(toast.t);
    toast.t = setTimeout(() => { t.className = 'toast'; }, 3200);
  }
  const carregando = () => '<div class="estado"><span class="carregando" aria-label="Carregando"></span></div>';
  const vazio = (msg, botao = '') => `<div class="estado"><p>${esc(msg)}</p>${botao}</div>`;
  const falha = (err) => `<div class="estado"><p>${esc(err.message)}</p><button class="btn btn-claro" data-acao="recarregar">Tentar de novo</button></div>`;

  async function copiar(texto) {
    try { await navigator.clipboard.writeText(texto); toast('Copiado.'); }
    catch { toast('Não consegui copiar. Selecione e copie manualmente.', 'erro'); }
  }

  // ---------------------------------------------------------------
  // formulários a partir de uma lista de campos
  // ---------------------------------------------------------------
  // { n: nome, l: rótulo, t: tipo, op: [[valor, rótulo]], req, cheio, h: título de seção }
  function campos(defs, v = {}) {
    return defs.map((c) => {
      if (c.h) return `<h3>${esc(c.h)}</h3>`;
      const val = v[c.n] ?? c.padrao ?? '';
      const attrs = `name="${c.n}" ${c.req ? 'required' : ''} ${c.attrs || ''}`;
      let input;
      if (c.t === 'select') {
        input = `<select ${attrs}>${c.op.map(([o, r]) => `<option value="${esc(o)}" ${String(o) === String(val) ? 'selected' : ''}>${esc(r)}</option>`).join('')}</select>`;
      } else if (c.t === 'textarea') {
        input = `<textarea ${attrs}>${esc(val)}</textarea>`;
      } else if (c.t === 'checkbox') {
        return `<label class="check ${c.cheio ? 'cheio' : ''}"><input type="checkbox" ${attrs} ${val === true || val === undefined && c.padrao ? 'checked' : ''}> ${esc(c.l)}</label>`;
      } else {
        input = `<input type="${c.t || 'text'}" ${attrs} value="${esc(val)}" ${c.t === 'number' ? 'step="any"' : ''} ${c.ph ? `placeholder="${esc(c.ph)}"` : ''}>`;
      }
      return `<label class="${c.cheio ? 'cheio' : ''}">${esc(c.l)}${c.req ? ' *' : ''}${input}</label>`;
    }).join('');
  }
  function lerForm(form, defs) {
    const o = {};
    for (const c of defs) {
      if (!c.n) continue;
      const el = form.elements[c.n];
      if (!el) continue;
      if (c.t === 'checkbox') o[c.n] = el.checked;
      else if (c.t === 'number') o[c.n] = el.value === '' ? null : Number(el.value);
      else o[c.n] = el.value.trim() === '' ? null : el.value.trim();
    }
    return o;
  }

  // ---------------------------------------------------------------
  // janela (modal) e confirmação
  // ---------------------------------------------------------------
  const janela = $('#janela');
  function abrirJanela(titulo, html, aoEnviar) {
    $('#janela-titulo').textContent = titulo;
    $('#janela-corpo').innerHTML = html;
    const form = $('#janela-corpo form');
    if (form && aoEnviar) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!form.reportValidity()) return;
        const botoes = form.querySelectorAll('button');
        botoes.forEach((b) => { b.disabled = true; });
        const erroEl = form.querySelector('.erro');
        if (erroEl) erroEl.textContent = '';
        try {
          const fechar = await aoEnviar(form);
          if (fechar !== false) janela.close();
        } finally {
          botoes.forEach((b) => { b.disabled = false; });
        }
      });
    }
    if (!janela.open) janela.showModal();
    const primeiro = $('#janela-corpo input:not([type=hidden]), #janela-corpo select, #janela-corpo textarea');
    if (primeiro) primeiro.focus();
  }
  function formHtml(corpo, textoBotao = 'Salvar') {
    return `<form novalidate><div class="form-grade">${corpo}</div><p class="erro" role="alert"></p>
      <div class="form-acoes"><button type="button" class="btn btn-claro" data-acao="fechar-janela">Cancelar</button>
      <button type="submit" class="btn btn-escuro">${esc(textoBotao)}</button></div></form>`;
  }
  const mostrarErro = (form, err) => { form.querySelector('.erro').textContent = err.message; return false; };

  function confirmar(titulo, msg, textoBotao = 'Confirmar', perigo = true) {
    return new Promise((resolve) => {
      let resposta = false;
      abrirJanela(titulo, `<form><p>${esc(msg)}</p><div class="form-acoes">
        <button type="button" class="btn btn-claro" data-acao="fechar-janela">Voltar</button>
        <button type="submit" class="btn ${perigo ? 'btn-perigo' : 'btn-escuro'}">${esc(textoBotao)}</button></div></form>`,
      async () => { resposta = true; });
      janela.addEventListener('close', () => resolve(resposta), { once: true });
    });
  }

  // ---------------------------------------------------------------
  // definições de campos
  // ---------------------------------------------------------------
  const CAMPOS_CLIENTE = [
    { h: 'Identificação' },
    { n: 'nome', l: 'Nome', req: true, cheio: true },
    { n: 'tipo_pessoa', l: 'Tipo', t: 'select', op: [['PF', 'Pessoa física'], ['PJ', 'Empresa']] },
    { n: 'documento', l: 'CPF / CNPJ', ph: 'Só números ou com pontos' },
    { n: 'razao_social', l: 'Razão social' },
    { n: 'nome_contato', l: 'Pessoa de contato' },
    { n: 'status', l: 'Status', t: 'select', op: opcoes({ ativo: 'Ativo', pausado: 'Pausado', encerrado: 'Encerrado' }) },
    { n: 'cliente_desde', l: 'Cliente desde', t: 'date' },
    { h: 'Contato' },
    { n: 'whatsapp', l: 'WhatsApp', t: 'tel', ph: '(11) 99999-8888' },
    { n: 'telefone', l: 'Telefone', t: 'tel' },
    { n: 'email', l: 'E-mail', t: 'email' },
    { n: 'instagram', l: 'Instagram', ph: '@perfil' },
    { h: 'Endereço' },
    { n: 'cep', l: 'CEP' },
    { n: 'logradouro', l: 'Rua' },
    { n: 'numero', l: 'Número' },
    { n: 'complemento', l: 'Complemento' },
    { n: 'bairro', l: 'Bairro' },
    { n: 'cidade', l: 'Cidade' },
    { n: 'uf', l: 'UF', attrs: 'maxlength="2"' },
    { h: 'Outros' },
    { n: 'data_nascimento', l: 'Aniversário', t: 'date' },
    { n: 'origem', l: 'Como chegou', ph: 'Indicação, Instagram...' },
    { n: 'observacoes', l: 'Observações', t: 'textarea', cheio: true }
  ];
  const CAMPOS_PROJETO = [
    { n: 'nome', l: 'Nome do site', req: true, cheio: true },
    { n: 'tipo', l: 'Tipo', t: 'select', op: opcoes(ROTULOS.tipo_projeto) },
    { n: 'status', l: 'Status', t: 'select', op: opcoes({ ativo: 'Ativo', em_desenvolvimento: 'Em desenvolvimento', pausado: 'Pausado', encerrado: 'Encerrado' }) },
    { n: 'url', l: 'Endereço (URL)', t: 'url', ph: 'https://' , cheio: true },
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
    { n: 'valor_desenvolvimento', l: 'Valor do desenvolvimento (R$)', t: 'number', attrs: 'min="0"' },
    { n: 'observacoes', l: 'Observações', t: 'textarea', cheio: true }
  ];
  const camposAssinatura = (projetos) => [
    { n: 'descricao', l: 'Descrição', padrao: 'Mensalidade', req: true },
    { n: 'valor', l: 'Valor (R$)', t: 'number', req: true, attrs: 'min="0.01"' },
    { n: 'intervalo_meses', l: 'Cobrança', t: 'select', op: opcoes(ROTULOS.intervalo) },
    { n: 'dia_vencimento', l: 'Dia do vencimento', t: 'number', req: true, attrs: 'min="1" max="31"' },
    { n: 'projeto_id', l: 'Site', t: 'select', op: [['', 'Nenhum'], ...projetos.map((p) => [p.id, p.nome])] },
    { n: 'inicio', l: 'Começa em', t: 'date', padrao: hoje() },
    { n: 'fim', l: 'Termina em (opcional)', t: 'date' },
    { n: 'ativa', l: 'Ativa (gera cobrança todo período)', t: 'checkbox', padrao: true, cheio: true },
    { n: 'observacoes', l: 'Observações', t: 'textarea', cheio: true }
  ];
  const camposCobranca = (clientes) => [
    ...(clientes ? [{ n: 'cliente_id', l: 'Cliente', t: 'select', req: true, cheio: true, op: [['', 'Escolha...'], ...clientes.map((c) => [c.id, c.nome])] }] : []),
    { n: 'descricao', l: 'Descrição', req: true, cheio: true, ph: 'Criação do site, ajuste extra...' },
    { n: 'valor', l: 'Valor (R$)', t: 'number', req: true, attrs: 'min="0.01"' },
    { n: 'vencimento', l: 'Vencimento', t: 'date', req: true, padrao: hoje() },
    { n: 'observacoes', l: 'Observações', t: 'textarea', cheio: true }
  ];
  const camposPagamento = (k) => [
    { n: 'pago_em', l: 'Pago em', t: 'date', req: true, padrao: hoje() },
    { n: 'valor_pago', l: 'Valor recebido (R$)', t: 'number', req: true, padrao: k.valor, attrs: 'min="0.01"' },
    { n: 'forma', l: 'Forma de pagamento', t: 'select', op: opcoes(ROTULOS.forma), padrao: 'pix', cheio: true }
  ];
  const camposAcesso = (clientes, editando) => [
    { n: 'titulo', l: 'Nome do acesso', req: true, ph: 'Netlify, Registro.br, Supabase...' },
    { n: 'categoria', l: 'Categoria', t: 'select', op: opcoes(ROTULOS.categoria) },
    { n: 'cliente_id', l: 'Cliente', t: 'select', op: [['', 'FiriDev (interno)'], ...clientes.map((c) => [c.id, c.nome])] },
    { n: 'projeto_id', l: 'Site', t: 'select', op: [['', 'Nenhum'], ...clientes.flatMap((c) => (c.projetos || []).map((p) => [p.id, `${c.nome} · ${p.nome}`]))] },
    { n: 'url', l: 'Link de login', t: 'url', ph: 'https://', cheio: true },
    { n: 'usuario', l: 'Usuário / e-mail', attrs: 'autocomplete="off"' },
    { n: 'senha', l: editando ? 'Nova senha (vazio = manter)' : 'Senha', t: 'password', attrs: 'autocomplete="new-password"' },
    ...(editando ? [{ n: 'apagar_senha', l: 'Apagar a senha salva', t: 'checkbox', cheio: true }] : []),
    { n: 'observacoes', l: 'Observações (não coloque senhas aqui)', t: 'textarea', cheio: true }
  ];

  // ---------------------------------------------------------------
  // estado e rotas
  // ---------------------------------------------------------------
  const estado = { socio: null, mesMan: hoje().slice(0, 7), clienteMan: '', mesCus: hoje().slice(0, 7), diaCal: null, filtroCob: 'todas', mesCob: hoje().slice(0, 7), buscaCli: '', statusCli: 'ativo', buscaAc: '', clienteAc: '' };
  const conteudo = $('#conteudo');
  const titulo = (t, acoes = '') => { $('#titulo').textContent = t; $('#topo-acoes').innerHTML = acoes; document.title = `${t} · Painel FiriDev`; };

  function rota() {
    const [nome = 'dashboard', id] = location.hash.replace(/^#\/?/, '').split('/');
    return { nome: nome || 'dashboard', id };
  }
  async function render() {
    if (!estado.socio) return;
    const r = rota();
    document.querySelectorAll('.menu a').forEach((a) => a.classList.toggle('ativo', a.dataset.rota === r.nome));
    $('#app').classList.remove('menu-aberto');
    conteudo.innerHTML = carregando();
    const telas = { dashboard: telaDashboard, clientes: r.id ? () => telaCliente(r.id) : telaClientes, cobrancas: telaCobrancas, acessos: telaAcessos, manutencoes: telaManutencoes, custos: telaCustos };
    await (telas[r.nome] || (() => telaEmBreve(r.nome)))();
  }

  // ---------------------------------------------------------------
  // tela: em breve (etapa 3)
  // ---------------------------------------------------------------
  function telaEmBreve() {
    titulo('Página não encontrada');
    conteudo.innerHTML = `<div class="cartao">${vazio('Página não encontrada.', '<a class="btn btn-escuro" href="#/dashboard">Ir para o Dashboard</a>')}</div>`;
  }

  // ---------------------------------------------------------------
  // tela: clientes
  // ---------------------------------------------------------------
  async function telaClientes() {
    titulo('Clientes', '<button class="btn btn-escuro" data-acao="novo-cliente">+ Novo cliente</button>');
    const filtros = [['ativo', 'Ativos'], ['pausado', 'Pausados'], ['encerrado', 'Encerrados'], ['', 'Todos']];
    conteudo.innerHTML = `
      <div class="filtros">
        <div class="busca"><input type="search" id="busca-cli" placeholder="Buscar nome, e-mail ou WhatsApp" aria-label="Buscar cliente" value="${esc(estado.buscaCli)}"></div>
        ${filtros.map(([v, r]) => `<button class="pilula ${estado.statusCli === v ? 'ativa' : ''}" data-acao="filtro-cli" data-v="${v}">${r}</button>`).join('')}
      </div>
      <div class="cartao" id="lista-cli">${carregando()}</div>`;
    const busca = $('#busca-cli');
    busca.addEventListener('input', () => { clearTimeout(busca.t); busca.t = setTimeout(() => { estado.buscaCli = busca.value; carregarClientes(); }, 250); });
    await carregarClientes();
  }
  async function carregarClientes() {
    const alvo = $('#lista-cli');
    if (!alvo) return;
    const { data: lista, error } = await API.listarClientes({ busca: estado.buscaCli, status: estado.statusCli });
    if (error) { alvo.innerHTML = falha(error); return; }
    if (!lista.length) {
      alvo.innerHTML = vazio(estado.buscaCli ? 'Nenhum cliente encontrado.' : 'Nenhum cliente aqui ainda.',
        '<button class="btn btn-escuro" data-acao="novo-cliente">+ Cadastrar cliente</button>');
      return;
    }
    alvo.innerHTML = `<div class="tabela-wrap"><table class="resp">
      <thead><tr><th>Cliente</th><th>Contato</th><th>Sites</th><th>Status</th></tr></thead>
      <tbody>${lista.map((c) => `
        <tr class="clicavel" data-acao="abrir-cliente" data-id="${esc(c.id)}" tabindex="0">
          <td><div class="forte">${esc(c.nome)}</div><div class="sub">${esc(c.razao_social || doc(c.documento))}</div></td>
          <td>${c.whatsapp ? esc(fone(c.whatsapp)) : ''}<div class="sub">${esc(c.email)}</div></td>
          <td data-r="full" class="sub">${(c.projetos || []).map((p) => esc(p.dominio || p.nome)).join(', ') || '—'}</td>
          <td>${selo(c.status, ROTULOS.status)}</td>
        </tr>`).join('')}</tbody></table></div>`;
  }

  // ---------------------------------------------------------------
  // tela: ficha do cliente
  // ---------------------------------------------------------------
  async function telaCliente(id) {
    titulo('Cliente');
    const [cli, cobs, acs, mans] = await Promise.all([API.obterCliente(id), API.listarCobrancas({ cliente_id: id }),
      API.listarAcessos({ cliente_id: id }), API.listarManutencoes({ cliente_id: id }), socios()]);
    if (cli.error) { conteudo.innerHTML = `<div class="cartao">${falha(cli.error)}</div>`; return; }
    const c = cli.data;
    estado.cliente = c;
    titulo(c.nome, `
      ${c.whatsapp ? `<a class="btn btn-verde" href="${esc(zap(c.whatsapp))}" target="_blank" rel="noopener">WhatsApp</a>` : ''}
      <button class="btn btn-claro" data-acao="editar-cliente">Editar</button>
      <button class="btn btn-claro" data-acao="apagar-cliente">Apagar</button>`);

    const end = [c.logradouro && `${c.logradouro}${c.numero ? `, ${c.numero}` : ''}`, c.complemento, c.bairro,
                 c.cidade && `${c.cidade}${c.uf ? `/${c.uf}` : ''}`, c.cep].filter(Boolean).join(' · ');
    const info = [
      ['Status', selo(c.status, ROTULOS.status)], ['Tipo', esc(c.tipo_pessoa === 'PJ' ? 'Empresa' : 'Pessoa física')],
      ['CPF / CNPJ', esc(doc(c.documento))], ['Razão social', esc(c.razao_social)], ['Contato', esc(c.nome_contato)],
      ['WhatsApp', esc(fone(c.whatsapp))], ['Telefone', esc(fone(c.telefone))], ['E-mail', esc(c.email)],
      ['Instagram', c.instagram ? `@${esc(c.instagram)}` : ''], ['Endereço', esc(end)], ['Aniversário', esc(data(c.data_nascimento))],
      ['Como chegou', esc(c.origem)], ['Cliente desde', esc(data(c.cliente_desde))], ['Observações', esc(c.observacoes)]
    ].filter(([, v]) => v);

    const cobrancas = cobs.data || [];
    const emAberto = cobrancas.filter((k) => k.situacao === 'pendente' || k.situacao === 'atrasado').reduce((s, k) => s + Number(k.valor), 0);
    const pago = cobrancas.filter((k) => k.situacao === 'pago').reduce((s, k) => s + Number(k.valor_pago), 0);
    const mensal = (c.assinaturas || []).filter((a) => a.ativa).reduce((s, a) => s + Number(a.valor) / a.intervalo_meses, 0);

    conteudo.innerHTML = `
      <a class="voltar" href="#/clientes">← Clientes</a>
      <div class="kpis">
        <div class="kpi escuro"><span>Mensalidade</span><strong>${brl(mensal)}</strong></div>
        <div class="kpi"><span>Em aberto</span><strong>${brl(emAberto)}</strong></div>
        <div class="kpi"><span>Já pagou (total)</span><strong>${brl(pago)}</strong></div>
        <div class="kpi"><span>Sites</span><strong>${(c.projetos || []).length}</strong></div>
      </div>
      <div class="cartao"><div class="cartao-cab"><h2>Dados</h2></div>
        <dl class="dados">${info.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></div>
      <div class="grade-2">
        <div class="cartao"><div class="cartao-cab"><h2>Sites</h2><button class="btn btn-claro btn-p" data-acao="novo-projeto">+ Site</button></div>
          ${listaProjetos(c.projetos || [])}</div>
        <div class="cartao"><div class="cartao-cab"><h2>Mensalidades</h2><button class="btn btn-claro btn-p" data-acao="nova-assinatura">+ Mensalidade</button></div>
          ${listaAssinaturas(c.assinaturas || [], c.projetos || [])}</div>
      </div>
      <div class="cartao"><div class="cartao-cab"><h2>Cobranças</h2><button class="btn btn-claro btn-p" data-acao="nova-cobranca" data-cliente="${esc(c.id)}">+ Cobrança avulsa</button></div>
        ${cobs.error ? falha(cobs.error) : tabelaCobrancas(cobrancas.slice().reverse(), false)}</div>
      <div class="cartao"><div class="cartao-cab"><h2>Acessos</h2><button class="btn btn-claro btn-p" data-acao="novo-acesso" data-cliente="${esc(c.id)}">+ Acesso</button></div>
        ${acs.error ? falha(acs.error) : gradeAcessos(acs.data, false)}</div>
      <div class="cartao"><div class="cartao-cab"><h2>Manutenções</h2><button class="btn btn-claro btn-p" data-acao="nova-manutencao" data-cliente="${esc(c.id)}">+ Manutenção</button></div>
        ${mans.error ? falha(mans.error) : tabelaManutencoes(mans.data, false)}</div>`;
    estado.manutencoes = mans.data || [];
    estado.cobrancas = cobrancas;
    estado.acessos = acs.data || [];
  }
  function listaProjetos(ps) {
    if (!ps.length) return vazio('Nenhum site cadastrado.');
    return `<div class="lista">${ps.map((p) => {
      const url = linkSeguro(p.url);
      return `<div class="item"><div class="item-info">
        <div class="forte">${esc(p.nome)} ${selo(p.status, ROTULOS.status)}</div>
        ${url ? `<a href="${esc(url)}" target="_blank" rel="noopener" class="sub">${esc(p.url)}</a>` : ''}
        <div class="sub">${[p.hospedagem && `Hospedagem: ${p.hospedagem}`, p.banco_dados && `Banco: ${p.banco_dados}`,
          p.dominio_vencimento && `Domínio vence ${data(p.dominio_vencimento)}`].filter(Boolean).map(esc).join(' · ')}</div>
      </div><button class="btn btn-claro btn-p" data-acao="editar-projeto" data-id="${esc(p.id)}">Editar</button></div>`;
    }).join('')}</div>`;
  }
  function listaAssinaturas(as, ps) {
    if (!as.length) return vazio('Nenhuma mensalidade.');
    return `<div class="lista">${as.map((a) => {
      const p = ps.find((x) => x.id === a.projeto_id);
      return `<div class="item"><div class="item-info">
        <div class="forte">${esc(a.descricao)} · ${brl(a.valor)} ${a.ativa ? '' : selo('encerrado', { encerrado: 'Parada' })}</div>
        <div class="sub">${esc(ROTULOS.intervalo[a.intervalo_meses])}, vence dia ${esc(a.dia_vencimento)}${p ? ` · ${esc(p.nome)}` : ''}${a.fim ? ` · até ${esc(data(a.fim))}` : ''}</div>
      </div><button class="btn btn-claro btn-p" data-acao="editar-assinatura" data-id="${esc(a.id)}">Editar</button></div>`;
    }).join('')}</div>`;
  }

  function formCliente(c = {}) {
    abrirJanela(c.id ? 'Editar cliente' : 'Novo cliente', formHtml(campos(CAMPOS_CLIENTE, c)), async (form) => {
      const dados = lerForm(form, CAMPOS_CLIENTE);
      if (dados.uf) dados.uf = dados.uf.toUpperCase();
      const { data: salvo, error } = await API.salvarCliente({ ...dados, id: c.id });
      if (error) return mostrarErro(form, error);
      toast('Cliente salvo.');
      if (c.id) render(); else location.hash = `#/clientes/${salvo.id}`;
    });
  }
  function formProjeto(p = {}) {
    const cli = estado.cliente;
    abrirJanela(p.id ? 'Editar site' : 'Novo site', formHtml(campos(CAMPOS_PROJETO, p)
      + (p.id ? '<div class="cheio"><button type="button" class="link" data-acao="apagar-projeto">Apagar este site</button></div>' : '')), async (form) => {
      const { error } = await API.salvarProjeto({ ...lerForm(form, CAMPOS_PROJETO), id: p.id, cliente_id: cli.id });
      if (error) return mostrarErro(form, error);
      toast('Site salvo.'); render();
    });
    estado.projetoEditando = p;
  }
  function formAssinatura(a = {}) {
    const cli = estado.cliente;
    const defs = camposAssinatura(cli.projetos || []);
    abrirJanela(a.id ? 'Editar mensalidade' : 'Nova mensalidade',
      formHtml(campos(defs, a) + `<p class="sub cheio">${a.id
        ? 'Mudar valor ou dia refaz as cobranças pendentes deste mês em diante. As pagas não mudam.'
        : 'A cobrança deste mês e a do próximo são criadas na hora.'}</p>`), async (form) => {
      const { error } = await API.salvarAssinatura({ ...lerForm(form, defs), id: a.id, cliente_id: cli.id });
      if (error) return mostrarErro(form, error);
      toast('Mensalidade salva.'); render();
    });
  }

  // ---------------------------------------------------------------
  // tela: cobranças
  // ---------------------------------------------------------------
  async function telaCobrancas() {
    titulo('Cobranças', '<button class="btn btn-escuro" data-acao="nova-cobranca">+ Cobrança avulsa</button>');
    const filtros = [['todas', 'Todas'], ['pendente', 'A vencer'], ['atrasado', 'Atrasadas'], ['pago', 'Pagas'], ['cancelado', 'Canceladas']];
    const f = estado.filtroCob;
    const ym = estado.mesCob;
    conteudo.innerHTML = `
      <div class="filtros">
        ${filtros.map(([v, r]) => `<button class="pilula ${f === v ? 'ativa' : ''}" data-acao="filtro-cob" data-v="${v}">${r}</button>`).join('')}
        <span style="flex:1"></span>
        ${f === 'atrasado' ? '<span class="sub">Todas as atrasadas, de qualquer mês</span>' : `
        <button class="btn-icone" data-acao="mes-cob" data-n="-1" aria-label="Mês anterior">‹</button>
        <strong style="min-width:150px;text-align:center">${esc(nomeMes(ym))}</strong>
        <button class="btn-icone" data-acao="mes-cob" data-n="1" aria-label="Próximo mês">›</button>`}
      </div>
      <div id="kpis-cob" class="kpis"></div>
      <div class="cartao" id="lista-cob">${carregando()}</div>`;

    const [doMes, atrasadas] = await Promise.all([
      API.listarCobrancas({ de: `${ym}-01`, ate: fimMes(ym) }),
      API.listarCobrancas({ situacao: 'atrasado' })
    ]);
    const err = doMes.error || atrasadas.error;
    if (err) { $('#lista-cob').innerHTML = falha(err); return; }
    const m = doMes.data;
    const soma = (l, campo = 'valor') => l.reduce((s, k) => s + Number(k[campo] || 0), 0);
    const pagas = m.filter((k) => k.situacao === 'pago');
    const abertas = m.filter((k) => k.situacao === 'pendente');
    $('#kpis-cob').innerHTML = `
      <div class="kpi escuro"><span>Recebido (vencimento no mês)</span><strong>${brl(soma(pagas, 'valor_pago'))}</strong></div>
      <div class="kpi"><span>A vencer no mês</span><strong>${brl(soma(abertas))}</strong></div>
      <div class="kpi alerta"><span>Atrasado (total)</span><strong>${brl(soma(atrasadas.data))}</strong></div>
      <div class="kpi"><span>Cobranças no mês</span><strong>${m.filter((k) => k.situacao !== 'cancelado').length}</strong></div>`;

    const lista = f === 'atrasado' ? atrasadas.data : f === 'todas' ? m : m.filter((k) => k.situacao === f);
    estado.cobrancas = lista;
    $('#lista-cob').innerHTML = lista.length ? tabelaCobrancas(lista, true)
      : vazio(f === 'atrasado' ? 'Nenhuma cobrança atrasada. 🎉' : 'Nenhuma cobrança aqui.');
  }

  function tabelaCobrancas(lista, comCliente) {
    if (!lista.length) return vazio('Nenhuma cobrança.');
    return `<div class="tabela-wrap"><table class="resp">
      <thead><tr>${comCliente ? '<th>Cliente</th>' : ''}<th>Descrição</th><th>Vencimento</th><th class="num">Valor</th><th>Situação</th><th class="num">Ações</th></tr></thead>
      <tbody>${lista.map((k) => `<tr>
        ${comCliente ? `<td><a href="#/clientes/${esc(k.cliente_id)}" class="forte">${esc(k.cliente_nome)}</a>${k.projeto_nome ? `<div class="sub">${esc(k.projeto_nome)}</div>` : ''}</td>` : ''}
        <td>${esc(k.descricao)}${k.situacao === 'pago' ? `<div class="sub">Pago em ${esc(data(k.pago_em))}${k.forma_pagamento ? ` · ${esc(ROTULOS.forma[k.forma_pagamento])}` : ''}</div>` : ''}</td>
        <td>${esc(data(k.vencimento))}${k.dias_atraso ? `<div class="sub" style="color:var(--vermelho)">${k.dias_atraso} dia(s) de atraso</div>` : ''}</td>
        <td class="num forte">${brl(k.situacao === 'pago' ? k.valor_pago : k.valor)}</td>
        <td>${selo(k.situacao)}</td>
        <td data-r="full"><div class="acoes">${acoesCobranca(k)}</div></td>
      </tr>`).join('')}</tbody></table></div>`;
  }
  function acoesCobranca(k) {
    const id = esc(k.id);
    if (k.situacao === 'pendente' || k.situacao === 'atrasado') {
      const tel = k.cliente_whatsapp || estado.cliente?.whatsapp;
      const msg = `Olá, ${k.cliente_nome || estado.cliente?.nome || ''}! Passando para lembrar da ${k.descricao} no valor de ${brl(k.valor)}, com vencimento em ${data(k.vencimento)}. Qualquer dúvida, estou à disposição. FiriDev`;
      return `<button class="btn btn-verde btn-p" data-acao="pagar" data-id="${id}">Marcar pago</button>
        ${tel ? `<a class="btn btn-claro btn-p" href="${esc(zap(tel, msg))}" target="_blank" rel="noopener">Cobrar</a>` : ''}
        <button class="btn btn-claro btn-p" data-acao="cancelar-cob" data-id="${id}">Cancelar</button>`;
    }
    return `<button class="btn btn-claro btn-p" data-acao="reabrir-cob" data-id="${id}">${k.situacao === 'pago' ? 'Desfazer pagamento' : 'Reabrir'}</button>`;
  }

  async function formCobranca(clienteFixo) {
    let clientes = null;
    if (!clienteFixo) {
      const r = await API.listarClientes({});
      if (r.error) { toast(r.error.message, 'erro'); return; }
      clientes = r.data;
      if (!clientes.length) { toast('Cadastre um cliente antes.', 'erro'); return; }
    }
    const defs = camposCobranca(clientes);
    abrirJanela('Nova cobrança avulsa', formHtml(campos(defs)), async (form) => {
      const dados = lerForm(form, defs);
      const { error } = await API.salvarCobranca({ ...dados, cliente_id: clienteFixo || dados.cliente_id });
      if (error) return mostrarErro(form, error);
      toast('Cobrança criada.'); render();
    });
  }
  function formPagamento(k) {
    const defs = camposPagamento(k);
    abrirJanela('Registrar pagamento', `<p class="sub">${esc(k.cliente_nome || '')} · ${esc(k.descricao)} · ${brl(k.valor)}</p>`
      + formHtml(campos(defs), 'Confirmar pagamento'), async (form) => {
      const { error } = await API.marcarPago(k.id, lerForm(form, defs));
      if (error) return mostrarErro(form, error);
      toast('Pagamento registrado.'); render();
    });
  }

  // ---------------------------------------------------------------
  // tela: acessos
  // ---------------------------------------------------------------
  async function telaAcessos() {
    titulo('Acessos', '<button class="btn btn-escuro" data-acao="novo-acesso">+ Novo acesso</button>');
    const { data: clientes, error } = await API.listarClientes({});
    if (error) { conteudo.innerHTML = `<div class="cartao">${falha(error)}</div>`; return; }
    estado.listaClientes = clientes;
    conteudo.innerHTML = `
      <div class="filtros">
        <div class="busca"><input type="search" id="busca-ac" placeholder="Buscar acesso, usuário ou link" aria-label="Buscar acesso" value="${esc(estado.buscaAc)}"></div>
        <select id="cliente-ac" aria-label="Filtrar por cliente" style="max-width:260px;border-radius:999px">
          <option value="">Todos os clientes</option>
          ${clientes.map((c) => `<option value="${esc(c.id)}" ${estado.clienteAc === c.id ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}
        </select>
      </div>
      <p class="sub" style="margin:0">As senhas ficam criptografadas. Cada vez que alguém vê ou copia uma senha, fica registrado.</p>
      <div class="cartao" id="lista-ac">${carregando()}</div>`;
    const busca = $('#busca-ac');
    busca.addEventListener('input', () => { clearTimeout(busca.t); busca.t = setTimeout(() => { estado.buscaAc = busca.value; carregarAcessos(); }, 250); });
    $('#cliente-ac').addEventListener('change', (e) => { estado.clienteAc = e.target.value; carregarAcessos(); });
    await carregarAcessos();
  }
  async function carregarAcessos() {
    const alvo = $('#lista-ac');
    if (!alvo) return;
    const { data: lista, error } = await API.listarAcessos({ busca: estado.buscaAc, cliente_id: estado.clienteAc || undefined });
    if (error) { alvo.innerHTML = falha(error); return; }
    estado.acessos = lista;
    alvo.innerHTML = gradeAcessos(lista, true);
  }
  function gradeAcessos(lista, comCliente) {
    if (!lista || !lista.length) return vazio('Nenhum acesso salvo.');
    return `<div class="acessos">${lista.map((a) => {
      const url = linkSeguro(a.url);
      const dono = comCliente ? (a.clientes?.nome || 'FiriDev (interno)') + (a.projetos?.nome ? ` · ${a.projetos.nome}` : '') : (a.projetos?.nome || '');
      return `<article class="acesso">
        <div class="acesso-cab"><div>
          <div class="cat">${esc(ROTULOS.categoria[a.categoria] || a.categoria)}</div>
          <div class="forte">${esc(a.titulo)}</div>
          ${dono ? `<div class="sub">${esc(dono)}</div>` : ''}
        </div><button class="btn-icone" data-acao="editar-acesso" data-id="${esc(a.id)}" aria-label="Editar ${esc(a.titulo)}">✎</button></div>
        ${url ? `<a class="sub" href="${esc(url)}" target="_blank" rel="noopener">${esc(a.url)}</a>` : ''}
        ${a.usuario ? `<div class="campo-copia"><code>${esc(a.usuario)}</code>
          <button class="btn-icone" data-acao="copiar-usuario" data-id="${esc(a.id)}" aria-label="Copiar usuário">⧉</button></div>` : ''}
        ${a.tem_senha ? `<div class="campo-copia"><code id="senha-${esc(a.id)}">••••••••</code>
          <button class="btn-icone" data-acao="ver-senha" data-id="${esc(a.id)}" aria-label="Mostrar senha">👁</button>
          <button class="btn-icone" data-acao="copiar-senha" data-id="${esc(a.id)}" aria-label="Copiar senha">⧉</button></div>`
          : '<div class="sub">Sem senha salva</div>'}
        ${a.observacoes ? `<div class="sub">${esc(a.observacoes)}</div>` : ''}
      </article>`;
    }).join('')}</div>`;
  }
  async function formAcesso(a = {}, clienteFixo) {
    let clientes = estado.listaClientes;
    if (!clientes || clienteFixo) {
      const r = await API.listarClientes({});
      if (r.error) { toast(r.error.message, 'erro'); return; }
      clientes = estado.listaClientes = r.data;
    }
    const defs = camposAcesso(clientes, Boolean(a.id));
    const valores = { ...a, cliente_id: a.id ? a.cliente_id : clienteFixo || '' };
    abrirJanela(a.id ? 'Editar acesso' : 'Novo acesso', formHtml(campos(defs, valores)
      + (a.id ? '<div class="cheio"><button type="button" class="link" data-acao="apagar-acesso">Apagar este acesso</button></div>' : '')), async (form) => {
      const { senha, apagar_senha, ...dados } = lerForm(form, defs);
      const novaSenha = apagar_senha ? '' : (senha || undefined);
      const { error } = await API.salvarAcesso({ ...dados, id: a.id }, novaSenha);
      if (error) return mostrarErro(form, error);
      toast('Acesso salvo.'); render();
    });
    estado.acessoEditando = a;
  }
  async function senhaDe(id) {
    const { data: s, error } = await API.revelarSenha(id);
    if (error) { toast(error.message, 'erro'); return null; }
    return s;
  }

  // ---------------------------------------------------------------
  // comuns da etapa 3
  // ---------------------------------------------------------------
  ROTULOS.categoria_custo = { hospedagem: 'Hospedagem', dominio: 'Domínio', banco_de_dados: 'Banco de dados', ferramenta: 'Ferramenta',
                              imposto: 'Imposto', marketing: 'Marketing', equipamento: 'Equipamento', outro: 'Outro' };
  const brlCurto = (v) => (Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}k` : String(Math.round(v)));
  const MES_CURTO = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  function variacao(atual, anterior, invertido = false) {
    if (!anterior) return '';
    const p = ((atual - anterior) / Math.abs(anterior)) * 100;
    const bom = invertido ? p <= 0 : p >= 0;
    return `<small class="var ${bom ? 'var-bom' : 'var-ruim'}">${p >= 0 ? '↗' : '↘'} ${Math.abs(p).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% <span>vs mês passado</span></small>`;
  }
  function navMes(acao, ym) {
    return `<button class="btn-icone" data-acao="${acao}" data-n="-1" aria-label="Mês anterior">‹</button>
      <strong style="min-width:150px;text-align:center">${esc(nomeMes(ym))}</strong>
      <button class="btn-icone" data-acao="${acao}" data-n="1" aria-label="Próximo mês">›</button>`;
  }
  async function socios() {
    if (!estado.socios) { const r = await API.listarSocios(); estado.socios = r.data || []; }
    return estado.socios;
  }
  const nomeSocio = (id) => (estado.socios || []).find((s) => s.user_id === id)?.nome || '';
  async function clientesTodos() {
    const r = await API.listarClientes({});
    if (!r.error) estado.listaClientes = r.data;
    return r;
  }

  // Gráfico de barras agrupadas: receita x custos por mês (SVG, com tooltip).
  function graficoBarras(meses) {
    const estreito = window.innerWidth < 700;
    const W = estreito ? 360 : 640, H = estreito ? 220 : 280, esq = 40, dir = 8, topo = 14, base = 30;
    const max = Math.max(1, ...meses.flatMap((m) => [Number(m.receita), Number(m.custos)]));
    const passo = [1, 2, 2.5, 5, 10].map((f) => f * 10 ** Math.floor(Math.log10(max / 4))).find((s) => max / s <= 4) || max / 4;
    const teto = Math.ceil(max / passo) * passo;
    const y = (v) => topo + (H - topo - base) * (1 - v / teto);
    const larguraGrupo = (W - esq - dir) / meses.length;
    const bw = Math.min(26, larguraGrupo / 3.2);
    const barra = (x, v, cor) => {
      const yy = y(v), h = H - base - yy, r = Math.min(4, h, bw / 2);
      if (h <= 0) return '';
      return `<path fill="${cor}" d="M${x},${H - base} V${yy + r} Q${x},${yy} ${x + r},${yy} H${x + bw - r} Q${x + bw},${yy} ${x + bw},${yy + r} V${H - base} Z"/>`;
    };
    let grade = '';
    for (let v = 0; v <= teto + 1e-9; v += passo) {
      grade += `<line x1="${esq}" x2="${W - dir}" y1="${y(v)}" y2="${y(v)}" class="g-grade"/><text x="${esq - 8}" y="${y(v) + 4}" class="g-eixo" text-anchor="end">${brlCurto(v)}</text>`;
    }
    const atual = hoje().slice(0, 7);
    const grupos = meses.map((m, i) => {
      const cx = esq + larguraGrupo * i + larguraGrupo / 2;
      const ym = m.mes.slice(0, 7);
      const tip = `${MES_CURTO[Number(ym.slice(5, 7)) - 1]}/${ym.slice(0, 4)}|Receita ${brl(m.receita)}|Custos ${brl(m.custos)}|Lucro ${brl(m.lucro)}|Cada sócio ${brl(m.lucro_por_socio)}`;
      return `<g class="g-mes" data-tip="${esc(tip)}">
        <rect x="${cx - larguraGrupo / 2}" y="${topo}" width="${larguraGrupo}" height="${H - topo}" fill="transparent"/>
        ${barra(cx - bw - 1, Number(m.receita), 'var(--escuro)')}${barra(cx + 1, Number(m.custos), '#b4b4ba')}
        <text x="${cx}" y="${H - 8}" text-anchor="middle" class="g-eixo ${ym === atual ? 'g-atual' : ''}">${MES_CURTO[Number(ym.slice(5, 7)) - 1]}</text></g>`;
    }).join('');
    return `<div class="grafico" role="img" aria-label="Receita e custos dos últimos ${meses.length} meses">
      <div class="legenda"><span><i style="background:var(--escuro)"></i>Receita</span><span><i style="background:#b4b4ba"></i>Custos</span></div>
      <svg viewBox="0 0 ${W} ${H}" width="100%">${grade}${grupos}</svg><div class="g-tip" hidden></div></div>`;
  }
  document.addEventListener('mousemove', (e) => {
    const g = e.target.closest && e.target.closest('.g-mes');
    const tip = document.querySelector('.grafico .g-tip');
    if (!tip) return;
    if (!g) { tip.hidden = true; return; }
    const [t, ...linhas] = g.dataset.tip.split('|');
    tip.innerHTML = `<strong>${esc(t)}</strong>${linhas.map((l) => `<div>${esc(l)}</div>`).join('')}`;
    const caixa = tip.parentElement.getBoundingClientRect();
    tip.hidden = false;
    tip.style.left = `${Math.min(e.clientX - caixa.left + 12, caixa.width - tip.offsetWidth - 4)}px`;
    tip.style.top = `${Math.max(0, e.clientY - caixa.top - tip.offsetHeight - 10)}px`;
  });

  // ---------------------------------------------------------------
  // tela: dashboard
  // ---------------------------------------------------------------
  async function telaDashboard() {
    titulo('Dashboard', '<button class="btn btn-escuro" data-acao="nova-cobranca">+ Cobrança</button>');
    const ym = hoje().slice(0, 7);
    const [res, hist, doMes, atrasadas] = await Promise.all([
      API.painelResumo(), API.resumoMensal(`${somaMes(ym, -5)}-01`, fimMes(ym)),
      API.listarCobrancas({ de: `${ym}-01`, ate: fimMes(somaMes(ym, 1)) }), API.listarCobrancas({ situacao: 'atrasado' }), socios()
    ]);
    const err = res.error || hist.error || doMes.error || atrasadas.error;
    if (err) { conteudo.innerHTML = `<div class="cartao">${falha(err)}</div>`; return; }
    const r = res.data;
    const nomes = (estado.socios || []).map((s) => s.nome).join(' e ') || 'cada sócio';
    estado.calCobrancas = doMes.data.filter((k) => k.vencimento.startsWith(ym));
    const proximos = [...atrasadas.data, ...doMes.data.filter((k) => k.situacao === 'pendente')].slice(0, 8);
    estado.cobrancas = [...atrasadas.data, ...doMes.data];

    conteudo.innerHTML = `
      <div class="kpis">
        <div class="kpi escuro"><span>Lucro de ${esc(MESES[Number(ym.slice(5)) - 1])}</span><strong>${brl(r.lucro)}</strong>${variacao(r.lucro, r.lucro_mes_anterior)}</div>
        <div class="kpi"><span>Para cada sócio (÷ ${esc(r.numero_socios)})</span><strong>${brl(r.lucro_por_socio)}</strong><small class="sub">${esc(nomes)}</small></div>
        <div class="kpi"><span>Recebido no mês</span><strong>${brl(r.receita)}</strong>${variacao(r.receita, r.receita_mes_anterior)}</div>
        <div class="kpi ${r.atrasado_qtd ? 'alerta' : ''}"><span>Atrasado</span><strong>${brl(r.atrasado_total)}</strong><small class="sub">${r.atrasado_qtd} cobrança(s)</small></div>
      </div>
      <div class="grade-dash">
        <div class="cartao"><div class="cartao-cab"><h2>Receita x custos</h2><a class="btn-icone" href="#/custos" aria-label="Ver custos e lucro">↗</a></div>
          ${graficoBarras(hist.data)}</div>
        <div class="cartao" id="calendario">${calendario(ym)}</div>
      </div>
      <div class="kpis">
        <div class="kpi"><span>A receber no mês</span><strong>${brl(r.a_receber_mes)}</strong></div>
        <div class="kpi"><span>Custos do mês</span><strong>${brl(r.custos)}</strong>${variacao(r.custos, r.custos_mes_anterior, true)}</div>
        <div class="kpi"><span>Receita recorrente / mês</span><strong>${brl(r.receita_recorrente_mensal)}</strong></div>
        <div class="kpi"><span>Clientes ativos</span><strong>${esc(r.clientes_ativos)}</strong><small class="sub">${esc(r.clientes_novos_mes)} novo(s) este mês</small></div>
      </div>
      <div class="cartao"><div class="cartao-cab"><h2>Próximos pagamentos</h2><a class="btn btn-claro btn-p" href="#/cobrancas">Ver todas</a></div>
        ${proximos.length ? tabelaCobrancas(proximos, true) : vazio('Nada pendente. Tudo em dia.')}</div>`;
  }
  function calendario(ym) {
    const ano = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7));
    const primeiro = new Date(ano, m - 1, 1).getDay(); // 0 = domingo
    const dias = new Date(ano, m, 0).getDate();
    const porDia = {};
    for (const k of estado.calCobrancas || []) (porDia[Number(k.vencimento.slice(8, 10))] ||= []).push(k);
    const hj = hoje();
    let celulas = '';
    for (let i = 0; i < primeiro; i++) celulas += '<span></span>';
    for (let d = 1; d <= dias; d++) {
      const iso = `${ym}-${String(d).padStart(2, '0')}`;
      const ks = porDia[d] || [];
      const tipo = ks.some((k) => k.situacao === 'atrasado') ? 'atrasado' : ks.some((k) => k.situacao === 'pendente') ? 'pendente' : ks.length ? 'pago' : '';
      celulas += `<button class="dia ${iso === hj ? 'hoje' : ''} ${estado.diaCal === iso ? 'escolhido' : ''}" data-acao="dia-cal" data-dia="${iso}"
        aria-label="${d}${ks.length ? `, ${ks.length} vencimento(s)` : ''}">${d}${tipo ? `<i class="ponto ponto-${tipo}"></i>` : ''}</button>`;
    }
    const alvo = estado.diaCal;
    const lista = alvo ? (estado.calCobrancas || []).filter((k) => k.vencimento === alvo)
                       : (estado.calCobrancas || []).filter((k) => k.situacao !== 'cancelado' && k.situacao !== 'pago' && k.vencimento >= hj).slice(0, 4);
    return `<div class="cartao-cab"><h2>${esc(nomeMes(ym).replace(/^./, (c) => c.toUpperCase()))}</h2></div>
      <div class="cal">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((x) => `<span class="cal-sem">${x}</span>`).join('')}${celulas}</div>
      <div class="cal-leg"><span><i class="ponto ponto-pendente"></i>A vencer</span><span><i class="ponto ponto-atrasado"></i>Atrasado</span><span><i class="ponto ponto-pago"></i>Pago</span></div>
      <h3 class="cal-tit">${alvo ? `Vencimentos em ${esc(data(alvo))}` : 'Próximos vencimentos'}</h3>
      ${lista.length ? `<div class="lista">${lista.map((k) => `<div class="cal-item"><div><div class="forte">${esc(k.cliente_nome)}</div>
        <div class="sub">${esc(data(k.vencimento))} · ${esc(k.descricao)}</div></div><div class="num"><div class="forte">${brl(k.valor)}</div>${selo(k.situacao)}</div></div>`).join('')}</div>`
        : '<p class="sub">Nenhum vencimento.</p>'}`;
  }

  // ---------------------------------------------------------------
  // tela: manutenções
  // ---------------------------------------------------------------
  const camposManutencao = (clientes, nova) => [
    { n: 'cliente_id', l: 'Cliente', t: 'select', req: true, op: [['', 'Escolha...'], ...clientes.map((c) => [c.id, c.nome])] },
    { n: 'projeto_id', l: 'Site', t: 'select', op: [['', 'Nenhum'], ...clientes.flatMap((c) => (c.projetos || []).map((p) => [p.id, `${c.nome} · ${p.nome}`]))] },
    { n: 'titulo', l: 'O que foi feito', req: true, cheio: true, ph: 'Trocar banner, corrigir formulário...' },
    { n: 'descricao', l: 'Detalhes', t: 'textarea', cheio: true },
    { n: 'data', l: 'Data', t: 'date', req: true, padrao: hoje() },
    { n: 'horas', l: 'Horas gastas', t: 'number', attrs: 'min="0"' },
    { n: 'valor', l: 'Valor (R$)', t: 'number', padrao: 0, attrs: 'min="0"' },
    ...(nova ? [
      { n: 'vencimento', l: 'Vencimento da cobrança', t: 'date', padrao: new Date(Date.now() + 7 * 864e5).toLocaleDateString('sv-SE') },
      { n: 'cobrar', l: 'Criar cobrança avulsa com esse valor', t: 'checkbox', cheio: true }
    ] : [])
  ];
  async function telaManutencoes() {
    titulo('Manutenções', '<button class="btn btn-escuro" data-acao="nova-manutencao">+ Manutenção</button>');
    const [cr] = await Promise.all([clientesTodos(), socios()]);
    if (cr.error) { conteudo.innerHTML = `<div class="cartao">${falha(cr.error)}</div>`; return; }
    const ym = estado.mesMan;
    conteudo.innerHTML = `
      <div class="filtros">
        <select id="cliente-man" aria-label="Filtrar por cliente" style="max-width:260px;border-radius:999px">
          <option value="">Todos os clientes</option>
          ${cr.data.map((c) => `<option value="${esc(c.id)}" ${estado.clienteMan === c.id ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}
        </select>
        <span style="flex:1"></span>${navMes('mes-man', ym)}
      </div>
      <div class="kpis" id="kpis-man"></div>
      <div class="cartao" id="lista-man">${carregando()}</div>`;
    $('#cliente-man').addEventListener('change', (e) => { estado.clienteMan = e.target.value; render(); });
    const { data: lista, error } = await API.listarManutencoes({ de: `${ym}-01`, ate: fimMes(ym), cliente_id: estado.clienteMan || undefined });
    if (error) { $('#lista-man').innerHTML = falha(error); return; }
    estado.manutencoes = lista;
    const horas = lista.reduce((s, m) => s + Number(m.horas || 0), 0);
    const porSocio = (estado.socios || []).map((s) => `${s.nome}: ${lista.filter((m) => m.feito_por === s.user_id).length}`).join(' · ');
    $('#kpis-man').innerHTML = `
      <div class="kpi escuro"><span>Manutenções no mês</span><strong>${lista.length}</strong><small>${esc(porSocio)}</small></div>
      <div class="kpi"><span>Horas</span><strong>${horas.toLocaleString('pt-BR')}</strong></div>
      <div class="kpi"><span>Valor cobrado</span><strong>${brl(lista.reduce((s, m) => s + Number(m.valor || 0), 0))}</strong></div>
      <div class="kpi"><span>Sem cobrança</span><strong>${lista.filter((m) => !Number(m.valor)).length}</strong></div>`;
    $('#lista-man').innerHTML = tabelaManutencoes(lista, true);
  }
  function tabelaManutencoes(lista, comCliente) {
    if (!lista.length) return vazio('Nenhuma manutenção registrada.');
    return `<div class="tabela-wrap"><table class="resp">
      <thead><tr><th>Data</th>${comCliente ? '<th>Cliente</th>' : ''}<th>O que foi feito</th><th>Quem fez</th><th class="num">Horas</th><th class="num">Valor</th><th class="num"></th></tr></thead>
      <tbody>${lista.map((m) => `<tr>
        <td>${esc(data(m.data))}</td>
        ${comCliente ? `<td><a class="forte" href="#/clientes/${esc(m.cliente_id)}">${esc(m.clientes?.nome)}</a>${m.projetos?.nome ? `<div class="sub">${esc(m.projetos.nome)}</div>` : ''}</td>` : ''}
        <td data-r="full"><div class="forte">${esc(m.titulo)}</div>${m.descricao ? `<div class="sub">${esc(m.descricao)}</div>` : ''}</td>
        <td>${esc(nomeSocio(m.feito_por))}</td>
        <td class="num">${m.horas ? esc(Number(m.horas).toLocaleString('pt-BR')) + 'h' : ''}</td>
        <td class="num">${Number(m.valor) ? brl(m.valor) : '<span class="sub">—</span>'}${m.cobrancas?.status ? `<div>${selo(m.cobrancas.status)}</div>` : ''}</td>
        <td class="num"><button class="btn btn-claro btn-p" data-acao="editar-manutencao" data-id="${esc(m.id)}">Editar</button></td>
      </tr>`).join('')}</tbody></table></div>`;
  }
  async function formManutencao(m = {}, clienteFixo) {
    const cr = await clientesTodos();
    if (cr.error) { toast(cr.error.message, 'erro'); return; }
    const defs = camposManutencao(cr.data, !m.id);
    const valores = { ...m, cliente_id: m.cliente_id || clienteFixo || '' };
    abrirJanela(m.id ? 'Editar manutenção' : 'Nova manutenção', formHtml(campos(defs, valores)
      + (m.id ? '<div class="cheio"><button type="button" class="link" data-acao="apagar-manutencao">Apagar esta manutenção</button></div>' : '')), async (form) => {
      const dados = lerForm(form, defs);
      const { error } = m.id ? await API.salvarManutencao({ ...dados, id: m.id }) : await API.registrarManutencao(dados);
      if (error) return mostrarErro(form, error);
      toast(dados.cobrar ? 'Manutenção e cobrança criadas.' : 'Manutenção salva.'); render();
    });
    estado.manutencaoEditando = m;
  }

  // ---------------------------------------------------------------
  // tela: custos e lucro
  // ---------------------------------------------------------------
  const camposCusto = (clientes) => [
    { n: 'descricao', l: 'Descrição', req: true, cheio: true, ph: 'Domínio, plugin, anúncio...' },
    { n: 'categoria', l: 'Categoria', t: 'select', op: opcoes(ROTULOS.categoria_custo), padrao: 'outro' },
    { n: 'valor', l: 'Valor (R$)', t: 'number', req: true, attrs: 'min="0.01"' },
    { n: 'data', l: 'Data', t: 'date', req: true, padrao: hoje() },
    { n: 'cliente_id', l: 'Cliente (se for custo de um cliente)', t: 'select', op: [['', 'FiriDev (geral)'], ...clientes.map((c) => [c.id, c.nome])] },
    { n: 'observacoes', l: 'Observações', t: 'textarea', cheio: true }
  ];
  const camposCustoFixo = (clientes) => [
    { n: 'descricao', l: 'Descrição', req: true, cheio: true, ph: 'Netlify Pro, Supabase, Canva...' },
    { n: 'categoria', l: 'Categoria', t: 'select', op: opcoes(ROTULOS.categoria_custo), padrao: 'ferramenta' },
    { n: 'valor', l: 'Valor (R$)', t: 'number', req: true, attrs: 'min="0.01"' },
    { n: 'intervalo_meses', l: 'Repete', t: 'select', op: opcoes(ROTULOS.intervalo) },
    { n: 'dia_vencimento', l: 'Dia', t: 'number', req: true, padrao: 1, attrs: 'min="1" max="31"' },
    { n: 'cliente_id', l: 'Cliente (opcional)', t: 'select', op: [['', 'FiriDev (geral)'], ...clientes.map((c) => [c.id, c.nome])] },
    { n: 'inicio', l: 'Começa em', t: 'date', padrao: hoje() },
    { n: 'fim', l: 'Termina em (opcional)', t: 'date' },
    { n: 'ativo', l: 'Ativo (lança sozinho todo período)', t: 'checkbox', padrao: true, cheio: true },
    { n: 'observacoes', l: 'Observações', t: 'textarea', cheio: true }
  ];
  async function telaCustos() {
    const ym = estado.mesCus;
    titulo('Custos e lucro', `<button class="btn btn-claro" data-acao="novo-custo-fixo">+ Custo fixo</button>
      <button class="btn btn-escuro" data-acao="novo-custo">+ Custo</button>`);
    const ano = ym.slice(0, 4);
    const [mesR, anoR, custosR, fixosR, porCli, cr] = await Promise.all([
      API.resumoMensal(`${ym}-01`, fimMes(ym)), API.resumoMensal(`${ano}-01-01`, `${ano}-12-31`),
      API.listarCustos({ de: `${ym}-01`, ate: fimMes(ym) }), API.listarCustosRecorrentes(),
      API.lucroPorCliente(`${ym}-01`, fimMes(ym)), clientesTodos(), socios()
    ]);
    const err = mesR.error || anoR.error || custosR.error || fixosR.error || porCli.error || cr.error;
    if (err) { conteudo.innerHTML = `<div class="cartao">${falha(err)}</div>`; return; }
    const r = mesR.data[0] || { receita: 0, custos: 0, lucro: 0, lucro_por_socio: 0 };
    estado.custos = custosR.data;
    estado.custosFixos = fixosR.data;
    const tot = anoR.data.reduce((a, m) => ({ receita: a.receita + Number(m.receita), custos: a.custos + Number(m.custos), lucro: a.lucro + Number(m.lucro), socio: a.socio + Number(m.lucro_por_socio) }), { receita: 0, custos: 0, lucro: 0, socio: 0 });

    conteudo.innerHTML = `
      <div class="filtros"><span style="flex:1"></span>${navMes('mes-cus', ym)}</div>
      <div class="kpis">
        <div class="kpi"><span>Recebido</span><strong>${brl(r.receita)}</strong></div>
        <div class="kpi"><span>Custos</span><strong>${brl(r.custos)}</strong></div>
        <div class="kpi ${Number(r.lucro) < 0 ? 'alerta' : ''}"><span>Lucro</span><strong>${brl(r.lucro)}</strong></div>
        <div class="kpi escuro"><span>Cada sócio leva</span><strong>${brl(r.lucro_por_socio)}</strong>
          <small>${(estado.socios || []).map((s) => esc(s.nome)).join(' · ')}</small></div>
      </div>
      <div class="grade-2">
        <div class="cartao"><div class="cartao-cab"><h2>Custos do mês</h2></div>
          ${custosR.data.length ? `<div class="lista">${custosR.data.map((c) => `<div class="item"><div class="item-info">
            <div class="forte">${esc(c.descricao)}</div>
            <div class="sub">${esc(data(c.data))} · ${esc(ROTULOS.categoria_custo[c.categoria] || c.categoria)}${c.clientes?.nome ? ` · ${esc(c.clientes.nome)}` : ''}${c.custo_recorrente_id ? ' · fixo' : ''}</div>
            </div><strong>${brl(c.valor)}</strong><button class="btn btn-claro btn-p" data-acao="editar-custo" data-id="${esc(c.id)}">Editar</button></div>`).join('')}</div>`
            : vazio('Nenhum custo neste mês.')}</div>
        <div class="cartao"><div class="cartao-cab"><h2>Custos fixos</h2></div>
          ${fixosR.data.length ? `<div class="lista">${fixosR.data.map((c) => `<div class="item"><div class="item-info">
            <div class="forte">${esc(c.descricao)} ${c.ativo ? '' : selo('encerrado', { encerrado: 'Parado' })}</div>
            <div class="sub">${esc(ROTULOS.intervalo[c.intervalo_meses])}, dia ${esc(c.dia_vencimento)}${c.clientes?.nome ? ` · ${esc(c.clientes.nome)}` : ''}</div>
            </div><strong>${brl(c.valor)}</strong><button class="btn btn-claro btn-p" data-acao="editar-custo-fixo" data-id="${esc(c.id)}">Editar</button></div>`).join('')}</div>`
            : vazio('Cadastre aqui o que você paga todo mês (hospedagem, ferramentas). Eles entram sozinhos nos custos.')}</div>
      </div>
      <div class="cartao"><div class="cartao-cab"><h2>Lucro por cliente no mês</h2></div>
        ${porCli.data.length ? `<div class="tabela-wrap"><table class="resp"><thead><tr><th>Cliente</th><th class="num">Recebido</th><th class="num">Custos</th><th class="num">Lucro</th></tr></thead>
          <tbody>${porCli.data.map((x) => `<tr><td><a class="forte" href="#/clientes/${esc(x.cliente_id)}">${esc(x.cliente_nome)}</a></td>
            <td class="num">${brl(x.receita)}</td><td class="num">${brl(x.custos)}</td><td class="num forte">${brl(x.lucro)}</td></tr>`).join('')}</tbody></table></div>`
          : vazio('Nenhum recebimento ou custo de cliente neste mês.')}
        <p class="sub" style="margin:12px 0 0">Custos gerais da FiriDev (sem cliente) entram no lucro do mês, mas não aparecem aqui.</p></div>
      <div class="cartao"><div class="cartao-cab"><h2>Resumo de ${esc(ano)}</h2></div>
        <div class="tabela-wrap"><table><thead><tr><th>Mês</th><th class="num">Recebido</th><th class="num">Custos</th><th class="num">Lucro</th><th class="num">Cada sócio</th></tr></thead>
          <tbody>${anoR.data.map((m) => `<tr ${m.mes.slice(0, 7) === ym ? 'class="linha-atual"' : ''}><td>${esc(MESES[Number(m.mes.slice(5, 7)) - 1].replace(/^./, (c) => c.toUpperCase()))}</td>
            <td class="num">${brl(m.receita)}</td><td class="num">${brl(m.custos)}</td><td class="num">${brl(m.lucro)}</td><td class="num forte">${brl(m.lucro_por_socio)}</td></tr>`).join('')}
            <tr class="linha-total"><td>Total</td><td class="num">${brl(tot.receita)}</td><td class="num">${brl(tot.custos)}</td><td class="num">${brl(tot.lucro)}</td><td class="num">${brl(tot.socio)}</td></tr>
          </tbody></table></div></div>`;
  }
  function formCusto(c = {}) {
    const defs = camposCusto(estado.listaClientes || []);
    abrirJanela(c.id ? 'Editar custo' : 'Novo custo', formHtml(campos(defs, c)
      + (c.id ? '<div class="cheio"><button type="button" class="link" data-acao="apagar-custo">Apagar este custo</button></div>' : '')), async (form) => {
      const { error } = await API.salvarCusto({ ...lerForm(form, defs), id: c.id });
      if (error) return mostrarErro(form, error);
      toast('Custo salvo.'); render();
    });
    estado.custoEditando = c;
  }
  function formCustoFixo(c = {}) {
    const defs = camposCustoFixo(estado.listaClientes || []);
    abrirJanela(c.id ? 'Editar custo fixo' : 'Novo custo fixo', formHtml(campos(defs, c) + `<p class="sub cheio">${c.id
      ? 'Mudanças valem do mês atual em diante. Custos de meses passados não mudam.'
      : 'O custo deste mês e o do próximo são lançados na hora.'}</p>`), async (form) => {
      const { error } = await API.salvarCustoRecorrente({ ...lerForm(form, defs), id: c.id });
      if (error) return mostrarErro(form, error);
      toast('Custo fixo salvo.'); render();
    });
  }

  // ---------------------------------------------------------------
  // ações (cliques)
  // ---------------------------------------------------------------
  const acharCob = (id) => (estado.cobrancas || []).find((k) => k.id === id);
  const acharAc = (id) => (estado.acessos || []).find((a) => a.id === id);
  const ACOES = {
    'abrir-menu': () => $('#app').classList.add('menu-aberto'),
    'fechar-menu': () => $('#app').classList.remove('menu-aberto'),
    'fechar-janela': () => janela.close(),
    recarregar: () => render(),
    async sair() { await API.logout(); estado.socio = null; mostrarLogin(); },

    'filtro-cli': (el) => { estado.statusCli = el.dataset.v; render(); },
    'abrir-cliente': (el) => { location.hash = `#/clientes/${el.dataset.id}`; },
    'novo-cliente': () => formCliente(),
    'editar-cliente': () => formCliente(estado.cliente),
    async 'apagar-cliente'() {
      const c = estado.cliente;
      if (!await confirmar('Apagar cliente', `Apagar ${c.nome}? Os sites, mensalidades, cobranças e acessos dele também serão apagados. Para só parar de cobrar, mude o status para Encerrado.`, 'Apagar tudo')) return;
      const { error } = await API.apagarCliente(c.id);
      if (error) { toast(error.message, 'erro'); return; }
      toast('Cliente apagado.'); location.hash = '#/clientes';
    },
    'novo-projeto': () => formProjeto(),
    'editar-projeto': (el) => formProjeto(estado.cliente.projetos.find((p) => p.id === el.dataset.id)),
    async 'apagar-projeto'() {
      const p = estado.projetoEditando;
      if (!await confirmar('Apagar site', `Apagar o site ${p.nome}? Os acessos ligados a ele também serão apagados.`, 'Apagar')) return;
      const { error } = await API.apagarProjeto(p.id);
      if (error) { toast(error.message, 'erro'); return; }
      toast('Site apagado.'); render();
    },
    'nova-assinatura': () => formAssinatura(),
    'editar-assinatura': (el) => formAssinatura(estado.cliente.assinaturas.find((a) => a.id === el.dataset.id)),

    'filtro-cob': (el) => { estado.filtroCob = el.dataset.v; render(); },
    'mes-cob': (el) => { estado.mesCob = somaMes(estado.mesCob, Number(el.dataset.n)); render(); },
    'nova-cobranca': (el) => formCobranca(el.dataset.cliente),
    pagar: (el) => { const k = acharCob(el.dataset.id); if (k) formPagamento(k); },
    async 'cancelar-cob'(el) {
      const k = acharCob(el.dataset.id);
      if (!await confirmar('Cancelar cobrança', `Cancelar "${k.descricao}" de ${brl(k.valor)}? Dá para reabrir depois.`, 'Cancelar cobrança')) return;
      const { error } = await API.cancelarCobranca(k.id);
      if (error) { toast(error.message, 'erro'); return; }
      toast('Cobrança cancelada.'); render();
    },
    async 'reabrir-cob'(el) {
      const k = acharCob(el.dataset.id);
      if (k.situacao === 'pago' && !await confirmar('Desfazer pagamento', `Voltar "${k.descricao}" para não pago?`, 'Desfazer', false)) return;
      const { error } = await API.reabrirCobranca(k.id);
      if (error) { toast(error.message, 'erro'); return; }
      toast('Cobrança reaberta.'); render();
    },

    'novo-acesso': (el) => formAcesso({}, el.dataset.cliente),
    'editar-acesso': (el) => formAcesso(acharAc(el.dataset.id)),
    async 'apagar-acesso'() {
      const a = estado.acessoEditando;
      if (!await confirmar('Apagar acesso', `Apagar o acesso ${a.titulo} e a senha salva?`, 'Apagar')) return;
      const { error } = await API.apagarAcesso(a.id);
      if (error) { toast(error.message, 'erro'); return; }
      toast('Acesso apagado.'); render();
    },
    'copiar-usuario': (el) => copiar(acharAc(el.dataset.id)?.usuario || ''),
    async 'ver-senha'(el) {
      const alvo = document.getElementById(`senha-${el.dataset.id}`);
      if (alvo.dataset.visivel) { alvo.textContent = '••••••••'; delete alvo.dataset.visivel; return; }
      el.disabled = true;
      const s = await senhaDe(el.dataset.id);
      el.disabled = false;
      if (s == null) return;
      alvo.textContent = s; alvo.dataset.visivel = '1';
      clearTimeout(alvo.t);
      alvo.t = setTimeout(() => { alvo.textContent = '••••••••'; delete alvo.dataset.visivel; }, 30000);
    },
    async 'copiar-senha'(el) {
      el.disabled = true;
      const s = await senhaDe(el.dataset.id);
      el.disabled = false;
      if (s != null) copiar(s);
    },

    'dia-cal': (el) => {
      estado.diaCal = estado.diaCal === el.dataset.dia ? null : el.dataset.dia;
      $('#calendario').innerHTML = calendario(el.dataset.dia.slice(0, 7));
    },
    'mes-man': (el) => { estado.mesMan = somaMes(estado.mesMan, Number(el.dataset.n)); render(); },
    'nova-manutencao': (el) => formManutencao({}, el.dataset.cliente),
    'editar-manutencao': (el) => formManutencao((estado.manutencoes || []).find((m) => m.id === el.dataset.id)),
    async 'apagar-manutencao'() {
      const m = estado.manutencaoEditando;
      if (!await confirmar('Apagar manutenção', `Apagar "${m.titulo}"? Se gerou cobrança, ela continua em Cobranças.`, 'Apagar')) return;
      const { error } = await API.apagarManutencao(m.id);
      if (error) { toast(error.message, 'erro'); return; }
      toast('Manutenção apagada.'); render();
    },
    'mes-cus': (el) => { estado.mesCus = somaMes(estado.mesCus, Number(el.dataset.n)); render(); },
    'novo-custo': () => formCusto(),
    'editar-custo': (el) => formCusto(estado.custos.find((c) => c.id === el.dataset.id)),
    async 'apagar-custo'() {
      const c = estado.custoEditando;
      if (!await confirmar('Apagar custo', `Apagar "${c.descricao}" de ${brl(c.valor)}?`, 'Apagar')) return;
      const { error } = await API.apagarCusto(c.id);
      if (error) { toast(error.message, 'erro'); return; }
      toast('Custo apagado.'); render();
    },
    'novo-custo-fixo': () => formCustoFixo(),
    'editar-custo-fixo': (el) => formCustoFixo(estado.custosFixos.find((c) => c.id === el.dataset.id))
  };
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-acao]');
    if (!el || !ACOES[el.dataset.acao]) return;
    if (el.tagName === 'A' && el.getAttribute('href')) return;
    e.preventDefault();
    ACOES[el.dataset.acao](el);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('tr[data-acao]')) ACOES[e.target.dataset.acao](e.target);
  });

  // ---------------------------------------------------------------
  // login e início
  // ---------------------------------------------------------------
  function mostrarLogin(msg = '') {
    $('#app').hidden = true;
    $('#tela-login').hidden = false;
    $('#erro-login').textContent = msg;
  }
  function entrar(socio) {
    estado.socio = socio;
    $('#nome-socio').textContent = socio.nome;
    $('#avatar').textContent = socio.nome.slice(0, 1).toUpperCase();
    $('#tela-login').hidden = true;
    $('#app').hidden = false;
    render();
  }
  $('#form-login').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    const botao = f.querySelector('button');
    botao.disabled = true;
    $('#erro-login').textContent = '';
    const { data: socio, error } = await API.login(f.email.value.trim(), f.senha.value);
    botao.disabled = false;
    if (error) { $('#erro-login').textContent = error.message; return; }
    if (!socio) { $('#erro-login').textContent = 'Não foi possível entrar.'; return; }
    f.senha.value = '';
    entrar(socio);
  });
  window.addEventListener('hashchange', render);

  (async () => {
    if (API.demo) $('#aviso-demo').hidden = false;
    const { data: socio, error } = await API.quemSouEu();
    if (socio) entrar(socio); else mostrarLogin(error ? error.message : '');
  })();
})();
