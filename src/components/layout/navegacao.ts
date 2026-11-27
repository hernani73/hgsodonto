import {
  CalendarDays,
  LayoutDashboard,
  Users,
  Target,
  Wallet,
  ScanLine,
  Tag,
  Package,
  Percent,
  FileBarChart,
  Settings,
  UserPlus,
  CalendarPlus,
  type LucideIcon,
} from 'lucide-react';

export interface ItemMenu {
  href: string;
  rotulo: string;
  descricao: string;
  icone: LucideIcon;
  /** Palavras extras para a busca global encontrar a tela. */
  sinonimos?: string;
}

export interface GrupoMenu {
  titulo: string;
  itens: ItemMenu[];
}

export const GRUPOS_MENU: GrupoMenu[] = [
  {
    titulo: 'Atendimento',
    itens: [
      { href: '/agenda', rotulo: 'Agenda', descricao: 'Horários do dia e da semana', icone: CalendarDays, sinonimos: 'consultas horarios marcar' },
      { href: '/pacientes', rotulo: 'Pacientes', descricao: 'Cadastro, prontuário e odontograma', icone: Users, sinonimos: 'prontuario ficha odontograma' },
      { href: '/exames', rotulo: 'Imagens e documentos', descricao: 'Radiografias, fotos e iDoc', icone: ScanLine, sinonimos: 'raio x exames idoc fotos' },
    ],
  },
  {
    titulo: 'Comercial',
    itens: [
      { href: '/crm', rotulo: 'CRM de vendas', descricao: 'Funil de leads e negociações', icone: Target, sinonimos: 'leads funil vendas negociacao' },
      { href: '/tabela-precos', rotulo: 'Tabela de preços', descricao: 'Procedimentos e valores', icone: Tag, sinonimos: 'precos procedimentos valores' },
    ],
  },
  {
    titulo: 'Gestão',
    itens: [
      { href: '/painel', rotulo: 'Painel', descricao: 'Indicadores da clínica', icone: LayoutDashboard, sinonimos: 'dashboard indicadores resumo' },
      { href: '/financeiro', rotulo: 'Financeiro', descricao: 'Receitas, despesas e recebimentos', icone: Wallet, sinonimos: 'caixa contas pagamentos' },
      { href: '/comissoes', rotulo: 'Comissões', descricao: 'Repasse aos profissionais', icone: Percent, sinonimos: 'repasse dentistas' },
      { href: '/estoque', rotulo: 'Estoque', descricao: 'Materiais e insumos', icone: Package, sinonimos: 'materiais produtos' },
      { href: '/relatorios', rotulo: 'Relatórios', descricao: 'Exportar em Excel e PDF', icone: FileBarChart, sinonimos: 'excel pdf exportar' },
    ],
  },
  {
    titulo: 'Configurações',
    itens: [
      { href: '/cadastros', rotulo: 'Cadastros', descricao: 'Profissionais, convênios e anamnese', icone: Settings, sinonimos: 'profissionais convenios anamnese configuracoes' },
    ],
  },
];

export const ITENS_MENU: ItemMenu[] = GRUPOS_MENU.flatMap((g) => g.itens);

export interface AcaoRapida {
  href: string;
  rotulo: string;
  icone: LucideIcon;
  atalho: string;
}

/** Atalhos do botão "Novo" e da busca global (as telas abrem o cadastro com ?novo=1). */
export const ACOES_RAPIDAS: AcaoRapida[] = [
  { href: '/agenda?novo=1', rotulo: 'Novo agendamento', icone: CalendarPlus, atalho: 'A' },
  { href: '/pacientes?novo=1', rotulo: 'Novo paciente', icone: UserPlus, atalho: 'P' },
  { href: '/crm?novo=1', rotulo: 'Novo lead no CRM', icone: Target, atalho: 'L' },
];

export function itemAtivo(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  return pathname === href || pathname.startsWith(href + '/');
}

/** Título mostrado na barra superior para a rota atual. */
export function telaAtual(pathname: string | null): { item?: ItemMenu; grupo?: string } {
  for (const g of GRUPOS_MENU) {
    const item = g.itens.find((i) => itemAtivo(pathname, i.href));
    if (item) return { item, grupo: g.titulo };
  }
  return {};
}

/** Remove acentos e caixa para comparar textos. */
export function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}
