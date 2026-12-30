import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Suavizador, acompanharMaos, cordasCruzadas, forcaDoGesto, posicionarCordas } from '../js/gestos.js';

test('o dedo toca as cordas na ordem do movimento', () => {
  const cordas = [0.2, 0.4, 0.6];
  assert.deepEqual(cordasCruzadas(0.1, 0.7, cordas), [0, 1, 2]);
  assert.deepEqual(cordasCruzadas(0.7, 0.1, cordas), [2, 1, 0]);
  assert.deepEqual(cordasCruzadas(0.45, 0.55, cordas), []);
  assert.deepEqual(cordasCruzadas(0.5, 0.5, cordas), []);
});

test('parar em cima da corda não toca duas vezes', () => {
  assert.deepEqual(cordasCruzadas(0.3, 0.4, [0.4]), [0]);
  assert.deepEqual(cordasCruzadas(0.4, 0.5, [0.4]), []);
});

test('as cordas ficam dentro da tela e com a mesma distância', () => {
  const cordas = posicionarCordas(10);
  assert.ok(cordas[0] > 0.05 && cordas.at(-1) < 0.95);
  assert.ok(cordas.every((x, i) => i < 2 || Math.abs((x - cordas[i - 1]) - (cordas[1] - cordas[0])) < 1e-9));
});

test('gesto mais rápido toca mais forte, com limite', () => {
  assert.ok(forcaDoGesto(1) > forcaDoGesto(0.2));
  assert.equal(forcaDoGesto(-1), forcaDoGesto(1));
  assert.equal(forcaDoGesto(50), 1);
});

test('o suavizador reduz o tremor da mão parada', () => {
  const filtro = new Suavizador();
  const saidas = Array.from({ length: 120 }, (_, i) => filtro.passo(0.5 + (i % 2 ? 0.004 : -0.004), 1 / 30)).slice(30);
  assert.ok(Math.max(...saidas) - Math.min(...saidas) < 0.004);
});

test('o suavizador acompanha um movimento rápido', () => {
  const filtro = new Suavizador();
  let saida;
  for (let i = 0; i <= 15; i += 1) saida = filtro.passo(0.1 + (0.8 * i) / 15, 1 / 30);
  assert.ok(0.9 - saida < 0.05);
});

test('cada mão mantém o número quando o modelo troca a ordem', () => {
  const antes = [{ id: 0, x: 0.2, y: 0.5 }, { id: 1, x: 0.8, y: 0.5 }];
  const depois = acompanharMaos(antes, [{ x: 0.78, y: 0.5 }, { x: 0.23, y: 0.5 }]);
  assert.deepEqual(depois.map(({ id }) => id), [1, 0]);
});

test('mão que aparece longe ganha um número livre', () => {
  const antes = [{ id: 1, x: 0.8, y: 0.5 }];
  assert.deepEqual(acompanharMaos(antes, [{ x: 0.1, y: 0.5 }]).map(({ id }) => id), [0]);
  assert.deepEqual(acompanharMaos([], [{ x: 0.1, y: 0.5 }, { x: 0.9, y: 0.5 }]).map(({ id }) => id), [0, 1]);
});
