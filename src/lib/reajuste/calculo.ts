// Índice máximo da ANS para planos individuais, em centésimos de ponto percentual (793 = 7,93%).
// Cada índice vale de maio do ano a abril do ano seguinte.
// Fonte: https://www.gov.br/ans/pt-br/assuntos/consumidor/reajuste-variacao-de-mensalidade/reajuste-anual-de-planos-individuais-familiares-1
export const INDICES_ANS: Readonly<Record<number, number>> = {
  2012: 793,
  2013: 904,
  2014: 965,
  2015: 1355,
  2016: 1357,
  2017: 1355,
  2018: 1000,
  2019: 735,
  2020: 814,
  2021: -819,
  2022: 1550,
  2023: 963,
  2024: 691,
  2025: 606,
  2026: 511,
};

export const ULTIMO_ANO_INDICE = Math.max(...Object.keys(INDICES_ANS).map(Number));

export type Plano = '' | 'Individual' | 'CNPJ';

export interface Evento {
  quando: string; // AAAA-MM
  valor: string;
}

export interface Caso {
  plano: Plano;
  grupo: string;
  vidas: string;
  base: string;
  operadora: string;
  eventos: Evento[];
  fim: string; // último mês pago, AAAA-MM
  acumulado: boolean;
}

export interface Linha {
  quando: string;
  ano: number;
  atual: number; // centavos
  aplicado: number; // %
  teto: number; // centavos
  diferenca: number; // centavos por mês
  meses: number;
  taxa: number; // %
}

export interface Resultado {
  linhas: Linha[];
  total: number;
  final: Linha;
}

const GRUPOS_CNPJ = ['Família', 'Sócios e familiares'];

export function formatarReais(centavos: number): string {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function formatarPercentual(valor: number): string {
  return valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%';
}

export function formatarMes(quando: string): string {
  return quando.split('-').reverse().join('/');
}

/** Mês corrente em São Paulo (UTC−3), no formato AAAA-MM. */
export function mesAtualSaoPaulo(agora: number = Date.now()): string {
  return new Date(agora - 3 * 60 * 60 * 1000).toISOString().slice(0, 7);
}

export function parseReais(texto: string): number {
  const t = texto.trim().replace(/^R\$\s*/, '');
  const brasileiro = /^(?:\d{1,7}|\d{1,3}(?:\.\d{3}){1,2})(?:,\d{1,2})?$/;
  const ponto = /^\d{1,7}\.\d{1,2}$/;
  if (!brasileiro.test(t) && !ponto.test(t)) throw new Error('Confira os valores. Use, por exemplo, 1.250,50.');
  const normalizado = (/\.\d{1,2}$/.test(t) ? t : t.replaceAll('.', '')).replace(',', '.');
  const centavos = Math.round(Number(normalizado) * 100);
  if (!centavos || centavos > 999999999) throw new Error('Informe uma mensalidade maior que zero e confira os dígitos.');
  return centavos;
}

/** Meses desde o ano 0 (AAAA × 12 + MM). */
export function numeroDoMes(quando: string): number {
  if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(quando)) throw new Error('Informe o mês e o ano do reajuste.');
  return Number(quando.slice(0, 4)) * 12 + Number(quando.slice(5));
}

export function somarMeses(quando: string, meses: number): string {
  const n = numeroDoMes(quando) - 1 + meses;
  return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`;
}

export function calcular(caso: Caso, agora: string = mesAtualSaoPaulo()): Resultado {
  if (caso.plano !== 'Individual' && caso.plano !== 'CNPJ') throw new Error('Escolha o tipo de plano.');
  if (caso.plano === 'CNPJ') {
    const vidas = Number(caso.vidas);
    if (!GRUPOS_CNPJ.includes(caso.grupo) || caso.vidas.trim() === '' || !Number.isInteger(vidas) || vidas < 1 || vidas > 29) {
      throw new Error('Este contrato exige análise individual dos documentos.');
    }
  }
  if (!caso.eventos.length || caso.eventos.length > 15) throw new Error('Confira os reajustes informados.');

  const base = parseReais(caso.base);
  const fim = caso.acumulado ? caso.fim : '';
  let anterior = base;
  let referencia = base;
  let total = 0;

  const linhas = caso.eventos.map((evento, i): Linha => {
    const mes = numeroDoMes(evento.quando);
    const ano = Math.floor((mes - 5) / 12);
    if (evento.quando > agora) throw new Error('Informe um reajuste que já ocorreu.');
    if (!(ano in INDICES_ANS)) throw new Error('Índice indisponível para esse período. Não usamos o índice de outro ano.');
    if (i > 0 && mes - numeroDoMes(caso.eventos[i - 1].quando) !== 12) {
      throw new Error('Inclua os reajustes anuais consecutivos, com 12 meses de intervalo.');
    }
    const atual = parseReais(evento.valor);
    const aplicado = (atual / anterior - 1) * 100;
    const teto = Math.round((referencia * (10000 + INDICES_ANS[ano])) / 10000);
    const diferenca = Math.max(0, atual - teto);
    const ultima = i === caso.eventos.length - 1;
    const meses = fim ? (ultima ? numeroDoMes(fim) - mes + 1 : 12) : 0;
    if (fim && (fim > agora || meses < 1 || meses > 12)) {
      throw new Error('Confira o último mês pago. Ele deve estar no período do último reajuste e não pode ser futuro.');
    }
    total += meses * diferenca;
    anterior = atual;
    referencia = Math.min(atual, teto);
    return { quando: evento.quando, ano, atual, aplicado, teto, diferenca, meses, taxa: INDICES_ANS[ano] / 100 };
  });

  if (caso.acumulado && !caso.fim) throw new Error('Selecione o último mês pago.');
  return { linhas, total, final: linhas[linhas.length - 1] };
}

export function temDiferenca(resultado: Resultado): boolean {
  return resultado.linhas.some((l) => l.diferenca > 0);
}
