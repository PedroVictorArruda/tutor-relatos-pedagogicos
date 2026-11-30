import express, { type ErrorRequestHandler, type Express, type Request } from 'express';
import {
  aplicarDiagnostico,
  aplicarRelato,
  conceitoPorId,
  corrigirDiagnostico,
  criarNotas,
  iniciarCaso,
  LIMIARES,
  pedirDica,
  prerequisitosFracos,
  proximoCaso,
  proximoConceito,
  rubricaDoConceito,
  type RespostaQuestao,
} from '../engine/index';
import { ehObjeto } from '../engine/grafo';
import { avaliarRelato, MENSAGENS_FALHA, type ClienteLLM, type ErroAvaliacao } from '../tutor/index';
import type { Dados } from './dados';
import {
  ErroRequisicao,
  lerConceito,
  lerCorpo,
  lerEstado,
  lerRelato,
  lerSessao,
} from './entrada';

export interface OpcoesApp {
  dados: Dados;
  cliente: ClienteLLM;
  /** Tempo máximo de cada chamada ao LLM (padrão do avaliador se omitido). */
  tempoLimiteMs?: number;
  /** Onde registrar erros inesperados. Padrão: console.error. */
  registrar?: (mensagem: string) => void;
  /** Pasta da tela já compilada (`npm run build`). Se informada, o servidor também serve a tela. */
  pastaWeb?: string;
}

const MENSAGEM_ERRO_INTERNO =
  'Algo deu errado no servidor. Sua nota não foi alterada. Tente de novo em instantes.';
const MENSAGEM_RELATO_MODELO =
  'Seu relato ainda não atende todos os critérios. Compare com o relato modelo abaixo.';
const MENSAGEM_SUCESSO = 'Muito bem! Seu relato atende a todos os critérios.';

const STATUS_DA_FALHA: Record<ErroAvaliacao, number> = {
  relato_vazio: 400,
  resposta_invalida: 502,
  llm_indisponivel: 503,
};

/**
 * API do tutor. O servidor não guarda estado: o navegador manda `estado` (notas e casos
 * feitos) e `sessao` (caso em andamento) a cada chamada e recebe os novos de volta.
 * Tudo que chega é validado. Dicas e relato modelo só saem quando o motor autoriza.
 */
export function criarApp({ dados, cliente, tempoLimiteMs, registrar = console.error, pastaWeb }: OpcoesApp): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  const casoPublico = ({ id, conceito, cenario, pergunta }: { id: string; conceito: string; cenario: string; pergunta: string }) => ({
    id,
    conceito,
    cenario,
    pergunta,
  });

  app.get('/api/saude', (_req, res) => {
    res.json({ ok: true });
  });

  // Tudo que a tela precisa para desenhar o grafo e o diagnóstico. Sem resposta correta,
  // sem dicas e sem relato modelo.
  app.get('/api/dominio', (_req, res) => {
    const casosPorConceito: Record<string, number> = {};
    for (const caso of dados.casos) casosPorConceito[caso.conceito] = (casosPorConceito[caso.conceito] ?? 0) + 1;
    res.json({
      grafo: dados.grafo,
      rubricas: dados.rubricas,
      diagnostico: dados.diagnostico.map(({ id, conceito, pergunta, alternativas }) => ({
        id,
        conceito,
        pergunta,
        alternativas,
      })),
      casosPorConceito,
      limiares: { iniciante: LIMIARES.iniciante, liberado: LIMIARES.liberado, dominado: LIMIARES.dominado },
      conteudoDeExemplo: dados.conteudoDeExemplo,
    });
  });

  app.post('/api/diagnostico', (req: Request, res) => {
    const { respostas } = lerCorpo(req.body);
    if (!Array.isArray(respostas)) throw new ErroRequisicao('"respostas" deve ser uma lista.');
    const lidas = respostas.map((r: unknown): RespostaQuestao => {
      if (!ehObjeto(r) || typeof r.questao !== 'string' || typeof r.escolha !== 'number') {
        throw new ErroRequisicao('Cada resposta deve ter { questao, escolha }.');
      }
      return { questao: r.questao, escolha: r.escolha };
    });

    let corrigidas;
    try {
      corrigidas = corrigirDiagnostico(dados.diagnostico, lidas);
    } catch (erro) {
      throw new ErroRequisicao(erro instanceof Error ? erro.message : 'Respostas inválidas.');
    }
    const notas = aplicarDiagnostico(dados.grafo, criarNotas(dados.grafo), corrigidas);
    res.json({
      estado: { notas, casosFeitos: [] },
      resultados: lidas.map((r, i) => ({ questao: r.questao, ...corrigidas[i]! })),
      recomendado: proximoConceito(dados.grafo, notas),
    });
  });

  app.post('/api/caso/iniciar', (req: Request, res) => {
    const corpo = lerCorpo(req.body);
    const conceito = lerConceito(dados, corpo.conceito);
    const estado = lerEstado(dados, corpo.estado);

    // Pré-requisito fraco só gera sugestão: a decisão é sempre da pessoa.
    const sugestaoRevisao = prerequisitosFracos(dados.grafo, estado.notas, conceito);
    const caso = proximoCaso(dados.casos, conceito, estado.casosFeitos);
    if (!caso) {
      const jaTemCasos = dados.casos.some((c) => c.conceito === conceito);
      res.json({
        esgotado: true,
        mensagem: jaTemCasos
          ? 'Você já fez todos os casos disponíveis deste conceito. Escolha outro conceito para continuar.'
          : 'Ainda não há casos para este conceito. Escolha outro conceito para continuar.',
        sugestaoRevisao,
      });
      return;
    }
    res.json({ caso: casoPublico(caso), sessao: iniciarCaso(conceito, caso.id), sugestaoRevisao });
  });

  app.post('/api/caso/dica', (req: Request, res) => {
    const { sessao, caso } = lerSessao(dados, lerCorpo(req.body).sessao);
    const r = pedirDica(sessao);
    const texto = r.numeroDica === null ? null : r.numeroDica === 1 ? caso.dica_1 : caso.dica_2;
    res.json({ sessao: r.sessao, acao: r.acao, numeroDica: r.numeroDica, texto });
  });

  app.post('/api/caso/relato', async (req: Request, res) => {
    const corpo = lerCorpo(req.body);
    const estado = lerEstado(dados, corpo.estado);
    const { sessao, caso } = lerSessao(dados, corpo.sessao);
    const relato = lerRelato(corpo.relato);
    if (relato.trim() === '') {
      throw new ErroRequisicao(MENSAGENS_FALHA.relato_vazio, 400, 'relato_vazio');
    }
    if (sessao.encerrada) {
      throw new ErroRequisicao('Este caso já foi encerrado. Comece outro caso.', 409, 'caso_encerrado');
    }

    const conceito = conceitoPorId(dados.grafo, sessao.conceito);
    const rubrica = rubricaDoConceito(dados.rubricas, sessao.conceito);
    const avaliacao = await avaliarRelato(
      { caso, conceito, rubrica, dicasUsadas: sessao.dicasUsadas, relato },
      { cliente, tempoLimiteMs },
    );
    if (!avaliacao.ok) {
      // LLM falhou: nada é alterado e nenhum estado novo é devolvido.
      res.status(STATUS_DA_FALHA[avaliacao.erro]).json({ erro: avaliacao.erro, mensagem: avaliacao.mensagem });
      return;
    }

    const { resposta } = avaliacao;
    const resultado = aplicarRelato(dados.grafo, dados.rubricas, estado.notas, sessao, resposta.criteriosAtendidos);

    // Se o código derrubou um critério que o LLM deu como atendido, o feedback dele pode
    // contradizer o veredito (um "parabéns" para relato que não passou): usa o texto do caso.
    let feedback = resposta.feedback;
    if (resposta.divergencias.length > 0 || feedback === '') {
      if (resultado.proximaAcao === 'dica') feedback = resultado.numeroDica === 1 ? caso.dica_1 : caso.dica_2;
      else if (resultado.proximaAcao === 'relato_modelo') feedback = MENSAGEM_RELATO_MODELO;
      else feedback = MENSAGEM_SUCESSO;
    }

    const casosFeitos = [...estado.casosFeitos];
    if (resultado.sessao.encerrada && !casosFeitos.includes(caso.id)) casosFeitos.push(caso.id);

    res.json({
      estado: { notas: resultado.notas, casosFeitos },
      sessao: resultado.sessao,
      classificacao: resultado.classificacao,
      proximaAcao: resultado.proximaAcao,
      numeroDica: resultado.numeroDica,
      feedback,
      criterios: rubrica.criterios.map((c) => {
        const d = resposta.detalhes.find((x) => x.id === c.id);
        return { id: c.id, texto: c.texto, herdado_de: c.herdado_de, atendido: d?.atendido ?? false, trecho: d?.trecho ?? '' };
      }),
      mudancas: resultado.mudancas,
      revisar: resultado.revisar,
      // O relato modelo só sai quando o motor decide mostrá-lo (depois das 2 dicas).
      relatoModelo: resultado.proximaAcao === 'relato_modelo' ? caso.relato_modelo : null,
      recomendado: proximoConceito(dados.grafo, resultado.notas),
    });
  });

  // A tela é uma página só, sem rotas próprias: basta servir os arquivos. /api/* que não existe
  // continua caindo no 404 em JSON abaixo (o static só responde a arquivos que existem).
  if (pastaWeb) app.use(express.static(pastaWeb));

  app.use((_req, res) => {
    res.status(404).json({ erro: 'nao_encontrado', mensagem: 'Rota não encontrada.' });
  });

  // O Express só reconhece tratador de erro com 4 parâmetros, mesmo sem usar o último.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const tratarErro: ErrorRequestHandler = (erro, _req, res, _next) => {
    if (erro instanceof ErroRequisicao) {
      res.status(erro.status).json({ erro: erro.codigo, mensagem: erro.message });
      return;
    }
    // erros do leitor de JSON do Express (JSON malformado, corpo grande demais)
    const status = typeof erro?.status === 'number' ? erro.status : 0;
    if (status === 413) {
      res.status(413).json({ erro: 'requisicao_invalida', mensagem: 'O corpo da requisição é grande demais.' });
      return;
    }
    if (status >= 400 && status < 500) {
      res.status(400).json({ erro: 'requisicao_invalida', mensagem: 'O corpo da requisição não é um JSON válido.' });
      return;
    }
    registrar(erro instanceof Error ? (erro.stack ?? erro.message) : String(erro));
    res.status(500).json({ erro: 'erro_interno', mensagem: MENSAGEM_ERRO_INTERNO });
  };
  app.use(tratarErro);

  return app;
}
