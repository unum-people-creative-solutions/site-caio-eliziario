import { describe, it, expect } from 'vitest';
import { calcular, type Caso } from '@/lib/reajuste/calculo';
import { montarMensagem, urlWhatsapp } from '@/lib/reajuste/mensagem';

function caso(parcial: Partial<Caso>): Caso {
  return {
    plano: 'Individual',
    grupo: '',
    vidas: '',
    base: '1.000,00',
    operadora: '',
    eventos: [{ quando: '2024-07', valor: '1.200,00' }],
    fim: '',
    acumulado: false,
    ...parcial,
  };
}

describe('mensagem do WhatsApp', () => {
  it('C32 monta a mensagem do exemplo do plano', () => {
    const c = caso({
      eventos: [{ quando: '2024-07', valor: '1.200,00' }, { quando: '2025-07', valor: '1.300,00' }],
      acumulado: true,
      fim: '2026-06',
    });
    const texto = montarMensagem({
      caso: c,
      resultado: calcular(c, '2026-12'),
      nome: ' Ana ',
      telefone: '(11) 98888-7777',
      email: '',
      codigo: '3f2a9c1b',
    });
    expect(texto).toBe(
      [
        'Olá, sou Ana. Gostaria de analisar o reajuste do meu plano de saúde.',
        'Pedido nº 3f2a9c1b',
        'WhatsApp: (11) 98888-7777',
        'Plano individual ou familiar',
        'Mensalidade inicial: R$ 1.000,00',
        'Mensalidade atual: R$ 1.300,00',
        'Referência pela ANS: R$ 1.133,89',
        'Diferença mensal estimada: R$ 166,11',
        'Diferença acumulada de 07/2024 a 06/2026 (24 meses): R$ 3.564,12',
        '',
        '07/2024 · Reajuste de 20,00% · ANS 6,91%',
        'Mensalidade R$ 1.200,00 · Referência R$ 1.069,10 · Diferença no período R$ 1.570,80',
        '',
        '07/2025 · Reajuste de 8,33% · ANS 6,06%',
        'Mensalidade R$ 1.300,00 · Referência R$ 1.133,89 · Diferença no período R$ 1.993,32',
        'A estimativa não garante restituição.',
      ].join('\n'),
    );
    expect(texto).not.toContain('\u00a0');
  });

  it('C32 inclui e omite as linhas opcionais', () => {
    const c = caso({ plano: 'CNPJ', grupo: 'Família', vidas: '3', operadora: ' Unimed ' });
    const texto = montarMensagem({
      caso: c,
      resultado: calcular(c, '2026-12'),
      nome: 'Bia',
      telefone: '11977776666',
      email: 'bia@exemplo.com',
      codigo: 'abcd1234',
    });
    expect(texto).toBe(
      [
        'Olá, sou Bia. Gostaria de analisar o reajuste do meu plano de saúde.',
        'Pedido nº abcd1234',
        'WhatsApp: 11977776666',
        'E-mail: bia@exemplo.com',
        'Plano pelo CNPJ · 3 pessoa(s) · Família',
        'Operadora: Unimed',
        'Mensalidade inicial: R$ 1.000,00',
        'Mensalidade atual: R$ 1.200,00',
        'Referência pela ANS: R$ 1.069,10',
        'Diferença mensal estimada: R$ 130,90',
        'Acumulado não calculado.',
        '',
        '07/2024 · Reajuste de 20,00% · ANS 6,91%',
        'Comparação hipotética com o índice individual. A estimativa não garante restituição.',
      ].join('\n'),
    );
    expect(texto).not.toContain('\u00a0');
    expect(urlWhatsapp('Olá, tudo?')).toBe('https://wa.me/5511975335025?text=' + encodeURIComponent('Olá, tudo?'));
  });
});
