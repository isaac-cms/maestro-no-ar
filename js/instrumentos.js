// Cada instrumento tem as mesmas funções: mover, soltar, tecla e desenhar.
// Assim a página não precisa saber qual está sendo tocado. `area` diz a parte da tela que
// está livre, sem o título e o painel: { topo, base }, de 0 a 1.

import { cordasCruzadas, forcaDoGesto, posicionarCordas } from './gestos.js';
import { ESCALAS, montarEscala, nomeDaNota } from './musica.js';
import { PECAS, afinar, criarVoz, tocarCorda } from './som.js';

const CORES = ['#ff5d73', '#ff7d5c', '#ffa04d', '#ffc857', '#e6dd62', '#a9dc7a', '#6fd3a4', '#62c6d6', '#7eb0f2', '#b39df0', '#e08fe0'];
const cor = (i, total) => CORES[Math.round((i * (CORES.length - 1)) / Math.max(1, total - 1))];

function escrever(ctx, texto, x, y, tamanho, tinta = '#fff') {
  ctx.font = `700 ${tamanho}px Anybody, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = tinta;
  ctx.fillText(texto, x, y);
}

export function criarHarpa({ quantidade, escala, area, aoTocar }) {
  const notas = montarEscala(escala, quantidade);
  const cordas = posicionarCordas(quantidade);
  const toques = cordas.map(() => ({ hora: -Infinity, forca: 0, altura: 0.5 }));
  afinar(notas);

  function dedilhar(i, forca, altura) {
    tocarCorda(notas[i], forca, cordas[i]);
    toques[i] = { hora: performance.now(), forca, altura };
    aoTocar(i / quantidade, forca, nomeDaNota(notas[i]));
  }

  return {
    mover(_, antes, agora, segundos) {
      if (!antes) return;
      const forca = forcaDoGesto((agora.x - antes.x) / Math.max(segundos, 0.004));
      for (const i of cordasCruzadas(antes.x, agora.x, cordas)) dedilhar(i, forca, agora.y);
    },
    soltar() {},
    tecla(i, apertada) { if (apertada && i < quantidade) dedilhar(i, 0.7, 0.5); },
    parar() {},
    desenhar(ctx, largura, altura, agora) {
      cordas.forEach((posicao, i) => {
        const { hora, forca, altura: ponto } = toques[i];
        const tempo = Math.min(2, (agora - hora) / 1000);
        const balanco = tempo < 2 ? 26 * forca * Math.exp(-3.2 * tempo) : 0;
        const x = posicao * largura;
        // A corda dobra onde foi tocada e volta oscilando.
        const curva = x + 2 * balanco * Math.cos(tempo * 48);
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.quadraticCurveTo(curva, ponto * altura, x, altura);
        ctx.strokeStyle = cor(i, quantidade);
        ctx.lineWidth = 3 + balanco / 5;
        ctx.stroke();
        escrever(ctx, nomeDaNota(notas[i]), x + 2, area.base * altura - 4, Math.min(20, largura / quantidade / 2.6));
      });
    },
  };
}

export function criarTeremim({ escala, area, aoTocar }) {
  const notas = montarEscala(escala, ESCALAS[escala].intervalos.length * 2 + 1);
  const total = notas.length;
  const dedos = new Map();
  const teclas = new Set();
  const voz = criarVoz();
  const rastro = [];
  let ultima = -1;

  const linhaDaNota = (i) => area.base - ((area.base - area.topo) * i) / (total - 1);
  const notaDaAltura = (y) => {
    const i = Math.round(((area.base - y) / (area.base - area.topo)) * (total - 1));
    return Math.max(0, Math.min(total - 1, i));
  };

  function atualizar() {
    const presentes = [...dedos.values()].sort((a, b) => b.x - a.x);
    const [melodia, apoio] = presentes;
    const tecla = [...teclas].at(-1);
    if (!melodia && tecla === undefined) {
      voz.calar();
      ultima = -1;
      return;
    }
    const i = melodia ? notaDaAltura(melodia.y) : tecla;
    // Com duas mãos, a da direita faz a melodia e a da esquerda, o volume.
    const volume = apoio ? Math.max(0, Math.min(1, 1.1 - apoio.y)) : 0.65;
    voz.tocar(notas[i], volume);
    if (i !== ultima) aoTocar(i / total, volume, nomeDaNota(notas[i]));
    ultima = i;
    rastro.push({ x: melodia?.x ?? 0.5, y: linhaDaNota(i), hora: performance.now(), volume, i });
    if (rastro.length > 240) rastro.shift();
  }

  return {
    mover(id, _, agora) { dedos.set(id, agora); atualizar(); },
    soltar(id) { dedos.delete(id); atualizar(); },
    tecla(i, apertada) {
      if (i >= total) return;
      if (apertada) teclas.add(i); else teclas.delete(i);
      atualizar();
    },
    parar() { dedos.clear(); teclas.clear(); voz.calar(); },
    desenhar(ctx, largura, altura, agora) {
      notas.forEach((nota, i) => {
        const y = linhaDaNota(i) * altura;
        ctx.globalAlpha = i === ultima ? 1 : 0.4;
        ctx.fillStyle = cor(i, total);
        ctx.fillRect(0, y - (i === ultima ? 3 : 1), largura, i === ultima ? 6 : 2);
        ctx.globalAlpha = 1;
        escrever(ctx, nomeDaNota(nota), 34, y - 12, Math.min(16, altura / total / 3));
      });
      for (const { x, y, hora, volume, i } of rastro) {
        const idade = (agora - hora) / 1400;
        if (idade > 1) continue;
        ctx.globalAlpha = (1 - idade) * 0.8;
        ctx.fillStyle = cor(i, total);
        ctx.beginPath();
        ctx.arc((x - idade * 0.25) * largura, y * altura, 6 + 26 * volume * (1 - idade), 0, 2 * Math.PI);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    },
  };
}

const LUGARES = [
  ['chimbal', 'Chimbal', 0.18, 0.25], ['tom', 'Tom', 0.5, 0.25], ['prato', 'Prato', 0.82, 0.25],
  ['caixa', 'Caixa', 0.18, 0.75], ['bumbo', 'Bumbo', 0.5, 0.75], ['surdo', 'Surdo', 0.82, 0.75],
];

export function criarBateria({ area, aoTocar }) {
  const pecas = LUGARES.map(([chave, nome, x, y]) => ({ tocar: PECAS[chave], nome, x, y, hora: -Infinity, forca: 0 }));
  const dentro = new Map(); // dedo: peça em que ele está
  let proporcao = 16 / 9;

  // O raio é medido na largura da tela e cabe em um quarto da altura livre.
  const raio = () => Math.min(0.14, ((area.base - area.topo) * 0.23) / proporcao);
  const alturaDa = (peca) => area.topo + peca.y * (area.base - area.topo);
  const pecaEm = ({ x, y }) => pecas.findIndex((peca) => (
    Math.hypot(x - peca.x, (y - alturaDa(peca)) / proporcao) < raio()
  ));

  function bater(i, forca) {
    pecas[i].tocar(forca);
    Object.assign(pecas[i], { hora: performance.now(), forca });
    aoTocar(i / pecas.length, forca, pecas[i].nome);
  }

  return {
    mover(id, antes, agora, segundos) {
      const i = pecaEm(agora);
      if (i >= 0 && dentro.get(id) !== i) {
        const distancia = antes ? Math.hypot(agora.x - antes.x, agora.y - antes.y) : 0.02;
        bater(i, Math.max(0.45, forcaDoGesto(distancia / Math.max(segundos, 0.004))));
      }
      dentro.set(id, i);
    },
    soltar(id) { dentro.delete(id); },
    tecla(i, apertada) { if (apertada && i < pecas.length) bater(i, 0.8); },
    parar() { dentro.clear(); },
    desenhar(ctx, largura, altura, agora) {
      proporcao = largura / altura;
      pecas.forEach((peca, i) => {
        const { nome, x, hora, forca } = peca;
        const y = alturaDa(peca);
        const brilho = Math.max(0, 1 - (agora - hora) / 350) * forca;
        ctx.beginPath();
        ctx.arc(x * largura, y * altura, raio() * largura * (1 + 0.12 * brilho), 0, 2 * Math.PI);
        ctx.fillStyle = cor(i, pecas.length);
        ctx.globalAlpha = 0.3 + 0.65 * brilho;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.lineWidth = 4;
        ctx.strokeStyle = cor(i, pecas.length);
        ctx.stroke();
        escrever(ctx, nome, x * largura, y * altura, Math.max(14, Math.min(26, largura / 48)));
      });
    },
  };
}
