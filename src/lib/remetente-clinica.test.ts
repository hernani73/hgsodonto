import { describe, expect, it } from 'vitest';
import { identidadeDaClinica, remetenteDoSistema } from './remetente';

const principal = {
  nome: 'Clínica Principal',
  from: 'Clínica Principal <contato@sorrigo.com.br>',
  replyTo: 'resposta@exemplo.com',
};
const base = { principalId: 'aaa', nomeDaClinica: 'Outra Clínica', principal };

describe('identidadeDaClinica', () => {
  it('mantém a configuração na clínica principal', () => {
    expect(identidadeDaClinica({ ...base, clinicaId: 'AAA' })).toEqual(principal);
  });

  it('usa SorriGo como remetente nas outras clínicas', () => {
    expect(identidadeDaClinica({ ...base, clinicaId: 'bbb' })).toEqual({
      nome: 'Outra Clínica',
      from: 'SorriGo <contato@sorrigo.com.br>',
      replyTo: undefined,
    });
  });

  it('sem clínica principal configurada, não muda nada', () => {
    expect(identidadeDaClinica({ ...base, principalId: '', clinicaId: 'bbb' })).toEqual(principal);
  });
});

describe('remetenteDoSistema', () => {
  it('troca o nome e mantém o endereço', () => {
    expect(remetenteDoSistema(principal.from)).toBe('SorriGo <contato@sorrigo.com.br>');
  });
});
