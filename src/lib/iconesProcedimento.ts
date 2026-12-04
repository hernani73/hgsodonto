/**
 * Classifica um procedimento (pelo nome) no tipo de ícone ilustrado mostrado
 * no prontuário: fórceps para extração, aparelho para ortodontia etc.
 * Funciona também com procedimentos criados pela clínica, pelas palavras do nome.
 */
export type TipoIconeProcedimento =
  | 'ortodontia'
  | 'extracao'
  | 'implante'
  | 'canal'
  | 'clareamento'
  | 'laser'
  | 'hof'
  | 'placa'
  | 'removivel'
  | 'periodontia'
  | 'coroa'
  | 'restauracao'
  | 'radiologia'
  | 'prevencao'
  | 'cirurgia'
  | 'consulta'
  | 'geral';

// A ordem importa: a primeira regra que casar decide o ícone.
const REGRAS: [TipoIconeProcedimento, string[]][] = [
  ['ortodontia', ['aparelho', 'ortodont', 'braquete', 'alinhador', 'stripping', 'mantenedor', 'expansor', 'hawley']],
  ['extracao', ['extracao', 'exodont']],
  // Antes de implante/periodontia: "reimplantação", "buco-sinusal" e "esplintagem" são cirurgia.
  ['cirurgia', ['reimplant', 'buco-sinusal', 'esplintagem']],
  ['implante', ['implant', 'protocolo', 'overdenture', 'cicatrizador', 'sinus', 'zigomat', 'pilar', 'parafuso', 'prf']],
  ['canal', ['endodont', 'canal', 'pulp', 'apice', 'apicif', 'retrograda', 'reabsorcao radicular', 'perfuracao radicular', 'instrumento fraturado', 'intrarradicular']],
  ['clareamento', ['clareamento', 'microabrasao', 'mancha branca']],
  ['laser', ['laser', 'fotodinamica']],
  ['hof', ['toxina', 'preenchimento de', 'preenchimento labial', 'hialuron', 'bioestimulador', 'skinbooster', 'fios de sustentacao', 'bichectomia', 'agulhamento', 'viscossuplementacao']],
  ['placa', ['miorrelax', 'placa oclusal', 'bruxismo', 'protetor bucal', 'avanco mandibular', 'dtm', 'ajuste oclusal']],
  ['removivel', ['removivel', 'dentadura', 'protese total', 'ppr', 'reembasamento']],
  ['periodontia', ['periodont', 'raspagem', 'gengiv', 'curetagem', 'bolsa', 'recobrimento', 'cunha distal', 'despigmentacao', 'splintagem', 'aumento de coroa', 'periograma']],
  ['coroa', ['coroa', 'protese', 'protetico', 'ponte', 'onlay', 'inlay', 'overlay', 'lente de contato', 'nucleo', 'pino', 'cimentacao', 'faceta ceramica']],
  ['restauracao', ['restaura', 'resina', 'ionomero', 'amalgama', 'faceta', 'diastema', 'recontorno', 'mock-up', 'fragmento', 'cariostatico', 'reconstrucao']],
  ['radiologia', ['radiograf', 'tomograf', 'escaneamento', 'fotografia', 'modelos de estudo', 'documentacao', 'laudo']],
  ['prevencao', ['profilaxia', 'fluor', 'selante', 'verniz', 'higiene', 'dessensibiliz', 'adequacao', 'limpeza', 'fluxo salivar']],
  ['cirurgia', ['cirurgi', 'biopsia', 'cisto', 'sutura', 'frenectomia', 'frenotomia', 'ulectomia', 'alveol', 'torus', 'vestibulo', 'drenagem', 'abscesso', 'enxerto', 'tracionamento', 'reimplant', 'esplint', 'lesao', 'marsupial', 'citologia', 'comunicacao']],
  ['consulta', ['consulta', 'avaliacao', 'revisao', 'exame', 'urgencia', 'check-up', 'teste', 'orientacao', 'atendimento', 'sedacao', 'estomat', 'candid']],
];

function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function tipoIconeProcedimento(nome: string | null | undefined): TipoIconeProcedimento {
  const n = normalizar(nome ?? '');
  for (const [tipo, palavras] of REGRAS) {
    if (palavras.some((p) => n.includes(p))) return tipo;
  }
  return 'geral';
}

/** Atalhos da barra de procedimentos (como a barra de ícones do EasyDental). */
export const ATALHOS_PROCEDIMENTO: { tipo: TipoIconeProcedimento; rotulo: string }[] = [
  { tipo: 'consulta', rotulo: 'Consulta e avaliação' },
  { tipo: 'prevencao', rotulo: 'Prevenção e limpeza' },
  { tipo: 'restauracao', rotulo: 'Restauração' },
  { tipo: 'canal', rotulo: 'Canal (endodontia)' },
  { tipo: 'extracao', rotulo: 'Extração' },
  { tipo: 'periodontia', rotulo: 'Periodontia (gengiva)' },
  { tipo: 'coroa', rotulo: 'Coroa e prótese fixa' },
  { tipo: 'removivel', rotulo: 'Prótese removível' },
  { tipo: 'implante', rotulo: 'Implante' },
  { tipo: 'ortodontia', rotulo: 'Ortodontia (aparelho)' },
  { tipo: 'clareamento', rotulo: 'Clareamento' },
  { tipo: 'radiologia', rotulo: 'Radiografia e documentação' },
  { tipo: 'cirurgia', rotulo: 'Cirurgia' },
  { tipo: 'placa', rotulo: 'Placa, DTM e bruxismo' },
  { tipo: 'laser', rotulo: 'Laserterapia' },
  { tipo: 'hof', rotulo: 'Harmonização orofacial' },
];
