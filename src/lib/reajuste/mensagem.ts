import { formatarMes, formatarPercentual, formatarReais, parseReais, type Caso, type Resultado } from './calculo';

export const WHATSAPP_ESCRITORIO = '5511975335025';

export function urlWhatsapp(texto: string): string {
  return `https://wa.me/${WHATSAPP_ESCRITORIO}?text=${encodeURIComponent(texto)}`;
}

interface DadosMensagem {
  caso: Caso;
  resultado: Resultado;
  nome: string;
  telefone: string;
  email: string;
  codigo: string;
}

export function montarMensagem({ caso, resultado, nome, telefone, email, codigo }: DadosMensagem): string {
  const final = resultado.final;
  const cnpj = caso.plano === 'CNPJ';
  const operadora = caso.operadora.trim();
  const acumulado = caso.acumulado && caso.fim;
  const meses = resultado.linhas.reduce((soma, l) => soma + l.meses, 0);
  const variasLinhas = resultado.linhas.length > 1;

  const linhas = [
    `Olá, sou ${nome.trim()}. Gostaria de analisar o reajuste do meu plano de saúde.`,
    `Pedido nº ${codigo}`,
    `WhatsApp: ${telefone.trim()}`,
    email.trim() ? `E-mail: ${email.trim()}` : '',
    cnpj ? `Plano pelo CNPJ · ${caso.vidas} pessoa(s) · ${caso.grupo}` : 'Plano individual ou familiar',
    operadora ? `Operadora: ${operadora}` : '',
    `Mensalidade inicial: ${formatarReais(parseReais(caso.base))}`,
    `Mensalidade atual: ${formatarReais(final.atual)}`,
    `Referência pela ANS: ${formatarReais(final.teto)}`,
    `Diferença mensal estimada: ${formatarReais(final.diferenca)}`,
    acumulado
      ? `Diferença acumulada de ${formatarMes(resultado.linhas[0].quando)} a ${formatarMes(caso.fim)} (${meses} meses): ${formatarReais(resultado.total)}`
      : 'Acumulado não calculado.',
    ...resultado.linhas.map(
      (l) =>
        `\n${formatarMes(l.quando)} · Reajuste de ${formatarPercentual(l.aplicado)} · ANS ${formatarPercentual(l.taxa)}` +
        (variasLinhas
          ? `\nMensalidade ${formatarReais(l.atual)} · Referência ${formatarReais(l.teto)}` +
            (acumulado ? ` · Diferença no período ${formatarReais(l.diferenca * l.meses)}` : '')
          : ''),
    ),
    (cnpj ? 'Comparação hipotética com o índice individual. ' : '') + 'A estimativa não garante restituição.',
  ];

  return linhas.filter(Boolean).join('\n').replaceAll('\u00a0', ' ');
}
