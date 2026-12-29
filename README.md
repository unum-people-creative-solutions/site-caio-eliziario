
## 📚 Documentação Oficial (Arquitetura e TDDs)

**Nota Importante:** A documentação técnica detalhada, as regras de IA (Harness), os Technical Design Documents (TDDs) e o log de estado contínuo deste projeto **não ficam armazenados neste repositório**. 

Para obter o contexto arquitetural completo e consultar o *Single Source of Truth* do ecossistema, acesse o repositório centralizado de documentação:
👉 **[unum-people-docs](https://github.com/unum-people-creative-solutions/unum-people-docs.git)**

## Calculadora de reajuste de plano de saúde

Página `/calculadora-reajuste-plano-de-saude`, que só abre por link direto: não está no menu, no sitemap nem na home, e leva `noindex, nofollow`. Ela compara o reajuste do plano com os índices anuais da ANS e manda o pedido para o WhatsApp do escritório. Nada é gravado: os dados vão só no texto da mensagem.

- Cálculo e índices: `src/lib/reajuste/calculo.ts`. Cada índice vale de maio a abril. Para incluir o índice novo da ANS, acrescente o ano em `INDICES_ANS`, em centésimos de ponto percentual (5,11% → `511`).
- Texto do WhatsApp e número do escritório: `src/lib/reajuste/mensagem.ts`.
- Tela: `src/components/calculadora/`.
- Plano e decisões: `unum-people-docs/spec/features/site-caio-eliziario/calculadora-reajuste-saude/`.

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
