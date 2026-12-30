// Notas, escalas e o som de corda. Só contas: nada aqui depende do navegador.

export const ESCALAS = {
  pentatonica: { nome: 'Pentatônica', intervalos: [0, 2, 4, 7, 9] },
  maior: { nome: 'Maior', intervalos: [0, 2, 4, 5, 7, 9, 11] },
  menor: { nome: 'Menor', intervalos: [0, 2, 3, 5, 7, 8, 10] },
  nordestina: { nome: 'Nordestina', intervalos: [0, 2, 4, 6, 7, 9, 10] },
};

const NOMES = ['Dó', 'Dó♯', 'Ré', 'Ré♯', 'Mi', 'Fá', 'Fá♯', 'Sol', 'Sol♯', 'Lá', 'Lá♯', 'Si'];
const PRIMEIRA_NOTA = 57; // Lá abaixo do Dó central, na numeração MIDI

export const nomeDaNota = (nota) => NOMES[nota % 12];
export const frequencia = (nota) => 440 * 2 ** ((nota - 69) / 12);

export function montarEscala(chave, quantidade) {
  const { intervalos } = ESCALAS[chave];
  return Array.from({ length: quantidade }, (_, i) => (
    PRIMEIRA_NOTA + 12 * Math.floor(i / intervalos.length) + intervalos[i % intervalos.length]
  ));
}

/**
 * Corda dedilhada pelo método de Karplus-Strong: um ruído curto dá voltas em uma
 * fila do tamanho da onda, e a média entre vizinhos vai apagando os agudos.
 */
export function gerarCorda(freq, taxa, segundos = 2.5, sorteio = Math.random) {
  const amostras = new Float32Array(Math.floor(taxa * segundos));
  // A média entre vizinhos atrasa meia amostra; o resto da divisão vai para um filtro de ajuste fino.
  const periodo = taxa / freq - 0.5;
  const tamanho = Math.floor(periodo - 0.1);
  const sobra = periodo - tamanho;
  const ajuste = (1 - sobra) / (1 + sobra);
  const fila = Float32Array.from({ length: tamanho }, () => sorteio() * 2 - 1);
  const perda = 0.001 ** (1 / (freq * segundos)); // cai 60 dB ao longo do som

  let anterior = 0;
  let entradaAnterior = 0;
  let saidaAnterior = 0;
  for (let i = 0; i < amostras.length; i += 1) {
    const posicao = i % tamanho;
    const atual = fila[posicao];
    amostras[i] = atual;
    const media = perda * 0.5 * (atual + anterior);
    const saida = ajuste * media + entradaAnterior - ajuste * saidaAnterior;
    anterior = atual;
    entradaAnterior = media;
    saidaAnterior = saida;
    fila[posicao] = saida;
  }
  return amostras;
}
