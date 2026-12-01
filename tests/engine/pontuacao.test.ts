import { describe, expect, it } from 'vitest';
import {
  aplicarDiagnostico,
  iniciarCaso,
  pedirDica,
  statusConceito,
  type Notas,
} from '../../src/engine/index';
import { casoCorretoDePrimeira, grafo, notasCom, relato, todosOsCriterios } from '../helpers';

const TODOS_C4 = todosOsCriterios('C4'); // [1, 2, 3]

describe('cenários de calibração do pré-projeto', () => {
  it('1. quem já sabe: diagnóstico certo (+30) e dois relatos corretos de primeira (+20, +20) chegam a 70', () => {
    let notas = aplicarDiagnostico(grafo, notasCom({}), [{ conceito: 'C4', acertou: true }]);
    expect(notas.C4).toBe(30);

    notas = casoCorretoDePrimeira(notas, 'C4');
    expect(notas.C4).toBe(50);

    notas = casoCorretoDePrimeira(notas, 'C4');
    expect(notas.C4).toBe(70);
    expect(statusConceito(notas.C4!)).toBe('dominado');
  });

  it('2. sem diagnóstico: três relatos corretos de primeira dão 60 e é preciso o quarto', () => {
    let notas = notasCom({});
    for (let i = 0; i < 3; i++) notas = casoCorretoDePrimeira(notas, 'C4');
    expect(notas.C4).toBe(60);
    expect(statusConceito(notas.C4!)).toBe('em_progresso');

    notas = casoCorretoDePrimeira(notas, 'C4');
    expect(notas.C4).toBe(80);
    expect(statusConceito(notas.C4!)).toBe('dominado');
  });

  it('3. quem usa 1 dica em todo caso (+10 cada) precisa de sete casos para chegar a 70', () => {
    // 1 dica pedida antes de tentar
    let notas = notasCom({});
    for (let i = 0; i < 6; i++) {
      let sessao = iniciarCaso('C4');
      sessao = pedirDica(sessao).sessao;
      notas = relato(notas, sessao, TODOS_C4).notas;
    }
    expect(notas.C4).toBe(60);

    let sessao = iniciarCaso('C4');
    sessao = pedirDica(sessao).sessao;
    notas = relato(notas, sessao, TODOS_C4).notas;
    expect(notas.C4).toBe(70);
  });

  it('3b. o mesmo vale para quem erra uma vez, recebe a dica e acerta na segunda tentativa', () => {
    let notas = notasCom({});
    for (let i = 0; i < 7; i++) {
      const erro = relato(notas, iniciarCaso('C4'), []); // nenhum critério atendido
      notas = erro.notas;
      notas = relato(notas, erro.sessao, TODOS_C4).notas;
      if (i === 5) expect(notas.C4).toBe(60);
    }
    expect(notas.C4).toBe(70);
  });
});

describe('aplicarDiagnostico', () => {
  it('acerto dá +30 no conceito e +10 em cada pré-requisito direto', () => {
    const notas = aplicarDiagnostico(grafo, notasCom({}), [{ conceito: 'C9', acertou: true }]);
    expect(notas.C9).toBe(30);
    expect(notas.C4).toBe(10);
    expect(notas.C5).toBe(10);
    expect(notas.C6).toBe(10);
    // pré-requisitos indiretos e conceitos sem relação não mudam
    expect(notas.C3).toBe(0);
    expect(notas.C2).toBe(0);
    expect(notas.C1).toBe(0);
  });

  it('erro no diagnóstico não muda nada', () => {
    const notas = aplicarDiagnostico(grafo, notasCom({ C4: 20 }), [
      { conceito: 'C4', acertou: false },
    ]);
    expect(notas).toEqual(notasCom({ C4: 20 }));
  });

  it('acumula vários acertos (C4 e C9 dão +10 + 10 em C4)', () => {
    const notas = aplicarDiagnostico(grafo, notasCom({}), [
      { conceito: 'C4', acertou: true },
      { conceito: 'C9', acertou: true },
    ]);
    expect(notas.C4).toBe(40); // +30 próprio, +10 como pré-requisito de C9
    expect(notas.C9).toBe(30);
    expect(notas.C2).toBe(10);
    expect(notas.C3).toBe(10);
  });

  it('conceito sem pré-requisito recebe só os +30', () => {
    const notas = aplicarDiagnostico(grafo, notasCom({}), [{ conceito: 'C2', acertou: true }]);
    expect(notas.C2).toBe(30);
    expect(Object.values(notas).filter((n) => n !== 0)).toHaveLength(1);
  });

  it('rejeita conceito que não existe e não altera o original', () => {
    const original = notasCom({});
    expect(() => aplicarDiagnostico(grafo, original, [{ conceito: 'C99', acertou: true }])).toThrow(
      /C99/,
    );
    expect(original).toEqual(notasCom({}));
  });
});

describe('relato dentro de um caso', () => {
  it('correto de primeira: +20, e o caso termina', () => {
    const r = relato(notasCom({}), iniciarCaso('C4'), TODOS_C4);
    expect(r.classificacao).toBe('correto');
    expect(r.notas.C4).toBe(20);
    expect(r.proximaAcao).toBe('concluido');
    expect(r.sessao.encerrada).toBe(true);
  });

  it('correto após 1 dica: +10; após 2 dicas: +5', () => {
    const umaDica = relato(notasCom({}), pedirDica(iniciarCaso('C4')).sessao, TODOS_C4);
    expect(umaDica.notas.C4).toBe(10);

    let sessao = pedirDica(iniciarCaso('C4')).sessao;
    sessao = pedirDica(sessao).sessao;
    const duasDicas = relato(notasCom({}), sessao, TODOS_C4);
    expect(duasDicas.notas.C4).toBe(5);
  });

  it('relato que falha com dicas disponíveis não muda a nota e libera a próxima dica', () => {
    const r1 = relato(notasCom({ C4: 20 }), iniciarCaso('C4'), []);
    expect(r1.classificacao).toBe('incorreto');
    expect(r1.notas.C4).toBe(20);
    expect(r1.proximaAcao).toBe('dica');
    expect(r1.numeroDica).toBe(1);
    expect(r1.sessao.dicasUsadas).toBe(1);
    expect(r1.sessao.encerrada).toBe(false);

    const r2 = relato(r1.notas, r1.sessao, []);
    expect(r2.notas.C4).toBe(20);
    expect(r2.proximaAcao).toBe('dica');
    expect(r2.numeroDica).toBe(2);
    expect(r2.sessao.dicasUsadas).toBe(2);
  });

  it('incorreto depois das 2 dicas: −5, mostra o relato modelo e encerra o caso', () => {
    let r = relato(notasCom({ C4: 20 }), iniciarCaso('C4'), []);
    r = relato(r.notas, r.sessao, []);
    const final = relato(r.notas, r.sessao, []);
    expect(final.classificacao).toBe('incorreto');
    expect(final.notas.C4).toBe(15);
    expect(final.proximaAcao).toBe('relato_modelo');
    expect(final.sessao.encerrada).toBe(true);
  });

  it('correto na 3ª tentativa (depois de 2 dicas) rende +5', () => {
    let r = relato(notasCom({}), iniciarCaso('C4'), []);
    r = relato(r.notas, r.sessao, []);
    const final = relato(r.notas, r.sessao, TODOS_C4);
    expect(final.notas.C4).toBe(5);
    expect(final.proximaAcao).toBe('concluido');
  });

  it('não aceita novo relato em caso encerrado', () => {
    const r = relato(notasCom({}), iniciarCaso('C4'), TODOS_C4);
    expect(() => relato(r.notas, r.sessao, TODOS_C4)).toThrow();
  });

  it('não altera o objeto de notas recebido', () => {
    const notas = notasCom({ C4: 40 });
    const copia = { ...notas };
    relato(notas, iniciarCaso('C4'), TODOS_C4);
    expect(notas).toEqual(copia);
  });

  it('registra as mudanças de nota com o motivo', () => {
    const r = relato(notasCom({}), iniciarCaso('C4'), TODOS_C4);
    expect(r.mudancas).toEqual([{ conceito: 'C4', delta: 20, motivo: 'relato_correto' }]);
  });
});

describe('4. relato parcial rende +5 só uma vez por caso', () => {
  const PARCIAL = [1, 2]; // 2 de 3 critérios de C4

  it('o primeiro parcial dá +5 e os seguintes no mesmo caso não dão nada', () => {
    const r1 = relato(notasCom({}), iniciarCaso('C4'), PARCIAL);
    expect(r1.classificacao).toBe('parcial');
    expect(r1.notas.C4).toBe(5);
    expect(r1.proximaAcao).toBe('dica');
    expect(r1.numeroDica).toBe(1);

    const r2 = relato(r1.notas, r1.sessao, PARCIAL);
    expect(r2.classificacao).toBe('parcial');
    expect(r2.notas.C4).toBe(5);
    expect(r2.numeroDica).toBe(2);
  });

  it('em outro caso o parcial volta a render +5', () => {
    let notas = relato(notasCom({}), iniciarCaso('C4'), PARCIAL).notas;
    notas = relato(notas, iniciarCaso('C4'), PARCIAL).notas;
    expect(notas.C4).toBe(10);
  });

  it('parcial seguido de correto soma os dois (+5, depois +10 por ter usado 1 dica)', () => {
    const r1 = relato(notasCom({}), iniciarCaso('C4'), PARCIAL);
    const r2 = relato(r1.notas, r1.sessao, TODOS_C4);
    expect(r2.notas.C4).toBe(15);
  });

  it('parcial depois da 2ª dica: +5 (se ainda não valeu), mostra o relato modelo e não tira 5', () => {
    let r = relato(notasCom({ C4: 20 }), iniciarCaso('C4'), []);
    r = relato(r.notas, r.sessao, []);
    const final = relato(r.notas, r.sessao, PARCIAL);
    expect(final.classificacao).toBe('parcial');
    expect(final.notas.C4).toBe(25);
    expect(final.proximaAcao).toBe('relato_modelo');
    expect(final.sessao.encerrada).toBe(true);
  });

  it('parcial depois da 2ª dica, se o parcial já valeu neste caso, não muda a nota', () => {
    let r = relato(notasCom({ C4: 20 }), iniciarCaso('C4'), PARCIAL); // +5 => 25
    r = relato(r.notas, r.sessao, PARCIAL);
    const final = relato(r.notas, r.sessao, PARCIAL);
    expect(final.notas.C4).toBe(25);
    expect(final.proximaAcao).toBe('relato_modelo');
  });
});

describe('5. critério herdado não atendido tira 5 do pré-requisito dono', () => {
  // C9: critério 1 herdado de C4, critério 2 herdado de C5, 3 e 4 são do próprio C9
  it('critério 1 (herdado de C4) falhando tira 5 de C4, não de C9', () => {
    const r = relato(notasCom({ C4: 30, C5: 30 }), iniciarCaso('C9'), [2, 3, 4]);
    expect(r.notas.C4).toBe(25);
    expect(r.notas.C5).toBe(30);
    expect(r.mudancas).toContainEqual({ conceito: 'C4', delta: -5, motivo: 'criterio_herdado' });
  });

  it('dois critérios herdados falhando tiram 5 de cada pré-requisito dono', () => {
    const r = relato(notasCom({ C4: 30, C5: 30 }), iniciarCaso('C9'), [3, 4]);
    expect(r.notas.C4).toBe(25);
    expect(r.notas.C5).toBe(25);
  });

  it('critério herdado atendido não tira nada', () => {
    const r = relato(notasCom({ C4: 30, C5: 30 }), iniciarCaso('C9'), [1, 2, 3]);
    expect(r.notas.C4).toBe(30);
    expect(r.notas.C5).toBe(30);
  });

  it('critério que não é herdado (de C9) falhando não tira nota de ninguém', () => {
    const r = relato(notasCom({ C4: 30, C5: 30, C9: 30 }), iniciarCaso('C9'), [1, 2, 4]);
    expect(r.notas.C4).toBe(30);
    expect(r.notas.C5).toBe(30);
  });

  it('o −5 vale uma vez por caso, por critério, e não a cada tentativa', () => {
    const r1 = relato(notasCom({ C4: 30, C5: 30 }), iniciarCaso('C9'), [2, 3, 4]);
    expect(r1.notas.C4).toBe(25);
    const r2 = relato(r1.notas, r1.sessao, [2, 3, 4]);
    expect(r2.notas.C4).toBe(25);
    // outro critério herdado que passa a falhar depois ainda é descontado
    const r3 = relato(r2.notas, r2.sessao, [1, 3, 4]);
    expect(r3.notas.C4).toBe(25);
    expect(r3.notas.C5).toBe(25);
  });

  it('em outro caso o critério herdado volta a ser descontado', () => {
    let notas = relato(notasCom({ C4: 30 }), iniciarCaso('C9'), [2, 3, 4]).notas;
    notas = relato(notas, iniciarCaso('C9'), [2, 3, 4]).notas;
    expect(notas.C4).toBe(20);
  });

  it('sugere revisar o pré-requisito quando ele fica abaixo de 50', () => {
    const r = relato(notasCom({ C4: 50, C5: 80 }), iniciarCaso('C9'), [2, 3, 4]);
    expect(r.notas.C4).toBe(45);
    expect(r.revisar).toEqual(['C4']);
  });

  it('não sugere revisão quando o pré-requisito continua em 50 ou mais', () => {
    const r = relato(notasCom({ C4: 70 }), iniciarCaso('C9'), [2, 3, 4]);
    expect(r.notas.C4).toBe(65);
    expect(r.revisar).toEqual([]);
  });

  it('sugere revisar um pré-requisito que já estava abaixo de 50', () => {
    const r = relato(notasCom({ C4: 10 }), iniciarCaso('C9'), [2, 3, 4]);
    expect(r.revisar).toEqual(['C4']);
  });

  it('relato correto nunca sugere revisão', () => {
    const r = relato(notasCom({ C4: 0 }), iniciarCaso('C9'), [1, 2, 3, 4]);
    expect(r.revisar).toEqual([]);
  });
});

describe('6. a nota nunca sai do intervalo de 0 a 100', () => {
  it('diagnóstico não passa de 100 (no conceito e nos pré-requisitos)', () => {
    const notas = aplicarDiagnostico(grafo, notasCom({ C4: 90, C2: 95, C3: 100 }), [
      { conceito: 'C4', acertou: true },
    ]);
    expect(notas.C4).toBe(100);
    expect(notas.C2).toBe(100);
    expect(notas.C3).toBe(100);
  });

  it('relato correto não passa de 100', () => {
    expect(relato(notasCom({ C4: 90 }), iniciarCaso('C4'), TODOS_C4).notas.C4).toBe(100);
    expect(relato(notasCom({ C4: 100 }), iniciarCaso('C4'), TODOS_C4).notas.C4).toBe(100);
  });

  it('−5 do relato incorreto não passa de 0', () => {
    let r = relato(notasCom({ C4: 3 }), iniciarCaso('C4'), []);
    r = relato(r.notas, r.sessao, []);
    const final = relato(r.notas, r.sessao, []);
    expect(final.notas.C4).toBe(0);
  });

  it('−5 do critério herdado não passa de 0', () => {
    const r = relato(notasCom({ C4: 2 }), iniciarCaso('C9'), [2, 3, 4]);
    expect(r.notas.C4).toBe(0);
  });

  it('em sequências longas e variadas de eventos a nota fica sempre entre 0 e 100', () => {
    // gerador pseudoaleatório determinístico, para o teste ser repetível
    let semente = 12345;
    const sorteio = (n: number) => {
      semente = (semente * 1103515245 + 12345) % 2147483648;
      return semente % n;
    };
    const conceitos = ['C4', 'C9'];
    let notas: Notas = notasCom({ C4: 50, C5: 50, C6: 50 });

    for (let passo = 0; passo < 2000; passo++) {
      const conceito = conceitos[sorteio(2)]!;
      if (sorteio(10) === 0) {
        notas = aplicarDiagnostico(grafo, notas, [{ conceito, acertou: sorteio(2) === 0 }]);
      } else {
        let sessao = iniciarCaso(conceito);
        const ids = todosOsCriterios(conceito);
        const pedidos = sorteio(3);
        for (let i = 0; i < pedidos; i++) sessao = pedirDica(sessao).sessao;
        while (!sessao.encerrada) {
          const atendidos = ids.filter(() => sorteio(3) !== 0);
          const r = relato(notas, sessao, atendidos);
          notas = r.notas;
          sessao = r.sessao;
        }
      }
      for (const valor of Object.values(notas)) {
        expect(valor).toBeGreaterThanOrEqual(0);
        expect(valor).toBeLessThanOrEqual(100);
        expect(Number.isInteger(valor)).toBe(true);
      }
    }
  });
});
