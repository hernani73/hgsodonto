// Gera as imagens (WebP) dos dentes do odontograma em public/odontograma/.
// Uso: node scripts/gerar-imagens-odontograma.mjs
//
// As imagens são PROVISÓRIAS (desenhadas por computador). Para trocar por imagens
// definitivas, substitua os arquivos mantendo o mesmo enquadramento:
// - raiz-*.webp e coroa-*.webp: 360x660, sistema 60x110, dente SUPERIOR com a raiz
//   para cima; a raiz e a coroa ficam em arquivos separados, alinhados no mesmo quadro.
// - oclusal-*.webp: 400x400, dente visto de cima, centrado na elipse do odontograma.
// Os contornos abaixo são os mesmos usados nas marcações do OdontogramaSVG.tsx.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const saida = path.join(__dirname, '..', 'public', 'odontograma');
fs.mkdirSync(saida, { recursive: true });

const PERMANENTES = {
  'incisivo-central-sup': {
    raiz: 'M16,64 C17,38 21,15 29,9 C37,15 42,38 43,64 Z',
    coroa: 'M14,64 C13,80 15,98 20,101 L40,101 C45,98 47,80 45,64 C35,68 25,68 14,64 Z',
    incisal: true,
  },
  'incisivo-lateral-sup': {
    raiz: 'M20,64 C21,40 24,18 29,12 C34,18 38,40 39,64 Z',
    coroa: 'M18,64 C17,80 18,97 24,100 L36,100 C42,97 43,80 41,64 C34,68 26,68 18,64 Z',
    incisal: true,
  },
  'incisivo-inf': {
    raiz: 'M22,64 C23,40 25,18 30,13 C35,18 37,40 38,64 Z',
    coroa: 'M20,64 C19,80 20,97 24,99 L36,99 C40,97 41,80 40,64 C34,67 26,67 20,64 Z',
    incisal: true,
  },
  canino: {
    raiz: 'M17,65 C18,35 22,8 29,2 C36,8 41,35 42,65 Z',
    coroa: 'M15,65 C13,80 19,96 29,104 C40,96 46,80 44,65 C35,69 25,69 15,65 Z',
    incisal: true,
  },
  'primeiro-pre-molar-sup': {
    raiz: 'M17,64 C16,40 17,16 22,10 C26,16 28,35 30,50 C32,35 34,16 38,10 C43,16 44,40 43,64 Z',
    coroa: 'M16,64 C13,79 16,97 24,101 C28,103 32,103 36,101 C44,97 47,79 44,64 C35,68 25,68 16,64 Z',
  },
  'pre-molar': {
    raiz: 'M18,64 C19,38 22,15 28,8 C34,15 40,38 42,64 Z',
    coroa: 'M16,64 C13,79 16,97 24,101 C28,103 32,103 36,101 C44,97 47,79 44,64 C35,68 25,68 16,64 Z',
  },
  molar: {
    raiz: 'M12,64 C9,42 9,18 15,9 C19,14 21,34 24,52 C26,31 28,11 31,6 C34,11 35,31 37,52 C40,34 42,14 46,9 C52,18 51,42 48,64 Z',
    coroa: 'M10,64 C7,78 9,97 18,101 C23,103 27,98 30,98 C33,98 37,103 42,101 C51,97 53,78 50,64 C38,69 22,69 10,64 Z',
  },
  'terceiro-molar': {
    raiz: 'M16,64 C14,44 16,24 22,16 C25,21 27,32 29,42 C31,31 33,20 37,16 C42,24 44,44 42,64 Z',
    coroa: 'M14,64 C11,77 14,94 21,98 C25,100 28,96 30,96 C32,96 35,100 39,98 C46,94 49,77 46,64 C36,68 24,68 14,64 Z',
  },
};

const RAIZ_DECIDUO = 'M22,68 C23,48 25,28 30,22 C35,28 37,48 38,68 Z';
const DECIDUOS = {
  'deciduo-central-sup': {
    raiz: 'M18,68 C19,46 23,25 29,19 C35,25 40,46 41,68 Z',
    coroa: 'M15,68 C13,80 15,94 21,96 L39,96 C45,94 47,80 44,68 C35,71 25,71 15,68 Z',
    incisal: true,
  },
  'deciduo-lateral-sup': {
    raiz: RAIZ_DECIDUO,
    coroa: 'M18,68 C16,80 18,93 24,95 L36,95 C42,93 44,80 41,68 C34,71 26,71 18,68 Z',
    incisal: true,
  },
  'deciduo-incisivo': {
    raiz: RAIZ_DECIDUO,
    coroa: 'M20,68 C18,80 20,93 24,95 L36,95 C40,93 42,80 40,68 C34,71 26,71 20,68 Z',
    incisal: true,
  },
  'deciduo-canino': {
    raiz: 'M19,68 C20,44 23,19 29,12 C35,19 39,44 40,68 Z',
    coroa: 'M15,68 C12,80 19,92 29,98 C39,92 46,80 43,68 C35,71 25,71 15,68 Z',
    incisal: true,
  },
  'deciduo-primeiro-molar': {
    raiz: 'M17,68 C12,50 9,28 14,17 C18,21 22,40 27,57 C32,40 37,21 42,17 C47,28 45,50 41,68 Z',
    coroa: 'M13,68 C9,79 12,93 20,96 C25,98 28,95 30,95 C32,95 35,98 40,96 C48,93 51,79 47,68 C36,72 24,72 13,68 Z',
  },
  'deciduo-segundo-molar': {
    raiz: 'M15,68 C9,48 5,24 10,13 C14,17 18,38 23,56 C26,36 28,16 31,11 C34,16 35,36 37,56 C42,38 46,17 50,13 C55,24 51,48 45,68 Z',
    coroa: 'M11,68 C7,79 10,94 19,97 C24,99 27,95 30,95 C33,95 36,99 41,97 C50,94 53,79 49,68 C37,72 23,72 11,68 Z',
  },
};

const FILTROS = (seed) => `
  <filter id="ruido" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="4" seed="${seed}"/>
    <feColorMatrix type="saturate" values="0"/>
    <feComponentTransfer><feFuncA type="table" tableValues="0 0.22"/></feComponentTransfer>
  </filter>
  <filter id="veios" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.08 1.4" numOctaves="2" seed="${seed + 1}"/>
    <feColorMatrix type="saturate" values="0"/>
    <feComponentTransfer><feFuncA type="table" tableValues="0 0.18"/></feComponentTransfer>
  </filter>
  <filter id="suave"><feGaussianBlur stdDeviation="1.6"/></filter>
  <filter id="sombra" x="-20%" y="-10%" width="140%" height="120%">
    <feDropShadow dx="0.8" dy="1.2" stdDeviation="1.1" flood-color="#3b3226" flood-opacity="0.35"/>
  </filter>`;

function svgRaiz(d, seed, deciduo) {
  const [c1, c2, c3, c4] = deciduo
    ? ['#c9a970', '#f0dfba', '#f6ead0', '#b8955f']
    : ['#b9955c', '#e9d3a6', '#f1e0bb', '#a98450'];
  // A raiz é desenhada também um pouco mais abaixo, para não abrir fresta sob a coroa.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="660" viewBox="0 0 60 110">
<defs>${FILTROS(seed)}
  <linearGradient id="dentina" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="${c1}"/><stop offset="0.35" stop-color="${c2}"/>
    <stop offset="0.55" stop-color="${c3}"/><stop offset="1" stop-color="${c4}"/>
  </linearGradient>
  <linearGradient id="apice" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#8c6a3c" stop-opacity="0.7"/>
    <stop offset="0.45" stop-color="#8c6a3c" stop-opacity="0"/>
  </linearGradient>
  <clipPath id="c"><path d="${d.raiz}"/><path d="${d.raiz}" transform="translate(0,7)"/></clipPath>
</defs>
<g filter="url(#sombra)">
  <path d="${d.raiz}" transform="translate(0,7)" fill="url(#dentina)"/>
  <path d="${d.raiz}" fill="url(#dentina)"/>
</g>
<g clip-path="url(#c)">
  <rect width="60" height="110" fill="url(#apice)"/>
  <rect width="60" height="110" filter="url(#veios)"/>
  <rect width="60" height="110" filter="url(#ruido)" opacity="0.6"/>
  <path d="M30,4 L30,70" stroke="#fff6e0" stroke-width="5" opacity="0.35" filter="url(#suave)"/>
</g>
<path d="${d.raiz}" fill="none" stroke="#8a6a3e" stroke-width="0.5" opacity="0.5"/>
</svg>`;
}

function svgCoroa(d, seed, deciduo) {
  const [e2, e3, e4] = deciduo
    ? ['#fbf9f4', '#ebe6dc', '#c4bba8']
    : ['#f6f1e6', '#e3dac6', '#b8ab90'];
  const topo = Number(d.coroa.match(/^M[\d.]+,([\d.]+)/)[1]);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="660" viewBox="0 0 60 110">
<defs>${FILTROS(seed)}
  <radialGradient id="esmalte" cx="0.4" cy="0.35" r="0.75">
    <stop offset="0" stop-color="#ffffff"/><stop offset="0.45" stop-color="${e2}"/>
    <stop offset="0.8" stop-color="${e3}"/><stop offset="1" stop-color="${e4}"/>
  </radialGradient>
  <linearGradient id="cervical" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#d9bf8a" stop-opacity="${deciduo ? 0.5 : 0.85}"/>
    <stop offset="0.3" stop-color="#d9bf8a" stop-opacity="0"/>
  </linearGradient>
  <linearGradient id="incisal" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0.7" stop-color="#9fb3c8" stop-opacity="0"/>
    <stop offset="1" stop-color="#9fb3c8" stop-opacity="0.55"/>
  </linearGradient>
  <clipPath id="c"><path d="${d.coroa}"/></clipPath>
</defs>
<g filter="url(#sombra)"><path d="${d.coroa}" fill="url(#esmalte)"/></g>
<g clip-path="url(#c)">
  <rect y="${topo - 4}" width="60" height="${110 - topo + 4}" fill="url(#cervical)"/>
  ${d.incisal ? `<rect y="${topo - 4}" width="60" height="${110 - topo + 4}" fill="url(#incisal)"/>` : ''}
  <rect width="60" height="110" filter="url(#ruido)" opacity="0.45"/>
  <ellipse cx="23" cy="${topo + 14}" rx="4" ry="10" fill="#ffffff" opacity="0.75" filter="url(#suave)"/>
  <ellipse cx="38" cy="${topo + 22}" rx="2.5" ry="6" fill="#ffffff" opacity="0.35" filter="url(#suave)"/>
</g>
<path d="${d.coroa}" fill="none" stroke="#8a7c62" stroke-width="0.6" opacity="0.6"/>
</svg>`;
}

const OCLUSAIS = {
  anterior: {
    contorno: '<ellipse cx="50" cy="50" rx="42" ry="45"/>',
    sulcos: 'M24,50 Q50,44 76,50',
    cuspides: [[50, 40, 18, 7]],
  },
  'pre-molar': {
    contorno: '<ellipse cx="50" cy="50" rx="46" ry="45"/>',
    sulcos: 'M22,50 Q36,46 50,50 Q64,54 78,50 M22,50 L14,40 M22,50 L14,60 M78,50 L86,40 M78,50 L86,60',
    cuspides: [[50, 28, 18, 12], [50, 72, 16, 11]],
  },
  molar: {
    contorno: '<ellipse cx="50" cy="50" rx="46" ry="45"/>',
    sulcos: 'M18,46 Q34,52 50,50 Q66,48 82,54 M50,50 L46,14 M50,50 L54,86 M18,46 L10,36 M82,54 L90,66',
    cuspides: [[31, 30, 15, 12], [69, 30, 15, 12], [31, 70, 15, 12], [69, 70, 15, 12]],
  },
};

function svgOclusal(d, seed) {
  const cusp = d.cuspides
    .map(([cx, cy, rx, ry]) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#cuspide)"/>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 100 100">
<defs>
  <filter id="ruido" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="4" seed="${seed}"/>
    <feColorMatrix type="saturate" values="0"/>
    <feComponentTransfer><feFuncA type="table" tableValues="0 0.2"/></feComponentTransfer>
  </filter>
  <filter id="suave"><feGaussianBlur stdDeviation="2.4"/></filter>
  <filter id="sulco"><feGaussianBlur stdDeviation="1.1"/></filter>
  <filter id="sombra" x="-10%" y="-10%" width="120%" height="120%">
    <feDropShadow dx="1" dy="1.5" stdDeviation="1.6" flood-color="#3b3226" flood-opacity="0.35"/>
  </filter>
  <radialGradient id="base" cx="0.45" cy="0.42" r="0.65">
    <stop offset="0" stop-color="#f4eee1"/><stop offset="0.75" stop-color="#e2d7bf"/>
    <stop offset="1" stop-color="#b3a585"/>
  </radialGradient>
  <radialGradient id="cuspide" cx="0.4" cy="0.35" r="0.7">
    <stop offset="0" stop-color="#ffffff" stop-opacity="0.95"/>
    <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
  </radialGradient>
  <clipPath id="c">${d.contorno}</clipPath>
</defs>
<g filter="url(#sombra)">${d.contorno.replace('/>', ' fill="url(#base)"/>')}</g>
<g clip-path="url(#c)">
  <g filter="url(#suave)">${cusp}</g>
  <path d="${d.sulcos}" stroke="#6e5a3c" stroke-width="2.6" fill="none" opacity="0.6" filter="url(#sulco)" stroke-linecap="round"/>
  <path d="${d.sulcos}" stroke="#4a3b26" stroke-width="0.8" fill="none" opacity="0.55" stroke-linecap="round"/>
  <rect width="100" height="100" filter="url(#ruido)"/>
</g>
${d.contorno.replace('/>', ' fill="none" stroke="#8a7c62" stroke-width="0.8" opacity="0.6"/>')}
</svg>`;
}

// Implante: ápice em cima, plataforma em y=56, pilar de 56 a 68 (onde começa a coroa).
const CORPO_IMPLANTE = 'M20,56 L23,16 Q30,5 37,16 L40,56 Z';

function roscas() {
  const partes = [];
  for (let y = 17; y <= 53; y += 3.4) {
    const t = (y - 16) / 40;
    const esq = 23 - 3 * t - 1.6;
    const dir = 37 + 3 * t + 1.6;
    const inc = 1.3;
    partes.push(
      `<path d="M${esq},${y} L${dir},${y + inc} L${dir},${y + inc + 1.5} L${esq},${y + 1.5} Z" fill="url(#metal)"/>`,
      `<path d="M${esq},${y + 1.5} L${dir},${y + inc + 1.5}" stroke="#2f343b" stroke-width="0.7" opacity="0.7"/>`,
      `<path d="M${esq},${y + 0.2} L${dir},${y + inc + 0.2}" stroke="#ffffff" stroke-width="0.45" opacity="0.8"/>`
    );
  }
  return partes.join('\n');
}

const svgImplante = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="660" viewBox="0 0 60 110">
<defs>
  <linearGradient id="metal" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#4b525b"/><stop offset="0.22" stop-color="#9aa3ad"/>
    <stop offset="0.38" stop-color="#eef1f4"/><stop offset="0.5" stop-color="#c3c9d0"/>
    <stop offset="0.75" stop-color="#7d858f"/><stop offset="1" stop-color="#3d434b"/>
  </linearGradient>
  <linearGradient id="pilar" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#5a6069"/><stop offset="0.35" stop-color="#f5f7f9"/>
    <stop offset="0.6" stop-color="#b5bcc4"/><stop offset="1" stop-color="#4a5058"/>
  </linearGradient>
  <filter id="ruido" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="2.2" numOctaves="3" seed="11"/>
    <feColorMatrix type="saturate" values="0"/>
    <feComponentTransfer><feFuncA type="table" tableValues="0 0.25"/></feComponentTransfer>
  </filter>
  <filter id="sombra" x="-30%" y="-10%" width="160%" height="120%">
    <feDropShadow dx="0.8" dy="1.2" stdDeviation="1.1" flood-color="#1f2937" flood-opacity="0.4"/>
  </filter>
  <filter id="suave"><feGaussianBlur stdDeviation="1.2"/></filter>
  <clipPath id="cCorpo"><path d="${CORPO_IMPLANTE}"/></clipPath>
</defs>
<g filter="url(#sombra)">
  <path d="${CORPO_IMPLANTE}" fill="url(#metal)"/>
  ${roscas()}
  <rect x="19" y="54" width="22" height="3.5" rx="1" fill="url(#pilar)"/>
  <path d="M23.5,57.5 L36.5,57.5 L35,68 L25,68 Z" fill="url(#pilar)"/>
  <path d="M25,68 L35,68 L34.2,69.5 L25.8,69.5 Z" fill="#6b727b"/>
  <path d="M27,59 L27,67 M33,59 L33,67" stroke="#ffffff" stroke-width="0.5" opacity="0.6"/>
</g>
<g clip-path="url(#cCorpo)">
  <rect width="60" height="110" filter="url(#ruido)"/>
  <path d="M27,10 L26,55" stroke="#ffffff" stroke-width="2.5" opacity="0.35" filter="url(#suave)"/>
</g>
<path d="M28,12 L27.4,21" stroke="#2f343b" stroke-width="1" opacity="0.6"/>
</svg>`;

function hexagono(cx, cy, r) {
  const p = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    p.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`);
  }
  return p.join(' ');
}

const svgImplanteOclusal = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 100 100">
<defs>
  <radialGradient id="aro" cx="0.38" cy="0.32" r="0.75">
    <stop offset="0" stop-color="#f4f6f8"/><stop offset="0.55" stop-color="#a8b0b9"/>
    <stop offset="1" stop-color="#4b525b"/>
  </radialGradient>
  <radialGradient id="fundo" cx="0.6" cy="0.65" r="0.7">
    <stop offset="0" stop-color="#7b838d"/><stop offset="1" stop-color="#2f343b"/>
  </radialGradient>
  <filter id="ruido" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="3" seed="5"/>
    <feColorMatrix type="saturate" values="0"/>
    <feComponentTransfer><feFuncA type="table" tableValues="0 0.2"/></feComponentTransfer>
  </filter>
  <filter id="sombra" x="-10%" y="-10%" width="120%" height="120%">
    <feDropShadow dx="1" dy="1.5" stdDeviation="1.6" flood-color="#1f2937" flood-opacity="0.4"/>
  </filter>
  <filter id="suave"><feGaussianBlur stdDeviation="2"/></filter>
  <clipPath id="c"><circle cx="50" cy="50" r="34"/></clipPath>
</defs>
<g filter="url(#sombra)"><circle cx="50" cy="50" r="34" fill="url(#aro)"/></g>
<g clip-path="url(#c)">
  <circle cx="50" cy="50" r="27" fill="none" stroke="#5a6069" stroke-width="1" opacity="0.6"/>
  <polygon points="${hexagono(50, 50, 16)}" fill="url(#fundo)" stroke="#2f343b" stroke-width="1.2"/>
  <circle cx="50" cy="50" r="6" fill="#1f2328"/>
  <ellipse cx="40" cy="34" rx="12" ry="6" fill="#ffffff" opacity="0.55" filter="url(#suave)"/>
  <rect width="100" height="100" filter="url(#ruido)"/>
</g>
<circle cx="50" cy="50" r="34" fill="none" stroke="#3d434b" stroke-width="0.8" opacity="0.7"/>
</svg>`;

async function salvar(nome, svg) {
  await sharp(Buffer.from(svg))
    .webp({ quality: 82, alphaQuality: 90 })
    .toFile(path.join(saida, `${nome}.webp`));
}

(async () => {
  let seed = 3;
  for (const [nome, d] of Object.entries(PERMANENTES)) {
    await salvar(`raiz-${nome}`, svgRaiz(d, seed, false));
    await salvar(`coroa-${nome}`, svgCoroa(d, seed + 2, false));
    seed += 5;
  }
  for (const [nome, d] of Object.entries(DECIDUOS)) {
    await salvar(`raiz-${nome}`, svgRaiz(d, seed, true));
    await salvar(`coroa-${nome}`, svgCoroa(d, seed + 2, true));
    seed += 5;
  }
  for (const [nome, d] of Object.entries(OCLUSAIS)) {
    await salvar(`oclusal-${nome}`, svgOclusal(d, seed));
    seed += 5;
  }
  await salvar('implante', svgImplante);
  await salvar('oclusal-implante', svgImplanteOclusal);

  let total = 0;
  for (const f of fs.readdirSync(saida)) total += fs.statSync(path.join(saida, f)).size;
  console.log(`${fs.readdirSync(saida).length} imagens, ${(total / 1024).toFixed(0)} KB em ${saida}`);
})();
