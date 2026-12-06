import { describe, expect, it } from 'vitest';
import {
  REGRAS_PADRAO_ANS,
  prazoLimite,
  regrasSugeridas,
  resumoRegras,
  situacaoDoPrazo,
  somarDiasUteis,
} from './autorizacoes';

describe('somarDiasUteis', () => {
  it('pula o fim de semana', () => {
    // 2026-12-03 é quinta-feira: +1 = sexta, +2 = segunda
    expect(somarDiasUteis('2026-12-03', 1)).toBe('2026-12-04');
    expect(somarDiasUteis('2026-12-03', 2)).toBe('2026-12-07');
  });
  it('5 dias úteis a partir de segunda cai na segunda seguinte', () => {
    expect(somarDiasUteis('2026-12-07', 5)).toBe('2026-12-14');
  });
  it('pula feriado nacional fixo (25/12)', () => {
    // quarta 23/12 +2: quinta 24, (25 feriado) sexta 25 pulada, segunda 28
    expect(somarDiasUteis('2026-12-23', 2)).toBe('2026-12-28');
  });
  it('zero dia mantém a data', () => {
    expect(somarDiasUteis('2026-12-03', 0)).toBe('2026-12-03');
  });
});

describe('prazoLimite', () => {
  const r = REGRAS_PADRAO_ANS;
  it('usa 5 dias úteis para procedimento comum', () => {
    expect(prazoLimite(r, { urgencia: false, alta_complexidade: false }, '2026-12-07')).toBe('2026-12-14');
  });
  it('usa 10 dias úteis para alta complexidade', () => {
    expect(prazoLimite(r, { urgencia: false, alta_complexidade: true }, '2026-12-07')).toBe('2026-12-21');
  });
  it('urgência: prazo para enviar o pedido depois do atendimento', () => {
    expect(prazoLimite(r, { urgencia: true, alta_complexidade: false }, '2026-12-07')).toBe('2026-12-14');
  });
  it('sem prazo quando o convênio não exige autorização', () => {
    expect(
      prazoLimite({ ...r, autorizacao_canal: 'NAO_EXIGE' }, { urgencia: false, alta_complexidade: false }, '2026-12-07')
    ).toBeNull();
  });
  it('sem prazo definido retorna null', () => {
    expect(
      prazoLimite(
        { ...r, autorizacao_prazo_dias_uteis: null, autorizacao_prazo_complexo_dias_uteis: null },
        { urgencia: false, alta_complexidade: false },
        '2026-12-07'
      )
    ).toBeNull();
  });
});

describe('situacaoDoPrazo', () => {
  it('classifica', () => {
    expect(situacaoDoPrazo('2026-12-01', '2026-12-03')).toBe('ATRASADA');
    expect(situacaoDoPrazo('2026-12-03', '2026-12-03')).toBe('VENCE_HOJE');
    expect(situacaoDoPrazo('2026-12-04', '2026-12-03')).toBe('NO_PRAZO');
  });
});

describe('regrasSugeridas e resumoRegras', () => {
  it('reconhece operadoras pelo nome, sem acento e em qualquer caixa', () => {
    expect(regrasSugeridas('SulAmérica Odonto').autorizacao_instrucoes).toContain('Portal do Prestador');
    expect(regrasSugeridas('UNIODONTO Curitiba').autorizacao_instrucoes).toContain('SOLICITAR AUTORIZAÇÃO');
    expect(regrasSugeridas('Outro Plano').autorizacao_instrucoes).toBeNull();
  });
  it('resume as regras', () => {
    const linhas = resumoRegras(REGRAS_PADRAO_ANS);
    expect(linhas[0]).toContain('Canal');
    expect(linhas.join(' ')).toContain('5 dias úteis');
    expect(linhas.join(' ')).toContain('10 para alta complexidade');
    expect(resumoRegras({ autorizacao_canal: 'NAO_EXIGE' })).toEqual(['Este convênio não exige autorização prévia.']);
    expect(resumoRegras(null)).toEqual([]);
  });
});
