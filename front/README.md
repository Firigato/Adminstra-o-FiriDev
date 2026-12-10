# Painel FiriDev: front

Site estático (HTML, CSS e JS puros). Sobe no Netlify ou na Hostinger só arrastando a pasta `front/`.

## Configurar

Abra `config.js` e cole a **Project URL** e a **chave publicável (anon)** do Supabase
(Project Settings > API). Nunca coloque a chave `service_role` aqui.
Enquanto o `config.js` estiver com `COLE_...`, o painel abre em **modo prévia**, com dados de exemplo
e qualquer e-mail/senha entra.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `index.html` | Estrutura: login, menu lateral, área de conteúdo, janela (modal) |
| `style.css` | Visual (inspirado no modelo de dashboard escolhido), funciona no celular |
| `config.js` | Chaves do Supabase |
| `api.js` | Todas as chamadas ao banco, sempre `{ data, error }`. Também tem os dados do modo prévia |
| `app.js` | Telas e ações |

## Telas

- **Login**: e-mail e senha do Supabase Auth. Só entra quem está na tabela `admins`.
- **Clientes**: busca, filtro por status, cadastro completo e ficha com sites, mensalidades, cobranças e acessos.
- **Cobranças**: por mês, filtros (a vencer, atrasadas, pagas, canceladas), marcar pago, desfazer, cancelar
  e botão "Cobrar" que abre o WhatsApp do cliente com a mensagem pronta.
- **Acessos**: cofre com busca e filtro por cliente; ver e copiar senha (fica registrado), usuário e link.

- **Dashboard**: lucro do mês e quanto vai para cada sócio (lucro ÷ 2), recebido, atrasado, gráfico receita x custos
  dos últimos 6 meses (passe o mouse para ver os valores), calendário de vencimentos e próximos pagamentos.
- **Manutenções**: histórico por mês e por cliente, quem fez, horas e valor; pode criar a cobrança junto.
- **Custos e lucro**: custos do mês, custos fixos (lançados sozinhos), lucro por cliente e resumo do ano com a parte de cada sócio.

## Testar localmente

```bash
cd front && python3 -m http.server 8000   # abra http://localhost:8000
```
