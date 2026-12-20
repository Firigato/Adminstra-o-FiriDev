# Contrato front ↔ back (Painel FiriDev)

O front usa só a **chave publicável** e o SDK `@supabase/supabase-js@2`.
Todas as chamadas abaixo retornam `{ data, error }`; mensagens de erro de negócio
chegam em português em `error.message`.

```js
// config.js
const SUPABASE_URL = 'https://SEU-PROJETO.supabase.co';
const SUPABASE_KEY = 'CHAVE-PUBLICAVEL-ANON';
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
```

## Login

```js
await sb.auth.signInWithPassword({ email, password });
await sb.auth.signOut();
const { data: { session } } = await sb.auth.getSession(); // sem sessão → tela de login

// É sócio? (logado mas fora de admins = sem acesso)
const { data: ehSocio } = await sb.rpc('is_admin');
// Nome de quem está logado
const { data: eu } = await sb.from('admins').select('nome').eq('user_id', session.user.id).single();
```

## Clientes e sites

```js
sb.from('clientes').select('*').order('nome');
sb.from('clientes').select('*').ilike('nome', `%${busca}%`);
sb.from('clientes').select('*, projetos(*), assinaturas(*)').eq('id', id).single(); // ficha
sb.from('clientes').insert({ nome, tipo_pessoa: 'PJ', documento: '12.345.678/0001-90', whatsapp: '(11) 99999-8888', ... }).select().single();
sb.from('clientes').update({ status: 'pausado' }).eq('id', id);

sb.from('projetos').insert({ cliente_id, nome, url, dominio, dominio_vencimento, hospedagem, banco_dados, repositorio });
```

Campos de `clientes`: `nome, tipo_pessoa (PF|PJ), documento, razao_social, nome_contato, email, whatsapp,
telefone, instagram, cep, logradouro, numero, complemento, bairro, cidade, uf, data_nascimento, origem,
status (ativo|pausado|encerrado), cliente_desde, observacoes`.

Botão WhatsApp: `https://wa.me/55${cliente.whatsapp}` (adicione o 55 se o número não tiver DDI).

## Mensalidades e cobranças

```js
// Criar mensalidade (gera sozinha as cobranças do mês atual e do próximo)
sb.from('assinaturas').insert({ cliente_id, projeto_id, valor: 150, dia_vencimento: 10, intervalo_meses: 1 });

// Lista com situação (pendente | atrasado | pago | cancelado) e dias de atraso
sb.from('cobrancas_situacao').select('*').order('vencimento');
sb.from('cobrancas_situacao').select('*').eq('situacao', 'atrasado');
sb.from('cobrancas_situacao').select('*').gte('vencimento', ini).lte('vencimento', fim); // calendário

// Cobrança avulsa
sb.from('cobrancas').insert({ cliente_id, tipo: 'avulsa', descricao: 'Criação do site', valor: 1500, vencimento: '2026-12-20' });

// Pago / não pago
sb.rpc('marcar_pago', { p_cobranca_id: id, p_forma: 'pix' });          // data = hoje, valor = valor da cobrança
sb.rpc('marcar_pago', { p_cobranca_id: id, p_pago_em: '2026-12-05', p_valor_pago: 140 });
sb.rpc('reabrir_cobranca', { p_cobranca_id: id });                       // volta para pendente
sb.rpc('cancelar_cobranca', { p_cobranca_id: id });
sb.rpc('gerar_lancamentos');                                              // opcional, o cron já faz
```

`forma_pagamento`: `pix | cartao | boleto | dinheiro | transferencia | outro`.

## Acessos (cofre)

```js
sb.from('acessos').select('*').eq('cliente_id', id);   // nunca traz a senha, só tem_senha
const { data: ac } = await sb.from('acessos').insert({ projeto_id, categoria: 'hospedagem', titulo: 'Netlify', url, usuario }).select().single();
sb.rpc('definir_senha_acesso', { p_acesso_id: ac.id, p_senha: 'nova-senha' }); // '' apaga
const { data: senha } = await sb.rpc('revelar_senha_acesso', { p_acesso_id: id }); // registra na auditoria
```

`categoria`: `hospedagem | dominio | banco_de_dados | supabase | git | email | painel_admin | gateway_pagamento | rede_social | api | outro`.

## Manutenções

```js
sb.rpc('registrar_manutencao', {
  p_titulo: 'Trocar banner', p_projeto_id, p_descricao, p_horas: 1.5,
  p_valor: 80, p_cobrar: true, p_vencimento: '2026-12-20'   // p_cobrar cria a cobrança avulsa junto
});
sb.from('manutencoes').select('*, projetos(nome)').eq('projeto_id', id).order('data', { ascending: false });
```

> `feito_por` aponta para `auth.users`; para mostrar o nome, cruze com a lista de `admins` já carregada.

## Custos

```js
sb.from('custos_recorrentes').insert({ descricao: 'Netlify Pro', categoria: 'hospedagem', valor: 100, dia_vencimento: 5 });
sb.from('custos').insert({ descricao: 'Domínio paobom.com.br', categoria: 'dominio', valor: 40, data: '2026-12-10', cliente_id });
sb.from('custos').select('*').gte('data', ini).lte('data', fim);
```

## Dashboard e lucro

```js
const { data: r } = await sb.rpc('painel_resumo');
// r.receita, r.custos, r.lucro, r.lucro_por_socio, r.numero_socios,
// r.receita_mes_anterior, r.custos_mes_anterior, r.lucro_mes_anterior (para o "% vs mês passado"),
// r.a_receber_mes, r.atrasado_total, r.atrasado_qtd, r.receita_recorrente_mensal,
// r.clientes_ativos, r.clientes_novos_mes, r.clientes_novos_mes_anterior

sb.rpc('resumo_mensal', { p_de: '2026-01-01', p_ate: '2026-12-31' });
// [{ mes, receita, custos, lucro, lucro_por_socio }]  → gráfico de barras

sb.rpc('lucro_por_cliente', { p_de: '2026-12-01', p_ate: '2026-12-31' });
// [{ cliente_id, cliente_nome, receita, custos, lucro }]
```

## Agenda (calendário)

```js
// tudo que pode aparecer entre "de" e "ate" (os normais que encostam no período + repetições vivas);
// o front expande as repetições (app/src/lib/agenda.ts → expandir)
sb.from('agenda').select('*, clientes(nome)').lte('dia', ate)
  .or(`dia_fim.gte.${de},and(dia_fim.is.null,dia.gte.${de}),and(repetir.neq.nao,or(repetir_ate.is.null,repetir_ate.gte.${de}))`);

sb.from('agenda').insert({ titulo: 'Reunião', dia: '2026-12-22', hora_inicio: '14:00', hora_fim: '15:00', cor: 'lima' });
sb.from('agenda').insert({ titulo: 'Férias', dia: '2026-12-28', dia_fim: '2026-12-31' });          // dia inteiro, vários dias
sb.from('agenda').insert({ titulo: 'Alinhamento', dia: '2026-12-21', hora_inicio: '09:00', repetir: 'semanal' });
sb.from('agenda').update({ excecoes: [...ev.excecoes, '2026-12-28'] }).eq('id', ev.id);  // apaga só um dia da série
```

Regras: sem `hora_inicio` = dia inteiro; com horário, `hora_fim > hora_inicio` e um dia só;
`dia_fim >= dia`; `repetir_ate` só com repetição. `cor`: grafite, lima, azul, roxo, rosa, laranja.
`responsavel` nulo = os dois sócios.

## Histórico (auditoria)

```js
sb.from('auditoria').select('*').order('quando', { ascending: false }).limit(50);
sb.from('auditoria').select('*').eq('tabela', 'clientes').eq('registro_id', id);
```

`acao`: `inserir | alterar | apagar | definir_senha | apagar_senha | revelar_senha`.
Em `alterar`, `detalhes` traz `{ campo: { de, para } }`.

**Atenção no front:** todo texto vindo do banco deve ser escapado antes de ir para `innerHTML`.
