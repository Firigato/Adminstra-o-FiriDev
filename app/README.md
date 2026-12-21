# Painel FiriDev (React)

Painel interno da FiriDev em React 19 + Tailwind CSS v4. Visual preto e branco com
neon só em detalhes; fontes Archivo, Geist e Geist Mono (instaladas via npm).

Do [Liquid Glass UI](https://liquidglass.onemorethink.dev) (MIT, em `src/components/liquid-glass/`)
só resta em uso o "deslize para confirmar" da Nova venda.

- `src/lib/api.ts`: todas as chamadas ao Supabase (mesmas do front antigo), sempre `{ data, error }`.
- `src/lib/config.ts`: URL e chave **publicável** do Supabase (pode sobrescrever com `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`).
- `src/pages/`: Dashboard, Clientes (lista e ficha), Cobranças, Acessos, Manutenções, Custos e lucro.
- `src/controles.tsx`: botões, abas, campos e janelas, em CSS puro (sem WebGL).
- `src/comprovante.tsx`: comprovante em tela cheia, estilo Pix (hoje usado ao salvar manutenção).
- `src/ui.tsx`: cartões, confirmação, formulários e o que mais as telas compartilham.
- `src/figurinhas.tsx`: letreiro Firigato, gato Stonks, dinheiro, alien, brilhos e skate.
- `src/lib/oculto.ts`: botão do olho, que esconde os valores.
- `arte-fonte/*.py`: scripts que geram as figurinhas, o papel de parede e a cena do login
  (rodar de dentro de `app/`; precisam de `shapely`).

```bash
npm install
npm run dev        # http://localhost:5173  (?demo = dados de exemplo)
npm run build      # gera dist/
```

O Netlify publica sozinho a cada push (ver `netlify.toml` na raiz).
