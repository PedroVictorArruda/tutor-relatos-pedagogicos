import { conceitoPorId } from './grafo';
import { somarNota } from './nota';
import { LIMIARES, MAX_DICAS, PONTOS } from './regras';
import { classificarRelato, rubricaDoConceito } from './rubricas';
import type {
  Grafo,
  MotivoMudanca,
  MudancaNota,
  Notas,
  ProximaAcao,
  ResultadoDica,
  ResultadoRelato,
  Rubrica,
  SessaoCaso,
} from './tipos';

export function iniciarCaso(conceito: string, casoId: string | null = null): SessaoCaso {
  return {
    conceito,
    casoId,
    dicasUsadas: 0,
    tentativas: 0,
    parcialUsado: false,
    herdadosPenalizados: [],
    encerrada: false,
  };
}

/**
 * Botão de dica.
 * - Antes de tentar: libera a próxima dica (conta como dica usada, nota não muda).
 * - Depois de um relato que falhou: a dica já veio com o feedback; o botão só
 *   reexibe a última, sem gastar outra.
 * - Com as 2 dicas gastas, ou caso encerrado: indisponível.
 */
export function pedirDica(sessao: SessaoCaso): ResultadoDica {
  if (sessao.encerrada || sessao.dicasUsadas >= MAX_DICAS) {
    return { sessao, acao: 'indisponivel', numeroDica: null };
  }
  if (sessao.tentativas === 0) {
    const dicasUsadas = sessao.dicasUsadas + 1;
    return {
      sessao: { ...sessao, dicasUsadas },
      acao: 'nova_dica',
      numeroDica: dicasUsadas === 1 ? 1 : 2,
    };
  }
  if (sessao.dicasUsadas === 0) {
    return { sessao, acao: 'indisponivel', numeroDica: null };
  }
  return {
    sessao,
    acao: 'reexibir',
    numeroDica: sessao.dicasUsadas === 1 ? 1 : 2,
  };
}

function numeroDe(dicas: number): 1 | 2 {
  return dicas <= 1 ? 1 : 2;
}

/**
 * Aplica a regra da tabela a um relato já avaliado e validado.
 * `criteriosAtendidos` são os ids que a camada do avaliador confirmou (com trecho
 * conferido no texto do aluno). Devolve notas e sessão novas; não altera as recebidas.
 */
export function aplicarRelato(
  grafo: Grafo,
  rubricas: Rubrica[],
  notas: Notas,
  sessao: SessaoCaso,
  criteriosAtendidos: number[],
): ResultadoRelato {
  if (sessao.encerrada) throw new Error('Este caso já foi encerrado');
  conceitoPorId(grafo, sessao.conceito);
  const rubrica = rubricaDoConceito(rubricas, sessao.conceito);

  const atendidos = new Set(criteriosAtendidos);
  const classificacao = classificarRelato(rubrica, criteriosAtendidos);

  const novasNotas: Notas = { ...notas };
  const mudancas: MudancaNota[] = [];
  const mudar = (conceito: string, delta: number, motivo: MotivoMudanca) => {
    somarNota(novasNotas, conceito, delta);
    mudancas.push({ conceito, delta, motivo });
  };

  // Critério herdado não atendido: −5 no pré-requisito dono, uma vez por caso, por critério.
  const herdadosPenalizados = [...sessao.herdadosPenalizados];
  const donosDeCriterioFalho: string[] = [];
  for (const criterio of rubrica.criterios) {
    if (criterio.herdado_de === null || atendidos.has(criterio.id)) continue;
    if (!donosDeCriterioFalho.includes(criterio.herdado_de)) {
      donosDeCriterioFalho.push(criterio.herdado_de);
    }
    if (herdadosPenalizados.includes(criterio.id)) continue;
    mudar(criterio.herdado_de, PONTOS.criterioHerdado, 'criterio_herdado');
    herdadosPenalizados.push(criterio.id);
  }

  let parcialUsado = sessao.parcialUsado;
  let dicasUsadas = sessao.dicasUsadas;
  let encerrada = false;
  let proximaAcao: ProximaAcao;
  let numeroDica: 1 | 2 | null = null;

  if (classificacao === 'correto') {
    mudar(rubrica.conceito, PONTOS.corretoPorDicas[Math.min(dicasUsadas, MAX_DICAS)]!, 'relato_correto');
    encerrada = true;
    proximaAcao = 'concluido';
  } else {
    // parcial vale +5 uma vez por caso (inclusive depois da 2ª dica)
    if (classificacao === 'parcial' && !parcialUsado) {
      mudar(rubrica.conceito, PONTOS.parcial, 'relato_parcial');
      parcialUsado = true;
    }
    if (dicasUsadas < MAX_DICAS) {
      dicasUsadas += 1;
      numeroDica = numeroDe(dicasUsadas);
      proximaAcao = 'dica';
    } else {
      // dicas esgotadas: o tutor mostra o relato modelo; só o incorreto perde 5
      if (classificacao === 'incorreto') {
        mudar(rubrica.conceito, PONTOS.incorretoAposDicas, 'relato_incorreto_apos_dicas');
      }
      encerrada = true;
      proximaAcao = 'relato_modelo';
    }
  }

  // Sugestão de revisão: critério herdado falhou e o pré-requisito dono está abaixo de 50.
  const revisar = donosDeCriterioFalho.filter((dono) => (novasNotas[dono] ?? 0) < LIMIARES.liberado);

  return {
    notas: novasNotas,
    sessao: {
      ...sessao,
      dicasUsadas,
      tentativas: sessao.tentativas + 1,
      parcialUsado,
      herdadosPenalizados,
      encerrada,
    },
    classificacao,
    mudancas,
    proximaAcao,
    numeroDica,
    revisar,
  };
}
