import { render, screen } from '@testing-library/react';
import { vi, describe, it, expect } from 'vitest';
import Page, { metadata } from '@/app/calculadora-reajuste-plano-de-saude/page';
import { ULTIMO_ANO_INDICE } from '@/lib/reajuste/calculo';

vi.mock('@/context/LeadContext', () => ({
  useLead: () => ({ openModal: vi.fn(), tracking: {} }),
}));

describe('página da calculadora', () => {
  it('C1 mostra o cabeçalho e a etapa 1', () => {
    render(<Page />);
    expect(screen.getByText('Planos de saúde')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Quanto aumentou o seu plano de saúde?' })).toBeInTheDocument();
    expect(screen.getByText('plano de saúde?').tagName).toBe('EM');
    expect(
      screen.getByText('Compare o aumento anual com o índice da ANS. Tenha em mãos a mensalidade de antes e a de depois do reajuste.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Para receber a simulação, informe seu nome e WhatsApp na última etapa.')).toBeInTheDocument();
    expect(screen.getByText('Etapa 1 de 3')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Como você contratou o plano?' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Individual ou familiar/ })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Pelo CNPJ ou MEI/ })).toBeInTheDocument();
  });

  it('C24 mostra o método e o link da ANS até abril de 2027', () => {
    render(<Page />);
    expect(screen.getByText('Como a comparação é feita?').tagName).toBe('SUMMARY');
    expect(
      screen.getByText(/^Informe o mês de aniversário do contrato, mesmo se a cobrança veio depois\. Cada índice vale de maio a abril\./),
    ).toBeInTheDocument();
    expect(screen.getByText(/^Em planos pelo CNPJ, o reajuste real depende do contrato e do agrupamento da operadora\./)).toBeInTheDocument();
    expect(ULTIMO_ANO_INDICE).toBe(2026);
    const link = screen.getByRole('link', { name: `Fonte oficial da ANS · índices até abril de ${ULTIMO_ANO_INDICE + 1}` });
    expect(link).toHaveAttribute(
      'href',
      'https://www.gov.br/ans/pt-br/assuntos/consumidor/reajuste-variacao-de-mensalidade/reajuste-anual-de-planos-individuais-familiares-1',
    );
    expect(link).toHaveAttribute('target', '_blank');
    expect(link.getAttribute('rel')).toContain('noreferrer');
  });

  it('C37 metadados da página com noindex', () => {
    expect(metadata.title).toBe('Reajuste de plano de saúde | Eliziario Advogados');
    expect(metadata.description).toBe('Compare o reajuste anual do seu plano com os índices da ANS.');
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });
});
