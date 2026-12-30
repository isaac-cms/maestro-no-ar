// Transforma posições em gestos. As posições vão de 0 a 1 na largura e na altura da tela.

/**
 * Filtro One Euro (Casiez, Roussel e Vogel, 2012): segura o tremor com a mão parada
 * e quase não atrasa quando ela se move rápido.
 */
export class Suavizador {
  constructor({ minimo = 1.5, resposta = 6 } = {}) {
    this.minimo = minimo;
    this.resposta = resposta;
    this.valor = null;
    this.velocidade = 0;
  }

  passo(valor, segundos) {
    if (this.valor === null || segundos <= 0) {
      this.valor ??= valor;
      return this.valor;
    }
    const peso = (corte) => 1 / (1 + 1 / (2 * Math.PI * corte * segundos));
    this.velocidade += peso(1) * ((valor - this.valor) / segundos - this.velocidade);
    this.valor += peso(this.minimo + this.resposta * Math.abs(this.velocidade)) * (valor - this.valor);
    return this.valor;
  }
}

/** Posições das cordas, da esquerda para a direita, com folga nas bordas. */
export function posicionarCordas(quantidade) {
  return Array.from({ length: quantidade }, (_, i) => 0.07 + (0.86 * (i + 0.5)) / quantidade);
}

/** Cordas que o dedo atravessou entre duas posições, na ordem em que foram tocadas. */
export function cordasCruzadas(antes, depois, cordas) {
  const [menor, maior] = antes < depois ? [antes, depois] : [depois, antes];
  const cruzadas = cordas.flatMap((x, i) => (x > menor && x <= maior ? [i] : []));
  return antes < depois ? cruzadas : cruzadas.reverse();
}

/** De um movimento em telas por segundo para uma força entre 0,25 e 1. */
export const forcaDoGesto = (velocidade) => Math.min(1, 0.25 + Math.abs(velocidade) * 0.35);

/**
 * O modelo pode trocar a ordem das mãos de um quadro para outro. Aqui, cada mão nova
 * herda o número da mão antiga mais próxima, desde que o salto seja possível.
 */
export function acompanharMaos(antigas, novas, saltoMaximo = 0.3) {
  const pares = antigas.flatMap((antiga) => novas.map((nova, posicao) => (
    { id: antiga.id, posicao, distancia: Math.hypot(antiga.x - nova.x, antiga.y - nova.y) }
  ))).filter(({ distancia }) => distancia <= saltoMaximo).sort((a, b) => a.distancia - b.distancia);

  const ids = new Map();
  const usados = new Set();
  for (const { id, posicao } of pares) {
    if (!ids.has(posicao) && !usados.has(id)) {
      ids.set(posicao, id);
      usados.add(id);
    }
  }
  return novas.map((nova, posicao) => {
    let id = ids.get(posicao);
    for (let livre = 0; id === undefined; livre += 1) {
      if (!usados.has(livre)) { id = livre; usados.add(livre); }
    }
    return { ...nova, id };
  });
}
