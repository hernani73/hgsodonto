import { describe, expect, it } from 'vitest';
import { especialidadeDoProcedimento, tipoDaEspecialidade, siglaProcedimento, tipoIconeProcedimento } from './iconesProcedimento';
import {
  CATALOGO_ODONTOLOGICO,
  CATEGORIA_MAIS_USADOS,
  PROCEDIMENTOS_MAIS_USADOS,
  comMaisUsados,
} from './procedimentos';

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

describe('ícone por categoria', () => {
  it('cada categoria do catálogo padrão tem um ícone próprio', () => {
    for (const g of CATALOGO_ODONTOLOGICO) {
      expect(tipoDaEspecialidade(g.especialidade), g.especialidade).not.toBe('geral');
    }
  });

  it('acha a categoria do procedimento no catálogo', () => {
    expect(especialidadeDoProcedimento('Extração Simples de Dente Permanente', CATALOGO_ODONTOLOGICO)).toBe(
      'Cirurgia Oral Menor'
    );
    expect(especialidadeDoProcedimento('Procedimento inventado', CATALOGO_ODONTOLOGICO)).toBeNull();
  });
});

describe('categoria "Mais usados"', () => {
  it('só lista procedimentos que existem no catálogo padrão', () => {
    const todos = new Set(CATALOGO_ODONTOLOGICO.flatMap((g) => g.itens));
    for (const nome of PROCEDIMENTOS_MAIS_USADOS) {
      expect(todos.has(nome), nome).toBe(true);
    }
    expect(new Set(PROCEDIMENTOS_MAIS_USADOS).size).toBe(PROCEDIMENTOS_MAIS_USADOS.length);
  });

  it('entra na frente do catálogo, sem mexer nele', () => {
    const lista = comMaisUsados(CATALOGO_ODONTOLOGICO);
    expect(lista[0].especialidade).toBe(CATEGORIA_MAIS_USADOS);
    expect(lista.slice(1)).toEqual(CATALOGO_ODONTOLOGICO);
    expect(tipoDaEspecialidade(CATEGORIA_MAIS_USADOS)).toBe('maisusados');
  });
});

describe('siglaProcedimento', () => {
  it('é única e curta em todo o catálogo', () => {
    const siglas = CATALOGO_ODONTOLOGICO.flatMap((g) => g.itens).map(siglaProcedimento);
    expect(new Set(siglas).size).toBe(siglas.length);
    expect(siglas.filter((s) => s.length > 6)).toEqual([]);
  });

  it('usa as iniciais nos procedimentos criados pela clínica', () => {
    expect(siglaProcedimento('Radiografia Panorâmica Digital')).toBe('RPD');
    expect(siglaProcedimento('Moldagem')).toBe('Molda');
  });
});
