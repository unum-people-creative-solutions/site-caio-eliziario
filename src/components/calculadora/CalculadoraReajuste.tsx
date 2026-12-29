"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLead } from "@/context/LeadContext";
import {
  calcular,
  formatarMes,
  formatarPercentual,
  formatarReais,
  mesAtualSaoPaulo,
  numeroDoMes,
  somarMeses,
  temDiferenca,
  type Caso,
  type Evento,
  type Plano,
  type Resultado,
} from "@/lib/reajuste/calculo";
import { montarMensagem, urlWhatsapp } from "@/lib/reajuste/mensagem";
import styles from "./calculadora.module.css";

const CASO_VAZIO: Caso = {
  plano: "",
  grupo: "",
  vidas: "",
  base: "",
  operadora: "",
  eventos: [{ quando: "", valor: "" }],
  fim: "",
  acumulado: false,
};

const TITULOS = ["", "Como você contratou o plano?", "Quanto você pagava?", "Seu contato", "Sua simulação"];
const MES_VALIDO = /^20\d\d-(0[1-9]|1[0-2])$/;

export default function CalculadoraReajuste() {
  const { openModal } = useLead();
  const [caso, setCaso] = useState<Caso>(CASO_VAZIO);
  const [motivo, setMotivo] = useState("");
  const [etapa, setEtapa] = useState(1);
  const [erro, setErro] = useState("");
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [email, setEmail] = useState("");
  const [codigo, setCodigo] = useState("");
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const cartaoRef = useRef<HTMLElement>(null);
  const rolar = useRef(false);

  useEffect(() => {
    if (!rolar.current) return;
    rolar.current = false;
    cartaoRef.current?.scrollIntoView({ block: "start" });
  }, [etapa]);

  const mesAtual = mesAtualSaoPaulo();
  const cnpj = caso.plano === "CNPJ";
  const eventos = caso.eventos;
  const ultimoMes = eventos[eventos.length - 1]?.quando || "";
  const precisaAnalise =
    motivo === "outro" || (cnpj && (Number(caso.vidas) >= 30 || caso.grupo === "Funcionários" || caso.grupo === "Outros"));
  const podeIncluirAno =
    MES_VALIDO.test(ultimoMes) && numeroDoMes(ultimoMes) + 12 <= numeroDoMes(mesAtual) && eventos.length < 15;

  function atualizar(parcial: Partial<Caso>) {
    setCaso((atual) => ({ ...atual, ...parcial }));
    setErro("");
  }

  function irPara(proxima: number) {
    setErro("");
    rolar.current = true;
    setEtapa(proxima);
  }

  function mudarEvento(indice: number, parcial: Partial<Evento>) {
    let novos = eventos.map((e, i) => (i === indice ? { ...e, ...parcial } : e));
    if (parcial.quando && indice === 0 && MES_VALIDO.test(parcial.quando)) {
      const primeiro = parcial.quando;
      novos = novos.map((e, i) => (i === 0 ? e : { ...e, quando: somarMeses(primeiro, 12 * i) }));
    }
    atualizar({ eventos: novos, ...("quando" in parcial ? { fim: "" } : {}) });
  }

  function escolherPlano(plano: Plano) {
    atualizar({ plano, grupo: "", vidas: "" });
    setMotivo("");
  }

  function novaSimulacao() {
    setCaso(CASO_VAZIO);
    setMotivo("");
    setNome("");
    setTelefone("");
    setEmail("");
    setCodigo("");
    setResultado(null);
    irPara(1);
  }

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (etapa === 1) {
      const completo = caso.plano && motivo && (!cnpj || (caso.vidas && caso.grupo));
      if (completo && !precisaAnalise) irPara(2);
      return;
    }
    try {
      const calculado = calcular(caso, mesAtual);
      if (etapa === 2) return irPara(3);
      if (!nome.trim() || !telefone.trim()) return setErro("Informe seu nome e WhatsApp.");
      setCodigo((atual) => atual || crypto.randomUUID().slice(0, 8));
      setResultado(calculado);
      irPara(4);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Confira os dados informados.");
    }
  }

  const diferenca = resultado ? temDiferenca(resultado) : false;
  const final = resultado?.final;
  const mensagem = resultado
    ? montarMensagem({ caso, resultado, nome, telefone, email, codigo })
    : "";

  return (
    <section ref={cartaoRef} aria-label="Calculadora de reajuste" className={styles.cartao}>
      <div className={styles.progresso}>
        {[1, 2, 3].map((n) => (
          <i key={n} className={n <= etapa ? styles.on : undefined} />
        ))}
      </div>
      <small>{etapa < 4 ? `Etapa ${etapa} de 3` : `Solicitação registrada · ${codigo}`}</small>
      <h2>{TITULOS[etapa]}</h2>

      {etapa < 4 ? (
        <form key={etapa} onSubmit={enviar}>
          {etapa === 1 && (
            <>
              {(["Individual", "CNPJ"] as const).map((plano) => (
                <label key={plano} className={`${styles.escolha} ${caso.plano === plano ? styles.ativa : ""}`}>
                  <input
                    required
                    type="radio"
                    name="plano"
                    checked={caso.plano === plano}
                    onChange={() => escolherPlano(plano)}
                  />
                  <span>
                    {plano === "CNPJ" ? "Pelo CNPJ ou MEI" : "Individual ou familiar"}
                    <small>{plano === "CNPJ" ? "Contratado em nome de uma empresa." : "Contratado diretamente no CPF."}</small>
                  </span>
                </label>
              ))}
              {cnpj && (
                <>
                  <label>
                    Quantas pessoas estão no plano?
                    <input
                      required
                      type="number"
                      min="1"
                      max="999999"
                      placeholder="Inclua os dependentes"
                      value={caso.vidas}
                      onChange={(e) => atualizar({ vidas: e.target.value })}
                    />
                  </label>
                  <label>
                    Quem usa o plano?
                    <select required value={caso.grupo} onChange={(e) => atualizar({ grupo: e.target.value })}>
                      <option value="">Selecione</option>
                      <option value="Família">Só eu ou minha família</option>
                      <option value="Sócios e familiares">Sócios e familiares</option>
                      <option value="Funcionários">Também há funcionários</option>
                      <option value="Outros">Outra composição ou não sei</option>
                    </select>
                  </label>
                </>
              )}
              {caso.plano && !precisaAnalise && (
                <label>
                  Qual foi o motivo do aumento?
                  <select
                    required
                    value={motivo}
                    onChange={(e) => {
                      setMotivo(e.target.value);
                      setErro("");
                    }}
                  >
                    <option value="">Selecione</option>
                    <option value="anual">Reajuste anual</option>
                    <option value="outro">Mudança de idade, outros ou não sei</option>
                  </select>
                </label>
              )}
              {precisaAnalise ? (
                <div className={styles.nota}>
                  Este caso precisa de conferência do contrato e dos boletos. O índice individual, sozinho, não permite avaliar
                  esse aumento.
                  <button
                    type="button"
                    className={styles.voltar}
                    onClick={() => {
                      setMotivo("");
                      atualizar({ grupo: "", vidas: "" });
                    }}
                  >
                    Rever respostas
                  </button>
                  <button
                    type="button"
                    className={styles.cta}
                    onClick={() =>
                      openModal(urlWhatsapp("Olá, preciso de orientação sobre o tipo de reajuste do meu plano de saúde."))
                    }
                  >
                    Conversar pelo WhatsApp
                  </button>
                </div>
              ) : (
                <p>
                  {cnpj
                    ? "Para famílias em planos empresariais, o índice individual serve apenas como comparação."
                    : "Para planos médicos a partir de 1999 ou adaptados à Lei 9.656/98. Não inclui planos exclusivamente odontológicos."}
                </p>
              )}
            </>
          )}

          {etapa === 2 && (
            <>
              <p>Use o valor total do mesmo grupo de pessoas, sem coparticipação, juros ou cobranças retroativas.</p>
              <label>
                Mensalidade antes do primeiro aumento (R$)
                <input
                  inputMode="decimal"
                  required
                  placeholder="Ex. 1.000,00"
                  value={caso.base}
                  onChange={(e) => atualizar({ base: e.target.value })}
                />
              </label>
              {eventos.map((ev, i) => (
                <div key={i} className={styles.grid2}>
                  <label>
                    Mês do reajuste
                    <input
                      required
                      type="month"
                      min="2012-05"
                      max={mesAtual}
                      readOnly={i > 0}
                      value={ev.quando}
                      onChange={(e) => mudarEvento(i, { quando: e.target.value })}
                    />
                  </label>
                  <label>
                    Após o aumento (R$)
                    <input
                      inputMode="decimal"
                      required
                      placeholder="Ex. 1.200,00"
                      value={ev.valor}
                      onChange={(e) => mudarEvento(i, { valor: e.target.value })}
                    />
                  </label>
                </div>
              ))}
              {podeIncluirAno && (
                <button
                  type="button"
                  className={styles.voltar}
                  onClick={() => atualizar({ eventos: [...eventos, { quando: somarMeses(ultimoMes, 12), valor: "" }], fim: "" })}
                >
                  + Incluir o ano seguinte
                </button>
              )}
              {eventos.length > 1 && (
                <button
                  type="button"
                  className={styles.voltar}
                  onClick={() => atualizar({ eventos: eventos.slice(0, -1), fim: "" })}
                >
                  Remover último ano
                </button>
              )}
              <label className={styles.check}>
                <input
                  type="checkbox"
                  checked={caso.acumulado}
                  onChange={(e) => atualizar({ acumulado: e.target.checked, fim: "" })}
                />
                Calcular também a diferença acumulada
              </label>
              {caso.acumulado && (
                <label>
                  Último mês pago
                  <input
                    required
                    type="month"
                    min={ultimoMes}
                    max={mesAtual}
                    value={caso.fim}
                    onChange={(e) => atualizar({ fim: e.target.value })}
                  />
                  <small>Consideramos pagamentos mensais sem interrupção desde o primeiro reajuste informado.</small>
                </label>
              )}
            </>
          )}

          {etapa === 3 && (
            <>
              <p>
                O escritório receberá seu pedido e os dados da simulação. Em seguida, você poderá iniciar a conversa pelo
                WhatsApp.
              </p>
              <label>
                Nome
                <input required autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} />
              </label>
              <label>
                WhatsApp com DDD
                <input
                  required
                  type="tel"
                  autoComplete="tel"
                  maxLength={20}
                  placeholder="(11) 99999-9999"
                  value={telefone}
                  onChange={(e) => setTelefone(e.target.value)}
                />
              </label>
              <label>
                E-mail (opcional)
                <input
                  type="email"
                  autoComplete="email"
                  maxLength={150}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <label>
                Operadora (opcional)
                <input maxLength={80} value={caso.operadora} onChange={(e) => atualizar({ operadora: e.target.value })} />
              </label>
              <small>Não informe dados médicos.</small>
            </>
          )}

          {erro && (
            <p role="alert" className={styles.alerta}>
              {erro}
            </p>
          )}
          {!precisaAnalise && (
            <button className={styles.cta}>{etapa === 3 ? "Registrar pedido e ver simulação" : "Continuar"}</button>
          )}
          {etapa > 1 && (
            <button type="button" className={styles.voltar} onClick={() => irPara(etapa - 1)}>
              Voltar
            </button>
          )}
        </form>
      ) : (
        resultado &&
        final && (
          <>
            <p>
              {cnpj
                ? "Simulação hipotética com o índice individual. O plano empresarial não tem esse teto automático."
                : "Comparação com o teto anual dos planos individuais regulamentados."}
            </p>
            {diferenca ? (
              <div className={styles.resumo}>
                {caso.acumulado ? (
                  <>
                    <span className={styles.tituloResumo}>Quanto você pode ter pago a mais?</span>
                    <strong>{formatarReais(resultado.total)}</strong>
                    <span>
                      Estimativa de {formatarMes(resultado.linhas[0].quando)} a {formatarMes(caso.fim)}
                    </span>
                    <div className={styles.mensal}>
                      Diferença mensal atual <b>{formatarReais(final.diferenca)}</b>
                    </div>
                  </>
                ) : final.diferenca > 0 ? (
                  <>
                    <span>Diferença mensal estimada</span>
                    <strong>{formatarReais(final.diferenca)}</strong>
                  </>
                ) : (
                  <>
                    <span className={styles.tituloResumo}>Houve diferença em reajuste anterior</span>
                    <p>A mensalidade atual está dentro da referência. Consulte os períodos abaixo.</p>
                  </>
                )}
              </div>
            ) : (
              <div className={`${styles.resumo} ${styles.ok}`} role="status">
                <span className={styles.tituloResumo}>✓ Sua mensalidade ficou dentro da referência</span>
                <p>Nos reajustes informados, nenhuma mensalidade superou o valor de referência da simulação.</p>
                <div className={styles.mensal}>
                  Diferença estimada <b>{formatarReais(0)}</b>
                </div>
              </div>
            )}
            {diferenca && caso.acumulado && (
              <small>Esse valor é uma estimativa. Uma eventual restituição depende da análise do contrato e dos pagamentos.</small>
            )}
            {resultado.linhas.map((l) => (
              <div key={l.quando} className={styles.linha}>
                <b>
                  {formatarMes(l.quando)} · Reajuste de {formatarPercentual(l.aplicado)}
                </b>
                <p>
                  Mensalidade {formatarReais(l.atual)}
                  <br />
                  ANS {formatarPercentual(l.taxa)} · Referência {formatarReais(l.teto)}
                  {l.meses > 0 && (
                    <>
                      <br />
                      {l.meses} mês(es) · Diferença {formatarReais(l.diferenca * l.meses)}
                    </>
                  )}
                </p>
              </div>
            ))}
            <p>
              {diferenca ? (
                <>
                  {cnpj
                    ? "Quando o CNPJ atende uma família, a análise do contrato pode indicar um possível “falso coletivo”. A quantidade de pessoas, por si só, não basta. "
                    : ""}
                  A diferença não comprova abuso nem garante devolução.
                </>
              ) : (
                "Outros reajustes e cláusulas do contrato podem precisar de análise individual."
              )}
            </p>
            <details>
              <summary>Conferir mensagem</summary>
              <p className={styles.mensagem}>{mensagem}</p>
            </details>
            <small>
              Ao abrir o WhatsApp, você compartilha seu nome, o código do pedido e os dados da simulação, incluindo valores.
              Confira a mensagem e toque em Enviar.
            </small>
            <button type="button" className={styles.cta} onClick={() => openModal(urlWhatsapp(mensagem))}>
              {diferenca ? "Enviar resumo pelo WhatsApp" : "Falar com um advogado"}
            </button>
            <button type="button" className={styles.voltar} onClick={novaSimulacao}>
              Realizar nova simulação
            </button>
          </>
        )
      )}
    </section>
  );
}
