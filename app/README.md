# Painel FiriDev (React + Liquid Glass)

Painel interno da FiriDev em React 19 + Tailwind CSS v4, com os componentes
[Liquid Glass UI](https://liquidglass.onemorethink.dev) (MIT) em `src/components/liquid-glass/`
(copiados sem alteração, como pede o projeto).

- `src/lib/api.ts`: todas as chamadas ao Supabase (mesmas do front antigo), sempre `{ data, error }`.
- `src/lib/config.ts`: URL e chave **publicável** do Supabase (pode sobrescrever com `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`).
- `src/pages/`: Dashboard, Clientes (lista e ficha), Cobranças, Acessos, Manutenções, Custos e lucro.
- `src/ui.tsx`: cartões, botões, janelas, confirmação e formulários em cima do Liquid Glass.

```bash
npm install
npm run dev        # http://localhost:5173  (?demo = dados de exemplo)
npm run build      # gera dist/
```

O Netlify publica sozinho a cada push (ver `netlify.toml` na raiz).
O efeito de vidro precisa de WebGL2; sem ele, os componentes ficam foscos normais.
