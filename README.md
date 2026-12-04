# Finanças da Casa

App de controle financeiro da casa (Fabiano e Mayara), publicado no GitHub Pages e instalável na tela inicial do celular (PWA).

O código do app fica neste repositório. Os dados ficam no Supabase (projeto `financas-casa`), protegidos por login: só os e-mails cadastrados na tabela `membros` conseguem criar conta e enxergar os dados.

O cadastro (receitas, contas fixas, cartões, categorias e lembretes recorrentes) funciona como molde. No primeiro acesso de cada mês, a função `abrir_mes` cria o mês com as contas pendentes, usando como valor previsto o que foi pago no mês anterior, ou o valor do cadastro quando ele foi alterado. Os lembretes mensais e os anuais daquele mês também são criados.

Arquivos: `index.html` (estrutura), `app.css` (visual), `app.js` (lógica e acesso ao Supabase), `supabase.js` (biblioteca supabase-js 2.45.4), `sw.js` (cache das telas) e `manifest.webmanifest` com os ícones.
