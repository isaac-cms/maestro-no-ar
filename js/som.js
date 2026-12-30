// Sons gerados na hora com Web Audio. O projeto não usa nenhum arquivo de áudio.

import { frequencia, gerarCorda } from './musica.js';

const contexto = new AudioContext({ latencyHint: 'interactive' });
const saida = new GainNode(contexto, { gain: 0.8 });
const limite = new DynamicsCompressorNode(contexto, { threshold: -14, ratio: 8 });
const sala = new ConvolverNode(contexto, { buffer: criarSala() });
const reflexo = new GainNode(contexto, { gain: 0.35 });
saida.connect(limite).connect(contexto.destination);
saida.connect(sala).connect(reflexo).connect(limite);

const cordas = new Map();
const ruido = criarRuido();

export const ligarSom = () => contexto.resume();

export function mudarVolume(volume) {
  saida.gain.setTargetAtTime(volume, contexto.currentTime, 0.02);
}

/** Sinal pronto para gravar, com o mesmo som que sai na caixa. */
export function criarCanalDeGravacao() {
  const canal = contexto.createMediaStreamDestination();
  limite.connect(canal);
  return { fluxo: canal.stream, fechar: () => limite.disconnect(canal) };
}

function criarRuido() {
  const buffer = contexto.createBuffer(1, contexto.sampleRate, contexto.sampleRate);
  buffer.getChannelData(0).forEach((_, i, dados) => { dados[i] = Math.random() * 2 - 1; });
  return buffer;
}

function criarSala(segundos = 1.8) {
  const buffer = contexto.createBuffer(2, contexto.sampleRate * segundos, contexto.sampleRate);
  for (const lado of [0, 1]) {
    const dados = buffer.getChannelData(lado);
    for (let i = 0; i < dados.length; i += 1) dados[i] = (Math.random() * 2 - 1) * (1 - i / dados.length) ** 3;
  }
  return buffer;
}

/** Deixa as cordas da escala prontas, para a primeira nota não atrasar. */
export function afinar(notas) {
  for (const nota of notas) {
    if (cordas.has(nota)) continue;
    const amostras = gerarCorda(frequencia(nota), contexto.sampleRate);
    const buffer = contexto.createBuffer(1, amostras.length, contexto.sampleRate);
    buffer.copyToChannel(amostras, 0);
    cordas.set(nota, buffer);
  }
}

export function tocarCorda(nota, forca, lado) {
  const fonte = new AudioBufferSourceNode(contexto, { buffer: cordas.get(nota) });
  const brilho = new BiquadFilterNode(contexto, { type: 'lowpass', frequency: 900 + 6500 * forca ** 2 });
  const ganho = new GainNode(contexto, { gain: 0.55 * forca });
  const lugar = new StereoPannerNode(contexto, { pan: lado * 1.4 - 0.7 });
  fonte.connect(brilho).connect(ganho).connect(lugar).connect(saida);
  fonte.start();
}

/** Voz contínua do teremim. Fica muda até alguém tocar. */
export function criarVoz() {
  const ganho = new GainNode(contexto, { gain: 0 });
  const filtro = new BiquadFilterNode(contexto, { type: 'lowpass', frequency: 1800 });
  const ondas = [new OscillatorNode(contexto, { type: 'triangle' }), new OscillatorNode(contexto, { type: 'sawtooth', detune: 6 })];
  const vibrato = new OscillatorNode(contexto, { frequency: 5.5 });
  const profundidade = new GainNode(contexto, { gain: 14 });
  vibrato.connect(profundidade);
  ondas.forEach((onda, i) => {
    const parte = new GainNode(contexto, { gain: i ? 0.12 : 0.6 });
    profundidade.connect(onda.detune);
    onda.connect(parte).connect(filtro);
    onda.start();
  });
  vibrato.start();
  filtro.connect(ganho).connect(saida);

  return {
    tocar(nota, volume) {
      for (const onda of ondas) onda.frequency.setTargetAtTime(frequencia(nota), contexto.currentTime, 0.035);
      ganho.gain.setTargetAtTime(0.5 * volume, contexto.currentTime, 0.04);
    },
    calar: () => ganho.gain.setTargetAtTime(0, contexto.currentTime, 0.08),
  };
}

function envelope(volume, segundos) {
  const agora = contexto.currentTime;
  const ganho = new GainNode(contexto, { gain: volume });
  ganho.gain.setValueAtTime(volume, agora);
  ganho.gain.exponentialRampToValueAtTime(0.0001, agora + segundos);
  ganho.connect(saida);
  return ganho;
}

function tocarTom(volume, segundos, de, ate) {
  const onda = new OscillatorNode(contexto, { frequency: de });
  onda.frequency.exponentialRampToValueAtTime(ate, contexto.currentTime + segundos * 0.4);
  onda.connect(envelope(volume, segundos));
  onda.start();
  onda.stop(contexto.currentTime + segundos);
}

function tocarRuido(volume, segundos, tipo, corte) {
  const fonte = new AudioBufferSourceNode(contexto, { buffer: ruido, loop: true });
  const filtro = new BiquadFilterNode(contexto, { type: tipo, frequency: corte });
  fonte.connect(filtro).connect(envelope(volume, segundos));
  fonte.start(0, Math.random() * 0.5);
  fonte.stop(contexto.currentTime + segundos);
}

export const PECAS = {
  bumbo: (forca) => tocarTom(1.1 * forca, 0.5, 150, 45),
  caixa: (forca) => { tocarRuido(0.6 * forca, 0.2, 'highpass', 1200); tocarTom(0.4 * forca, 0.14, 220, 150); },
  chimbal: (forca) => tocarRuido(0.4 * forca, 0.07, 'highpass', 7500),
  prato: (forca) => tocarRuido(0.4 * forca, 1.3, 'highpass', 5000),
  tom: (forca) => tocarTom(0.8 * forca, 0.4, 210, 110),
  surdo: (forca) => tocarTom(0.9 * forca, 0.55, 130, 75),
};
