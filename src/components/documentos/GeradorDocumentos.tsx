'use client';

import { useState } from 'react';
import { Paciente } from '@/types/database';
import { formatarCPF } from '@/lib/cpf';
import { Printer, FileCheck2, Pill, Sparkles } from 'lucide-react';

interface GeradorDocumentosProps {
  paciente: Paciente;
}

const MODELOS_PRESCRICAO = Array.of(
  {
    titulo: 'Pós-Operatório (Analgésico + Anti-inflamatório)',
    texto: `USO ORAL:\n\n1. Dipirona Sódica 500mg ------------------------- 1 caixa\n   Tomar 01 comprimido a cada 6 horas, se houver dor, por 3 dias.\n\n2. Nimesulida 100mg ----------------------------- 1 caixa\n   Tomar 01 comprimido a cada 12 horas, após as refeições, por 3 dias.\n\nRecomendações: Aplicar compressa gelada nas primeiras 24h, evitar esforço físico e alimentos quentes.`,
  },
  {
    titulo: 'Antibioticoterapia (Infecção / Cirurgia)',
    texto: `USO ORAL:\n\n1. Amoxicilina 500mg ---------------------------- 21 cápsulas\n   Tomar 01 cápsula a cada 8 horas, durante 7 dias.\n\n2. Ibuprofeno 600mg ----------------------------- 1 caixa\n   Tomar 01 comprimido a cada 8 horas, por 3 dias.\n\n3. Digluconato de Clorexidina 0,12% ------------- 1 frasco\n   Bochechar 15ml por 1 minuto, a cada 12 horas, por 7 dias (não engolir).`,
  },
  {
    titulo: 'Receituário em Branco',
    texto: `USO ORAL:\n\n1. `,
  }
);

export function GeradorDocumentos({ paciente }: GeradorDocumentosProps) {
  const [tipoDoc, setTipoDoc] = useState<'RECEITA' | 'ATESTADO'>('RECEITA');
  const [nomeClinica, setNomeClinica] = useState('Clínica Odontológica OdontoCloud');
  const [nomeDentista, setNomeDentista] = useState('Dr(a). Cirurgião(ã) Dentista');
  const [cro, setCro] = useState('CRO-SP 00000');

  const [conteudoReceita, setConteudoReceita] = useState(MODELOS_PRESCRICAO.at(0)?.texto || '');

  const [tipoAtestado, setTipoAtestado] = useState<'COMPARECIMENTO' | 'REPOUSO'>('REPOUSO');
  const [diasRepouso, setDiasRepouso] = useState('1');
  const [horarioInicio, setHorarioInicio] = useState('09:00');
  const [horarioFim, setHorarioFim] = useState('10:30');
  const [cid, setCid] = useState('K02.9');

  const dataHojeExtenso = new Date().toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  function handleImprimir() {
    window.print();
  }
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-5 bg-white p-5 rounded-xl border border-slate-200 space-y-4 h-fit">
        <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setTipoDoc('RECEITA')}
            className={`flex items-center justify-center gap-1.5 py-2 text-xs font-bold rounded-md transition ${
              tipoDoc === 'RECEITA'
                ? 'bg-marca-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Pill size={19} /> RECEITUÁRIO
          </button>

          <button
            type="button"
            onClick={() => setTipoDoc('ATESTADO')}
            className={`flex items-center justify-center gap-1.5 py-2 text-xs font-bold rounded-md transition ${
              tipoDoc === 'ATESTADO'
                ? 'bg-marca-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileCheck2 size={19} /> ATESTADO
          </button>
        </div>

        <div className="space-y-2.5 pt-2 border-t border-slate-100">
          <span className="text-xs font-bold uppercase text-slate-400">
            Dados do Cabeçalho & Carimbo
          </span>
          <input
            type="text"
            value={nomeClinica}
            onChange={(e) => setNomeClinica(e.target.value)}
            placeholder="Nome da Clínica"
            className="w-full border border-slate-300 rounded-lg px-3 py-1.5 text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={nomeDentista}
              onChange={(e) => setNomeDentista(e.target.value)}
              placeholder="Nome do Dentista"
              className="w-full border border-slate-300 rounded-lg px-3 py-1.5 text-sm"
            />
            <input
              type="text"
              value={cro}
              onChange={(e) => setCro(e.target.value)}
              placeholder="CRO"
              className="w-full border border-slate-300 rounded-lg px-3 py-1.5 text-sm"
            />
          </div>
        </div>

        {tipoDoc === 'RECEITA' ? (
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div>
              <label className="flex items-center gap-1 text-xs font-bold text-slate-600 mb-1.5">
                <Sparkles size={16} className="text-marca-600" /> Modelos Rápidos
              </label>
              <div className="flex flex-col gap-1.5">
                {MODELOS_PRESCRICAO.map((mod) => (
                  <button
                    key={mod.titulo}
                    type="button"
                    onClick={() => setConteudoReceita(mod.texto)}
                    className="text-left text-xs px-3 py-2 rounded-lg border border-slate-200 hover:border-marca-500 hover:bg-marca-50/40 font-medium text-slate-700 transition"
                  >
                    {mod.titulo}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Texto da Prescrição
              </label>
              <textarea
                rows={8}
                value={conteudoReceita}
                onChange={(e) => setConteudoReceita(e.target.value)}
                className="w-full border border-slate-300 rounded-lg p-3 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-marca-500"
              />
            </div>
          </div>
        ) : (
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Finalidade do Atestado
              </label>
              <select
                value={tipoAtestado}
                onChange={(e) => setTipoAtestado(e.target.value as 'COMPARECIMENTO' | 'REPOUSO')}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              >
                <option value="REPOUSO">Afastamento / Repouso (Dias)</option>
                <option value="COMPARECIMENTO">Declaração de Comparecimento (Horas)</option>
              </select>
            </div>

            {tipoAtestado === 'REPOUSO' ? (
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Dias de Afastamento
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={diasRepouso}
                  onChange={(e) => setDiasRepouso(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Entrada</label>
                  <input
                    type="time"
                    value={horarioInicio}
                    onChange={(e) => setHorarioInicio(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Saída</label>
                  <input
                    type="time"
                    value={horarioFim}
                    onChange={(e) => setHorarioFim(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                CID-10 (Opcional)
              </label>
              <input
                type="text"
                value={cid}
                onChange={(e) => setCid(e.target.value)}
                placeholder="Ex: K02.9 ou deixe em branco"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={handleImprimir}
          className="w-full flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white py-3 rounded-lg text-sm font-semibold shadow-sm transition"
        >
          <Printer size={22} />
          Imprimir / Salvar PDF
        </button>
      </div>
      <div className="lg:col-span-7">
        <div
          id="area-impressao-documento"
          className="bg-white border border-slate-300 rounded-xl shadow-sm p-10 min-h-[680px] flex flex-col justify-between text-slate-900"
        >
          <div>
            <div className="text-center border-b-2 border-slate-800 pb-4 mb-8">
              <h2 className="text-xl font-bold uppercase tracking-wide">{nomeClinica}</h2>
              <p className="text-sm font-medium text-slate-600 mt-1">
                {nomeDentista} • {cro}
              </p>
            </div>

            <h3 className="text-center text-lg font-bold uppercase tracking-widest mb-8">
              {tipoDoc === 'RECEITA' ? 'Receituário Odontológico' : 'Atestado Odontológico'}
            </h3>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 mb-6 text-sm">
              <div>
                <strong>Paciente:</strong> {paciente.nome}
              </div>
              {paciente.cpf && (
                <div className="text-xs text-slate-600 mt-0.5">
                  <strong>CPF:</strong> {formatarCPF(paciente.cpf)}
                </div>
              )}
            </div>

            {tipoDoc === 'RECEITA' ? (
              <div className="whitespace-pre-wrap text-sm leading-relaxed font-sans min-h-[260px]">
                {conteudoReceita}
              </div>
            ) : (
              <div className="text-base leading-loose text-justify min-h-[260px] space-y-4">
                {tipoAtestado === 'REPOUSO' ? (
                  <p>
                    Atesto para os devidos fins que o(a) Sr(a). <strong>{paciente.nome}</strong>
                    {paciente.cpf ? `, inscrito(a) no CPF nº ${formatarCPF(paciente.cpf)},` : ''}{' '}
                    esteve sob meus cuidados profissionais nesta data, necessitando de{' '}
                    <strong>
                      {diasRepouso} ({Number(diasRepouso) === 1 ? 'um' : diasRepouso}) dia(s)
                    </strong>{' '}
                    de afastamento de suas atividades laborais/escolares para repouso e recuperação
                    odontológica.
                  </p>
                ) : (
                  <p>
                    Declaro para os devidos fins que o(a) Sr(a). <strong>{paciente.nome}</strong>
                    {paciente.cpf ? `, inscrito(a) no CPF nº ${formatarCPF(paciente.cpf)},` : ''}{' '}
                    compareceu a este consultório odontológico nesta data, no período das{' '}
                    <strong>{horarioInicio}</strong> às <strong>{horarioFim}</strong>, para
                    realização de procedimento odontológico.
                  </p>
                )}

                {cid.trim() && (
                  <p className="text-sm font-semibold pt-2">CID-10: {cid.trim()}</p>
                )}
              </div>
            )}
          </div>

          <div className="pt-12">
            <p className="text-right text-sm mb-14">{dataHojeExtenso}.</p>

            <div className="max-w-xs mx-auto text-center border-t border-slate-800 pt-2">
              <div className="text-sm font-bold">{nomeDentista}</div>
              <div className="text-xs text-slate-600">{cro}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
