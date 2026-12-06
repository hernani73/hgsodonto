/**
 * Recorte automático de fotos tiradas pelo celular, feito todo no aparelho
 * (nenhuma imagem sai do navegador):
 *  - ROSTO: detector de rosto do MediaPipe (carregado só quando precisa);
 *  - DOCUMENTO (exame, radiografia, laudo, papel): procura a maior área
 *    retangular que se destaca do fundo e endireita a perspectiva.
 */

export type ModoRecorte = 'ROSTO' | 'DOCUMENTO';

export interface Ponto {
  x: number;
  y: number;
}

/** Cantos em pixels da imagem original: superior-esq., superior-dir., inferior-dir., inferior-esq. */
export type Quadrilatero = [Ponto, Ponto, Ponto, Ponto];

const VERSAO_MEDIAPIPE = '1.2.2';
const WASM_MEDIAPIPE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSAO_MEDIAPIPE}/wasm`;
const MODELO_ROSTO =
  'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';

/** Abre a foto. Quem chamar deve liberar `img.src` com URL.revokeObjectURL ao terminar. */
export async function carregarImagem(arquivo: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(arquivo);
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch (erro) {
    URL.revokeObjectURL(url);
    throw erro;
  }
  return img;
}

export function retanguloComoQuad(x: number, y: number, w: number, h: number): Quadrilatero {
  return [
    { x, y },
    { x: x + w, y },
    { x: x + w, y: y + h },
    { x, y: y + h },
  ];
}

/** Quadrilátero padrão quando nada é detectado: a imagem toda com uma pequena margem. */
export function quadPadrao(largura: number, altura: number, modo: ModoRecorte): Quadrilatero {
  if (modo === 'ROSTO') {
    const lado = Math.min(largura, altura) * 0.8;
    return retanguloComoQuad((largura - lado) / 2, (altura - lado) / 2, lado, lado);
  }
  const m = Math.min(largura, altura) * 0.04;
  return retanguloComoQuad(m, m, largura - 2 * m, altura - 2 * m);
}

// ---------------------------------------------------------------- ROSTO

const LADO_DETECCAO_ROSTO = 640;
/** Tempo máximo para achar o rosto (inclui baixar o detector na 1ª vez). */
const LIMITE_DETECCAO_MS = 15000;

type DetectorRosto = { detect: (img: HTMLCanvasElement) => { detections: { boundingBox?: { originX: number; originY: number; width: number; height: number } }[] } };
let detectorRosto: Promise<DetectorRosto> | null = null;

function obterDetectorRosto(): Promise<DetectorRosto> {
  if (!detectorRosto) {
    detectorRosto = (async () => {
      const { FaceDetector, FilesetResolver } = await import('@mediapipe/tasks-vision');
      const arquivos = await FilesetResolver.forVisionTasks(WASM_MEDIAPIPE);
      return FaceDetector.createFromOptions(arquivos, {
        // CPU: mais previsível nos celulares do que a GPU (WebGL).
        baseOptions: { modelAssetPath: MODELO_ROSTO, delegate: 'CPU' },
        runningMode: 'IMAGE',
        minDetectionConfidence: 0.5,
      });
    })().catch((erro) => {
      detectorRosto = null; // tenta de novo na próxima foto
      throw erro;
    });
  }
  return detectorRosto;
}

/** Recorte quadrado de retrato: o rosto com folga para cabelo, orelhas e queixo. */
async function detectarRosto(img: HTMLImageElement): Promise<Quadrilatero | null> {
  const detector = await obterDetectorRosto();
  // A foto do celular tem 12 MP ou mais; o detector só precisa de uma cópia pequena
  // (passar a foto inteira estoura a memória em alguns aparelhos).
  const reducao = Math.min(1, LADO_DETECCAO_ROSTO / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * reducao));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * reducao));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const { detections } = detector.detect(canvas);
  const caixas = detections
    .map((d) => d.boundingBox)
    .filter((c): c is NonNullable<typeof c> => !!c && c.width > 0);
  if (caixas.length === 0) return null;
  const menor = caixas.reduce((maior, c) => (c.width * c.height > maior.width * maior.height ? c : maior));
  const b = {
    originX: menor.originX / reducao,
    originY: menor.originY / reducao,
    width: menor.width / reducao,
    height: menor.height / reducao,
  };

  const W = img.naturalWidth;
  const H = img.naturalHeight;
  let lado = Math.max(b.width, b.height) * 1.9;
  lado = Math.min(lado, W, H);
  const cx = b.originX + b.width / 2;
  // O detector pega do supercílio ao queixo; sobe um pouco o centro para incluir a testa.
  const cy = b.originY + b.height * 0.42;
  const x = Math.min(Math.max(0, cx - lado / 2), W - lado);
  const y = Math.min(Math.max(0, cy - lado / 2), H - lado);
  return retanguloComoQuad(x, y, lado, lado);
}

// ------------------------------------------------------------ DOCUMENTO

const LADO_ANALISE = 360;

/** Limiar de Otsu sobre um histograma de 256 tons. */
function limiarOtsu(cinza: Uint8ClampedArray): number {
  const hist = new Array<number>(256).fill(0);
  for (const v of cinza) hist[v]++;
  const total = cinza.length;
  let soma = 0;
  for (let i = 0; i < 256; i++) soma += i * hist[i];
  let somaB = 0;
  let pesoB = 0;
  let melhor = 0;
  let limiar = 127;
  for (let i = 0; i < 256; i++) {
    pesoB += hist[i];
    if (pesoB === 0) continue;
    const pesoF = total - pesoB;
    if (pesoF === 0) break;
    somaB += i * hist[i];
    const mB = somaB / pesoB;
    const mF = (soma - somaB) / pesoF;
    const entre = pesoB * pesoF * (mB - mF) * (mB - mF);
    if (entre > melhor) {
      melhor = entre;
      limiar = i;
    }
  }
  return limiar;
}

/** Desfoque 3x3 simples (média), repetido para tirar textura do papel e ruído. */
function desfocar(src: Uint8ClampedArray, w: number, h: number, vezes = 2): Uint8ClampedArray {
  let a = src;
  for (let n = 0; n < vezes; n++) {
    const b = new Uint8ClampedArray(a.length);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let s = 0;
        let c = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const yy = y + dy;
          if (yy < 0 || yy >= h) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx;
            if (xx < 0 || xx >= w) continue;
            s += a[yy * w + xx];
            c++;
          }
        }
        b[y * w + x] = s / c;
      }
    }
    a = b;
  }
  return a;
}

interface Componente {
  area: number;
  quad: Quadrilatero;
  tocaBordas: number;
}

/** Maiores regiões conectadas da máscara, cada uma com seus 4 cantos extremos. */
function componentes(mascara: Uint8Array, w: number, h: number): Componente[] {
  const rotulo = new Int32Array(w * h).fill(-1);
  const resultado: Componente[] = [];
  const pilha: number[] = [];
  let id = 0;
  for (let inicio = 0; inicio < w * h; inicio++) {
    if (!mascara[inicio] || rotulo[inicio] !== -1) continue;
    let area = 0;
    // Cantos pelos extremos de x+y e x−y (funciona bem até ~40° de inclinação).
    let minSoma = Infinity, maxSoma = -Infinity, minDif = Infinity, maxDif = -Infinity;
    let pSE = { x: 0, y: 0 }, pID = { x: 0, y: 0 }, pSD = { x: 0, y: 0 }, pIE = { x: 0, y: 0 };
    let topo = false, base = false, esq = false, dir = false;
    pilha.push(inicio);
    rotulo[inicio] = id;
    while (pilha.length) {
      const p = pilha.pop()!;
      const x = p % w;
      const y = (p - x) / w;
      area++;
      if (y === 0) topo = true;
      if (y === h - 1) base = true;
      if (x === 0) esq = true;
      if (x === w - 1) dir = true;
      const soma = x + y;
      const dif = x - y;
      if (soma < minSoma) { minSoma = soma; pSE = { x, y }; }
      if (soma > maxSoma) { maxSoma = soma; pID = { x, y }; }
      if (dif > maxDif) { maxDif = dif; pSD = { x, y }; }
      if (dif < minDif) { minDif = dif; pIE = { x, y }; }
      if (x > 0) { const q = p - 1; if (mascara[q] && rotulo[q] === -1) { rotulo[q] = id; pilha.push(q); } }
      if (x < w - 1) { const q = p + 1; if (mascara[q] && rotulo[q] === -1) { rotulo[q] = id; pilha.push(q); } }
      if (y > 0) { const q = p - w; if (mascara[q] && rotulo[q] === -1) { rotulo[q] = id; pilha.push(q); } }
      if (y < h - 1) { const q = p + w; if (mascara[q] && rotulo[q] === -1) { rotulo[q] = id; pilha.push(q); } }
    }
    id++;
    if (area > w * h * 0.1) {
      resultado.push({
        area,
        quad: [pSE, pSD, pID, pIE],
        tocaBordas: [topo, base, esq, dir].filter(Boolean).length,
      });
    }
  }
  return resultado;
}

export function areaQuad(q: Quadrilatero): number {
  let a = 0;
  for (let i = 0; i < 4; i++) {
    const p = q[i];
    const r = q[(i + 1) % 4];
    a += p.x * r.y - r.x * p.y;
  }
  return Math.abs(a) / 2;
}

/** Os lados opostos têm tamanhos parecidos e os ângulos não são absurdos? */
function formatoPlausivel(q: Quadrilatero): boolean {
  const d = (a: Ponto, b: Ponto) => Math.hypot(a.x - b.x, a.y - b.y);
  const [a, b, c, e] = q;
  const lados = [d(a, b), d(b, c), d(c, e), d(e, a)];
  if (lados.some((l) => l < 8)) return false;
  const r1 = Math.min(lados[0], lados[2]) / Math.max(lados[0], lados[2]);
  const r2 = Math.min(lados[1], lados[3]) / Math.max(lados[1], lados[3]);
  return r1 > 0.55 && r2 > 0.55;
}

function detectarDocumento(img: HTMLImageElement): Quadrilatero | null {
  const W = img.naturalWidth;
  const H = img.naturalHeight;
  const escala = Math.min(1, LADO_ANALISE / Math.max(W, H));
  const w = Math.max(1, Math.round(W * escala));
  const h = Math.max(1, Math.round(H * escala));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const cinzaBruto = new Uint8ClampedArray(w * h);
  for (let i = 0; i < w * h; i++) {
    cinzaBruto[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  }
  const cinza = desfocar(cinzaBruto, w, h);
  const limiar = limiarOtsu(cinza);

  // Testa as duas hipóteses: objeto claro em fundo escuro (papel na mesa, tela)
  // e objeto escuro em fundo claro (filme no negatoscópio).
  let melhor: { quad: Quadrilatero; nota: number } | null = null;
  for (const claro of [true, false]) {
    const mascara = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) mascara[i] = (claro ? cinza[i] > limiar : cinza[i] <= limiar) ? 1 : 0;
    for (const c of componentes(mascara, w, h)) {
      // Região que encosta em 3 ou 4 bordas é o fundo, não o documento.
      if (c.tocaBordas >= 3) continue;
      const aq = areaQuad(c.quad);
      if (aq < w * h * 0.12 || aq > w * h * 0.97) continue;
      const retangularidade = c.area / aq; // 1 = preenche o quadrilátero inteiro
      if (retangularidade < 0.82 || retangularidade > 1.15) continue;
      if (!formatoPlausivel(c.quad)) continue;
      const nota = aq * Math.min(1, retangularidade);
      if (!melhor || nota > melhor.nota) melhor = { quad: c.quad, nota };
    }
  }
  if (!melhor) return null;
  return melhor.quad.map((p) => ({
    x: Math.min(W, Math.max(0, (p.x + 0.5) / escala)),
    y: Math.min(H, Math.max(0, (p.y + 0.5) / escala)),
  })) as Quadrilatero;
}

/** Detecta o recorte sugerido. Devolve null quando não encontrou nada confiável. */
export async function detectarRecorte(img: HTMLImageElement, modo: ModoRecorte): Promise<Quadrilatero | null> {
  try {
    if (modo === 'DOCUMENTO') return detectarDocumento(img);
    // Se a internet estiver lenta ou o aparelho travar, segue com a foto inteira.
    return await Promise.race([
      detectarRosto(img),
      new Promise<null>((r) => setTimeout(() => r(null), LIMITE_DETECCAO_MS)),
    ]);
  } catch (erro) {
    console.warn('Recorte automático indisponível:', erro);
    return null;
  }
}

// --------------------------------------------------- APLICAR O RECORTE

/** Matriz de homografia (3x3, h33 = 1) que leva os pontos `de` para `para`. */
function homografia(de: Ponto[], para: Ponto[]): number[] {
  // Monta o sistema 8x8 e resolve por eliminação de Gauss.
  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = de[i];
    const { x: u, y: v } = para[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  const n = 8;
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r;
    [A[col], A[piv]] = [A[piv], A[col]];
    [b[col], b[piv]] = [b[piv], b[col]];
    const d = A[col][col] || 1e-12;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = A[r][col] / d;
      if (!f) continue;
      for (let k = col; k < n; k++) A[r][k] -= f * A[col][k];
      b[r] -= f * b[col];
    }
  }
  const h = b.map((v, i) => v / (A[i][i] || 1e-12));
  return [...h, 1];
}

function ehRetanguloAlinhado(q: Quadrilatero): boolean {
  const tol = 1;
  return (
    Math.abs(q[0].y - q[1].y) < tol &&
    Math.abs(q[2].y - q[3].y) < tol &&
    Math.abs(q[0].x - q[3].x) < tol &&
    Math.abs(q[1].x - q[2].x) < tol
  );
}

/**
 * Gera a imagem recortada (e endireitada) em JPEG.
 * `ladoMaximo` limita o tamanho final para não pesar no envio.
 */
export async function aplicarRecorte(
  img: HTMLImageElement,
  q: Quadrilatero,
  ladoMaximo: number,
  nome = 'foto_recortada.jpg'
): Promise<File> {
  const d = (a: Ponto, b: Ponto) => Math.hypot(a.x - b.x, a.y - b.y);
  let largura = Math.max(d(q[0], q[1]), d(q[3], q[2]));
  let altura = Math.max(d(q[0], q[3]), d(q[1], q[2]));
  const escala = Math.min(1, ladoMaximo / Math.max(largura, altura));
  largura = Math.max(1, Math.round(largura * escala));
  altura = Math.max(1, Math.round(altura * escala));

  const saida = document.createElement('canvas');
  saida.width = largura;
  saida.height = altura;
  const ctx = saida.getContext('2d');
  if (!ctx) throw new Error('Canvas indisponível');

  if (ehRetanguloAlinhado(q)) {
    // Recorte reto (rosto): basta copiar o pedaço.
    ctx.drawImage(img, q[0].x, q[0].y, q[1].x - q[0].x, q[3].y - q[0].y, 0, 0, largura, altura);
  } else {
    // Endireita a perspectiva: para cada pixel da saída, busca o ponto na foto original.
    // iPhone limita o canvas a ~16 milhões de pixels: reduz a origem se for maior.
    const reducao = Math.min(1, Math.sqrt(16_000_000 / (img.naturalWidth * img.naturalHeight)));
    const W = Math.floor(img.naturalWidth * reducao);
    const H = Math.floor(img.naturalHeight * reducao);
    if (reducao < 1) q = q.map((p) => ({ x: p.x * reducao, y: p.y * reducao })) as Quadrilatero;
    const origem = document.createElement('canvas');
    origem.width = W;
    origem.height = H;
    const octx = origem.getContext('2d', { willReadFrequently: true });
    if (!octx) throw new Error('Canvas indisponível');
    octx.drawImage(img, 0, 0, W, H);
    const src = octx.getImageData(0, 0, W, H).data;
    const destino = ctx.createImageData(largura, altura);
    const dst = destino.data;
    const m = homografia(
      [{ x: 0, y: 0 }, { x: largura, y: 0 }, { x: largura, y: altura }, { x: 0, y: altura }],
      q
    );
    for (let y = 0; y < altura; y++) {
      for (let x = 0; x < largura; x++) {
        const px = x + 0.5;
        const py = y + 0.5;
        const z = m[6] * px + m[7] * py + 1;
        const sx = (m[0] * px + m[1] * py + m[2]) / z - 0.5;
        const sy = (m[3] * px + m[4] * py + m[5]) / z - 0.5;
        const x0 = Math.max(0, Math.min(W - 1, Math.floor(sx)));
        const y0 = Math.max(0, Math.min(H - 1, Math.floor(sy)));
        const x1 = Math.min(W - 1, x0 + 1);
        const y1 = Math.min(H - 1, y0 + 1);
        const fx = Math.max(0, Math.min(1, sx - x0));
        const fy = Math.max(0, Math.min(1, sy - y0));
        const i00 = (y0 * W + x0) * 4;
        const i10 = (y0 * W + x1) * 4;
        const i01 = (y1 * W + x0) * 4;
        const i11 = (y1 * W + x1) * 4;
        const o = (y * largura + x) * 4;
        for (let c = 0; c < 3; c++) {
          const topo = src[i00 + c] + (src[i10 + c] - src[i00 + c]) * fx;
          const base = src[i01 + c] + (src[i11 + c] - src[i01 + c]) * fx;
          dst[o + c] = topo + (base - topo) * fy;
        }
        dst[o + 3] = 255;
      }
    }
    ctx.putImageData(destino, 0, 0);
  }

  const blob = await new Promise<Blob | null>((r) => saida.toBlob(r, 'image/jpeg', 0.9));
  if (!blob) throw new Error('Falha ao gerar a imagem recortada');
  return new File([blob], nome, { type: 'image/jpeg', lastModified: Date.now() });
}
