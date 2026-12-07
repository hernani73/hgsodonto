// Gera o logo e os ícones do SorriGo a partir dos desenhos vetoriais abaixo.
// Uso: node design/marca/gerar.mjs
// texto.json guarda o nome já convertido em curvas (Segoe UI Bold), para o logo
// ficar igual em qualquer computador.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const raiz = new URL('../../', import.meta.url);
const arquivo = (caminho) => fileURLToPath(new URL(caminho, raiz));
const texto = JSON.parse(readFileSync(new URL('texto.json', import.meta.url), 'utf8'));

const MARINHO = '#022d58';
const PETROLEO = '#0f7f9c';
const AGUA = '#43a6bb';

const svg = (viewBox, corpo) => {
  const [, , w, h] = viewBox.split(' ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${viewBox}">${corpo}</svg>\n`;
};

// Degradê da base (esquerda, embaixo) para o topo (direita), como no desenho original.
const degrade = (id, de, meio, ate) =>
  `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="280" y1="860" x2="740" y2="180">` +
  `<stop offset="0" stop-color="${de}"/><stop offset=".5" stop-color="${meio}"/><stop offset="1" stop-color="${ate}"/></linearGradient>`;

const traco = (d, cor, largura) =>
  `<path d="${d}" fill="none" stroke="${cor}" stroke-width="${largura}" stroke-linecap="round" stroke-linejoin="round"/>`;

// Símbolo completo, desenhado numa área de 1024 x 1024 (centro em 510,510).
const S_DE_CIMA = 'M505 566C390 545 290 470 290 345C290 245 385 180 505 180C630 180 738 245 738 328C738 365 715 386 688 383C652 378 650 340 634 300';
const S_DE_BAIXO = 'M424 305C398 395 448 432 545 470C655 513 728 575 728 665C728 768 628 840 505 840C378 840 286 755 286 640';
const SORRISO = 'M388 640C445 735 570 735 627 640M368 650L406 628M609 628L647 650';

const simbolo = (cor) => traco(S_DE_CIMA, cor, 64) + traco(S_DE_BAIXO, cor, 64) + traco(SORRISO, cor, 40);

// Versão reduzida para tamanhos pequenos: um S só, traço grosso, sem detalhes.
const S_REDUZIDO = 'M690 270C645 205 575 180 505 180C390 180 295 250 295 350C295 545 728 470 728 670C728 770 630 840 510 840C415 840 335 800 296 725';

const claro = degrade('g', '#0a4a7c', PETROLEO, AGUA); // para fundo branco
const escuro = degrade('g', '#4fb8cc', '#8bd8e4', '#ffffff'); // para fundo marinho

const simboloSvg = svg('220 140 584 740', `<defs>${claro}</defs>${simbolo('url(#g)')}`);

// Logo horizontal: símbolo à esquerda, nome e assinatura à direita.
const horizontal = (corNome, corGo, corSimbolo, defs) => {
  const largura = texto.sorri.largura + texto.go.largura;
  const x = 232;
  return svg(
    `0 0 ${Math.ceil(x + largura + 20)} 300`,
    `<defs>${defs}</defs>` +
      `<g transform="translate(-79.8 -33) scale(.36)">${simbolo(corSimbolo)}</g>` +
      `<path transform="translate(${x} 188)" d="${texto.sorri.d}" fill="${corNome}"/>` +
      `<path transform="translate(${x + texto.sorri.largura} 188)" d="${texto.go.d}" fill="${corGo}"/>` +
      `<path transform="translate(${x + 6} 262) scale(${((largura - 12) / texto.assinatura.largura).toFixed(4)})" d="${texto.assinatura.d}" fill="${corNome}"/>`,
  );
};

// Ícone de aplicativo: quadrado cheio, sem margem nem cantos (o aparelho recorta).
// O desenho fica dentro do círculo central de 80%, a área segura dos ícones "maskable".
const icone = svg(
  '0 0 1024 1024',
  `<defs>${escuro}</defs><rect width="1024" height="1024" fill="${MARINHO}"/>` +
    `<g transform="translate(512 512) scale(1) translate(-510 -510)">${simbolo('url(#g)')}</g>`,
);

// Favicon: cantos arredondados e S reduzido, legível a 16 px.
const favicon = svg(
  '0 0 1024 1024',
  `<rect width="1024" height="1024" rx="220" fill="${MARINHO}"/>` +
    `<g transform="translate(512 512) scale(1.08) translate(-510 -510)">${traco(S_REDUZIDO, '#ffffff', 128)}</g>`,
);

const png = (fonte, lado) =>
  sharp(Buffer.from(fonte), { density: 144 }).resize(lado, lado).ensureAlpha().png().toBuffer();

// Arquivo .ico com um PNG por tamanho.
const ico = async (fonte, lados) => {
  const imagens = await Promise.all(lados.map((lado) => png(fonte, lado)));
  const indice = Buffer.alloc(6 + 16 * lados.length);
  indice.writeUInt16LE(1, 2);
  indice.writeUInt16LE(lados.length, 4);
  let posicao = indice.length;
  lados.forEach((lado, i) => {
    const e = 6 + 16 * i;
    indice.writeUInt8(lado % 256, e);
    indice.writeUInt8(lado % 256, e + 1);
    indice.writeUInt16LE(1, e + 4);
    indice.writeUInt16LE(32, e + 6);
    indice.writeUInt32LE(imagens[i].length, e + 8);
    indice.writeUInt32LE(posicao, e + 12);
    posicao += imagens[i].length;
  });
  return Buffer.concat([indice, ...imagens]);
};

writeFileSync(arquivo('public/marca/simbolo.svg'), simboloSvg);
writeFileSync(
  arquivo('public/marca/simbolo-fundo-escuro.svg'),
  svg('220 140 584 740', `<defs>${escuro}</defs>${simbolo('url(#g)')}`),
);
writeFileSync(arquivo('public/marca/logo.svg'), horizontal(MARINHO, PETROLEO, 'url(#g)', claro));
writeFileSync(arquivo('public/marca/logo-fundo-escuro.svg'), horizontal('#ffffff', '#8bd8e4', 'url(#g)', escuro));
writeFileSync(arquivo('src/app/icon.svg'), favicon);
writeFileSync(arquivo('src/app/favicon.ico'), await ico(favicon, [16, 32, 48]));
writeFileSync(arquivo('src/app/apple-icon.png'), await png(icone, 180));
writeFileSync(arquivo('public/icon-192.png'), await png(icone, 192));
writeFileSync(arquivo('public/icon-512.png'), await png(icone, 512));
