import type { Metadata } from "next";
import CalculadoraReajuste from "@/components/calculadora/CalculadoraReajuste";
import styles from "@/components/calculadora/calculadora.module.css";
import { ULTIMO_ANO_INDICE } from "@/lib/reajuste/calculo";

export const metadata: Metadata = {
  title: "Reajuste de plano de saúde | Eliziario Advogados",
  description: "Compare o reajuste anual do seu plano com os índices da ANS.",
  // Fora do Google até o escritório validar a página (acesso só pelo link direto).
  robots: { index: false, follow: false },
};

const FONTE_ANS =
  "https://www.gov.br/ans/pt-br/assuntos/consumidor/reajuste-variacao-de-mensalidade/reajuste-anual-de-planos-individuais-familiares-1";

export default function CalculadoraReajustePage() {
  return (
    <div className={styles.pagina}>
      <section className={styles.hero}>
        <div className={styles.intro}>
          <span className={styles.eyebrow}>
            <i />
            Planos de saúde
          </span>
          <h1>
            Quanto aumentou o seu <em>plano de saúde?</em>
          </h1>
          <p>Compare o aumento anual com o índice da ANS. Tenha em mãos a mensalidade de antes e a de depois do reajuste.</p>
          <div className={styles.confianca}>Para receber a simulação, informe seu nome e WhatsApp na última etapa.</div>
        </div>
        <CalculadoraReajuste />
      </section>
      <section id="metodo" className={styles.metodo}>
        <details>
          <summary>Como a comparação é feita?</summary>
          <p>
            Informe o mês de aniversário do contrato, mesmo se a cobrança veio depois. Cada índice vale de maio a abril. A
            referência do ano seguinte parte do menor valor entre a mensalidade cobrada e a simulada. Somamos apenas diferenças
            positivas, sem juros ou correção.
          </p>
          <p>
            Em planos pelo CNPJ, o reajuste real depende do contrato e do agrupamento da operadora. A simulação usa a hipótese
            de tratamento familiar. Planos por adesão, alterações de faixa etária e cobranças excepcionais precisam de análise
            separada.
          </p>
        </details>
        <a href={FONTE_ANS} target="_blank" rel="noopener noreferrer">
          Fonte oficial da ANS · índices até abril de {ULTIMO_ANO_INDICE + 1}
        </a>
      </section>
    </div>
  );
}
