# Maestro no ar

[![testes](https://github.com/isaac-cms/maestro-no-ar/actions/workflows/testes.yml/badge.svg)](https://github.com/isaac-cms/maestro-no-ar/actions/workflows/testes.yml)

Harpa, teremim e bateria tocados com as mãos na frente da câmera, direto no navegador. Também funciona com mouse, toque e teclado.

🔗 **Tocar agora:** https://isaac-cms.github.io/maestro-no-ar/

## Como funciona

```text
câmera → 21 pontos por mão → sem tremor → gesto → som e desenho
```

| Arquivo | O que faz |
| --- | --- |
| `js/maos.js` | Liga a câmera e lê as mãos com o modelo Hand Landmarker |
| `js/gestos.js` | Tira o tremor, mantém a identidade de cada mão e acha as cordas atravessadas |
| `js/musica.js` | Escalas, notas e a simulação de corda |
| `js/som.js` | Sons criados na hora com Web Audio |
| `js/instrumentos.js` | Harpa, teremim e bateria, com as mesmas funções |
| `js/app.js` | Liga tudo: mãos, mouse, teclado, desenho e gravação |

`gestos.js` e `musica.js` só fazem contas, sem depender do navegador. Por isso podem ser testados sozinhos.

## Decisões

- **Tocar é atravessar, não encostar.** Entre duas imagens da câmera, o dedo pode pular por cima de várias cordas. O programa olha o trajeto inteiro e toca todas, na ordem.
- **Tremor e atraso.** Suavizar demais deixa o instrumento lento. O filtro [One Euro](https://gery.casiez.net/1euro/) segura a mão parada e quase não interfere no movimento rápido.
- **Corda simulada, sem arquivos de áudio.** A harpa usa o método de Karplus-Strong, com um filtro de ajuste fino para a nota sair afinada.
- **A imagem não sai do aparelho.** A página proíbe o navegador de falar com qualquer outro site (`connect-src 'self'`).
- **Versão fixa da biblioteca de visão.** Versões novas do MediaPipe enviam métricas de uso ao Google. A 0.10.21, usada aqui, não traz esse endereço de envio, e fica hospedada junto com o projeto.

## Testes

```bash
node --test testes/*.test.js
```

São 12 testes, sem instalar nada. Eles conferem, entre outras coisas, que a corda sai com erro menor que 5 centésimos de semitom e que as mãos não trocam de lugar quando o modelo muda a ordem delas.

## Rodar no computador

```bash
python -m http.server 8000
```

Abra http://localhost:8000. A câmera só funciona em `localhost` ou em um endereço com HTTPS.

## Limites

- O reconhecimento depende da luz e do aparelho. Em computadores sem placa de vídeo, o som atrasa.
- Mãos cruzadas ou muito perto da câmera confundem o modelo.
- Na primeira vez, a câmera baixa cerca de 12 MB. Sem câmera, a página é leve.
- Testei o reconhecimento com vídeos e fotos de mãos, em ambiente automatizado. A resposta varia de um aparelho para outro.

## Créditos

- [MediaPipe Tasks Vision](https://www.npmjs.com/package/@mediapipe/tasks-vision) 0.10.21 e modelo [Hand Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker), do Google, licença Apache 2.0. O modelo já vem treinado: este projeto usa os pontos que ele devolve.
- Fonte [Anybody](https://github.com/Etcetera-Type-Co/Anybody), licença OFL.
