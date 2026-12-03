import { describe, expect, it } from 'vitest';
import {
  CATALOGO_ODONTOLOGICO,
  ESPECIALIDADE_OUTROS,
  ehProcedimentoFixo,
  mesclarCatalogo,
} from './procedimentos';
import { familiaEndodontica, tipoDetalhe, variantePorCanais } from './detalhesClinicos';

const todos = CATALOGO_ODONTOLOGICO.flatMap((g) => g.itens);

// Nomes do catálogo antes da reorganização de dez/2026. Preços e prontuários se
// ligam pelo nome: nenhum deles pode sumir nem mudar de grafia.
const NOMES_ANTERIORES = [
  'Consulta Odontológica Inicial / Avaliação Clínica',
  'Consulta de Urgência / Alívio da Dor',
  'Profilaxia (Limpeza, Polimento Coronário e Jato de Bicarbonato)',
  'Aplicação Tópica de Flúor',
  'Aplicação de Selante Oclusal',
  'Dessensibilização Dentinária',
  'Radiografia Periapical',
  'Radiografia Interproximal (Bite-wing)',
  'Teste de Vitalidade Pulpar',
  'Orientação de Higiene Bucal e Controle de Placa',
  'Restauração em Resina Fotopolimerizável (1 Face)',
  'Restauração em Resina Fotopolimerizável (2 Faces)',
  'Restauração em Resina Fotopolimerizável (3 Faces - MOD)',
  'Restauração em Resina Fotopolimerizável (4 ou mais Faces)',
  'Restauração em Ionômero de Vidro',
  'Restauração Provisória / Curativo',
  'Reconstrução Coronária com Pino de Fibra de Vidro',
  'Faceta Direta em Resina Composta',
  'Fechamento de Diastema em Resina',
  'Clareamento Dental de Consultório (Laser/LED)',
  'Clareamento Dental Caseiro (Moldeiras + Gel)',
  'Clareamento Interno de Dente Desvitalizado',
  'Remoção de Restauração Defeituosa / Amálgama',
  'Polimento e Acabamento de Restauração',
  'Tratamento Endodôntico Unirradicular (1 Canal)',
  'Tratamento Endodôntico Birradicular (2 Canais)',
  'Tratamento Endodôntico Multirradicular (3 ou mais Canais)',
  'Retratamento Endodôntico Unirradicular',
  'Retratamento Endodôntico Birradicular',
  'Retratamento Endodôntico Multirradicular',
  'Pulpectomia / Acesso Endodôntico de Urgência',
  'Pulpotomia',
  'Capeamento Pulpar Direto / Indireto',
  'Remoção de Núcleo Intrarradicular / Pino',
  'Tratamento de Perfuração Radicular (MTA)',
  'Apicectomia com Obturação Retrógrada',
  'Raspagem Supragengival e Alisamento Coronário',
  'Raspagem Subgengival e Alisamento Radicular (por Sextante)',
  'Curetagem de Bolsa Periodontal',
  'Gengivectomia / Gengivoplastia (Plástica Gengival)',
  'Aumento de Coroa Clínica Estética ou Protética',
  'Enxerto Gengival Livre / Conjuntivo',
  'Recobrimento Radicular',
  'Frenectomia Labial ou Lingual',
  'Splintagem / Contenção Periodontal',
  'Manutenção Periodontal Periódica',
  'Extração Simples de Dente Permanente',
  'Extração de Raiz Residual',
  'Extração de Dente Semi-Incluso / Impactado',
  'Extração de Dente Incluso (Siso)',
  'Extração de Dente Supranumerário',
  'Ulectomia / Ulotomia',
  'Alveoloplastia / Regularização de Rebordo',
  'Drenagem de Abscesso Intraoral',
  'Biópsia de Tecido Mole ou Ósseo',
  'Remoção de Cisto Odontogênico',
  'Cirurgia Paraendodôntica',
  'Sutura / Remoção de Pontos',
  'Coroa Total em Porcelana / E-max (Metal-Free)',
  'Coroa Total em Zircônia',
  'Coroa Metalocerâmica',
  'Coroa Provisória em Resina Acrílica',
  'Lente de Contato Dental (Porcelana)',
  'Onlay / Inlay / Overlay em Porcelana ou Cerômero',
  'Núcleo Metálico Fundido',
  'Pino de Fibra de Vidro + Preenchimento',
  'Prótese Parcial Removível (PPR - Roach)',
  'Prótese Parcial Removível Flexível',
  'Prótese Total Removível (Dentadura Superior/Inferior)',
  'Prótese Protocolo sobre Implantes',
  'Prótese Fixa Adesiva / Ponte Fixa',
  'Placa Miorrelaxante para Bruxismo (Acrílica / Acetato)',
  'Cimentação Definitiva de Peça Protética',
  'Reembasamento ou Conserto de Prótese',
  'Implante Dentário Titânio (Cone Morse / Hexágono)',
  'Implante Dentário Carga Imediata',
  'Enxerto Ósseo Particulado (Biomaterial)',
  'Levantamento de Seio Maxilar (Sinus Lift)',
  'Instalação de Cicatrizador / Reabertura de Implante',
  'Componente Protético / Pilar / Munhão Personalizado',
  'Coroa Parafusada ou Cimentada sobre Implante',
  'Remoção de Implante Fraturado / Explante',
  'Documentação Ortodôntica Completa',
  'Instalação de Aparelho Ortodôntico Fixo Metálico',
  'Instalação de Aparelho Ortodôntico Estético (Safira/Porcelana)',
  'Instalação de Aparelho Autoligado',
  'Tratamento com Alinhadores Invisíveis',
  'Manutenção Mensal de Aparelho Ortodôntico',
  'Aparelho Ortopédico Funcional / Expansor (Hyrax/Haas)',
  'Instalação de Mini-Implante Ortodôntico (DAT)',
  'Contenção Ortodôntica Fixa (3x3) ou Móvel (Placa de Hawley)',
  'Remoção de Aparelho Fixo + Polimento de Esmalte',
  'Consulta Odontopediátrica / Condicionamento',
  'Extração de Dente Decíduo (Dente de Leite)',
  'Restauração em Dente Decíduo',
  'Pulpotomia / Tratamento Endodôntico em Dente Decíduo',
  'Coroa de Aço ou Acetato em Odontopediatria',
  'Mantenedor de Espaço Fixo ou Removível',
  'Aplicação de Cariostático',
  'Aplicação de Toxina Botulínica (Bruxismo / Sorriso Gengival)',
  'Preenchimento Labial com Ácido Hialurônico',
  'Bichectomia',
  'Laserterapia de Baixa Potência (Parestesia / Mucosite / DTM)',
  'Viscossuplementação / Infiltração de ATM',
];

describe('catálogo de procedimentos', () => {
  it('mantém todos os nomes que já existiam, com a mesma grafia', () => {
    const faltando = NOMES_ANTERIORES.filter((n) => !todos.includes(n));
    expect(faltando).toEqual([]);
  });

  it('não repete procedimento nem especialidade', () => {
    expect(new Set(todos.map((n) => n.toLowerCase())).size).toBe(todos.length);
    const grupos = CATALOGO_ODONTOLOGICO.map((g) => g.especialidade);
    expect(new Set(grupos).size).toBe(grupos.length);
  });

  it('não tem grupo vazio nem nome com espaço sobrando', () => {
    for (const g of CATALOGO_ODONTOLOGICO) {
      expect(g.itens.length).toBeGreaterThan(0);
      for (const n of g.itens) expect(n).toBe(n.trim().replace(/\s+/g, ' '));
    }
  });

  it('reúne os procedimentos com laser na categoria Laserterapia', () => {
    const laser = CATALOGO_ODONTOLOGICO.find((g) => g.especialidade === 'Laserterapia')!;
    expect(laser.itens).toContain('Laserterapia de Baixa Potência (Parestesia / Mucosite / DTM)');
    const foraDoGrupo = CATALOGO_ODONTOLOGICO.filter((g) => g.especialidade !== 'Laserterapia')
      .flatMap((g) => g.itens)
      .filter((n) => /laserterapia|com laser/i.test(n));
    expect(foraDoGrupo).toEqual([]);
  });

  it('marca os itens do catálogo como fixos', () => {
    expect(ehProcedimentoFixo('Radiografia Panorâmica')).toBe(true);
    expect(ehProcedimentoFixo('Coroa Total em Zircônia')).toBe(true);
    expect(ehProcedimentoFixo('Laserterapia Pós-Cirúrgica (Analgesia e Reparo)')).toBe(true);
    expect(ehProcedimentoFixo('Procedimento da clínica')).toBe(false);
  });
});

describe('mesclarCatalogo', () => {
  it('põe os procedimentos da clínica na especialidade informada, em ordem alfabética', () => {
    const grupos = mesclarCatalogo([
      { procedimento: 'Zeta', especialidade: 'Implantodontia', valor: 1 },
      { procedimento: 'Alfa', especialidade: 'Implantodontia', valor: 1 },
      { procedimento: 'Sem grupo', especialidade: null, valor: 1 },
    ]);
    const implanto = grupos.find((g) => g.especialidade === 'Implantodontia')!;
    expect(implanto.itens.slice(-2)).toEqual(['Alfa', 'Zeta']);
    expect(grupos.find((g) => g.especialidade === ESPECIALIDADE_OUTROS)?.itens).toEqual(['Sem grupo']);
  });

  it('não duplica item fixo que também está na tabela de preços', () => {
    const grupos = mesclarCatalogo([
      { procedimento: 'Radiografia Panorâmica', especialidade: 'Outra', valor: 90 },
    ]);
    expect(grupos.flatMap((g) => g.itens).filter((n) => n === 'Radiografia Panorâmica')).toHaveLength(1);
    expect(grupos.some((g) => g.especialidade === 'Outra')).toBe(false);
  });

  it('leva para o grupo novo o procedimento salvo com o nome antigo da especialidade', () => {
    const grupos = mesclarCatalogo([
      { procedimento: 'Lipo de papada', especialidade: 'Harmonização Orofacial (HOF) & DTM', valor: 1 },
    ]);
    expect(grupos.some((g) => g.especialidade === 'Harmonização Orofacial (HOF) & DTM')).toBe(false);
    expect(grupos.find((g) => g.especialidade === 'Harmonização Orofacial (HOF)')?.itens).toContain(
      'Lipo de papada'
    );
  });
});

describe('procedimentos e regras do odontograma', () => {
  it('escolhe a variante de canal pelo dente só entre os itens Uni/Bi/Multi', () => {
    expect(variantePorCanais('Tratamento Endodôntico Unirradicular (1 Canal)', [36], todos)).toBe(
      'Tratamento Endodôntico Multirradicular (3 ou mais Canais)'
    );
    expect(variantePorCanais('Retratamento Endodôntico Multirradicular', [11], todos)).toBe(
      'Retratamento Endodôntico Unirradicular'
    );
    const familias = todos.filter((n) => familiaEndodontica(n));
    expect(familias).toHaveLength(6);
  });

  it('abre o submenu certo para os itens novos', () => {
    expect(tipoDetalhe('Troca de Medicação Intracanal (Sessão Endodôntica Adicional)')).toBe('ENDODONTIA');
    expect(tipoDetalhe('Implante Zigomático')).toBe('IMPLANTE');
    expect(tipoDetalhe('Overdenture sobre Implantes (Barra ou Attachment)')).toBeNull();
    expect(tipoDetalhe('Manutenção de Prótese sobre Implantes (Remoção e Limpeza)')).toBeNull();
    expect(tipoDetalhe('Tratamento de Peri-implantite')).toBeNull();
    expect(tipoDetalhe('Reimplantação de Dente Avulsionado')).toBeNull();
  });

  it('só os itens de extração marcam o dente como extraído', () => {
    const extracoes = todos.filter((n) => /extração|exodontia/i.test(n));
    expect(extracoes.every((n) => /^Extração /.test(n))).toBe(true);
    expect(extracoes).toContain('Extração Atraumática (com Periótomo / Preservação Alveolar)');
  });
});
