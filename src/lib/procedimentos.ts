export interface CategoriaProcedimentos {
  especialidade: string;
  itens: string[];
}

export const CATALOGO_ODONTOLOGICO: CategoriaProcedimentos[] = Array.of(
  {
    especialidade: 'Diagnóstico & Prevenção',
    itens: Array.of(
      'Consulta Odontológica Inicial / Avaliação Clínica',
      'Consulta de Urgência / Alívio da Dor',
      'Profilaxia (Limpeza, Polimento Coronário e Jato de Bicarbonato)',
      'Aplicação Tópica de Flúor',
      'Aplicação de Selante Oclusal',
      'Dessensibilização Dentinária',
      'Dessensibilização por Dente com Flúor',
      'Radiografia Periapical',
      'Radiografia Interproximal (Bite-wing)',
      'Teste de Vitalidade Pulpar',
      'Orientação de Higiene Bucal e Controle de Placa',
      'Tomografia Computadorizada de Feixe Cônico (Laudo)',
      'Fotografias Odontológicas Documentais (Série Clínica)',
      'Rastreamento de Lesões de Mucosa Bucal'
    ),
  },
  {
    especialidade: 'Dentística (Restaurações & Estética)',
    itens: Array.of(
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
      'Contorno e Reanatomização Estética com Resina',
      'Restauração Classe V (Lesão Cervical / Abfração)'
    ),
  },
  {
    especialidade: 'Endodontia (Tratamento de Canal)',
    itens: Array.of(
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
      'Tratamento de Reabsorção Radicular Interna / Externa'
    ),
  },
  {
    especialidade: 'Periodontia (Gengiva & Suporte)',
    itens: Array.of(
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
      'Cirurgia Óssea Ressectiva (Osteotomia / Osteoplastia)'
    ),
  },
  {
    especialidade: 'Cirurgia Oral Menor',
    itens: Array.of(
      'Extração Simples de Dente Permanente',
      'Extração (Exodontia) Atraumática',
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
      'Exodontia de Múltiplos Dentes em Sessão Única',
      'Regularização de Tuberosidade'
    ),
  },

  {
    especialidade: 'Prótese Dentária & Reabilitação',
    itens: Array.of(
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
      'Recimentação de Trabalho Protético',
      'Reembasamento ou Conserto de Prótese',
      'Faceta de Porcelana Laminada (Preparo Mínimo)',
      'Manutenção / Ajuste Periódico de Prótese'
    ),
  },
  {
    especialidade: 'Implantodontia',
    itens: Array.of(
      'Implante Dentário Titânio (Cone Morse / Hexágono)',
      'Implante Dentário Carga Imediata',
      'Enxerto Ósseo Particulado (Biomaterial)',
      'Levantamento de Seio Maxilar (Sinus Lift)',
      'Instalação de Cicatrizador / Reabertura de Implante',
      'Componente Protético / Pilar / Munhão Personalizado',
      'Coroa Parafusada ou Cimentada sobre Implante',
      'Remoção de Implante Fraturado / Explante',
      'Planejamento Digital com Guia Cirúrgico',
      'Regeneração Óssea Guiada (Membrana + Biomaterial)'
    ),
  },
  {
    especialidade: 'Ortodontia & Ortopedia',
    itens: Array.of(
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
      'Ortodontia Preventiva / Interceptora (Fase I)'
    ),
  },
  {
    especialidade: 'Odontopediatria',
    itens: Array.of(
      'Consulta Odontopediátrica / Condicionamento',
      'Extração de Dente Decíduo (Dente de Leite)',
      'Restauração em Dente Decíduo',
      'Pulpotomia / Tratamento Endodôntico em Dente Decíduo',
      'Coroa de Aço ou Acetato em Odontopediatria',
      'Mantenedor de Espaço Fixo ou Removível',
      'Aplicação de Cariostático',
      'Selante Preventivo em Molar Decíduo',
      'Orientação sobre Hábitos de Sucção (Chupeta / Dedo)'
    ),
  },
  {
    especialidade: 'Harmonização Orofacial (HOF) & DTM',
    itens: Array.of(
      'Aplicação de Toxina Botulínica (Bruxismo / Sorriso Gengival)',
      'Preenchimento Labial com Ácido Hialurônico',
      'Bichectomia',
      'Viscossuplementação / Infiltração de ATM',
      'Placa de Reposicionamento Condilar (DTM)'
    ),
  },
  {
    especialidade: 'Laserterapia (Fotobiomodulação & Cirurgia a Laser)',
    itens: Array.of(
      'Sessão de Laserterapia de Baixa Potência — DTM / Dor Orofacial',
      'Sessão de Laserterapia de Baixa Potência — Parestesia / Neuropatia',
      'Sessão de Laserterapia de Baixa Potência — Mucosite / Estomatite',
      'Sessão de Laserterapia de Baixa Potência — Herpes Labial / Aftas',
      'Sessão de Laserterapia de Baixa Potência — Pós-Operatório (Analgesia e Reparo Tecidual)',
      'Sessão de Laserterapia de Baixa Potência — Biomodulação em Implantes / Ortodontia',
      'Terapia Fotodinâmica Antimicrobiana (aPDT)',
      'Descontaminação a Laser de Canal Radicular (Adjuvante Endodôntico)',
      'Cirurgia a Laser de Alta Potência — Frenectomia Labial / Lingual',
      'Cirurgia a Laser de Alta Potência — Gengivoplastia / Remoção de Fibroma',
      'Despigmentação Gengival a Laser',
      'Dessensibilização Dentinária a Laser'
    ),
  }
);

/** Nome da categoria virtual da barra de ícones (não existe no catálogo nem na tabela de preços). */
export const CATEGORIA_MAIS_USADOS = 'Mais usados';

/**
 * Procedimentos do dia a dia de um consultório geral, reunidos numa categoria extra
 * da barra de ícones. Os nomes precisam existir no catálogo (iconesProcedimento.test.ts confere).
 */
export const PROCEDIMENTOS_MAIS_USADOS: string[] = [
  'Consulta Odontológica Inicial / Avaliação Clínica',
  'Profilaxia (Limpeza, Polimento Coronário e Jato de Bicarbonato)',
  'Aplicação Tópica de Flúor',
  'Restauração em Resina Fotopolimerizável (1 Face)',
  'Restauração em Resina Fotopolimerizável (2 Faces)',
  'Restauração em Resina Fotopolimerizável (3 Faces - MOD)',
  'Raspagem Supragengival e Alisamento Coronário',
  'Raspagem Subgengival e Alisamento Radicular (por Sextante)',
  'Radiografia Periapical',
  'Extração Simples de Dente Permanente',
  'Tratamento Endodôntico Unirradicular (1 Canal)',
  'Clareamento Dental de Consultório (Laser/LED)',
  'Manutenção Mensal de Aparelho Ortodôntico',
  'Consulta de Urgência / Alívio da Dor',
  'Aplicação de Selante Oclusal',
  'Coroa Total em Zircônia',
];

/** Catálogo com a categoria "Mais usados" na frente (só com itens que existem no catálogo). */
export function comMaisUsados(catalogo: CategoriaProcedimentos[]): CategoriaProcedimentos[] {
  const existentes = new Set(catalogo.flatMap((g) => g.itens));
  const itens = PROCEDIMENTOS_MAIS_USADOS.filter((i) => existentes.has(i));
  return itens.length > 0 ? [{ especialidade: CATEGORIA_MAIS_USADOS, itens }, ...catalogo] : catalogo;
}

/** Linha da tabela procedimentos_valores (preço e procedimentos criados pela clínica). */
export interface LinhaPrecoProcedimento {
  procedimento: string;
  especialidade: string | null;
  valor: number;
}

/** Especialidade usada quando um procedimento novo não informa uma. */
export const ESPECIALIDADE_OUTROS = 'Outros Procedimentos da Clínica';

const NOMES_FIXOS = new Set(CATALOGO_ODONTOLOGICO.flatMap((g) => g.itens));

/** true para procedimentos do catálogo padrão (não podem ser removidos). */
export function ehProcedimentoFixo(nome: string): boolean {
  return NOMES_FIXOS.has(nome);
}

/**
 * Catálogo padrão + procedimentos cadastrados pela clínica no banco.
 * Os novos entram na especialidade escolhida (existente ou nova), em ordem alfabética.
 */
export function mesclarCatalogo(linhas: LinhaPrecoProcedimento[]): CategoriaProcedimentos[] {
  const grupos = CATALOGO_ODONTOLOGICO.map((g) => ({ especialidade: g.especialidade, itens: [...g.itens] }));
  const extras = linhas
    .filter((l) => !NOMES_FIXOS.has(l.procedimento))
    .sort((a, b) => a.procedimento.localeCompare(b.procedimento, 'pt-BR'));

  for (const linha of extras) {
    const especialidade = linha.especialidade?.trim() || ESPECIALIDADE_OUTROS;
    let grupo = grupos.find((g) => g.especialidade === especialidade);
    if (!grupo) {
      grupo = { especialidade, itens: [] };
      grupos.push(grupo);
    }
    grupo.itens.push(linha.procedimento);
  }
  return grupos;
}
