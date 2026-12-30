// Câmera e reconhecimento de mãos. A imagem é lida aqui e descartada: nada é gravado nem enviado.

import { Suavizador, acompanharMaos } from './gestos.js';

const PASTA = new URL('../maos/', import.meta.url).href;
const PONTA_DO_INDICADOR = 8;
const TEMPO_PERDIDO = 200; // uma mão pode sumir por alguns quadros sem que o som pare

let detector;

async function carregarDetector() {
  const { FilesetResolver, HandLandmarker } = await import(`${PASTA}vision_bundle.mjs`);
  const arquivos = await FilesetResolver.forVisionTasks(PASTA.slice(0, -1));
  const criar = (delegate) => HandLandmarker.createFromOptions(arquivos, {
    baseOptions: { modelAssetPath: `${PASTA}hand_landmarker.task`, delegate },
    runningMode: 'VIDEO',
    numHands: 2,
  });
  return criar('GPU').catch(() => criar('CPU'));
}

/**
 * Liga a câmera e avisa a cada quadro. `aoVer` recebe [{ id, x, y, pontos }], já
 * espelhado como em um espelho. Devolve uma função que desliga tudo.
 */
export async function ligarCamera(video, aoVer) {
  const fluxo = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60 } },
  });
  let ligada = true;
  const desligar = () => {
    ligada = false;
    fluxo.getTracks().forEach((faixa) => faixa.stop());
    video.srcObject = null;
  };

  try {
    video.srcObject = fluxo;
    await video.play();
    detector ??= carregarDetector();
    await detector;
  } catch (erro) {
    desligar();
    detector = undefined;
    throw erro;
  }

  const lerMaos = await detector;
  let maos = [];
  let ultimoQuadro = -1;

  function olhar() {
    if (!ligada) return;
    requestAnimationFrame(olhar);
    if (video.currentTime === ultimoQuadro || video.readyState < 2) return;
    ultimoQuadro = video.currentTime;

    const agora = performance.now();
    const vistas = lerMaos.detectForVideo(video, agora).landmarks.map((pontos) => ({
      x: 1 - pontos[PONTA_DO_INDICADOR].x,
      y: pontos[PONTA_DO_INDICADOR].y,
      pontos: pontos.map(({ x, y }) => ({ x: 1 - x, y })),
    }));

    const novas = acompanharMaos(maos, vistas).map((mao) => {
      const antiga = maos.find(({ id }) => id === mao.id);
      const filtros = antiga?.filtros ?? { x: new Suavizador(), y: new Suavizador() };
      const segundos = antiga ? (agora - antiga.hora) / 1000 : 0;
      return { ...mao, x: filtros.x.passo(mao.x, segundos), y: filtros.y.passo(mao.y, segundos), hora: agora, filtros };
    });
    const perdidas = maos.filter(({ id, hora }) => agora - hora < TEMPO_PERDIDO && !novas.some((nova) => nova.id === id));
    maos = [...novas, ...perdidas];
    aoVer(maos);
  }
  olhar();
  return desligar;
}
