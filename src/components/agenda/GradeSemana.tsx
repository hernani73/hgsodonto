'use client';

import type { PointerEvent, ReactNode } from 'react';
import { BellRing, Plus } from 'lucide-react';
import { AlcaRedimensionar } from './AlcaRedimensionar';
import {
  type Agendamento,
  HORARIOS_GRADE,
  ROTULO_STATUS_AGENDAMENTO,
  formatarDataISO,
  horaParaMinutos,
  minutosParaHora,
  ocupaHorario,
  ultimaLinhaDaGrade,
} from '@/lib/agenda';

const NOMES_DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/** Segunda-feira da semana da data (a semana da agenda vai de segunda a domingo). */
export function inicioDaSemana(data: Date): Date {
  const d = new Date(data.getFullYear(), data.getMonth(), data.getDate());
  const deslocamento = (d.getDay() + 6) % 7; // segunda = 0
  d.setDate(d.getDate() - deslocamento);
  return d;
}

export function diasDaSemana(data: Date): Date[] {
  const inicio = inicioDaSemana(data);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(inicio);
    d.setDate(inicio.getDate() + i);
    return d;
  });
}

const ehCompromisso = (ag: Agendamento) => ag.procedimento.startsWith('COMPROMISSO');

/** Cartão compacto para a coluna do dia (o completo, com as ações, fica na visão Dia). */
function CartaoCompacto({
  item,
  onAbrir,
  alca,
}: {
  item: Agendamento;
  onAbrir: () => void;
  alca?: ReactNode;
}) {
  const compromisso = ehCompromisso(item);
  const desmarcado = item.status === 'DESMARCADO';
  const horaFim = minutosParaHora(horaParaMinutos(item.hora_inicio) + (item.duracao_minutos || 30));
  const procedimento = item.procedimento.replace('COMPROMISSO • ', '');
  const situacao =
    item.status === 'CONFIRMADO' ? '✓ ' : item.status === 'FALTOU' ? '✕ ' : '';
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onAbrir();
      }}
      title={`${item.hora_inicio.slice(0, 5)}–${horaFim} ${item.paciente_nome}\n${procedimento} (${item.duracao_minutos} min)\n${item.prestador} · ${item.unidade}\n${compromisso ? 'Compromisso' : ROTULO_STATUS_AGENDAMENTO[item.status]}\nClique para abrir o dia.`}
      style={{ backgroundColor: desmarcado ? '#f1f5f9' : item.cor || '#fef08a' }}
      className={`relative group/alca w-full text-left rounded px-1.5 py-1 border text-[13px] leading-tight text-slate-900 hover:brightness-95 ${
        compromisso
          ? 'border-l-4 border-l-slate-700 border-black/15'
          : desmarcado
            ? 'border-dashed border-rose-300 opacity-70'
            : 'border-black/10'
      }`}
    >
      <div className={`flex items-center gap-1 font-bold truncate ${desmarcado ? 'line-through' : ''}`}>
        {compromisso && <BellRing size={13} className="shrink-0" />}
        <span className="shrink-0">{item.hora_inicio.slice(0, 5)}</span>
        <span className="truncate">
          {situacao}
          {item.paciente_nome}
        </span>
      </div>
      <div className="truncate text-slate-700">{procedimento}</div>
      {alca}
    </button>
  );
}

interface GradeSemanaProps {
  dataSelecionada: Date;
  agendamentos: Agendamento[];
  /** Abre a visão Dia na data (ao clicar num agendamento ou no cabeçalho do dia). */
  onAbrirDia: (data: Date) => void;
  onNovoHorario: (data: Date, hora: string) => void;
  /** Começa a arrastar a borda de baixo do agendamento (mudar a duração). */
  onRedimensionar?: (item: Agendamento, e: PointerEvent) => void;
  arrastandoId?: string | null;
}

/** Semana de segunda a domingo lado a lado, com agendamentos e compromissos. */
export function GradeSemana({
  dataSelecionada,
  agendamentos,
  onAbrirDia,
  onNovoHorario,
  onRedimensionar,
  arrastandoId,
}: GradeSemanaProps) {
  const dias = diasDaSemana(dataSelecionada);
  const hojeISO = formatarDataISO(new Date());
  const selecionadoISO = formatarDataISO(dataSelecionada);

  const porDia = new Map<string, Agendamento[]>();
  for (const ag of agendamentos) {
    const lista = porDia.get(ag.data) ?? [];
    lista.push(ag);
    porDia.set(ag.data, lista);
  }

  // Agendamentos fora da grade (antes das 08:00 ou depois das 19:30) entram no primeiro/último horário.
  const primeira = horaParaMinutos(HORARIOS_GRADE[0]);
  const ultima = horaParaMinutos(HORARIOS_GRADE[HORARIOS_GRADE.length - 1]);
  function horarioDaGrade(ag: Agendamento): string {
    const m = horaParaMinutos(ag.hora_inicio);
    if (m <= primeira) return HORARIOS_GRADE[0];
    if (m >= ultima) return HORARIOS_GRADE[HORARIOS_GRADE.length - 1];
    return minutosParaHora(m - (m % 30));
  }

  // A alça fica na linha onde o agendamento termina; desmarcados não ocupam a grade.
  function alcaSeTermina(ag: Agendamento, hora: string): ReactNode {
    if (!onRedimensionar || !ocupaHorario(ag) || ultimaLinhaDaGrade(ag) !== hora) return null;
    return (
      <AlcaRedimensionar onPointerDown={(e) => onRedimensionar(ag, e)} ativa={arrastandoId === ag.id} />
    );
  }

  const colunas = 'grid grid-cols-[3.5rem_repeat(7,minmax(7.5rem,1fr))]';

  return (
    <div className="flex-1 overflow-auto">
      <div className="min-w-[59rem]">
        <div className={`${colunas} sticky top-0 z-10 bg-slate-50 border-b border-slate-300`}>
          <div className="border-r border-slate-200" />
          {dias.map((dia) => {
            const iso = formatarDataISO(dia);
            const itens = porDia.get(iso) ?? [];
            const consultas = itens.filter((a) => !ehCompromisso(a) && ocupaHorario(a)).length;
            const compromissos = itens.filter(ehCompromisso).length;
            const ehHoje = iso === hojeISO;
            return (
              <button
                key={iso}
                type="button"
                onClick={() => onAbrirDia(dia)}
                title="Abrir este dia"
                className={`px-2 py-1.5 border-r border-slate-200 text-left hover:bg-marca-50 ${
                  iso === selecionadoISO ? 'bg-marca-50' : ''
                }`}
              >
                <div
                  className={`text-xs font-bold ${ehHoje ? 'text-marca-700' : 'text-slate-700'}`}
                >
                  {NOMES_DIAS[dia.getDay()]} {String(dia.getDate()).padStart(2, '0')}/
                  {String(dia.getMonth() + 1).padStart(2, '0')}
                  {ehHoje && (
                    <span className="ml-1 text-[11px] uppercase bg-marca-600 text-white px-1 rounded">
                      hoje
                    </span>
                  )}
                </div>
                <div className="text-[12px] text-slate-500">
                  {consultas} consulta(s)
                  {compromissos > 0 && ` · ${compromissos} compromisso(s)`}
                </div>
              </button>
            );
          })}
        </div>

        {HORARIOS_GRADE.map((hora) => {
          const minAtual = horaParaMinutos(hora);
          return (
            <div key={hora} className={`${colunas} border-b border-slate-200 min-h-[40px]`}>
              <div className="border-r border-slate-200 bg-slate-50/60 px-1.5 py-2 text-right text-[13px] font-semibold text-slate-500">
                {hora}
              </div>
              {dias.map((dia) => {
                const iso = formatarDataISO(dia);
                const itens = porDia.get(iso) ?? [];
                const iniciando = itens.filter((ag) => horarioDaGrade(ag) === hora);
                const emAndamento = itens.filter((ag) => {
                  if (!ocupaHorario(ag)) return false;
                  const inicio = horaParaMinutos(ag.hora_inicio);
                  const fim = inicio + (ag.duracao_minutos || 30);
                  return minAtual > inicio && minAtual < fim && horarioDaGrade(ag) !== hora;
                });
                const ocupado = iniciando.some(ocupaHorario) || emAndamento.length > 0;
                return (
                  <div
                    key={iso}
                    data-linha-hora={hora}
                    data-linha-data={iso}
                    onClick={() => {
                      if (!ocupado) onNovoHorario(dia, hora);
                    }}
                    className={`group border-r border-slate-200 p-0.5 flex flex-col gap-0.5 ${
                      ocupado ? '' : 'cursor-pointer hover:bg-marca-50/60'
                    }`}
                  >
                    {iniciando.map((item) => (
                      <CartaoCompacto
                        key={item.id}
                        item={item}
                        onAbrir={() => onAbrirDia(dia)}
                        alca={alcaSeTermina(item, hora)}
                      />
                    ))}
                    {emAndamento.map((item) => (
                      <div
                        key={`${item.id}-${hora}`}
                        style={{ backgroundColor: item.cor || '#fef08a' }}
                        title={`Continuação: ${item.paciente_nome}`}
                        className={`relative group/alca rounded px-1.5 py-0.5 opacity-60 text-[12px] text-slate-800 truncate border border-dashed ${
                          ehCompromisso(item) ? 'border-l-4 border-l-slate-700 border-black/20' : 'border-black/15'
                        }`}
                      >
                        ↳ {item.paciente_nome}
                        {alcaSeTermina(item, hora)}
                      </div>
                    ))}
                    {!ocupado && iniciando.length === 0 && (
                      <span className="opacity-0 group-hover:opacity-100 text-[12px] text-marca-600 px-1 py-1 flex items-center gap-0.5">
                        <Plus size={14} /> {hora}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
