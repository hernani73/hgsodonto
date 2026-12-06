import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OdontogramaRegistro } from '@/types/database';
import {
  calcularIdade,
  denteValido,
  extrairDadosProcedimento,
  formatarMoeda,
  lerProcedimentoParaEdicao,
  montarProcedimentoEditado,
  rotuloRegiaoRegistro,
  agruparBocaToda,
} from './prontuario';

const registro = (procedimento: string, criado_em?: string) =>
  ({ procedimento, criado_em }) as unknown as OdontogramaRegistro;

describe('denteValido (notação FDI)', () => {
  it('aceita dentes permanentes de 11 a 48', () => {
    for (const n of [11, 18, 21, 28, 31, 38, 41, 48]) expect(denteValido(n)).toBe(true);
  });

  it('aceita dentes decíduos de 51 a 85', () => {
    for (const n of [51, 55, 61, 65, 71, 75, 81, 85]) expect(denteValido(n)).toBe(true);
  });

  it('recusa números que não existem na boca', () => {
    for (const n of [0, 10, 19, 49, 50, 56, 86, 90, 99, 110]) expect(denteValido(n)).toBe(false);
  });
});

describe('calcularIdade', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 1, 10, 0)); // 01/12/2026
  });
  afterEach(() => vi.useRealTimers());

  it('conta anos e meses', () => {
    expect(calcularIdade('1990-06-15')).toBe('36 anos, 5 meses');
  });

  it('omite meses quando faz aniversário no mês', () => {
    expect(calcularIdade('2000-12-01')).toBe('26 anos');
  });

  it('não completa o ano antes do dia do aniversário', () => {
    expect(calcularIdade('2000-12-02')).toBe('25 anos, 11 meses');
  });

  it('devolve null sem data ou com data inválida', () => {
    expect(calcularIdade(null)).toBeNull();
    expect(calcularIdade('')).toBeNull();
    expect(calcularIdade('15/06/1990')).toBeNull();
  });
});

describe('agruparBocaToda', () => {
  it('junta só os repetidos de boca toda', () => {
    const prof = registro('Profilaxia', '2020-01-14T12:00:00-03:00');
    const resina = registro('Restauração', '2020-01-14T12:00:00-03:00');
    const linhas = agruparBocaToda([prof, prof, resina, resina]);
    expect(linhas.map((l) => l.quantidade)).toEqual([2, 1, 1]);
  });
});

describe('rotuloRegiaoRegistro', () => {
  it('trata profilaxia e flúor tópico como boca toda', () => {
    expect(rotuloRegiaoRegistro('Profilaxia (Limpeza)')).toBe('Boca toda');
    expect(rotuloRegiaoRegistro('Aplicação Tópica de Flúor')).toBe('Boca toda');
    expect(rotuloRegiaoRegistro('Dessensibilização por Dente com Flúor')).toBeNull();
  });

  it('reconhece arcadas e regiões importadas do Easy Dental', () => {
    expect(rotuloRegiaoRegistro('Prótese [Arcada Inferior]')).toBe('Arcada inferior');
    expect(rotuloRegiaoRegistro('Raspagem [Região 16-14]')).toBe('Região 16-14');
  });

  it('devolve null para procedimento de um dente só', () => {
    expect(rotuloRegiaoRegistro('Restauração em resina')).toBeNull();
  });
});

describe('procedimentos importados com data no texto', () => {
  it('extrai título, data e profissional do sufixo', () => {
    const dados = extrairDadosProcedimento(
      registro('Coroa total (11/05/2026 15:58 - Hernani Godinho de Souza)')
    );
    expect(dados.titulo).toBe('Coroa total');
    expect(dados.dataFormatada).toBe('11/05/2026');
    expect(dados.profissional).toBe('Hernani Godinho de Souza');
    expect(dados.timestamp).toBe(new Date(2026, 4, 11, 12).getTime());
  });

  it('sem sufixo, usa a data de criação do registro', () => {
    const dados = extrairDadosProcedimento(registro('Profilaxia', '2026-03-10T14:00:00-03:00'));
    expect(dados.titulo).toBe('Profilaxia');
    expect(dados.dataFormatada).toBe('10/03/2026');
  });

  it('editar e montar de novo preserva hora e profissional do registro importado', () => {
    const original = 'Coroa total (11/05/2026 15:58 - Hernani Godinho de Souza)';
    const edicao = lerProcedimentoParaEdicao(registro(original));
    expect(edicao).toEqual({
      titulo: 'Coroa total',
      dataISO: '2026-05-11',
      sufixo: { hora: '15:58', profissional: 'Hernani Godinho de Souza' },
    });
    expect(montarProcedimentoEditado(edicao.titulo, edicao.dataISO, edicao.sufixo)).toBe(original);
    expect(montarProcedimentoEditado('Coroa em zircônia', '2026-05-12', edicao.sufixo)).toBe(
      'Coroa em zircônia (12/05/2026 15:58 - Hernani Godinho de Souza)'
    );
  });

  it('registro criado no sistema guarda só o título', () => {
    const edicao = lerProcedimentoParaEdicao(registro('Extração', '2026-03-10T23:30:00-03:00'));
    expect(edicao.sufixo).toBeNull();
    // 23h30 em São Paulo continua sendo dia 10, mesmo já sendo dia 11 em UTC
    expect(edicao.dataISO).toBe('2026-03-10');
    expect(montarProcedimentoEditado('  Extração  ', edicao.dataISO, null)).toBe('Extração');
  });
});

describe('formatarMoeda', () => {
  it('usa vírgula decimal e ponto de milhar', () => {
    expect(formatarMoeda(1234.5)).toBe('1.234,50');
    expect(formatarMoeda(0)).toBe('0,00');
  });
});
