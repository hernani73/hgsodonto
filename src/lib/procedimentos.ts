export interface CategoriaProcedimentos {
  especialidade: string;
  itens: string[];
}

/**
 * Catálogo padrão de procedimentos, agrupado por especialidade.
 *
 * ATENÇÃO ao editar:
 * - Os preços (procedimentos_valores) e os prontuários (odontograma_registros) se
 *   ligam ao procedimento pelo NOME. Não renomeie nem remova itens daqui: isso
 *   desliga o preço e faz os registros antigos sumirem da tabela. Para trocar um
 *   nome, adicione o novo e deixe o antigo. (src/lib/procedimentos.test.ts confere.)
 * - Mover um item de especialidade é seguro: o grupo dos itens fixos vem daqui.
 * - O odontograma desenha as marcas pelo nome (palavras como "coroa", "implante",
 *   "extração", "restauração", "aparelho"; veja MARCAS em OdontogramaSVG.tsx).
 *   Escolha o nome pensando no que deve aparecer no dente.
 * - Mantenha "Tratamento Endodôntico Uni/Bi/Multirradicular" e
 *   "Restauração em Resina Fotopolimerizável (N Faces)" como estão: o odontograma
 *   escolhe a variante certa pelo dente e pelas faces marcadas.
 */
export const CATALOGO_ODONTOLOGICO: CategoriaProcedimentos[] = [
  {
    especialidade: 'Diagnóstico & Prevenção',
    itens: [
      'Consulta Odontológica Inicial / Avaliação Clínica',
      'Consulta de Retorno / Reavaliação',
      'Revisão Periódica (Check-up)',
      'Consulta de Urgência / Alívio da Dor',
      'Teste de Vitalidade Pulpar',
      'Teste de Fluxo Salivar e Risco Cariogênico',
      'Orientação de Higiene Bucal e Controle de Placa',
      'Adequação do Meio Bucal (por Sessão)',
      'Profilaxia (Limpeza, Polimento Coronário e Jato de Bicarbonato)',
      'Aplicação Tópica de Flúor',
      'Aplicação de Verniz Fluoretado',
      'Aplicação de Selante Oclusal',
      'Dessensibilização Dentinária',
    ],
  },
  {
    especialidade: 'Radiologia & Documentação',
    itens: [
      'Radiografia Periapical',
      'Radiografia Interproximal (Bite-wing)',
      'Radiografia Oclusal',
      'Radiografia Panorâmica',
      'Telerradiografia Lateral com Traçado Cefalométrico',
      'Tomografia Computadorizada Cone Beam',
      'Escaneamento Intraoral Digital',
      'Fotografias Clínicas Intra e Extraorais',
      'Modelos de Estudo (Moldagem Diagnóstica)',
      'Emissão de Laudo / Relatório Odontológico',
    ],
  },
  {
    especialidade: 'Dentística (Restaurações & Estética)',
    itens: [
      'Restauração em Resina Fotopolimerizável (1 Face)',
      'Restauração em Resina Fotopolimerizável (2 Faces)',
      'Restauração em Resina Fotopolimerizável (3 Faces - MOD)',
      'Restauração em Resina Fotopolimerizável (4 ou mais Faces)',
      'Restauração em Resina Composta Classe V (Lesão Cervical / Abfração)',
      'Restauração em Ionômero de Vidro',
      'Restauração em Amálgama',
      'Restauração Provisória / Curativo',
      'Reconstrução Coronária com Pino de Fibra de Vidro',
      'Colagem de Fragmento Dental',
      'Remoção de Restauração Defeituosa / Amálgama',
      'Polimento e Acabamento de Restauração',
      'Faceta Direta em Resina Composta',
      'Faceta Cerâmica (Porcelana / E-max)',
      'Fechamento de Diastema em Resina',
      'Recontorno Estético Dental (Desgaste Seletivo)',
      'Ensaio Restaurador / Mock-up Estético',
      'Microabrasão do Esmalte',
      'Infiltração Resinosa de Mancha Branca',
      'Clareamento Dental de Consultório (Laser/LED)',
      'Clareamento Dental Caseiro (Moldeiras + Gel)',
      'Clareamento Combinado (Consultório + Caseiro)',
      'Clareamento Interno de Dente Desvitalizado',
    ],
  },
  {
    especialidade: 'Endodontia (Tratamento de Canal)',
    itens: [
      'Tratamento Endodôntico Unirradicular (1 Canal)',
      'Tratamento Endodôntico Birradicular (2 Canais)',
      'Tratamento Endodôntico Multirradicular (3 ou mais Canais)',
      'Retratamento Endodôntico Unirradicular',
      'Retratamento Endodôntico Birradicular',
      'Retratamento Endodôntico Multirradicular',
      'Pulpectomia / Acesso Endodôntico de Urgência',
      'Pulpotomia',
      'Capeamento Pulpar Direto / Indireto',
      'Troca de Medicação Intracanal (Sessão Endodôntica Adicional)',
      'Apicificação / Revascularização Pulpar',
      'Remoção de Núcleo Intrarradicular / Pino',
      'Remoção de Instrumento Fraturado do Canal',
      'Tratamento de Perfuração Radicular (MTA)',
      'Tratamento de Reabsorção Radicular',
      'Apicectomia com Obturação Retrógrada',
    ],
  },
  {
    especialidade: 'Periodontia (Gengiva & Suporte)',
    itens: [
      'Exame Periodontal Completo (Periograma)',
      'Raspagem Supragengival e Alisamento Coronário',
      'Raspagem Subgengival e Alisamento Radicular (por Sextante)',
      'Raspagem e Alisamento Radicular em Boca Toda (Full-Mouth)',
      'Curetagem de Bolsa Periodontal',
      'Tratamento de Abscesso Periodontal',
      'Cirurgia Periodontal a Retalho (Acesso para Raspagem)',
      'Regeneração Tecidual Guiada (Enxerto Ósseo + Membrana)',
      'Gengivectomia / Gengivoplastia (Plástica Gengival)',
      'Aumento de Coroa Clínica Estética ou Protética',
      'Cunha Distal',
      'Enxerto Gengival Livre / Conjuntivo',
      'Recobrimento Radicular',
      'Despigmentação Gengival (Melanina)',
      'Frenectomia Labial ou Lingual',
      'Splintagem / Contenção Periodontal',
      'Manutenção Periodontal Periódica',
    ],
  },
  {
    especialidade: 'Cirurgia Oral Menor',
    itens: [
      'Extração Simples de Dente Permanente',
      'Extração com Odontossecção / Retalho',
      'Extração Atraumática (com Periótomo / Preservação Alveolar)',
      'Extração de Raiz Residual',
      'Extração de Dente Semi-Incluso / Impactado',
      'Extração de Dente Incluso (Siso)',
      'Extração de Dente Supranumerário',
      'Tracionamento / Exposição de Dente Incluso (Ortodôntico)',
      'Reimplantação de Dente Avulsionado',
      'Esplintagem de Dente Traumatizado',
      'Ulectomia / Ulotomia',
      'Alveoloplastia / Regularização de Rebordo',
      'Remoção de Tórus (Mandibular / Palatino)',
      'Aprofundamento de Vestíbulo',
      'Tratamento de Alveolite',
      'Fechamento de Comunicação Buco-sinusal',
      'Drenagem de Abscesso Intraoral',
      'Biópsia de Tecido Mole ou Ósseo',
      'Remoção de Cisto Odontogênico',
      'Marsupialização de Cisto',
      'Cirurgia Paraendodôntica',
      'Sutura / Remoção de Pontos',
    ],
  },
  {
    especialidade: 'Prótese Dentária & Reabilitação',
    itens: [
      'Coroa Total em Porcelana / E-max (Metal-Free)',
      'Coroa Total em Zircônia',
      'Coroa Metalocerâmica',
      'Coroa Provisória em Resina Acrílica',
      'Coroa Provisória Fresada (CAD/CAM)',
      'Lente de Contato Dental (Porcelana)',
      'Onlay / Inlay / Overlay em Porcelana ou Cerômero',
      'Núcleo Metálico Fundido',
      'Pino de Fibra de Vidro + Preenchimento',
      'Prótese Fixa Adesiva / Ponte Fixa',
      'Prótese Parcial Fixa (Ponte) Metalocerâmica (por Elemento)',
      'Prótese Parcial Fixa (Ponte) em Zircônia (por Elemento)',
      'Prótese Parcial Removível (PPR - Roach)',
      'Prótese Parcial Removível Flexível',
      'Prótese Parcial Removível Provisória (PPR Imediata)',
      'Prótese Total Removível (Dentadura Superior/Inferior)',
      'Prótese Total Imediata',
      'Prótese Protocolo sobre Implantes',
      'Cimentação Definitiva de Peça Protética',
      'Recimentação de Coroa / Peça Protética',
      'Remoção de Trabalho Protético (Coroa / Ponte)',
      'Ajuste de Prótese Removível (Total ou Parcial)',
      'Reembasamento ou Conserto de Prótese',
    ],
  },
  {
    especialidade: 'Implantodontia',
    itens: [
      'Cirurgia Guiada (Planejamento Digital e Guia Cirúrgico)',
      'Implante Dentário Titânio (Cone Morse / Hexágono)',
      'Implante Dentário Carga Imediata',
      'Implante Zigomático',
      'Preservação Alveolar com Biomaterial',
      'Enxerto Ósseo Particulado (Biomaterial)',
      'Enxerto Ósseo em Bloco (Autógeno)',
      'Regeneração Óssea Guiada (Enxerto Ósseo + Membrana)',
      'Levantamento de Seio Maxilar (Sinus Lift)',
      'Coleta e Aplicação de PRF (Fibrina Rica em Plaquetas)',
      'Enxerto de Tecido Mole Peri-implantar',
      'Instalação de Cicatrizador / Reabertura de Implante',
      'Componente Protético / Pilar / Munhão Personalizado',
      'Coroa Provisória sobre Implante',
      'Coroa Parafusada ou Cimentada sobre Implante',
      'Overdenture sobre Implantes (Barra ou Attachment)',
      'Reaperto / Troca de Parafuso Protético',
      'Manutenção de Prótese sobre Implantes (Remoção e Limpeza)',
      'Tratamento de Peri-implantite',
      'Remoção de Implante Fraturado / Explante',
    ],
  },
  {
    especialidade: 'Ortodontia & Ortopedia',
    itens: [
      'Documentação Ortodôntica Completa',
      'Instalação de Aparelho Ortodôntico Fixo Metálico',
      'Instalação de Aparelho Ortodôntico Estético (Safira/Porcelana)',
      'Instalação de Aparelho Autoligado',
      'Tratamento com Alinhadores Invisíveis',
      'Manutenção Mensal de Aparelho Ortodôntico',
      'Manutenção de Alinhadores (Troca de Placas / Attachments)',
      'Recolagem de Bráquete Ortodôntico',
      'Desgaste Interproximal Ortodôntico (Stripping)',
      'Aparelho Ortopédico Funcional / Expansor (Hyrax/Haas)',
      'Aparelho Interceptativo (Grade Palatina / Placa Lábio-Ativa)',
      'Aparelho Removível com Placa Ativa',
      'Aparelho Extrabucal / Máscara Facial',
      'Instalação de Mini-Implante Ortodôntico (DAT)',
      'Contenção Ortodôntica Fixa (3x3) ou Móvel (Placa de Hawley)',
      'Manutenção de Contenção Ortodôntica',
      'Remoção de Aparelho Fixo + Polimento de Esmalte',
    ],
  },
  {
    especialidade: 'Odontopediatria',
    itens: [
      'Consulta Odontopediátrica / Condicionamento',
      'Orientação de Higiene e Dieta para Pais',
      'Frenotomia Lingual (Teste da Linguinha)',
      'Aplicação de Cariostático',
      'Restauração em Dente Decíduo',
      'Restauração Atraumática (ART) em Dente Decíduo',
      'Pulpotomia / Tratamento Endodôntico em Dente Decíduo',
      'Coroa de Aço ou Acetato em Odontopediatria',
      'Tratamento de Trauma em Dente Decíduo',
      'Extração de Dente Decíduo (Dente de Leite)',
      'Mantenedor de Espaço Fixo ou Removível',
    ],
  },
  {
    especialidade: 'Estomatologia (Lesões Bucais)',
    itens: [
      'Exame Estomatológico / Rastreamento de Câncer Bucal',
      'Citologia Esfoliativa',
      'Remoção de Lesão de Tecido Mole (Mucocele / Fibroma / Hiperplasia)',
      'Tratamento de Candidíase / Estomatite Protética',
    ],
  },
  {
    especialidade: 'Laserterapia',
    itens: [
      'Laserterapia de Baixa Potência (Parestesia / Mucosite / DTM)',
      'Laserterapia Pós-Cirúrgica (Analgesia e Reparo)',
      'Laserterapia para Hipersensibilidade Dentinária',
      'Laserterapia para Mucosite Oral (Paciente Oncológico)',
      'Tratamento de Afta ou Herpes Labial com Laser',
      'Terapia Fotodinâmica Antimicrobiana (aPDT)',
      'Cirurgia de Tecido Mole com Laser de Alta Potência',
    ],
  },
  {
    especialidade: 'DTM, Dor Orofacial & Sono',
    itens: [
      'Avaliação de DTM / Dor Orofacial',
      'Placa Miorrelaxante para Bruxismo (Acrílica / Acetato)',
      'Controle e Ajuste de Placa Oclusal',
      'Ajuste Oclusal por Desgaste Seletivo',
      'Agulhamento Seco em Pontos-Gatilho',
      'Viscossuplementação / Infiltração de ATM',
      'Dispositivo Intraoral de Avanço Mandibular (Ronco / Apneia)',
      'Protetor Bucal Esportivo Personalizado',
    ],
  },
  {
    especialidade: 'Harmonização Orofacial (HOF)',
    itens: [
      'Aplicação de Toxina Botulínica (Bruxismo / Sorriso Gengival)',
      'Aplicação de Toxina Botulínica Estética (Terço Superior)',
      'Retoque de Toxina Botulínica',
      'Preenchimento Labial com Ácido Hialurônico',
      'Preenchimento de Mento e Mandíbula com Ácido Hialurônico',
      'Preenchimento de Sulco Nasogeniano',
      'Dissolução de Ácido Hialurônico (Hialuronidase)',
      'Bioestimulador de Colágeno',
      'Skinbooster',
      'Fios de Sustentação (PDO)',
      'Bichectomia',
    ],
  },
  {
    especialidade: 'Sedação & Atendimentos Especiais',
    itens: [
      'Sedação Consciente com Óxido Nitroso (por Sessão)',
      'Atendimento a Paciente com Necessidades Especiais',
      'Atendimento Domiciliar',
      'Atendimento Hospitalar / Centro Cirúrgico',
    ],
  },
];

/**
 * Especialidades que mudaram de nome no catálogo padrão. Procedimentos cadastrados
 * pela clínica com o nome antigo entram no grupo novo, em vez de criar um grupo à parte.
 */
export const ESPECIALIDADES_RENOMEADAS: Record<string, string> = {
  'Harmonização Orofacial (HOF) & DTM': 'Harmonização Orofacial (HOF)',
};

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
    const informada = linha.especialidade?.trim() || ESPECIALIDADE_OUTROS;
    const especialidade = ESPECIALIDADES_RENOMEADAS[informada] ?? informada;
    let grupo = grupos.find((g) => g.especialidade === especialidade);
    if (!grupo) {
      grupo = { especialidade, itens: [] };
      grupos.push(grupo);
    }
    grupo.itens.push(linha.procedimento);
  }
  return grupos;
}
