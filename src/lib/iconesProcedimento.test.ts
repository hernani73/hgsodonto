import { describe, expect, it } from 'vitest';
import { tipoIconeProcedimento } from './iconesProcedimento';
import { CATALOGO_ODONTOLOGICO } from './procedimentos';

describe('tipoIconeProcedimento', () => {
  it.each([
    ['Extração Simples de Dente Permanente', 'extracao'],
    ['Extração de Dente Decíduo (Dente de Leite)', 'extracao'],
    ['Instalação de Aparelho Ortodôntico Fixo Metálico', 'ortodontia'],
    ['Instalação de Mini-Implante Ortodôntico (DAT)', 'ortodontia'],
    ['Tratamento Endodôntico Multirradicular (3 ou mais Canais)', 'canal'],
    ['Restauração em Resina Fotopolimerizável (2 Faces)', 'restauracao'],
    ['Coroa Total em Zircônia', 'coroa'],
    ['Coroa Provisória sobre Implante', 'implante'],
    ['Prótese Protocolo sobre Implantes', 'implante'],
    ['Prótese Total Removível (Dentadura Superior/Inferior)', 'removivel'],
    ['Raspagem Subgengival e Alisamento Radicular (por Sextante)', 'periodontia'],
    ['Aumento de Coroa Clínica Estética ou Protética', 'periodontia'],
    ['Reimplantação de Dente Avulsionado', 'cirurgia'],
    ['Pino de Fibra de Vidro + Preenchimento', 'coroa'],
    ['Clareamento Dental de Consultório (Laser/LED)', 'clareamento'],
    ['Radiografia Panorâmica', 'radiologia'],
    ['Profilaxia (Limpeza, Polimento Coronário e Jato de Bicarbonato)', 'prevencao'],
    ['Placa Miorrelaxante para Bruxismo (Acrílica / Acetato)', 'placa'],
    ['Aplicação de Toxina Botulínica Estética (Terço Superior)', 'hof'],
    ['procedimento qualquer', 'geral'],
  ])('%s → %s', (nome, tipo) => {
    expect(tipoIconeProcedimento(nome)).toBe(tipo);
  });

  it('dá um ícone específico a quase todo o catálogo', () => {
    const gerais = CATALOGO_ODONTOLOGICO.flatMap((g) => g.itens).filter((i) => tipoIconeProcedimento(i) === 'geral');
    expect(gerais.length).toBeLessThanOrEqual(2);
  });
});
