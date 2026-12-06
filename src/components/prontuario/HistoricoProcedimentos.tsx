'use client';

import { CheckSquare, DollarSign, FileText, Lock, Pencil, Plus, Square, Trash2 } from 'lucide-react';
import type { OdontogramaRegistro } from '@/types/database';
import { agruparBocaToda, ehBocaToda, extrairDadosProcedimento, formatarMoeda, rotuloRegiaoRegistro } from '@/lib/prontuario';
import { resumoEndodontia, resumoImplante, tipoDetalhe } from '@/lib/detalhesClinicos';
import { useCallback, useState } from 'react';
import { IconeProcedimento } from '@/components/prontuario/IconeProcedimento';
import { useCatalogoProcedimentos } from '@/lib/useCatalogoProcedimentos';
import { especialidadeDoProcedimento, tipoDaEspecialidade, tipoIconeProcedimento } from '@/lib/iconesProcedimento';
import {
  MenuAcoesProcedimento,
  posicaoDoClique,
  type MenuProcedimentoAberto,
  type StatusProcedimento,
} from '@/components/prontuario/MenuAcoesProcedimento';

/** Botão do submenu técnico (Endodontia/Implantodontia); só aparece nos procedimentos que têm um. */
export function BotaoDetalhes({
  reg,
  onAbrir,
}: {
  reg: OdontogramaRegistro;
  onAbrir?: (reg: OdontogramaRegistro) => void;
}) {
  const tipo = tipoDetalhe(reg.procedimento);
  if (!tipo || !onAbrir) return null;
  const rotulo = tipo === 'ENDODONTIA' ? 'Endodontia' : 'Implantodontia';
  const preenchido = tipo === 'ENDODONTIA' ? reg.detalhes?.endodontia : reg.detalhes?.implante;
  return (
    <button
      type="button"
      onClick={() => onAbrir(reg)}
      title={`${rotulo}${preenchido ? '' : ' (dados não preenchidos)'}`}
      className={`p-0.5 rounded transition ${
        preenchido ? 'text-marca-600 hover:text-marca-700' : 'text-red-600 hover:text-red-700'
      }`}
    >
      <FileText className="w-5 h-5" />
    </button>
  );
}

/** Linha curta com os dados técnicos gravados ("3 canais · CRT 21,0 / 20,5 / 21,5"). */
export function ResumoDetalhes({ reg }: { reg: OdontogramaRegistro }) {
  const tipo = tipoDetalhe(reg.procedimento);
  const texto =
    tipo === 'ENDODONTIA'
      ? resumoEndodontia(reg.detalhes?.endodontia)
      : tipo === 'IMPLANTE'
        ? resumoImplante(reg.detalhes?.implante)
        : '';
  if (!texto) return null;
  return <div className="text-[13px] leading-tight text-marca-700 mt-0.5">{texto}</div>;
}

// Cor da palavra de status (como no EasyDental: só a palavra colorida, o resto em cinza).
const COR_TEXTO_STATUS = {
  OBSERVADO: 'text-green-700',
  PLANEJADO: 'text-red-600',
  REALIZADO: 'text-blue-700',
} as const;

/** Região como no EasyDental: "48", "48/O", "Arcada inferior". */
export function regiaoDoRegistro(reg: OdontogramaRegistro): string {
  const dente = reg.numero_dente ? String(reg.numero_dente) : '';
  const faces =
    reg.face && reg.face !== 'Dente Inteiro'
      ? reg.face
          .split(',')
          .map((f) => f.trim().charAt(0).toUpperCase())
          .join('')
      : '';
  return (
    rotuloRegiaoRegistro(reg.procedimento || '') ?? ([dente, faces].filter(Boolean).join('/') || '-')
  );
}

/**
 * Nome curto do profissional, como no EasyDental: "Hernani Godinho de Souza",
 * "Dr. Hernani" e "Dr Hernani" viram todos "Dr Hernani". "Dra." é mantido.
 */
export function nomeCurtoProfissional(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return nome;
  const titulo = partes[0].replace(/\.$/, '').toLowerCase();
  if (titulo === 'dr' || titulo === 'dra') {
    const prefixo = titulo === 'dra' ? 'Dra' : 'Dr';
    return partes[1] ? `${prefixo} ${partes[1]}` : prefixo;
  }
  return `Dr ${partes[0]}`;
}

/** Linha de status: "Realizado em 10/10/2026 por Dr Hernani" / "A realizar por Dr Hernani". */
export function LinhaStatus({ reg }: { reg: OdontogramaRegistro }) {
  const dados = extrairDadosProcedimento(reg);
  const status = String(reg.status || '').toUpperCase();
  const chave = status === 'REALIZADO' || status === 'OBSERVADO' ? status : 'PLANEJADO';
  const rotulo = chave === 'REALIZADO' ? 'Realizado' : chave === 'OBSERVADO' ? 'Observado' : 'A realizar';
  // Igual ao EasyDental: procedimento a realizar não mostra data.
  const data = chave !== 'PLANEJADO' && dados.dataFormatada ? ` em ${dados.dataFormatada}` : '';
  return (
    <div className="text-[13px] leading-tight text-slate-600 mt-0.5">
      <strong className={`font-bold ${COR_TEXTO_STATUS[chave]}`}>{rotulo}</strong>
      {data} por {nomeCurtoProfissional(dados.profissional)}
    </div>
  );
}

interface HistoricoProcedimentosProps {
  registros: OdontogramaRegistro[];
  denteFocado: number | null;
  onSelecionarDente: (dente: number | null) => void;
  onAlternarStatus: (reg: OdontogramaRegistro) => void;
  onDefinirStatus: (reg: OdontogramaRegistro, status: StatusProcedimento) => void;
  onExcluir: (id: string) => void;
  onEditar: (reg: OdontogramaRegistro) => void;
  onDetalhes?: (reg: OdontogramaRegistro) => void;
  onAbrirFinanceiro: () => void;
}

/** Coluna direita do prontuário: lista de procedimentos e totalizadores. */
export function HistoricoProcedimentos({
  registros,
  denteFocado,
  onSelecionarDente,
  onAlternarStatus,
  onDefinirStatus,
  onExcluir,
  onEditar,
  onDetalhes,
  onAbrirFinanceiro,
}: HistoricoProcedimentosProps) {
  const [menu, setMenu] = useState<MenuProcedimentoAberto | null>(null);
  const fecharMenu = useCallback(() => setMenu(null), []);
  const { catalogo } = useCatalogoProcedimentos();
  // Ícone da CATEGORIA do procedimento (Dentística, Cirurgia...); sem categoria no catálogo, deduz pelo nome.
  const iconeDaCategoria = (nome: string) => {
    const esp = especialidadeDoProcedimento(nome, catalogo);
    return esp ? tipoDaEspecialidade(esp) : tipoIconeProcedimento(nome);
  };

  const registrosTabelaDireita = registros
    .filter((r) => !r.procedimento?.toLowerCase().includes('dente ausente / removido'))
    .sort((a, b) => extrairDadosProcedimento(b).timestamp - extrairDadosProcedimento(a).timestamp);

  const somar = (lista: OdontogramaRegistro[]) =>
    lista.reduce((acc, item) => acc + Number(item.valor || 0), 0);
  const comStatus = (status: string) =>
    registrosTabelaDireita.filter((item) => String(item.status || '').toUpperCase() === status);

  const linhas = agruparBocaToda(registrosTabelaDireita);

  const totalProcedimentos = registrosTabelaDireita.length;
  const valorTotal = somar(registrosTabelaDireita);
  const valorFinalizado = somar(comStatus('REALIZADO'));
  const valorARealizar = somar(comStatus('PLANEJADO'));

  return (
    <div className="lg:col-span-5 flex flex-col justify-between bg-white min-h-[420px] baixa:min-h-0 lg:h-full lg:overflow-hidden">
      <div className="flex flex-col flex-1 lg:overflow-hidden">
        <div className="flex items-center gap-2.5 px-3 py-2 baixa:py-1 border-b border-slate-200 bg-white text-slate-600 shrink-0">
          <span className="w-9 h-9 baixa:w-7 baixa:h-7 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-sm">
            <Plus className="w-6 h-6 baixa:w-5 baixa:h-5" strokeWidth={2.6} />
          </span>
          <span className="w-px h-7 baixa:h-5 bg-slate-300" />
          <button
            type="button"
            onClick={onAbrirFinanceiro}
            title="Ver financeiro"
            className="p-1 hover:text-marca-600"
          >
            <DollarSign className="w-7 h-7 baixa:w-5 baixa:h-5" />
          </button>
          <span className="p-1 text-slate-500">
            <Lock className="w-7 h-7 baixa:w-5 baixa:h-5" />
          </span>

          {denteFocado && (
            <span className="ml-auto inline-flex items-center gap-1.5 bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[14px] font-semibold">
              Dente {denteFocado} selecionado
              <button
                type="button"
                onClick={() => onSelecionarDente(null)}
                className="underline hover:text-marca-700"
              >
                Desmarcar
              </button>
            </span>
          )}
        </div>

        <div className="flex-1 overflow-auto">
          <table className="w-full text-left border-collapse text-[15px] text-slate-700">
            <thead className="sticky top-0 z-10 bg-[#f4f6f8]">
              <tr className="border-b border-slate-300 text-[14px] font-normal text-slate-700">
                <th className="py-2 baixa:py-1 px-3 w-10 font-normal" />
                <th className="py-2 baixa:py-1 px-2 font-normal">Procedimento</th>
                <th className="py-2 baixa:py-1 px-2 w-20 font-normal border-l border-slate-300">Região</th>
                <th className="py-2 baixa:py-1 px-3 w-24 font-normal text-right border-l border-slate-300">Pac</th>
                <th className="py-2 baixa:py-1 px-2 w-[132px] font-normal text-center border-l border-slate-300">Ações</th>
              </tr>
            </thead>
            <tbody>
              {registrosTabelaDireita.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400 text-[14px]">
                    Nenhum procedimento registrado no odontograma ainda.
                  </td>
                </tr>
              ) : (
                linhas.map(({ reg, quantidade }, index) => {
                  const nomeProc = extrairDadosProcedimento(reg).titulo;
                  const statusStr = String(reg.status || '').toUpperCase();
                  const concluido = statusStr === 'REALIZADO';
                  const observado = statusStr === 'OBSERVADO';

                  return (
                    <tr
                      key={reg.id}
                      onClick={(e) => {
                        if (!ehBocaToda(reg.procedimento || '')) onSelecionarDente(reg.numero_dente);
                        setMenu(posicaoDoClique(e, reg));
                      }}
                      title="Clique para ver as opções do procedimento"
                      className={`cursor-pointer border-b border-slate-200 transition-colors ${
                        denteFocado === reg.numero_dente && !ehBocaToda(reg.procedimento || '') ? 'bg-slate-100' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2.5 baixa:py-1 px-3 text-slate-700 align-middle">
                        {String(index + 1).padStart(2, '0')}
                      </td>
                      <td className="py-3 baixa:py-1 px-2 align-middle">
                        <div className="flex items-center gap-3">
                          <IconeProcedimento tipo={iconeDaCategoria(reg.procedimento)} tamanho={40} />
                          <div className="min-w-0">
                            <div className="text-[15px] text-slate-800 leading-snug">
                              {nomeProc}
                              {quantidade > 1 && (
                                <span
                                  className="ml-1.5 text-[13px] text-slate-500"
                                  title={`${quantidade} registros iguais; editar ou excluir altera um deles`}
                                >
                                  ({quantidade}x)
                                </span>
                              )}
                            </div>
                            <LinhaStatus reg={reg} />
                            <ResumoDetalhes reg={reg} />
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 baixa:py-1 px-2 align-middle whitespace-nowrap">
                        {regiaoDoRegistro(reg)}
                      </td>
                      <td className="py-2.5 baixa:py-1 px-3 text-right align-middle whitespace-nowrap">
                        {observado ? '—' : formatarMoeda(Number(reg.valor || 0))}
                      </td>
                      <td
                        className="py-2.5 baixa:py-1 px-2 text-center align-middle whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-2">
                          <BotaoDetalhes reg={reg} onAbrir={onDetalhes} />
                          <button
                            type="button"
                            onClick={() => onEditar(reg)}
                            title="Editar procedimento"
                            className="p-0.5 rounded text-slate-400 hover:text-marca-600 transition"
                          >
                            <Pencil className="w-5 h-5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onExcluir(reg.id)}
                            title="Excluir procedimento"
                            className="p-0.5 rounded text-slate-400 hover:text-red-600 transition"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onAlternarStatus(reg)}
                            title={concluido ? 'Marcar como A realizar' : 'Marcar como Realizado'}
                            className="p-0.5 rounded transition"
                          >
                            {concluido ? (
                              <CheckSquare className="w-6 h-6 text-blue-700" />
                            ) : (
                              <Square className="w-6 h-6 text-slate-400 hover:text-blue-600" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <MenuAcoesProcedimento
        menu={menu}
        onFechar={fecharMenu}
        onEditar={onEditar}
        onDetalhes={onDetalhes}
        onStatus={onDefinirStatus}
        onExcluir={(reg) => onExcluir(reg.id)}
      />

      {/* RODAPÉ FIXO DE TOTALIZADORES */}
      <div className="border-t border-slate-300 bg-[#f4f6f8] px-3 py-1.5 baixa:py-0.5 text-[14px] baixa:text-[12px] text-slate-700 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div>
          Procedimentos: {totalProcedimentos} | Valor total: R$ {formatarMoeda(valorTotal)} |
          Finalizado: R$ {formatarMoeda(valorFinalizado)} | A realizar: R${' '}
          {formatarMoeda(valorARealizar)}
        </div>
      </div>
    </div>
  );
}
