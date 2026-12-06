import { describe, expect, it } from 'vitest';
import { ehArquivoModelo3D, lerModelo3D, lerOBJ, lerPLY, lerSTL } from './modelo3d';

const texto = (s: string) => new TextEncoder().encode(s).buffer as ArrayBuffer;

describe('ehArquivoModelo3D', () => {
  it('reconhece STL, PLY e OBJ (inclusive em link com parâmetros)', () => {
    expect(ehArquivoModelo3D('arcada.STL')).toBe(true);
    expect(ehArquivoModelo3D('https://x/y/arcada.ply?token=1')).toBe(true);
    expect(ehArquivoModelo3D('modelo.obj')).toBe(true);
    expect(ehArquivoModelo3D('foto.jpg')).toBe(false);
    expect(ehArquivoModelo3D(null)).toBe(false);
  });
});

describe('lerSTL', () => {
  it('lê STL binário', () => {
    const buf = new ArrayBuffer(84 + 50);
    const dv = new DataView(buf);
    dv.setUint32(80, 1, true);
    [0, 0, 0, 1, 0, 0, 0, 1, 0].forEach((v, i) => dv.setFloat32(84 + 12 + i * 4, v, true));
    const m = lerSTL(buf);
    expect(m.triangulos).toBe(1);
    expect(Array.from(m.posicoes)).toEqual([0, 0, 0, 1, 0, 0, 0, 1, 0]);
    expect(m.normais[2]).toBeCloseTo(1);
    expect(m.indices).toBeNull();
  });

  it('lê STL ASCII', () => {
    const m = lerSTL(
      texto(`solid x
facet normal 0 0 1
 outer loop
  vertex 0 0 0
  vertex 2 0 0
  vertex 0 2 0
 endloop
endfacet
endsolid x`)
    );
    expect(m.triangulos).toBe(1);
    expect(m.posicoes[3]).toBe(2);
  });

  it('lê STL binário cujo cabeçalho começa com "solid"', () => {
    const buf = new ArrayBuffer(84 + 50);
    new Uint8Array(buf).set(new TextEncoder().encode('solid scanner'));
    const dv = new DataView(buf);
    dv.setUint32(80, 1, true);
    [0, 0, 0, 1, 0, 0, 0, 1, 0].forEach((v, i) => dv.setFloat32(84 + 12 + i * 4, v, true));
    expect(lerSTL(buf).triangulos).toBe(1);
  });

  it('recusa arquivo sem triângulos', () => {
    expect(() => lerSTL(texto('solid vazio\nendsolid vazio'))).toThrow();
  });
});

describe('lerPLY', () => {
  it('lê PLY ASCII com cor e divide o quadrilátero em 2 triângulos', () => {
    const m = lerPLY(
      texto(`ply
format ascii 1.0
element vertex 4
property float x
property float y
property float z
property uchar red
property uchar green
property uchar blue
element face 1
property list uchar int vertex_indices
end_header
0 0 0 255 0 0
1 0 0 0 255 0
1 1 0 0 0 255
0 1 0 255 255 255
4 0 1 2 3
`)
    );
    expect(m.triangulos).toBe(2);
    expect(Array.from(m.indices!)).toEqual([0, 1, 2, 0, 2, 3]);
    expect(m.cores).not.toBeNull();
    expect(m.cores![0]).toBeCloseTo(1);
    expect(m.cores![4]).toBeCloseTo(1);
    expect(m.normais[2]).toBeCloseTo(1);
  });

  it('lê PLY binário little endian', () => {
    const cab = new TextEncoder().encode(
      `ply
format binary_little_endian 1.0
element vertex 3
property float x
property float y
property float z
element face 1
property list uchar int vertex_indices
end_header
`
    );
    const corpo = new ArrayBuffer(3 * 12 + 1 + 12);
    const dv = new DataView(corpo);
    [0, 0, 0, 1, 0, 0, 0, 1, 0].forEach((v, i) => dv.setFloat32(i * 4, v, true));
    dv.setUint8(36, 3);
    [0, 1, 2].forEach((v, i) => dv.setInt32(37 + i * 4, v, true));
    const todo = new Uint8Array(cab.length + corpo.byteLength);
    todo.set(cab);
    todo.set(new Uint8Array(corpo), cab.length);
    const m = lerPLY(todo.buffer);
    expect(m.triangulos).toBe(1);
    expect(Array.from(m.posicoes)).toEqual([0, 0, 0, 1, 0, 0, 0, 1, 0]);
    expect(m.cores).toBeNull();
  });

  it('recusa arquivo que não é PLY', () => {
    expect(() => lerPLY(texto('qualquer coisa'))).toThrow();
  });
});

describe('lerOBJ', () => {
  it('lê vértices e faces (com barras e índice negativo)', () => {
    const m = lerOBJ(
      texto(`# modelo
v 0 0 0
v 1 0 0
v 1 1 0
v 0 1 0
f 1/1/1 2/2/1 3/3/1 4/4/1
f -4 -3 -2
`)
    );
    expect(m.triangulos).toBe(3);
    expect(Array.from(m.indices!)).toEqual([0, 1, 2, 0, 2, 3, 0, 1, 2]);
  });
});

describe('lerModelo3D', () => {
  it('escolhe o leitor pela extensão', () => {
    const obj = texto('v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n');
    expect(lerModelo3D(obj, 'a.obj').triangulos).toBe(1);
  });
});
