import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ESCALAS, frequencia, gerarCorda, montarEscala, nomeDaNota } from '../js/musica.js';

const semente = () => { let n = 1; return () => { n = (n * 16807) % 2147483647; return n / 2147483647; }; };

test('notas conhecidas têm a frequência e o nome certos', () => {
  assert.equal(frequencia(69), 440);
  assert.equal(frequencia(57), 220);
  assert.ok(Math.abs(frequencia(60) - 261.626) < 0.001);
  assert.equal(nomeDaNota(60), 'Dó');
  assert.equal(nomeDaNota(69), 'Lá');
});

test('as escalas sobem e repetem o desenho na oitava seguinte', () => {
  for (const chave of Object.keys(ESCALAS)) {
    const tamanho = ESCALAS[chave].intervalos.length;
    const notas = montarEscala(chave, tamanho * 2 + 1);
    assert.ok(notas.every((nota, i) => i === 0 || nota > notas[i - 1]), chave);
    assert.equal(notas[tamanho] - notas[0], 12);
    assert.equal(notas.at(-1) - notas[0], 24);
  }
});

function medirFrequencia(som, taxa, perto) {
  const inicio = Math.floor(taxa * 0.3);
  const janela = Math.floor(taxa * 0.2);
  const correlacao = (atraso) => {
    let soma = 0;
    for (let i = inicio; i < inicio + janela; i += 1) soma += som[i] * som[i + atraso];
    return soma;
  };
  const centro = taxa / perto;
  let melhor = Math.round(centro * 0.9);
  for (let atraso = melhor; atraso <= centro * 1.1; atraso += 1) if (correlacao(atraso) > correlacao(melhor)) melhor = atraso;
  const [a, b, c] = [melhor - 1, melhor, melhor + 1].map(correlacao);
  return taxa / (melhor + (a - c) / (2 * (a - 2 * b + c)));
}

test('a corda sai afinada, com erro menor que 5 centésimos de semitom', () => {
  for (const taxa of [44100, 48000]) {
    for (const nota of [57, 64, 69, 76, 81]) {
      const medida = medirFrequencia(gerarCorda(frequencia(nota), taxa, 2.5, semente()), taxa, frequencia(nota));
      const desvio = 1200 * Math.log2(medida / frequencia(nota));
      assert.ok(Math.abs(desvio) < 5, `nota ${nota} a ${taxa} Hz: ${desvio.toFixed(1)}`);
    }
  }
});

test('o som da corda diminui e nunca estoura', () => {
  const som = gerarCorda(220, 48000, 2.5, semente());
  const energia = (de, ate) => som.slice(de, ate).reduce((soma, valor) => soma + valor * valor, 0);
  assert.ok(energia(0, 4800) > 20 * energia(96000, 100800));
  assert.ok(som.every((valor) => Math.abs(valor) <= 1.5));
});
