import { describe, it, expect } from 'vitest';
import { calcular, parseReais, type Caso } from '@/lib/reajuste/calculo';

const AGORA = '2026-12';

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

function erroDe(c: Caso, agora = AGORA): string {
  try {
    calcular(c, agora);
  } catch (e) {
    return (e as Error).message;
  }
  return 'sem erro';
}

describe('cálculo do reajuste', () => {
  it('C8 usa os 15 índices da ANS de maio a abril', () => {
    const esperado: Record<number, number> = {
      2012: 7.93, 2013: 9.04, 2014: 9.65, 2015: 13.55, 2016: 13.57, 2017: 13.55, 2018: 10.0,
      2019: 7.35, 2020: 8.14, 2021: -8.19, 2022: 15.5, 2023: 9.63, 2024: 6.91, 2025: 6.06, 2026: 5.11,
    };
    expect(Object.keys(esperado)).toHaveLength(15);
    for (const [ano, taxa] of Object.entries(esperado)) {
      const r = calcular(caso({ eventos: [{ quando: `${ano}-07`, valor: '2.000,00' }] }), AGORA);
      expect(r.linhas[0].ano).toBe(Number(ano));
      expect(r.linhas[0].taxa).toBe(taxa);
    }
    // cada índice vale de maio do ano a abril do ano seguinte
    expect(calcular(caso({ eventos: [{ quando: '2024-05', valor: '1.200,00' }] }), AGORA).linhas[0]).toMatchObject({ ano: 2024, taxa: 6.91 });
    expect(calcular(caso({ eventos: [{ quando: '2024-04', valor: '1.200,00' }] }), AGORA).linhas[0]).toMatchObject({ ano: 2023, taxa: 9.63 });
    expect(calcular(caso({ eventos: [{ quando: '2027-04', valor: '1.200,00' }] }), '2027-06').linhas[0]).toMatchObject({ ano: 2026, taxa: 5.11 });
  });

  it('C9 calcula referência, diferença e percentual dos exemplos', () => {
    const duas = calcular(
      caso({ eventos: [{ quando: '2024-07', valor: '1.200,00' }, { quando: '2025-07', valor: '1.300,00' }] }),
      AGORA,
    );
    expect(duas.linhas[0].teto).toBe(106910);
    expect(duas.linhas[0].diferenca).toBe(13090);
    expect(duas.linhas[0].aplicado).toBeCloseTo(20, 6);
    // a referência do 2º ano parte de 1.069,10 (o menor), não de 1.200,00
    expect(duas.linhas[1].teto).toBe(113389);
    expect(duas.linhas[1].diferenca).toBe(16611);
    expect(duas.linhas[1].aplicado).toBeCloseTo(8.3333, 3);

    const negativo = calcular(caso({ eventos: [{ quando: '2021-07', valor: '1.000,00' }] }), AGORA);
    expect(negativo.linhas[0].teto).toBe(91810);
    expect(negativo.linhas[0].diferenca).toBe(8190);

    const dentro = calcular(caso({ eventos: [{ quando: '2024-07', valor: '1.050,00' }] }), AGORA);
    expect(dentro.linhas[0].diferenca).toBe(0);
  });

  it('C10 soma o acumulado do exemplo em 3.564,12', () => {
    const r = calcular(
      caso({
        eventos: [{ quando: '2024-07', valor: '1.200,00' }, { quando: '2025-07', valor: '1.300,00' }],
        acumulado: true,
        fim: '2026-06',
      }),
      AGORA,
    );
    expect(r.linhas.map((l) => l.meses)).toEqual([12, 12]);
    expect(r.total).toBe(356412);
    // sem acumulado não há meses nem total
    const sem = calcular(caso({ eventos: [{ quando: '2024-07', valor: '1.200,00' }] }), AGORA);
    expect(sem.linhas[0].meses).toBe(0);
    expect(sem.total).toBe(0);
  });

  it('C11 aceita os formatos de reais e recusa os inválidos', () => {
    expect(parseReais('1.250,50')).toBe(125050);
    expect(parseReais('1250,5')).toBe(125050);
    expect(parseReais('1250.50')).toBe(125050);
    expect(parseReais('R$ 1.250,50')).toBe(125050);
    expect(parseReais('1000.5')).toBe(100050);
    expect(parseReais('R$ 1.200')).toBe(120000);
    expect(() => parseReais('abc')).toThrow('Confira os valores. Use, por exemplo, 1.250,50.');
    expect(() => parseReais('1,250.50')).toThrow('Confira os valores. Use, por exemplo, 1.250,50.');
    expect(() => parseReais('0,00')).toThrow('Informe uma mensalidade maior que zero e confira os dígitos.');
    expect(() => parseReais('10.000.000,00')).toThrow('Informe uma mensalidade maior que zero e confira os dígitos.');
    expect(parseReais('9.999.999,99')).toBe(999999999);
  });

  it('C12 devolve as 6 mensagens de erro do cálculo', () => {
    expect(erroDe(caso({ eventos: [{ quando: '', valor: '1.200,00' }] }))).toBe('Informe o mês e o ano do reajuste.');
    expect(erroDe(caso({ eventos: [{ quando: '2027-01', valor: '1.200,00' }] }))).toBe('Informe um reajuste que já ocorreu.');
    expect(erroDe(caso({ eventos: [{ quando: '2012-04', valor: '1.200,00' }] }))).toBe('Índice indisponível para esse período. Não usamos o índice de outro ano.');
    expect(erroDe(caso({ eventos: [{ quando: '2027-05', valor: '1.200,00' }] }), '2027-06')).toBe('Índice indisponível para esse período. Não usamos o índice de outro ano.');
    expect(
      erroDe(caso({ eventos: [{ quando: '2024-07', valor: '1.200,00' }, { quando: '2025-08', valor: '1.300,00' }] })),
    ).toBe('Inclua os reajustes anuais consecutivos, com 12 meses de intervalo.');
    const ultimo = 'Confira o último mês pago. Ele deve estar no período do último reajuste e não pode ser futuro.';
    const duas = [{ quando: '2024-07', valor: '1.200,00' }, { quando: '2025-07', valor: '1.300,00' }];
    expect(erroDe(caso({ eventos: duas, acumulado: true, fim: '2026-08' }))).toBe(ultimo);
    expect(erroDe(caso({ eventos: duas, acumulado: true, fim: '2025-06' }))).toBe(ultimo);
    expect(erroDe(caso({ eventos: duas, acumulado: true, fim: '2027-01' }), '2026-12')).toBe(ultimo);
    expect(erroDe(caso({ eventos: duas, acumulado: true, fim: '' }))).toBe('Selecione o último mês pago.');
    // o período inteiro da última linha é aceito
    expect(erroDe(caso({ eventos: duas, acumulado: true, fim: '2025-07' }))).toBe('sem erro');
  });
});
