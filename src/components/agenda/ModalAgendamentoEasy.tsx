'use client';

import React, { useState } from 'react';
import { CalendarPlus, UserPlus, BellRing, X } from 'lucide-react';
import {
  CategoriaAgendamento,
  MOTIVOS_COMPROMISSO,
} from '@/lib/agenda-opcoes';

interface MenuRapidoProps {
  dataHoraLabel: string; // Ex: "15/11/2026 11:00"
  diaSemana: string;     // Ex: "Domingo"
  onSelect: (categoria: CategoriaAgendamento) => void;
  onClose: () => void;
}

export function MenuRapidoHorario({
  dataHoraLabel,
  diaSemana,
  onSelect,
  onClose,
}: MenuRapidoProps) {
  return (
    <div className="w-64 rounded-md border border-slate-200 bg-white shadow-lg overflow-hidden z-50">
      <div className="bg-slate-50 px-3 py-2 text-center border-b border-slate-200 relative">
        <p className="text-xs font-semibold text-slate-700">{dataHoraLabel}</p>
        <p className="text-[13px] text-slate-500">{diaSemana}</p>
        <button
          type="button"
          onClick={onClose}
          className="absolute right-2 top-2 text-slate-400 hover:text-slate-600"
        >
          <X className="w-[18px] h-[18px]" />
        </button>
      </div>

      <div className="divide-y divide-slate-100">
        <button
          type="button"
          onClick={() => onSelect('paciente')}
          className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-marca-50 hover:text-marca-800 transition-colors"
        >
          <CalendarPlus className="w-5 h-5 text-slate-500" />
          <span>Agendar paciente</span>
        </button>

        <button
          type="button"
          onClick={() => onSelect('novo_paciente')}
          className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-marca-50 hover:text-marca-800 transition-colors"
        >
          <UserPlus className="w-5 h-5 text-slate-500" />
          <span>Novo paciente</span>
        </button>

        <button
          type="button"
          onClick={() => onSelect('compromisso')}
          className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-marca-50 hover:text-marca-800 transition-colors"
        >
          <BellRing className="w-5 h-5 text-slate-500" />
          <span>Agendar compromisso</span>
        </button>
      </div>
    </div>
  );
}
export interface DadosNovoCompromisso {
  categoria: 'compromisso';
  paciente_id: null;
  unidade_sala: string;
  prestador: string;
  data: string;
  hora: string;
  duracao_min: number;
  tipo: string;
  motivo: string;
  assunto: string;
  fone_1: string;
  fone_2: string;
  observacoes: string;
}

interface ModalCompromissoProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (dados: DadosNovoCompromisso) => Promise<void>;
  dataInicial: string;
  horaInicial: string;
  prestadorPadrao?: string;
  unidadePadrao?: string;
}

export function ModalAgendamentoCompromisso({
  isOpen,
  onClose,
  onSave,
  dataInicial,
  horaInicial,
  prestadorPadrao = 'Dr. Hernani Godinho de Souza',
  unidadePadrao = 'Jardim Nova Manchest',
}: ModalCompromissoProps) {
  const [unidade, setUnidade] = useState(unidadePadrao);
  const [sala, setSala] = useState('1');
  const [prestador, setPrestador] = useState(prestadorPadrao);
  const [data, setData] = useState(dataInicial);
  const [hora, setHora] = useState(horaInicial);
  const [duracao, setDuracao] = useState(60);
  const [motivo, setMotivo] = useState('');
  const [assunto, setAssunto] = useState('');
  const [fone1, setFone1] = useState('');
  const [fone2, setFone2] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [salvando, setSalvando] = useState(false);

  if (!isOpen) return null;

  const handleMotivoChange = (novoMotivo: string) => {
    setMotivo(novoMotivo);
    const encontrado = MOTIVOS_COMPROMISSO.find((m) => m.label === novoMotivo);
    if (encontrado) {
      setDuracao(encontrado.duracaoPadrao);
    }
  };

  const handleLimpar = () => {
    setMotivo('');
    setAssunto('');
    setFone1('');
    setFone2('');
    setObservacoes('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!motivo) {
      alert('Selecione o motivo do compromisso ou ausência.');
      return;
    }
    setSalvando(true);
    try {
      await onSave({
        categoria: 'compromisso',
        paciente_id: null,
        unidade_sala: `${unidade} - Sala ${sala}`,
        prestador,
        data,
        hora,
        duracao_min: duracao,
        tipo: motivo,
        motivo,
        assunto,
        fone_1: fone1,
        fone_2: fone2,
        observacoes,
      });
      onClose();
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-xl rounded-md bg-white shadow-xl border border-slate-300 overflow-hidden">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <h2 className="text-base font-medium text-marca-700">
            Novo agendamento de compromisso
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded bg-marca-600 p-1 text-white hover:bg-marca-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Início do Formulário */}
        <form onSubmit={handleSubmit} className="p-5 space-y-3 text-sm">
          {/* Unidade / Sala */}
          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-3 text-right font-semibold text-slate-700">
              Unidade/sala:
            </label>
            <div className="col-span-7">
              <input
                type="text"
                value={unidade}
                onChange={(e) => setUnidade(e.target.value)}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-slate-700 focus:border-marca-600 focus:outline-none"
              />
            </div>
            <div className="col-span-2">
              <input
                type="number"
                min={1}
                value={sala}
                onChange={(e) => setSala(e.target.value)}
                className="w-full rounded border border-slate-300 px-2 py-1.5 text-slate-700 focus:border-marca-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Prestador */}
          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-3 text-right font-semibold text-slate-700">
              Prestador:
            </label>
            <div className="col-span-9">
              <input
                type="text"
                value={prestador}
                onChange={(e) => setPrestador(e.target.value)}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-slate-700 focus:border-marca-600 focus:outline-none"
              />
            </div>
          </div>
          {/* Data / Horário / Duração */}
          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-3 text-right font-semibold text-slate-700">
              Data/Horário:
            </label>
            <div className="col-span-4">
              <input
                type="date"
                value={data}
                onChange={(e) => setData(e.target.value)}
                className="w-full rounded border border-slate-300 px-2 py-1.5 text-slate-700 focus:border-marca-600 focus:outline-none"
              />
            </div>
            <div className="col-span-2">
              <input
                type="time"
                value={hora}
                onChange={(e) => setHora(e.target.value)}
                className="w-full rounded border border-slate-300 px-2 py-1.5 text-slate-700 focus:border-marca-600 focus:outline-none"
              />
            </div>
            <div className="col-span-2">
              <select
                value={duracao}
                onChange={(e) => setDuracao(Number(e.target.value))}
                className="w-full rounded border border-slate-300 px-1.5 py-1.5 text-slate-700 focus:border-marca-600 focus:outline-none"
              >
                <option value={30}>30</option>
                <option value={60}>60</option>
                <option value={90}>90</option>
                <option value={120}>120</option>
                <option value={240}>240</option>
                <option value={480}>480</option>
              </select>
            </div>
            <span className="col-span-1 text-slate-600">min</span>
          </div>

          {/* Motivo (inclui Atendimento em outra Clínica) */}
          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-3 text-right font-semibold text-slate-700">
              Motivo:
            </label>
            <div className="col-span-9">
              <select
                value={motivo}
                onChange={(e) => handleMotivoChange(e.target.value)}
                required
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-slate-700 focus:border-marca-600 focus:outline-none"
              >
                <option value="">Motivo do compromisso ou ausência</option>
                {MOTIVOS_COMPROMISSO.map((item) => (
                  <option key={item.id} value={item.label}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Assunto */}
          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-3 text-right font-semibold text-slate-700">
              Assunto:
            </label>
            <div className="col-span-9">
              <input
                type="text"
                placeholder="Ex: Clínica Centro / Nome do curso"
                value={assunto}
                onChange={(e) => setAssunto(e.target.value)}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-slate-700 focus:border-marca-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Fone 1 e Fone 2 */}
          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-3 text-right font-semibold text-slate-700">
              Fone 1:
            </label>
            <div className="col-span-4">
              <input
                type="tel"
                value={fone1}
                onChange={(e) => setFone1(e.target.value)}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-slate-700 focus:border-marca-600 focus:outline-none"
              />
            </div>
            <label className="col-span-2 text-right font-semibold text-slate-700">
              Fone 2:
            </label>
            <div className="col-span-3">
              <input
                type="tel"
                value={fone2}
                onChange={(e) => setFone2(e.target.value)}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-slate-700 focus:border-marca-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Observações */}
          <div className="grid grid-cols-12 items-start gap-2">
            <label className="col-span-3 text-right font-semibold text-slate-700 pt-1.5">
              Observações:
            </label>
            <div className="col-span-9">
              <textarea
                rows={3}
                placeholder="Observações complementares ao agendamento"
                value={observacoes}
                onChange={(e) => setObservacoes(e.target.value)}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-slate-700 focus:border-marca-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Rodapé de Ações */}
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 mt-4">
            <button
              type="submit"
              disabled={salvando}
              className="rounded border border-slate-300 bg-slate-100 px-4 py-1.5 font-medium text-slate-700 hover:bg-marca-600 hover:text-white hover:border-marca-600 transition-colors"
            >
              {salvando ? 'Gravando...' : 'Gravar agendamento'}
            </button>
            <button
              type="button"
              onClick={handleLimpar}
              className="rounded border border-slate-300 bg-white px-4 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
            >
              Limpar
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-slate-300 bg-white px-4 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
