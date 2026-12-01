import { describe, expect, it } from 'vitest';
import {
  formatarCPF,
  formatarTelefone,
  limparCPF,
  validarCPF,
  validarTelefone,
} from './cpf';

describe('validarCPF', () => {
  it.each(['529.982.247-25', '52998224725', '111.444.777-35'])('aceita CPF válido %s', (cpf) => {
    expect(validarCPF(cpf)).toBe(true);
  });

  it('recusa dígito verificador errado', () => {
    expect(validarCPF('529.982.247-24')).toBe(false);
    expect(validarCPF('529.982.247-15')).toBe(false);
  });

  it('recusa sequências repetidas, que passam no cálculo mas não existem', () => {
    expect(validarCPF('000.000.000-00')).toBe(false);
    expect(validarCPF('111.111.111-11')).toBe(false);
    expect(validarCPF('99999999999')).toBe(false);
  });

  it('recusa tamanho diferente de 11 dígitos', () => {
    expect(validarCPF('')).toBe(false);
    expect(validarCPF('5299822472')).toBe(false);
    expect(validarCPF('529982247251')).toBe(false);
  });

  it('aceita CPF cujo dígito calculado dá resto 10 (vira 0)', () => {
    // 1º dígito verificador deste CPF sai do caso resto = 10
    expect(validarCPF('123.456.789-09')).toBe(true);
  });
});

describe('formatarCPF', () => {
  it('aplica a máscara conforme o usuário digita', () => {
    expect(formatarCPF('529')).toBe('529');
    expect(formatarCPF('5299')).toBe('529.9');
    expect(formatarCPF('5299822')).toBe('529.982.2');
    expect(formatarCPF('52998224725')).toBe('529.982.247-25');
  });

  it('ignora o que não é número e corta no 11º dígito', () => {
    expect(formatarCPF('529.982.247-25999')).toBe('529.982.247-25');
    expect(limparCPF('529.982.247-25')).toBe('52998224725');
  });
});

describe('telefone', () => {
  it('formata fixo e celular com DDD', () => {
    expect(formatarTelefone('1532324455')).toBe('(15) 3232-4455');
    expect(formatarTelefone('15991015380')).toBe('(15) 99101-5380');
  });

  it('formata enquanto digita', () => {
    expect(formatarTelefone('1')).toBe('(1');
    expect(formatarTelefone('159')).toBe('(15) 9');
  });

  it('valida 10 ou 11 dígitos e recusa sequências repetidas', () => {
    expect(validarTelefone('(15) 3232-4455')).toBe(true);
    expect(validarTelefone('(15) 99101-5380')).toBe(true);
    expect(validarTelefone('(15) 9910-153')).toBe(false);
    expect(validarTelefone('(11) 11111-1111')).toBe(false);
  });
});
