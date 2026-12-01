import { describe, expect, it, vi } from 'vitest';

// relatorios.ts importa o cliente do Supabase; aqui só testamos os utilitários de data.
vi.mock('@/lib/supabase', () => ({ supabase: {}, buscarTodos: vi.fn() }));

import { dataBR, dataHoraBR, diaSeguinte } from './relatorios';

describe('diaSeguinte', () => {
  it('avança um dia, virando mês e ano', () => {
    expect(diaSeguinte('2026-12-01')).toBe('2026-12-02');
    expect(diaSeguinte('2026-02-28')).toBe('2026-03-01');
    expect(diaSeguinte('2028-02-28')).toBe('2028-02-29');
    expect(diaSeguinte('2026-12-31')).toBe('2027-01-01');
  });
});

describe('dataBR', () => {
  it('converte AAAA-MM-DD (com ou sem hora) para DD/MM/AAAA', () => {
    expect(dataBR('2026-12-01')).toBe('01/12/2026');
    expect(dataBR('2026-12-01T15:30:00-03:00')).toBe('01/12/2026');
  });

  it('devolve vazio sem data e o próprio texto quando não reconhece o formato', () => {
    expect(dataBR(null)).toBe('');
    expect(dataBR('')).toBe('');
    expect(dataBR('ontem')).toBe('ontem');
  });
});

describe('dataHoraBR', () => {
  it('mostra data e hora no fuso de São Paulo', () => {
    expect(dataHoraBR('2026-12-01T18:45:00Z')).toContain('01/12/2026');
    expect(dataHoraBR('2026-12-01T18:45:00Z')).toContain('15:45');
  });

  it('devolve o texto original quando a data é inválida', () => {
    expect(dataHoraBR('não é data')).toBe('não é data');
    expect(dataHoraBR(undefined)).toBe('');
  });
});
