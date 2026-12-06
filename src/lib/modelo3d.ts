/*
 * Leitura de modelos 3D de escaneamento oral (STL, PLY e OBJ) para o visualizador.
 * Sem dependências: devolve uma malha de triângulos pronta para o WebGL.
 */

export interface Malha {
  /** x, y, z de cada vértice. */
  posicoes: Float32Array;
  /** Normal (x, y, z) de cada vértice. */
  normais: Float32Array;
  /** r, g, b (0 a 1) de cada vértice, quando o arquivo traz cor (PLY / OBJ colorido). */
  cores: Float32Array | null;
  /** Índices dos triângulos; null quando os vértices já vêm em trios (STL). */
  indices: Uint32Array | null;
  triangulos: number;
}

/** Acima disso o navegador costuma travar ao desenhar. */
export const MAX_TRIANGULOS = 12_000_000;

export function ehArquivoModelo3D(nome: string | null | undefined): boolean {
  return !!nome && /\.(stl|ply|obj)(\?|#|$)/i.test(nome);
}

/* ------------------------------ normais ------------------------------ */

function normaisPlanas(posicoes: Float32Array): Float32Array {
  const normais = new Float32Array(posicoes.length);
  for (let t = 0; t < posicoes.length; t += 9) {
    const ux = posicoes[t + 3] - posicoes[t];
    const uy = posicoes[t + 4] - posicoes[t + 1];
    const uz = posicoes[t + 5] - posicoes[t + 2];
    const vx = posicoes[t + 6] - posicoes[t];
    const vy = posicoes[t + 7] - posicoes[t + 1];
    const vz = posicoes[t + 8] - posicoes[t + 2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const tam = Math.hypot(nx, ny, nz) || 1;
    nx /= tam;
    ny /= tam;
    nz /= tam;
    for (let k = 0; k < 3; k++) {
      normais[t + k * 3] = nx;
      normais[t + k * 3 + 1] = ny;
      normais[t + k * 3 + 2] = nz;
    }
  }
  return normais;
}

function normaisSuaves(posicoes: Float32Array, indices: Uint32Array): Float32Array {
  const normais = new Float32Array(posicoes.length);
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t] * 3;
    const b = indices[t + 1] * 3;
    const c = indices[t + 2] * 3;
    const ux = posicoes[b] - posicoes[a];
    const uy = posicoes[b + 1] - posicoes[a + 1];
    const uz = posicoes[b + 2] - posicoes[a + 2];
    const vx = posicoes[c] - posicoes[a];
    const vy = posicoes[c + 1] - posicoes[a + 1];
    const vz = posicoes[c + 2] - posicoes[a + 2];
    // Produto vetorial sem normalizar: faces maiores pesam mais na média.
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    for (const i of [a, b, c]) {
      normais[i] += nx;
      normais[i + 1] += ny;
      normais[i + 2] += nz;
    }
  }
  for (let i = 0; i < normais.length; i += 3) {
    const tam = Math.hypot(normais[i], normais[i + 1], normais[i + 2]) || 1;
    normais[i] /= tam;
    normais[i + 1] /= tam;
    normais[i + 2] /= tam;
  }
  return normais;
}

/* -------------------------------- STL --------------------------------- */

export function lerSTL(buf: ArrayBuffer): Malha {
  const dv = new DataView(buf);
  const n = buf.byteLength >= 84 ? dv.getUint32(80, true) : 0;
  const tamanhoBinario = 84 + n * 50;
  const comecaComSolid = /^\s*solid/i.test(new TextDecoder('latin1').decode(new Uint8Array(buf, 0, Math.min(80, buf.byteLength))));
  // Alguns STL binários também começam com "solid" no cabeçalho: o tamanho decide.
  const binario = tamanhoBinario === buf.byteLength || (!comecaComSolid && n > 0 && tamanhoBinario <= buf.byteLength);

  let posicoes: Float32Array;
  if (binario) {
    posicoes = new Float32Array(n * 9);
    for (let i = 0; i < n; i++) {
      const base = 84 + i * 50 + 12; // pula a normal gravada no arquivo
      for (let k = 0; k < 9; k++) posicoes[i * 9 + k] = dv.getFloat32(base + k * 4, true);
    }
  } else {
    const texto = new TextDecoder().decode(buf);
    const numeros: number[] = [];
    const re = /vertex\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(texto)) !== null) numeros.push(Number(m[1]), Number(m[2]), Number(m[3]));
    if (numeros.length < 9) throw new Error('STL sem triângulos.');
    posicoes = new Float32Array(numeros.slice(0, numeros.length - (numeros.length % 9)));
  }
  if (posicoes.length === 0) throw new Error('STL sem triângulos.');
  return {
    posicoes,
    normais: normaisPlanas(posicoes),
    cores: null,
    indices: null,
    triangulos: posicoes.length / 9,
  };
}

/* -------------------------------- PLY --------------------------------- */

const TAMANHO_TIPO: Record<string, number> = {
  char: 1, int8: 1, uchar: 1, uint8: 1,
  short: 2, int16: 2, ushort: 2, uint16: 2,
  int: 4, int32: 4, uint: 4, uint32: 4,
  float: 4, float32: 4, double: 8, float64: 8,
};

interface PropriedadePly {
  nome: string;
  tipo: string;
  /** Tipo da contagem, quando a propriedade é uma lista (ex.: faces). */
  tipoContagem?: string;
}
interface ElementoPly {
  nome: string;
  quantidade: number;
  props: PropriedadePly[];
}

function lerValor(dv: DataView, pos: number, tipo: string, little: boolean): number {
  switch (tipo) {
    case 'char':
    case 'int8':
      return dv.getInt8(pos);
    case 'uchar':
    case 'uint8':
      return dv.getUint8(pos);
    case 'short':
    case 'int16':
      return dv.getInt16(pos, little);
    case 'ushort':
    case 'uint16':
      return dv.getUint16(pos, little);
    case 'int':
    case 'int32':
      return dv.getInt32(pos, little);
    case 'uint':
    case 'uint32':
      return dv.getUint32(pos, little);
    case 'float':
    case 'float32':
      return dv.getFloat32(pos, little);
    case 'double':
    case 'float64':
      return dv.getFloat64(pos, little);
    default:
      throw new Error(`Tipo PLY não suportado: ${tipo}`);
  }
}

export function lerPLY(buf: ArrayBuffer): Malha {
  const bytes = new Uint8Array(buf);
  // O cabeçalho é texto; procura "end_header" nos primeiros bytes.
  const inicio = new TextDecoder('latin1').decode(bytes.subarray(0, Math.min(bytes.length, 65536)));
  const fim = inicio.search(/end_header\r?\n/);
  if (!inicio.startsWith('ply') || fim < 0) throw new Error('Arquivo PLY inválido.');
  const marcador = /end_header\r?\n/.exec(inicio)!;
  const inicioDados = fim + marcador[0].length;

  let formato = 'ascii';
  const elementos: ElementoPly[] = [];
  for (const linha of inicio.slice(0, fim).split(/\r?\n/)) {
    const p = linha.trim().split(/\s+/);
    if (p[0] === 'format') formato = p[1];
    else if (p[0] === 'element') elementos.push({ nome: p[1], quantidade: Number(p[2]), props: [] });
    else if (p[0] === 'property' && elementos.length > 0) {
      const atual = elementos[elementos.length - 1];
      if (p[1] === 'list') atual.props.push({ nome: p[4], tipo: p[3], tipoContagem: p[2] });
      else atual.props.push({ nome: p[2], tipo: p[1] });
    }
  }

  const vertices = elementos.find((e) => e.nome === 'vertex');
  if (!vertices) throw new Error('PLY sem vértices.');

  const nv = vertices.quantidade;
  const posicoes = new Float32Array(nv * 3);
  let normaisArquivo: Float32Array | null = vertices.props.some((p) => p.nome === 'nx') ? new Float32Array(nv * 3) : null;
  const temCor = vertices.props.some((p) => p.nome === 'red' || p.nome === 'r');
  const cores = temCor ? new Float32Array(nv * 3) : null;
  const indicesLista: number[] = [];

  // Guarda um valor lido na estrutura certa.
  const guardarVertice = (i: number, nome: string, tipo: string, v: number) => {
    switch (nome) {
      case 'x': posicoes[i * 3] = v; break;
      case 'y': posicoes[i * 3 + 1] = v; break;
      case 'z': posicoes[i * 3 + 2] = v; break;
      case 'nx': if (normaisArquivo) normaisArquivo[i * 3] = v; break;
      case 'ny': if (normaisArquivo) normaisArquivo[i * 3 + 1] = v; break;
      case 'nz': if (normaisArquivo) normaisArquivo[i * 3 + 2] = v; break;
      case 'red': case 'r': if (cores) cores[i * 3] = tipo.startsWith('f') || tipo === 'double' ? v : v / 255; break;
      case 'green': case 'g': if (cores) cores[i * 3 + 1] = tipo.startsWith('f') || tipo === 'double' ? v : v / 255; break;
      case 'blue': case 'b': if (cores) cores[i * 3 + 2] = tipo.startsWith('f') || tipo === 'double' ? v : v / 255; break;
    }
  };
  const guardarFace = (lista: number[]) => {
    for (let k = 1; k + 1 < lista.length; k++) indicesLista.push(lista[0], lista[k], lista[k + 1]);
  };

  if (formato === 'ascii') {
    const texto = new TextDecoder('latin1').decode(bytes.subarray(inicioDados));
    const fichas = texto.split(/\s+/).filter(Boolean);
    let pos = 0;
    for (const el of elementos) {
      for (let i = 0; i < el.quantidade; i++) {
        for (const prop of el.props) {
          if (prop.tipoContagem) {
            const cont = Number(fichas[pos++]);
            const lista: number[] = [];
            for (let k = 0; k < cont; k++) lista.push(Number(fichas[pos++]));
            if (el.nome === 'face' && (prop.nome === 'vertex_indices' || prop.nome === 'vertex_index')) guardarFace(lista);
          } else {
            const v = Number(fichas[pos++]);
            if (el === vertices) guardarVertice(i, prop.nome, prop.tipo, v);
          }
        }
      }
    }
  } else if (formato === 'binary_little_endian' || formato === 'binary_big_endian') {
    const little = formato === 'binary_little_endian';
    const dv = new DataView(buf);
    let pos = inicioDados;
    for (const el of elementos) {
      for (let i = 0; i < el.quantidade; i++) {
        for (const prop of el.props) {
          if (prop.tipoContagem) {
            const cont = lerValor(dv, pos, prop.tipoContagem, little);
            pos += TAMANHO_TIPO[prop.tipoContagem];
            const lista: number[] = [];
            for (let k = 0; k < cont; k++) {
              lista.push(lerValor(dv, pos, prop.tipo, little));
              pos += TAMANHO_TIPO[prop.tipo];
            }
            if (el.nome === 'face' && (prop.nome === 'vertex_indices' || prop.nome === 'vertex_index')) guardarFace(lista);
          } else {
            const v = lerValor(dv, pos, prop.tipo, little);
            pos += TAMANHO_TIPO[prop.tipo];
            if (el === vertices) guardarVertice(i, prop.nome, prop.tipo, v);
          }
        }
      }
    }
  } else {
    throw new Error(`Formato PLY não suportado: ${formato}`);
  }

  if (indicesLista.length === 0) throw new Error('PLY sem faces (só nuvem de pontos).');
  const indices = Uint32Array.from(indicesLista);
  if (normaisArquivo && !normaisArquivo.some((v) => v !== 0)) normaisArquivo = null;
  return {
    posicoes,
    normais: normaisArquivo ?? normaisSuaves(posicoes, indices),
    cores,
    indices,
    triangulos: indices.length / 3,
  };
}

/* -------------------------------- OBJ --------------------------------- */

export function lerOBJ(buf: ArrayBuffer): Malha {
  const texto = new TextDecoder().decode(buf);
  const pos: number[] = [];
  const cor: number[] = [];
  const indicesLista: number[] = [];
  let temCor = false;

  for (const bruta of texto.split('\n')) {
    const linha = bruta.trim();
    if (linha.startsWith('v ')) {
      const p = linha.split(/\s+/);
      pos.push(Number(p[1]), Number(p[2]), Number(p[3]));
      if (p.length >= 7) {
        temCor = true;
        cor.push(Number(p[4]), Number(p[5]), Number(p[6]));
      } else {
        cor.push(1, 1, 1);
      }
    } else if (linha.startsWith('f ')) {
      const total = pos.length / 3;
      const lista = linha
        .slice(2)
        .trim()
        .split(/\s+/)
        .map((t) => {
          const i = parseInt(t.split('/')[0], 10);
          return i < 0 ? total + i : i - 1;
        });
      for (let k = 1; k + 1 < lista.length; k++) indicesLista.push(lista[0], lista[k], lista[k + 1]);
    }
  }
  if (pos.length === 0 || indicesLista.length === 0) throw new Error('OBJ sem malha de triângulos.');
  const posicoes = Float32Array.from(pos);
  const indices = Uint32Array.from(indicesLista);
  return {
    posicoes,
    normais: normaisSuaves(posicoes, indices),
    cores: temCor ? Float32Array.from(cor) : null,
    indices,
    triangulos: indices.length / 3,
  };
}

/** Lê o arquivo conforme a extensão do nome. */
export function lerModelo3D(buf: ArrayBuffer, nome: string): Malha {
  const ext = /\.([a-z0-9]+)(?:\?|#|$)/i.exec(nome)?.[1]?.toLowerCase();
  const malha = ext === 'ply' ? lerPLY(buf) : ext === 'obj' ? lerOBJ(buf) : lerSTL(buf);
  if (malha.triangulos > MAX_TRIANGULOS) {
    throw new Error(
      `O modelo tem ${(malha.triangulos / 1e6).toFixed(1)} milhões de triângulos, mais do que o navegador consegue mostrar. Exporte em resolução menor.`
    );
  }
  return malha;
}
