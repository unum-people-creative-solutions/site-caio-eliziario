import { render, screen, fireEvent, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import CalculadoraReajuste from '@/components/calculadora/CalculadoraReajuste';

const openModal = vi.fn();
vi.mock('@/context/LeadContext', () => ({
  useLead: () => ({ openModal, tracking: {} }),
}));

const WA = 'https://wa.me/5511975335025?text=';
const scrollIntoView = vi.fn();

type Linha = { quando: string; valor: string };

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-29T15:00:00Z'));
  Element.prototype.scrollIntoView = scrollIntoView;
  vi.spyOn(crypto, 'randomUUID')
    .mockReturnValueOnce('3f2a9c1b-0000-4000-8000-000000000000')
    .mockReturnValueOnce('77aa88bb-0000-4000-8000-000000000000');
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function cartao() {
  return screen.getByRole('region', { name: 'Calculadora de reajuste' });
}

async function etapa1Individual(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('radio', { name: /Individual ou familiar/ }));
  await user.selectOptions(screen.getByLabelText('Qual foi o motivo do aumento?'), 'Reajuste anual');
  await user.click(screen.getByRole('button', { name: 'Continuar' }));
}

function mesesDoReajuste() {
  return screen.getAllByLabelText('Mês do reajuste') as HTMLInputElement[];
}

async function preencherEtapa2(
  user: ReturnType<typeof userEvent.setup>,
  base: string,
  linhas: Linha[],
  fim?: string,
) {
  await user.type(screen.getByLabelText('Mensalidade antes do primeiro aumento (R$)'), base);
  for (let i = 0; i < linhas.length; i++) {
    if (i > 0) await user.click(screen.getByRole('button', { name: '+ Incluir o ano seguinte' }));
    if (i === 0) fireEvent.change(mesesDoReajuste()[0], { target: { value: linhas[0].quando } });
    await user.type(screen.getAllByLabelText('Após o aumento (R$)')[i], linhas[i].valor);
  }
  if (fim !== undefined) {
    await user.click(screen.getByRole('checkbox', { name: 'Calcular também a diferença acumulada' }));
    fireEvent.change(screen.getByLabelText(/^Último mês pago/), { target: { value: fim } });
  }
}

async function etapa3(user: ReturnType<typeof userEvent.setup>, dados: { nome?: string; tel?: string; email?: string; operadora?: string } = {}) {
  await user.click(screen.getByRole('button', { name: 'Continuar' }));
  const { nome = 'Ana', tel = '(11) 98888-7777', email, operadora } = dados;
  if (nome) await user.type(screen.getByLabelText('Nome'), nome);
  if (tel) await user.type(screen.getByLabelText('WhatsApp com DDD'), tel);
  if (email) await user.type(screen.getByLabelText('E-mail (opcional)'), email);
  if (operadora) await user.type(screen.getByLabelText('Operadora (opcional)'), operadora);
}

async function ateResultado(
  user: ReturnType<typeof userEvent.setup>,
  linhas: Linha[],
  fim?: string,
) {
  await etapa1Individual(user);
  await preencherEtapa2(user, '1.000,00', linhas, fim);
  await etapa3(user);
  await user.click(screen.getByRole('button', { name: 'Registrar pedido e ver simulação' }));
}

const DUAS: Linha[] = [
  { quando: '2024-07', valor: '1.200,00' },
  { quando: '2025-07', valor: '1.300,00' },
];

describe('CalculadoraReajuste', () => {
  it('C2 individual mostra o motivo e o texto da lei', async () => {
    const user = userEvent.setup();
    render(<CalculadoraReajuste />);
    await user.click(screen.getByRole('radio', { name: /Individual ou familiar/ }));
    const motivo = screen.getByLabelText('Qual foi o motivo do aumento?');
    expect(within(motivo).getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Selecione',
      'Reajuste anual',
      'Mudança de idade, outros ou não sei',
    ]);
    expect(
      screen.getByText('Para planos médicos a partir de 1999 ou adaptados à Lei 9.656/98. Não inclui planos exclusivamente odontológicos.'),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Quantas pessoas estão no plano?')).not.toBeInTheDocument();
  });

  it('C3 continuar leva à etapa 2 com os campos e limites', async () => {
    const user = userEvent.setup();
    render(<CalculadoraReajuste />);
    await etapa1Individual(user);
    expect(screen.getByText('Etapa 2 de 3')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Quanto você pagava?' })).toBeInTheDocument();
    expect(
      screen.getByText('Use o valor total do mesmo grupo de pessoas, sem coparticipação, juros ou cobranças retroativas.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Mensalidade antes do primeiro aumento (R$)')).toHaveAttribute('placeholder', 'Ex. 1.000,00');
    const mes = mesesDoReajuste()[0];
    expect(mes).toHaveAttribute('type', 'month');
    expect(mes).toHaveAttribute('min', '2012-05');
    expect(mes).toHaveAttribute('max', '2026-12');
    expect(screen.getByLabelText('Após o aumento (R$)')).toHaveAttribute('placeholder', 'Ex. 1.200,00');
    expect(screen.getByRole('checkbox', { name: 'Calcular também a diferença acumulada' })).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Voltar' })).toBeInTheDocument();
  });

  it('C4 incluir o ano seguinte acrescenta o mês mais 12 e some com 15 linhas', async () => {
    const user = userEvent.setup();
    render(<CalculadoraReajuste />);
    await etapa1Individual(user);
    // 2026-01 está a menos de 12 meses de 2026-12: sem botão
    fireEvent.change(mesesDoReajuste()[0], { target: { value: '2026-01' } });
    expect(screen.queryByRole('button', { name: '+ Incluir o ano seguinte' })).not.toBeInTheDocument();
    fireEvent.change(mesesDoReajuste()[0], { target: { value: '2025-12' } });
    await user.click(screen.getByRole('button', { name: '+ Incluir o ano seguinte' }));
    expect(mesesDoReajuste()).toHaveLength(2);
    expect(mesesDoReajuste()[1]).toHaveValue('2026-12');
    expect(mesesDoReajuste()[1]).toHaveAttribute('readonly');
    expect(screen.getAllByLabelText('Após o aumento (R$)')[1]).toHaveValue('');
    // com 15 linhas o botão some
    fireEvent.change(mesesDoReajuste()[0], { target: { value: '2012-05' } });
    for (let i = 2; i < 15; i++) await user.click(screen.getByRole('button', { name: '+ Incluir o ano seguinte' }));
    expect(mesesDoReajuste()).toHaveLength(15);
    expect(mesesDoReajuste()[14]).toHaveValue('2026-05');
    expect(screen.queryByRole('button', { name: '+ Incluir o ano seguinte' })).not.toBeInTheDocument();
  });

  it('C5 remover último ano tira a última linha e limpa o último mês pago', async () => {
    const user = userEvent.setup();
    render(<CalculadoraReajuste />);
    await etapa1Individual(user);
    expect(screen.queryByRole('button', { name: 'Remover último ano' })).not.toBeInTheDocument();
    await preencherEtapa2(user, '1.000,00', DUAS, '2026-06');
    expect(screen.getByLabelText(/^Último mês pago/)).toHaveValue('2026-06');
    await user.click(screen.getByRole('button', { name: 'Remover último ano' }));
    expect(mesesDoReajuste()).toHaveLength(1);
    expect(screen.getByLabelText(/^Último mês pago/)).toHaveValue('');
    expect(screen.queryByRole('button', { name: 'Remover último ano' })).not.toBeInTheDocument();
  });

  it('C6 mudar a primeira linha move as seguintes', async () => {
    const user = userEvent.setup();
    render(<CalculadoraReajuste />);
    await etapa1Individual(user);
    fireEvent.change(mesesDoReajuste()[0], { target: { value: '2022-07' } });
    await user.click(screen.getByRole('button', { name: '+ Incluir o ano seguinte' }));
    await user.click(screen.getByRole('button', { name: '+ Incluir o ano seguinte' }));
    fireEvent.change(mesesDoReajuste()[0], { target: { value: '2021-03' } });
    expect(mesesDoReajuste().map((m) => m.value)).toEqual(['2021-03', '2022-03', '2023-03']);
  });

  it('C7 a caixa do acumulado mostra e limpa o último mês pago', async () => {
    const user = userEvent.setup();
    render(<CalculadoraReajuste />);
    await etapa1Individual(user);
    fireEvent.change(mesesDoReajuste()[0], { target: { value: '2024-07' } });
    expect(screen.queryByLabelText(/^Último mês pago/)).not.toBeInTheDocument();
    const caixa = screen.getByRole('checkbox', { name: 'Calcular também a diferença acumulada' });
    await user.click(caixa);
    const fim = screen.getByLabelText(/^Último mês pago/);
    expect(fim).toHaveAttribute('type', 'month');
    expect(fim).toHaveAttribute('min', '2024-07');
    expect(fim).toHaveAttribute('max', '2026-12');
    expect(screen.getByText('Consideramos pagamentos mensais sem interrupção desde o primeiro reajuste informado.')).toBeInTheDocument();
    fireEvent.change(fim, { target: { value: '2025-03' } });
    await user.click(caixa);
    expect(screen.queryByLabelText(/^Último mês pago/)).not.toBeInTheDocument();
    await user.click(caixa);
    expect(screen.getByLabelText(/^Último mês pago/)).toHaveValue('');
  });

  it('C12 a etapa 2 mostra o erro num alerta e não avança', async () => {
    const user = userEvent.setup();
    render(<CalculadoraReajuste />);
    await etapa1Individual(user);
    await preencherEtapa2(user, '1.000,00', [{ quando: '2024-07', valor: 'abc' }]);
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Confira os valores. Use, por exemplo, 1.250,50.');
    expect(screen.getByText('Etapa 2 de 3')).toBeInTheDocument();

    const valor = screen.getByLabelText('Após o aumento (R$)');
    await user.clear(valor);
    await user.type(valor, '1.200,00');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: 'Calcular também a diferença acumulada' }));
    // o campo obrigatório vazio é contornado pelo submit direto do formulário
    fireEvent.submit(screen.getByRole('button', { name: 'Continuar' }).closest('form')!);
    expect(screen.getByRole('alert')).toHaveTextContent('Selecione o último mês pago.');
    expect(screen.getByText('Etapa 2 de 3')).toBeInTheDocument();
  });

  it('C13 continuar válido leva à etapa 3 com os campos', async () => {
    const user = userEvent.setup();
    render(<CalculadoraReajuste />);
    await etapa1Individual(user);
    await preencherEtapa2(user, '1.000,00', DUAS);
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByText('Etapa 3 de 3')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Seu contato' })).toBeInTheDocument();
    expect(screen.getByLabelText('Nome')).toBeRequired();
    const tel = screen.getByLabelText('WhatsApp com DDD');
    expect(tel).toBeRequired();
    expect(tel).toHaveAttribute('placeholder', '(11) 99999-9999');
    expect(tel).toHaveAttribute('maxlength', '20');
    expect(screen.getByLabelText('E-mail (opcional)')).not.toBeRequired();
    expect(screen.getByLabelText('E-mail (opcional)')).toHaveAttribute('maxlength', '150');
    expect(screen.getByLabelText('Operadora (opcional)')).toHaveAttribute('maxlength', '80');
    expect(screen.getByRole('button', { name: 'Registrar pedido e ver simulação' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Voltar' })).toBeInTheDocument();
  });

  it('C14 a etapa 3 mostra o texto do escritório sem política nem aceite', async () => {
    const user = userEvent.setup();
    render(<CalculadoraReajuste />);
    await etapa1Individual(user);
    await preencherEtapa2(user, '1.000,00', DUAS);
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(
      screen.getByText('O escritório receberá seu pedido e os dados da simulação. Em seguida, você poderá iniciar a conversa pelo WhatsApp.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Não informe dados médicos.')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByText(/Política de Privacidade/)).not.toBeInTheDocument();
    expect(screen.queryByText(/90 dias/)).not.toBeInTheDocument();
    expect(screen.queryByText(/corrigir ou excluir/)).not.toBeInTheDocument();
  });

  it('C15 sem nome ou WhatsApp o resultado não aparece', async () => {
    const user = userEvent.setup();
    render(<CalculadoraReajuste />);
    await etapa1Individual(user);
    await preencherEtapa2(user, '1.000,00', DUAS);
    await etapa3(user, { nome: '', tel: '(11) 98888-7777' });
    fireEvent.submit(screen.getByRole('button', { name: 'Registrar pedido e ver simulação' }).closest('form')!);
    expect(screen.queryByRole('heading', { name: 'Sua simulação' })).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Nome'), '   ');
    await user.clear(screen.getByLabelText('WhatsApp com DDD'));
    await user.type(screen.getByLabelText('Nome'), 'Ana');
    fireEvent.submit(screen.getByRole('button', { name: 'Registrar pedido e ver simulação' }).closest('form')!);
    expect(screen.queryByRole('heading', { name: 'Sua simulação' })).not.toBeInTheDocument();
    expect(screen.getByText('Etapa 3 de 3')).toBeInTheDocument();
  });

  it('C39 nome ou WhatsApp só com espaços mostra o aviso e não avança', async () => {
    const user = userEvent.setup();
    render(<CalculadoraReajuste />);
    await etapa1Individual(user);
    await preencherEtapa2(user, '1.000,00', DUAS);
    await etapa3(user, { nome: '   ', tel: '(11) 98888-7777' });
    await user.click(screen.getByRole('button', { name: 'Registrar pedido e ver simulação' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Informe seu nome e WhatsApp.');
    expect(screen.getByText('Etapa 3 de 3')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Sua simulação' })).not.toBeInTheDocument();
    await user.clear(screen.getByLabelText('Nome'));
    await user.type(screen.getByLabelText('Nome'), 'Ana');
    await user.clear(screen.getByLabelText('WhatsApp com DDD'));
    await user.type(screen.getByLabelText('WhatsApp com DDD'), '  ');
    await user.click(screen.getByRole('button', { name: 'Registrar pedido e ver simulação' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Informe seu nome e WhatsApp.');
    expect(screen.queryByRole('heading', { name: 'Sua simulação' })).not.toBeInTheDocument();
  });

  it('C16 o resultado mostra o código, o título e as linhas', async () => {
    const user = userEvent.setup();
    render(<CalculadoraReajuste />);
    await ateResultado(user, DUAS, '2026-06');
    expect(screen.getByText('Solicitação registrada · 3f2a9c1b')).toBeInTheDocument();
    expect(screen.queryByText(/^Etapa/)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Sua simulação' })).toBeInTheDocument();
    expect(screen.getByText('Comparação com o teto anual dos planos individuais regulamentados.')).toBeInTheDocument();
    expect(screen.getByText('07/2024 · Reajuste de 20,00%')).toBeInTheDocument();
    const linha1 = screen.getByText('07/2024 · Reajuste de 20,00%').closest('div')!;
    expect(linha1).toHaveTextContent('Mensalidade R$ 1.200,00');
    expect(linha1).toHaveTextContent('ANS 6,91% · Referência R$ 1.069,10');
    expect(linha1).toHaveTextContent('12 mês(es) · Diferença R$ 1.570,80');
    const linha2 = screen.getByText('07/2025 · Reajuste de 8,33%').closest('div')!;
    expect(linha2).toHaveTextContent('Mensalidade R$ 1.300,00');
    expect(linha2).toHaveTextContent('ANS 6,06% · Referência R$ 1.133,89');
    expect(linha2).toHaveTextContent('12 mês(es) · Diferença R$ 1.993,32');
  });

  it('C17 resumo com acumulado', async () => {
    const user = userEvent.setup();
    render(<CalculadoraReajuste />);
    await ateResultado(user, DUAS, '2026-06');
    expect(screen.getByText('Quanto você pode ter pago a mais?')).toBeInTheDocument();
    expect(screen.getByText('R$ 3.564,12')).toBeInTheDocument();
    expect(screen.getByText('Estimativa de 07/2024 a 06/2026')).toBeInTheDocument();
    expect(screen.getByText(/Diferença mensal atual/).closest('div')).toHaveTextContent('Diferença mensal atual R$ 166,11');
    expect(
      screen.getByText('Esse valor é uma estimativa. Uma eventual restituição depende da análise do contrato e dos pagamentos.'),
    ).toBeInTheDocument();
  });

  it('C18 resumo com diferença mensal estimada', async () => {
    const user = userEvent.setup();
    render(<CalculadoraReajuste />);
    await ateResultado(user, DUAS);
    expect(screen.getByText('Diferença mensal estimada').closest('div')).toHaveTextContent('Diferença mensal estimadaR$ 166,11');
    expect(screen.queryByText('Quanto você pode ter pago a mais?')).not.toBeInTheDocument();
    expect(screen.queryByText(/Esse valor é uma estimativa/)).not.toBeInTheDocument();
  });

  it('C19 resumo com diferença só em reajuste anterior', async () => {
    const user = userEvent.setup();
    render(<CalculadoraReajuste />);
    await ateResultado(user, [
      { quando: '2024-07', valor: '1.200,00' },
      { quando: '2025-07', valor: '1.100,00' },
    ]);
    expect(screen.getByText('Houve diferença em reajuste anterior')).toBeInTheDocument();
    expect(screen.getByText('A mensalidade atual está dentro da referência. Consulte os períodos abaixo.')).toBeInTheDocument();
    expect(screen.queryByText('Diferença mensal estimada')).not.toBeInTheDocument();
  });

  it('C20 resumo dentro da referência e os textos finais', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<CalculadoraReajuste />);
    await ateResultado(user, [{ quando: '2024-07', valor: '1.050,00' }]);
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('✓ Sua mensalidade ficou dentro da referência');
    expect(status).toHaveTextContent('Nos reajustes informados, nenhuma mensalidade superou o valor de referência da simulação.');
    expect(status).toHaveTextContent('Diferença estimada R$ 0,00');
    expect(screen.getByText('Outros reajustes e cláusulas do contrato podem precisar de análise individual.')).toBeInTheDocument();
    expect(screen.queryByText('A diferença não comprova abuso nem garante devolução.')).not.toBeInTheDocument();
    unmount();

    render(<CalculadoraReajuste />);
    await ateResultado(user, DUAS);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByText('A diferença não comprova abuso nem garante devolução.')).toBeInTheDocument();
    expect(screen.queryByText('Outros reajustes e cláusulas do contrato podem precisar de análise individual.')).not.toBeInTheDocument();
  });

  it('C21 voltar mantém as respostas', async () => {
    const user = userEvent.setup();
    render(<CalculadoraReajuste />);
    await etapa1Individual(user);
    await preencherEtapa2(user, '1.000,00', DUAS);
    await etapa3(user, { nome: 'Ana', tel: '11988887777' });
    await user.click(screen.getByRole('button', { name: 'Voltar' }));
    expect(screen.getByText('Etapa 2 de 3')).toBeInTheDocument();
    expect(screen.getByLabelText('Mensalidade antes do primeiro aumento (R$)')).toHaveValue('1.000,00');
    expect(mesesDoReajuste().map((m) => m.value)).toEqual(['2024-07', '2025-07']);
    expect(screen.getAllByLabelText('Após o aumento (R$)').map((i) => (i as HTMLInputElement).value)).toEqual(['1.200,00', '1.300,00']);
    await user.click(screen.getByRole('button', { name: 'Voltar' }));
    expect(screen.getByText('Etapa 1 de 3')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Individual ou familiar/ })).toBeChecked();
    expect(screen.getByLabelText('Qual foi o motivo do aumento?')).toHaveValue('anual');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByLabelText('Nome')).toHaveValue('Ana');
    expect(screen.getByLabelText('WhatsApp com DDD')).toHaveValue('11988887777');
  });

  it('C22 nova simulação limpa tudo e gera outro código', async () => {
    const user = userEvent.setup();
    render(<CalculadoraReajuste />);
    await ateResultado(user, DUAS);
    expect(screen.getByText('Solicitação registrada · 3f2a9c1b')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Realizar nova simulação' }));
    expect(screen.getByText('Etapa 1 de 3')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Individual ou familiar/ })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: /Pelo CNPJ ou MEI/ })).not.toBeChecked();
    await etapa1Individual(user);
    expect(screen.getByLabelText('Mensalidade antes do primeiro aumento (R$)')).toHaveValue('');
    expect(mesesDoReajuste()).toHaveLength(1);
    expect(mesesDoReajuste()[0]).toHaveValue('');
    await preencherEtapa2(user, '1.000,00', DUAS);
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByLabelText('Nome')).toHaveValue('');
    expect(screen.getByLabelText('WhatsApp com DDD')).toHaveValue('');
    await user.type(screen.getByLabelText('Nome'), 'Ana');
    await user.type(screen.getByLabelText('WhatsApp com DDD'), '11988887777');
    await user.click(screen.getByRole('button', { name: 'Registrar pedido e ver simulação' }));
    expect(screen.getByText('Solicitação registrada · 77aa88bb')).toBeInTheDocument();
  });

  it('C23 a troca de etapa rola até o cartão', async () => {
    const user = userEvent.setup();
    render(<CalculadoraReajuste />);
    expect(scrollIntoView).not.toHaveBeenCalled();
    await etapa1Individual(user);
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView.mock.contexts[0]).toBe(cartao());
    expect(scrollIntoView).toHaveBeenLastCalledWith({ block: 'start' });
    await preencherEtapa2(user, '1.000,00', DUAS);
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
    expect(scrollIntoView.mock.contexts[1]).toBe(cartao());
  });

  it('C26 CNPJ mostra pessoas, quem usa e o texto de comparação', async () => {
    const user = userEvent.setup();
    render(<CalculadoraReajuste />);
    await user.click(screen.getByRole('radio', { name: /Pelo CNPJ ou MEI/ }));
    const vidas = screen.getByLabelText('Quantas pessoas estão no plano?');
    expect(vidas).toHaveAttribute('type', 'number');
    expect(vidas).toHaveAttribute('min', '1');
    expect(vidas).toHaveAttribute('max', '999999');
    expect(vidas).toHaveAttribute('placeholder', 'Inclua os dependentes');
    expect(vidas).toBeRequired();
    const grupo = screen.getByLabelText('Quem usa o plano?');
    expect(within(grupo).getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Selecione',
      'Só eu ou minha família',
      'Sócios e familiares',
      'Também há funcionários',
      'Outra composição ou não sei',
    ]);
    expect(screen.getByLabelText('Qual foi o motivo do aumento?')).toBeInTheDocument();
    expect(screen.getByText('Para famílias em planos empresariais, o índice individual serve apenas como comparação.')).toBeInTheDocument();
    expect(screen.queryByText(/Lei 9\.656\/98/)).not.toBeInTheDocument();
  });

  it('C27 trocar o tipo de plano esvazia as respostas', async () => {
    const user = userEvent.setup();
    render(<CalculadoraReajuste />);
    await user.click(screen.getByRole('radio', { name: /Pelo CNPJ ou MEI/ }));
    await user.type(screen.getByLabelText('Quantas pessoas estão no plano?'), '3');
    await user.selectOptions(screen.getByLabelText('Quem usa o plano?'), 'Só eu ou minha família');
    await user.selectOptions(screen.getByLabelText('Qual foi o motivo do aumento?'), 'Reajuste anual');
    await user.click(screen.getByRole('radio', { name: /Individual ou familiar/ }));
    expect(screen.getByLabelText('Qual foi o motivo do aumento?')).toHaveValue('');
    await user.click(screen.getByRole('radio', { name: /Pelo CNPJ ou MEI/ }));
    expect(screen.getByLabelText('Quantas pessoas estão no plano?')).toHaveValue(null);
    expect(screen.getByLabelText('Quem usa o plano?')).toHaveValue('');
    expect(screen.getByLabelText('Qual foi o motivo do aumento?')).toHaveValue('');
  });

  it('C28 os 4 gatilhos mostram precisa de análise e 29 pessoas seguem', async () => {
    const user = userEvent.setup();
    const NOTA = 'Este caso precisa de conferência do contrato e dos boletos. O índice individual, sozinho, não permite avaliar esse aumento.';
    const precisa = () => {
      expect(screen.getByText(NOTA)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Rever respostas' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Conversar pelo WhatsApp' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Continuar' })).not.toBeInTheDocument();
      expect(screen.queryByText(/Lei 9\.656\/98|serve apenas como comparação/)).not.toBeInTheDocument();
      // como na captura, o campo do motivo some enquanto o caso pede análise
      expect(screen.queryByLabelText('Qual foi o motivo do aumento?')).not.toBeInTheDocument();
    };
    render(<CalculadoraReajuste />);
    // motivo "outro" no individual
    await user.click(screen.getByRole('radio', { name: /Individual ou familiar/ }));
    await user.selectOptions(screen.getByLabelText('Qual foi o motivo do aumento?'), 'Mudança de idade, outros ou não sei');
    precisa();

    await user.click(screen.getByRole('radio', { name: /Pelo CNPJ ou MEI/ }));
    expect(screen.queryByText(NOTA)).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Qual foi o motivo do aumento?'), 'Reajuste anual');
    await user.selectOptions(screen.getByLabelText('Quem usa o plano?'), 'Só eu ou minha família');
    const vidas = screen.getByLabelText('Quantas pessoas estão no plano?');
    await user.type(vidas, '29');
    expect(screen.queryByText(NOTA)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeInTheDocument();
    await user.clear(vidas);
    await user.type(vidas, '30');
    precisa();
    await user.clear(vidas);
    await user.type(vidas, '5');
    await user.selectOptions(screen.getByLabelText('Quem usa o plano?'), 'Também há funcionários');
    precisa();
    await user.selectOptions(screen.getByLabelText('Quem usa o plano?'), 'Outra composição ou não sei');
    precisa();
    await user.selectOptions(screen.getByLabelText('Quem usa o plano?'), 'Sócios e familiares');
    expect(screen.queryByText(NOTA)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByText('Etapa 2 de 3')).toBeInTheDocument();
  });

  it('C29 rever respostas esvazia e devolve o continuar', async () => {
    const user = userEvent.setup();
    render(<CalculadoraReajuste />);
    await user.click(screen.getByRole('radio', { name: /Individual ou familiar/ }));
    await user.selectOptions(screen.getByLabelText('Qual foi o motivo do aumento?'), 'Mudança de idade, outros ou não sei');
    await user.click(screen.getByRole('button', { name: 'Rever respostas' }));
    expect(screen.getByLabelText('Qual foi o motivo do aumento?')).toHaveValue('');
    expect(screen.getByRole('radio', { name: /Individual ou familiar/ })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: /Pelo CNPJ ou MEI/ }));
    await user.type(screen.getByLabelText('Quantas pessoas estão no plano?'), '40');
    await user.selectOptions(screen.getByLabelText('Quem usa o plano?'), 'Só eu ou minha família');
    await user.click(screen.getByRole('button', { name: 'Rever respostas' }));
    expect(screen.getByLabelText('Quantas pessoas estão no plano?')).toHaveValue(null);
    expect(screen.getByLabelText('Quem usa o plano?')).toHaveValue('');
    expect(screen.getByLabelText('Qual foi o motivo do aumento?')).toHaveValue('');
    expect(screen.getByRole('radio', { name: /Pelo CNPJ ou MEI/ })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeInTheDocument();
  });

  it('C30 conversar pelo WhatsApp chama openModal com o texto de orientação', async () => {
    const user = userEvent.setup();
    render(<CalculadoraReajuste />);
    await user.click(screen.getByRole('radio', { name: /Individual ou familiar/ }));
    await user.selectOptions(screen.getByLabelText('Qual foi o motivo do aumento?'), 'Mudança de idade, outros ou não sei');
    await user.click(screen.getByRole('button', { name: 'Conversar pelo WhatsApp' }));
    expect(openModal).toHaveBeenCalledTimes(1);
    expect(openModal).toHaveBeenCalledWith(
      WA + encodeURIComponent('Olá, preciso de orientação sobre o tipo de reajuste do meu plano de saúde.'),
    );
  });

  it('C31 resultado de CNPJ mostra os textos de simulação hipotética', async () => {
    const user = userEvent.setup();
    render(<CalculadoraReajuste />);
    await user.click(screen.getByRole('radio', { name: /Pelo CNPJ ou MEI/ }));
    await user.type(screen.getByLabelText('Quantas pessoas estão no plano?'), '3');
    await user.selectOptions(screen.getByLabelText('Quem usa o plano?'), 'Só eu ou minha família');
    await user.selectOptions(screen.getByLabelText('Qual foi o motivo do aumento?'), 'Reajuste anual');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await preencherEtapa2(user, '1.000,00', DUAS);
    await etapa3(user);
    await user.click(screen.getByRole('button', { name: 'Registrar pedido e ver simulação' }));
    expect(
      screen.getByText('Simulação hipotética com o índice individual. O plano empresarial não tem esse teto automático.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Quando o CNPJ atende uma família, a análise do contrato pode indicar um possível “falso coletivo”. A quantidade de pessoas, por si só, não basta. A diferença não comprova abuso nem garante devolução.',
      ),
    ).toBeInTheDocument();
  });

  it('C33 conferir mensagem mostra o texto exato', async () => {
    const user = userEvent.setup();
    render(<CalculadoraReajuste />);
    await etapa1Individual(user);
    await preencherEtapa2(user, '1.000,00', [{ quando: '2024-07', valor: '1.200,00' }]);
    await etapa3(user, { nome: 'Ana', tel: '11988887777', email: 'ana@exemplo.com', operadora: 'Unimed' });
    await user.click(screen.getByRole('button', { name: 'Registrar pedido e ver simulação' }));
    const resumo = screen.getByText('Conferir mensagem');
    expect(resumo.tagName).toBe('SUMMARY');
    await user.click(resumo);
    const esperado = [
      'Olá, sou Ana. Gostaria de analisar o reajuste do meu plano de saúde.',
      'Pedido nº 3f2a9c1b',
      'WhatsApp: 11988887777',
      'E-mail: ana@exemplo.com',
      'Plano individual ou familiar',
      'Operadora: Unimed',
      'Mensalidade inicial: R$ 1.000,00',
      'Mensalidade atual: R$ 1.200,00',
      'Referência pela ANS: R$ 1.069,10',
      'Diferença mensal estimada: R$ 130,90',
      'Acumulado não calculado.',
      '',
      '07/2024 · Reajuste de 20,00% · ANS 6,91%',
      'A estimativa não garante restituição.',
    ].join('\n');
    const texto = resumo.closest('details')!.querySelector('p')!;
    expect(texto.textContent).toBe(esperado);
  });

  it('C34 mostra o aviso de compartilhamento', async () => {
    const user = userEvent.setup();
    render(<CalculadoraReajuste />);
    await ateResultado(user, DUAS);
    expect(
      screen.getByText(
        'Ao abrir o WhatsApp, você compartilha seu nome, o código do pedido e os dados da simulação, incluindo valores. Confira a mensagem e toque em Enviar.',
      ),
    ).toBeInTheDocument();
  });

  it('C35 o botão do resultado chama openModal com a mensagem', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<CalculadoraReajuste />);
    await ateResultado(user, DUAS);
    const texto = screen.getByText('Conferir mensagem').closest('details')!.querySelector('p')!.textContent!;
    expect(texto.startsWith('Olá, sou Ana.')).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Enviar resumo pelo WhatsApp' }));
    expect(openModal).toHaveBeenCalledTimes(1);
    expect(openModal).toHaveBeenCalledWith(WA + encodeURIComponent(texto));
    expect(screen.queryByRole('button', { name: 'Falar com um advogado' })).not.toBeInTheDocument();
    unmount();

    render(<CalculadoraReajuste />);
    await ateResultado(user, [{ quando: '2024-07', valor: '1.050,00' }]);
    expect(screen.queryByRole('button', { name: 'Enviar resumo pelo WhatsApp' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Falar com um advogado' }));
    expect(openModal).toHaveBeenCalledTimes(2);
    expect(openModal.mock.calls[1][0].startsWith(WA)).toBe(true);
  });

  it('C36 não faz requisição nem grava nada', async () => {
    const user = userEvent.setup();
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    render(<CalculadoraReajuste />);
    await ateResultado(user, DUAS, '2026-06');
    expect(screen.getByRole('heading', { name: 'Sua simulação' })).toBeInTheDocument();
    expect(global.fetch).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
    expect(document.cookie).toBe('');
  });
});
