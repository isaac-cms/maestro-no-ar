import { criarBateria, criarHarpa, criarTeremim } from './instrumentos.js';
import { ligarCamera } from './maos.js';
import { ESCALAS } from './musica.js';
import { criarCanalDeGravacao, ligarSom, mudarVolume } from './som.js';

const LIGACOES = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 10, 11, 12], [9, 13, 14, 15, 16], [13, 17, 18, 19, 20], [0, 17]];
const TECLAS = '1234567890';

const pegar = (id) => document.getElementById(id);
const palco = pegar('palco');
const tela = pegar('tela');
const video = pegar('video');
const ctx = tela.getContext('2d');

let instrumento;
let maos = [];
let desligarCamera = null;
let abrindoCamera = false;

const tocando = () => 'tocando' in palco.dataset;

/* ---------- Título e avisos ---------- */

const letras = [];
for (const linha of ['Maestro', 'no ar']) {
  const parte = document.createElement('b');
  parte.ariaHidden = 'true';
  for (const letra of linha) {
    const elemento = document.createElement('span');
    elemento.textContent = letra;
    letras.push(elemento);
    parte.append(elemento);
  }
  pegar('titulo').append(parte);
}

/** A letra na mesma posição da nota se estica enquanto o som começa. */
function aoTocar(posicao, forca, nome) {
  pegar('nota').textContent = nome;
  const letra = letras[Math.floor(posicao * letras.length)];
  letra.style.setProperty('--forca', forca);
  letra.classList.add('soa');
  setTimeout(() => {
    letra.style.setProperty('--forca', 0);
    letra.classList.remove('soa');
  }, 90);
}

let relogio;
function avisar(texto, segundos = 6) {
  pegar('aviso').textContent = texto;
  clearTimeout(relogio);
  if (segundos) relogio = setTimeout(() => { pegar('aviso').textContent = ''; }, segundos * 1000);
}

/* ---------- Instrumento ---------- */

const AJUDA = {
  harpa: 'Passe o mouse ou o dedo pelas cordas, ou use as teclas de número.',
  teremim: 'Aperte e arraste para cima e para baixo, ou segure uma tecla de número.',
  bateria: 'Passe o mouse ou toque nas peças, ou use as teclas de 1 a 6.',
};
const area = { topo: 0.14, base: 0.95 };

/** O título e o painel cobrem as bordas. Os instrumentos usam o que sobra. */
function medirArea() {
  const altura = tela.clientHeight;
  area.topo = 100 / altura;
  area.base = (pegar('painel').hidden ? altura - 32 : pegar('painel').offsetTop - 26) / altura;
}

function trocarInstrumento() {
  instrumento?.parar();
  pegar('nota').textContent = '';
  const tipo = document.querySelector('[name=instrumento]:checked').value;
  const escala = pegar('escala').value;
  pegar('campo-escala').hidden = tipo === 'bateria';
  if (tipo === 'harpa') instrumento = criarHarpa({ quantidade: innerWidth < 700 ? 7 : 10, escala, area, aoTocar });
  if (tipo === 'teremim') instrumento = criarTeremim({ escala, area, aoTocar });
  if (tipo === 'bateria') instrumento = criarBateria({ area, aoTocar });
  if (tocando() && !desligarCamera) avisar(AJUDA[tipo]);
}

for (const [valor, { nome }] of Object.entries(ESCALAS)) pegar('escala').add(new Option(nome, valor));
pegar('escala').addEventListener('change', trocarInstrumento);
document.querySelectorAll('[name=instrumento]').forEach((opcao) => opcao.addEventListener('change', trocarInstrumento));
pegar('volume').addEventListener('input', ({ target }) => mudarVolume(Number(target.value)));

/* ---------- Mouse, toque e teclado ---------- */

const pontos = new Map();

function lerPonto({ clientX, clientY, timeStamp }) {
  const { left, top, width, height } = tela.getBoundingClientRect();
  return { x: (clientX - left) / width, y: (clientY - top) / height, hora: timeStamp };
}

function moverPonto(evento) {
  // O navegador junta vários movimentos em um só evento. Ler todos evita pular cordas.
  const passos = evento.getCoalescedEvents?.() ?? [];
  for (const passo of passos.length ? passos : [evento]) {
    const antes = pontos.get(evento.pointerId);
    const agora = lerPonto(passo);
    instrumento.mover(`ponto-${evento.pointerId}`, antes, agora, antes ? (agora.hora - antes.hora) / 1000 : 0);
    pontos.set(evento.pointerId, agora);
  }
}

function soltarPonto({ pointerId }) {
  pontos.delete(pointerId);
  instrumento.soltar(`ponto-${pointerId}`);
}

tela.addEventListener('pointerdown', (evento) => {
  if (!tocando()) return;
  soltarPonto(evento);
  moverPonto(evento);
});
tela.addEventListener('pointermove', (evento) => {
  // Harpa e bateria tocam só de passar o mouse. O teremim soa sem parar, então pede o botão apertado.
  const segurar = document.querySelector('[name=instrumento]:checked').value === 'teremim';
  if (tocando() && (!segurar || evento.buttons)) moverPonto(evento);
});
for (const fim of ['pointerup', 'pointercancel', 'pointerleave']) tela.addEventListener(fim, soltarPonto);

function usarTecla(evento, apertada) {
  const posicao = TECLAS.indexOf(evento.key);
  if (!tocando() || posicao < 0 || evento.repeat || evento.ctrlKey || evento.metaKey || evento.altKey) return;
  instrumento.tecla(posicao, apertada);
}
addEventListener('keydown', (evento) => usarTecla(evento, true));
addEventListener('keyup', (evento) => usarTecla(evento, false));

function silenciar() {
  pontos.clear();
  instrumento.parar();
}
addEventListener('blur', silenciar);
document.addEventListener('visibilitychange', () => { if (document.hidden) silenciar(); });

/* ---------- Mãos ---------- */

/** O vídeo é cortado para cobrir a tela. Esta conta leva o ponto da imagem para o lugar em que ele aparece. */
function ajustarAoCorte({ x, y }) {
  const { clientWidth: largura, clientHeight: altura } = tela;
  const escala = Math.max(largura / video.videoWidth, altura / video.videoHeight);
  return {
    x: 0.5 + ((x - 0.5) * video.videoWidth * escala) / largura,
    y: 0.5 + ((y - 0.5) * video.videoHeight * escala) / altura,
  };
}

function receberMaos(vistas) {
  const novas = vistas.map((mao) => ({ ...mao, ...ajustarAoCorte(mao), pontos: mao.pontos.map(ajustarAoCorte) }));
  for (const mao of novas) {
    const antes = maos.find(({ id }) => id === mao.id);
    if (antes?.hora !== mao.hora) instrumento.mover(`mao-${mao.id}`, antes, mao, antes ? (mao.hora - antes.hora) / 1000 : 0);
  }
  for (const { id } of maos) if (!novas.some((mao) => mao.id === id)) instrumento.soltar(`mao-${id}`);
  maos = novas;
}

function explicarErro({ name }) {
  if (name === 'NotAllowedError') return 'A câmera não foi liberada. Você pode permitir no navegador ou tocar com mouse, toque ou teclado.';
  if (name === 'NotFoundError') return 'Não encontrei uma câmera. Toque com mouse, toque ou teclado.';
  if (name === 'NotReadableError') return 'A câmera está em uso por outro programa. Feche-o e tente de novo.';
  return 'O reconhecimento de mãos não abriu neste navegador. Você ainda pode tocar com mouse, toque ou teclado.';
}

async function alternarCamera() {
  if (abrindoCamera) return;
  const botao = pegar('camera');
  if (desligarCamera) {
    desligarCamera();
    desligarCamera = null;
    receberMaos([]);
    delete palco.dataset.camera;
    botao.textContent = 'Ligar câmera';
    return;
  }
  abrindoCamera = true;
  botao.textContent = 'Abrindo…';
  avisar('Preparando a câmera. Na primeira vez, baixa cerca de 12 MB.', 0);
  try {
    if (!navigator.mediaDevices) throw Object.assign(new Error(), { name: 'NotFoundError' });
    desligarCamera = await ligarCamera(video, receberMaos);
    palco.dataset.camera = 'ligada';
    botao.textContent = 'Desligar câmera';
    avisar('Levante a mão e toque com a ponta do indicador.');
  } catch (erro) {
    console.warn(erro);
    botao.textContent = 'Ligar câmera';
    avisar(explicarErro(erro), 10);
  } finally {
    abrindoCamera = false;
  }
}

/* ---------- Gravação ---------- */

let gravador = null;

function alternarGravacao() {
  const botao = pegar('gravar');
  if (gravador) return gravador.stop();
  if (!window.MediaRecorder) return avisar('Este navegador não consegue gravar.');

  const canal = criarCanalDeGravacao();
  const partes = [];
  gravador = new MediaRecorder(canal.fluxo);
  gravador.addEventListener('dataavailable', ({ data }) => partes.push(data));
  gravador.addEventListener('stop', () => {
    canal.fechar();
    const arquivo = new Blob(partes, { type: gravador.mimeType });
    gravador = null;
    botao.textContent = 'Gravar';
    botao.setAttribute('aria-pressed', 'false');
    mostrarGravacao(arquivo);
  });
  gravador.start();
  botao.textContent = 'Parar gravação';
  botao.setAttribute('aria-pressed', 'true');
}

function mostrarGravacao(arquivo) {
  URL.revokeObjectURL(pegar('audio').src);
  const endereco = URL.createObjectURL(arquivo);
  const extensao = arquivo.type.includes('mp4') ? 'm4a' : 'webm';
  pegar('audio').src = endereco;
  Object.assign(pegar('baixar'), { href: endereco, download: `maestro-no-ar.${extensao}` });
  pegar('gravacao').hidden = false;
  pegar('gravacao').scrollIntoView({ block: 'end' });
  pegar('titulo-gravacao').focus({ preventScroll: true });
}

/* ---------- Desenho ---------- */

function desenharMao({ x, y, pontos: pontosDaMao }, largura, altura) {
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgb(255 255 255 / .55)';
  for (const caminho of LIGACOES) {
    ctx.beginPath();
    for (const i of caminho) ctx.lineTo(pontosDaMao[i].x * largura, pontosDaMao[i].y * altura);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(x * largura, y * altura, 13, 0, 2 * Math.PI);
  ctx.fillStyle = '#fff';
  ctx.fill();
}

function desenhar(agora) {
  requestAnimationFrame(desenhar);
  const { clientWidth: largura, clientHeight: altura } = tela;
  const densidade = Math.min(devicePixelRatio, 2);
  if (tela.width !== Math.round(largura * densidade) || tela.height !== Math.round(altura * densidade)) {
    tela.width = Math.round(largura * densidade);
    tela.height = Math.round(altura * densidade);
  }
  ctx.setTransform(densidade, 0, 0, densidade, 0, 0);
  ctx.clearRect(0, 0, largura, altura);
  medirArea();
  instrumento.desenhar(ctx, largura, altura, agora);
  for (const mao of maos) desenharMao(mao, largura, altura);
}

/* ---------- Início ---------- */

async function comecar() {
  await ligarSom();
  palco.dataset.tocando = '';
  pegar('convite').hidden = true;
  pegar('painel').hidden = false;
}

pegar('com-camera').addEventListener('click', async () => {
  await comecar();
  pegar('camera').focus();
  alternarCamera();
});
pegar('sem-camera').addEventListener('click', async () => {
  await comecar();
  document.querySelector('[name=instrumento]:checked').focus();
  avisar(AJUDA.harpa);
});
pegar('camera').addEventListener('click', alternarCamera);
pegar('gravar').addEventListener('click', alternarGravacao);

trocarInstrumento();
requestAnimationFrame(desenhar);
