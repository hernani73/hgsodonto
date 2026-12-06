import { describe, expect, it } from 'vitest';
import { corpoPagamentoBoleto, lerPagador, parcelar, podeEmitir, somarMeses, descricaoSegundaVia, valorSegundaVia, deveEnviarEmail } from './boletos';

const pagador = {
  nome: 'Maria da Silva',
  cpf: '529.982.247-25',
  email: 'maria@exemplo.com',
  cep: '18000-000',
  rua: 'Rua A',
  numero: '',
  bairro: 'Centro',
  cidade: 'Sorocaba',
  uf: 'sp',
};

describe('parcelar', () => {
  it('não perde centavos', () => {
    const p = parcelar(100, 3, '2026-12-10');
    expect(p.map((x) => x.valor)).toEqual([33.34, 33.33, 33.33]);
    expect(p.map((x) => x.vencimento)).toEqual(['2026-12-10', '2027-01-10', '2027-02-10']);
  });

  it('usa o último dia em mês curto', () => {
    expect(somarMeses('2027-01-31', 1)).toBe('2027-02-28');
    expect(somarMeses('2027-01-31', 2)).toBe('2027-03-31');
  });
});

describe('podeEmitir', () => {
  it('só de 1 a 29 dias à frente', () => {
    expect(podeEmitir('2026-12-04', '2026-12-04')).toBe(false);
    expect(podeEmitir('2026-12-05', '2026-12-04')).toBe(true);
    expect(podeEmitir('2027-01-02', '2026-12-04')).toBe(true);
    expect(podeEmitir('2027-01-03', '2026-12-04')).toBe(false);
  });
});

describe('2ª via', () => {
  it('soma multa de 2% e juros de 1% ao mês até o novo vencimento', () => {
    expect(valorSegundaVia(300, '2026-12-01', '2026-12-16')).toBe(307.5);
    expect(valorSegundaVia(100, '2026-12-01', '2026-12-31')).toBe(103);
  });

  it('não repete o aviso na descrição', () => {
    const uma = descricaoSegundaVia('Ortodontia');
    expect(descricaoSegundaVia(uma)).toBe(uma);
  });
});

describe('deveEnviarEmail', () => {
  it('envia de 3 dias antes até o vencimento, e a 2ª via na hora', () => {
    const em = (vencimento: string, segunda_via = 0) => deveEnviarEmail({ vencimento, segunda_via }, '2026-12-04');
    expect(em('2026-12-07')).toBe(true);
    expect(em('2026-12-04')).toBe(true);
    expect(em('2026-12-08')).toBe(false);
    expect(em('2026-12-03')).toBe(false);
    expect(em('2026-12-09', 1)).toBe(true);
  });
});

describe('lerPagador e corpo do pagamento', () => {
  it('normaliza os dados e monta o pedido do Mercado Pago', () => {
    const r = lerPagador(pagador);
    if ('erro' in r) throw new Error(r.erro);
    const corpo = corpoPagamentoBoleto({ id: 'x', valor: 50, vencimento: '2026-12-10', descricao: 'd', pagador: r.pagador });
    expect(corpo.payer).toMatchObject({
      first_name: 'Maria',
      last_name: 'da Silva',
      identification: { number: '52998224725' },
      address: { zip_code: '18000000', street_number: 'S/N', federal_unit: 'SP' },
    });
    expect(corpo.date_of_expiration).toBe('2026-12-10T23:59:59.000-03:00');
    expect(corpo).not.toHaveProperty('notification_url');
  });

  it.each([{ nome: 'Maria' }, { cpf: '111.111.111-11' }, { email: 'x' }, { cep: '123' }, { uf: 'S' }])(
    'recusa %o',
    (troca) => {
      expect(lerPagador({ ...pagador, ...troca })).toHaveProperty('erro');
    }
  );
});
