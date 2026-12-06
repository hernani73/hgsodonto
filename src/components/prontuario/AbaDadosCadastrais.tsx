'use client';

import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { Pencil, Save, X } from 'lucide-react';
import type { Paciente } from '@/types/database';
import { FotoPacienteMobile } from '@/components/pacientes/FotoPacienteMobile';
import ArquivarPacienteButton from '@/components/pacientes/ArquivarPacienteButton';
import { formatarCPF, formatarTelefone } from '@/lib/cpf';
import { useConvenios } from '@/lib/gestao';

export interface FormDadosPaciente {
  nome: string;
  cpf: string;
  telefone: string;
  data_nascimento: string;
  profissao: string;
  endereco: string;
  alergias: string;
  email: string;
  convenio_id: string;
}

interface AbaDadosCadastraisProps {
  paciente: Paciente;
  formDados: FormDadosPaciente;
  setFormDados: Dispatch<SetStateAction<FormDadosPaciente>>;
  editando: boolean;
  salvando: boolean;
  onEditar: (editando: boolean) => void;
  onSalvar: (e: FormEvent) => void;
  onFotoAtualizada: (novaUrl: string) => void;
  /** Chamado depois de arquivar ou reativar o paciente. */
  onArquivamentoAlterado: () => void;
}

/** Aba "Dados Cadastrais" do prontuário: ficha, edição e arquivamento do paciente. */
export function AbaDadosCadastrais({
  paciente,
  formDados,
  setFormDados,
  editando,
  salvando,
  onEditar,
  onSalvar,
  onFotoAtualizada,
  onArquivamentoAlterado,
}: AbaDadosCadastraisProps) {
  const { convenios } = useConvenios();
  const convenioAtual = convenios.find((c) => c.id === paciente.convenio_id);
  return (
    <div className="bg-white p-4 md:p-6 rounded-lg border border-slate-200 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-sm font-bold text-slate-800">
            Ficha Cadastral do Paciente
          </h2>
          <p className="text-xs text-slate-500">
            Preencha ou atualize foto, CPF, data de nascimento, endereço e alertas médicos.
          </p>
        </div>

        {!editando && (
          <button
            type="button"
            onClick={() => onEditar(true)}
            className="inline-flex items-center justify-center gap-1.5 bg-marca-600 hover:bg-marca-700 text-white text-xs font-bold px-3.5 py-2 rounded transition"
          >
            <Pencil size={16} /> Editar Dados Cadastrais
          </button>
        )}
      </div>

      <div className="flex justify-center md:justify-start">
        <FotoPacienteMobile
          pacienteId={paciente.id}
          fotoAtualUrl={paciente.foto_url}
          onFotoAtualizada={onFotoAtualizada}
        />
      </div>
      {editando ? (
        <form onSubmit={onSalvar} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Nome Completo *
              </label>
              <input
                type="text"
                required
                value={formDados.nome}
                onChange={(e) => setFormDados({ ...formDados, nome: e.target.value })}
                className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-marca-600"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">CPF</label>
              <input
                type="text"
                placeholder="000.000.000-00"
                value={formDados.cpf}
                onChange={(e) => setFormDados({ ...formDados, cpf: e.target.value })}
                className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-marca-600"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Telefone / WhatsApp
              </label>
              <input
                type="text"
                placeholder="(11) 99999-9999"
                value={formDados.telefone}
                onChange={(e) => setFormDados({ ...formDados, telefone: e.target.value })}
                className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-marca-600"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Data de Nascimento
              </label>
              <input
                type="date"
                value={formDados.data_nascimento}
                onChange={(e) =>
                  setFormDados({ ...formDados, data_nascimento: e.target.value })
                }
                className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-marca-600"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Profissão</label>
              <input
                type="text"
                value={formDados.profissao}
                onChange={(e) => setFormDados({ ...formDados, profissao: e.target.value })}
                className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-marca-600"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Endereço Completo
              </label>
              <input
                type="text"
                placeholder="Rua, número, bairro, cidade"
                value={formDados.endereco}
                onChange={(e) => setFormDados({ ...formDados, endereco: e.target.value })}
                className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-marca-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">E-mail (lembretes e orçamentos)</label>
              <input
                type="email"
                value={formDados.email}
                onChange={(e) => setFormDados({ ...formDados, email: e.target.value })}
                className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-marca-600"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Convênio</label>
              <select
                value={formDados.convenio_id}
                onChange={(e) => setFormDados({ ...formDados, convenio_id: e.target.value })}
                className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-marca-600"
              >
                <option value="">Particular (sem convênio)</option>
                {convenios
                  .filter((c) => c.ativo || c.id === formDados.convenio_id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-bold text-red-700 mb-1">
              Alergias / Alertas Médicos (exibido em destaque no topo)
            </label>
            <input
              type="text"
              placeholder="Ex: Alergia a Dipirona, Hipertenso, Diabético..."
              value={formDados.alergias}
              onChange={(e) => setFormDados({ ...formDados, alergias: e.target.value })}
              className="w-full border border-red-200 bg-red-50/30 rounded px-3 py-1.5 focus:outline-none focus:border-red-400"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => onEditar(false)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded border border-slate-300 font-bold text-slate-600 hover:bg-slate-50"
            >
              <X size={16} /> Cancelar
            </button>
            <button
              type="submit"
              disabled={salvando}
              className="inline-flex items-center gap-1.5 bg-marca-600 hover:bg-marca-700 text-white font-bold px-4 py-1.5 rounded transition disabled:opacity-50"
            >
              <Save size={16} /> {salvando ? 'Salvando...' : 'Salvar Alterações'}
            </button>
          </div>
        </form>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <span className="text-slate-400 block">Nome Completo</span>
            <span className="font-medium text-slate-800">{paciente.nome}</span>
          </div>
          <div>
            <span className="text-slate-400 block">CPF</span>
            <span className="font-medium text-slate-800">
              {paciente.cpf ? formatarCPF(paciente.cpf) : 'Não informado'}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">Telefone</span>
            <span className="font-medium text-slate-800">
              {paciente.telefone ? formatarTelefone(paciente.telefone) : '-'}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">Data de Nascimento</span>
            <span className="font-medium text-slate-800">
              {paciente.data_nascimento
                ? new Date(paciente.data_nascimento + 'T12:00:00').toLocaleDateString('pt-BR')
                : '-'}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">Profissão</span>
            <span className="font-medium text-slate-800">{paciente.profissao || '-'}</span>
          </div>
          <div>
            <span className="text-slate-400 block">Endereço</span>
            <span className="font-medium text-slate-800">{paciente.endereco || '-'}</span>
          </div>
          <div>
            <span className="text-slate-400 block">E-mail</span>
            <span className="font-medium text-slate-800">{paciente.email || '-'}</span>
          </div>
          <div>
            <span className="text-slate-400 block">Convênio</span>
            <span className="font-medium text-slate-800">
              {convenioAtual?.nome || (paciente.convenio ? `${paciente.convenio} (informado no site)` : 'Particular')}
            </span>
          </div>
          <div className="md:col-span-2">
            <span className="text-slate-400 block">Alergias / Observações</span>
            <span className="font-medium text-red-600">{paciente.alergias || 'Nenhuma'}</span>
          </div>
        </div>
      )}

      {/* ARQUIVAMENTO DO PACIENTE (o prontuário nunca é apagado) */}
      {!editando && (
        <div className="border-t border-slate-100 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-xs font-bold text-slate-700">
              {paciente.arquivado_em ? 'Paciente arquivado' : 'Arquivar paciente'}
            </h3>
            <p className="text-xs text-slate-500">
              {paciente.arquivado_em
                ? `Arquivado em ${new Date(paciente.arquivado_em).toLocaleDateString('pt-BR')}${
                    paciente.motivo_arquivamento ? ` (${paciente.motivo_arquivamento})` : ''
                  }. O prontuário continua guardado.`
                : 'Tira o paciente das listas e da agenda. O prontuário fica guardado e pode ser reativado.'}
            </p>
          </div>
          <ArquivarPacienteButton
            pacienteId={paciente.id}
            pacienteNome={paciente.nome}
            arquivado={Boolean(paciente.arquivado_em)}
            onAlterado={onArquivamentoAlterado}
          />
        </div>
      )}
    </div>
  );
}
