'use client';

import { useState, useEffect, useRef } from 'react';
import { useRecorteFoto } from '@/components/RecorteFoto';
import { supabase } from '@/lib/supabase';
import { clinicaAtualId } from '@/lib/clinica';
import { comprimirImagem } from '@/lib/comprimirImagem';
import { Paciente } from '@/types/database';
import {
  formatarCPF,
  limparCPF,
  validarCPF,
  formatarTelefone,
  limparTelefone,
  validarTelefone,
} from '@/lib/cpf';
import { X, Save, AlertTriangle, Camera, User, Eye, Upload } from 'lucide-react';
import { ImgPrivada } from '@/components/ArquivoPrivado';

interface NovoPacienteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  pacienteParaEditar?: Paciente | null;
}

export function NovoPacienteModal({
  isOpen,
  onClose,
  onSuccess,
  pacienteParaEditar,
}: NovoPacienteModalProps) {
  const [loading, setLoading] = useState(false);
  const [erroCpf, setErroCpf] = useState('');
  const [erroTelefone, setErroTelefone] = useState('');
  const [arquivoFoto, setArquivoFoto] = useState<File | null>(null);
  const { recortarAutomatico, modalRecorte } = useRecorteFoto();
  const [previewFoto, setPreviewFoto] = useState<string>('');
  const [menuFotoAberto, setMenuFotoAberto] = useState(false);
  const [fotoAmpliadaAberta, setFotoAmpliadaAberta] = useState(false);

  const inputFotoRef = useRef<HTMLInputElement | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  const [formData, setFormData] = useState({
    nome: '',
    cpf: '',
    telefone: '',
    data_nascimento: '',
    profissao: '',
    endereco: '',
    alergias: '',
  });

  // Ao abrir o modal (ou trocar o paciente em edição), reinicia o formulário.
  const [aberturaAnterior, setAberturaAnterior] = useState<{
    isOpen: boolean;
    paciente: typeof pacienteParaEditar;
  } | null>(null);
  if (
    !aberturaAnterior ||
    aberturaAnterior.isOpen !== isOpen ||
    aberturaAnterior.paciente !== pacienteParaEditar
  ) {
    setAberturaAnterior({ isOpen, paciente: pacienteParaEditar });
    if (isOpen) {
      setErroCpf('');
      setErroTelefone('');
      setArquivoFoto(null);
      setMenuFotoAberto(false);
      setFotoAmpliadaAberta(false);

      if (pacienteParaEditar) {
        setFormData({
          nome: pacienteParaEditar.nome || '',
          cpf: pacienteParaEditar.cpf ? formatarCPF(pacienteParaEditar.cpf) : '',
          telefone: pacienteParaEditar.telefone ? formatarTelefone(pacienteParaEditar.telefone) : '',
          data_nascimento: pacienteParaEditar.data_nascimento || '',
          profissao: pacienteParaEditar.profissao || '',
          endereco: pacienteParaEditar.endereco || '',
          alergias: pacienteParaEditar.alergias || '',
        });
        setPreviewFoto(pacienteParaEditar.foto_url || '');
      } else {
        setFormData({
          nome: '',
          cpf: '',
          telefone: '',
          data_nascimento: '',
          profissao: '',
          endereco: '',
          alergias: '',
        });
        setPreviewFoto('');
      }
    }
  }

  // Libera URL de preview da memória
  useEffect(() => {
    return () => {
      if (previewFoto && previewFoto.startsWith('blob:')) {
        URL.revokeObjectURL(previewFoto);
      }
    };
  }, [previewFoto]);

  // Fecha o menu de opções da foto ao clicar fora dele
  useEffect(() => {
    function handleClickFora(event: MouseEvent) {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setMenuFotoAberto(false);
      }
    }
    if (menuFotoAberto) {
      document.addEventListener('mousedown', handleClickFora);
    }
    return () => document.removeEventListener('mousedown', handleClickFora);
  }, [menuFotoAberto]);

  if (!isOpen) return null;

  function handleClicarCirculoFoto() {
    if (previewFoto) {
      setMenuFotoAberto((prev) => !prev);
    } else {
      inputFotoRef.current?.click();
    }
  }

  async function handleSelecionarFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const original = e.target.files?.item(0);
    e.target.value = '';
    if (!original) return;

    setMenuFotoAberto(false);
    const { arquivo: file } = await recortarAutomatico(original, 'ROSTO');

    try {
      const fotoOtimizada = await comprimirImagem(file);
      setArquivoFoto(fotoOtimizada);
      setPreviewFoto(URL.createObjectURL(fotoOtimizada));
    } catch {
      setArquivoFoto(file);
      setPreviewFoto(URL.createObjectURL(file));
    }
  }

  function handleCpfChange(e: React.ChangeEvent<HTMLInputElement>) {
    const formatado = formatarCPF(e.target.value);
    setFormData({ ...formData, cpf: formatado });
    if (erroCpf) setErroCpf('');
  }

  function handleTelefoneChange(e: React.ChangeEvent<HTMLInputElement>) {
    const formatado = formatarTelefone(e.target.value);
    setFormData({ ...formData, telefone: formatado });
    if (erroTelefone) setErroTelefone('');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const cpfSomenteNumeros = limparCPF(formData.cpf);
    const telefoneSomenteNumeros = limparTelefone(formData.telefone);

    let temErro = false;

    if (cpfSomenteNumeros.length > 0 && !validarCPF(cpfSomenteNumeros)) {
      setErroCpf('CPF inválido. Verifique os números digitados.');
      temErro = true;
    }

    if (telefoneSomenteNumeros.length > 0 && !validarTelefone(telefoneSomenteNumeros)) {
      setErroTelefone('Telefone inválido. Informe DDD + 8 ou 9 dígitos.');
      temErro = true;
    }

    if (temErro) return;

    setLoading(true);
    const fotoAnteriorUrl = pacienteParaEditar?.foto_url || null;
    let urlFinalFoto = fotoAnteriorUrl;

    if (arquivoFoto) {
      const clinicaId = await clinicaAtualId();
      if (!clinicaId) {
        alert('Clínica não encontrada. Recarregue a página.');
        setLoading(false);
        return;
      }
      const nomeArquivo = `${clinicaId}/${Date.now()}_${Math.random().toString(36).substring(7)}.jpg`;

      const { error: uploadError } = await supabase.storage
        .from('fotos_pacientes')
        .upload(nomeArquivo, arquivoFoto, {
          contentType: 'image/jpeg',
          upsert: false,
        });

      if (uploadError) {
        alert('Erro ao enviar foto do paciente: ' + uploadError.message);
        setLoading(false);
        return;
      }

      const { data: publicUrlData } = supabase.storage
        .from('fotos_pacientes')
        .getPublicUrl(nomeArquivo);

      urlFinalFoto = publicUrlData.publicUrl;
    }

    const dadosParaSalvar = {
      nome: formData.nome,
      cpf: cpfSomenteNumeros || null,
      telefone: telefoneSomenteNumeros || null,
      data_nascimento: formData.data_nascimento || null,
      profissao: formData.profissao || null,
      endereco: formData.endereco || null,
      alergias: formData.alergias || null,
      foto_url: urlFinalFoto,
    };

    let error;

    if (pacienteParaEditar) {
      const response = await supabase
        .from('pacientes')
        .update(dadosParaSalvar)
        .eq('id', pacienteParaEditar.id);
      error = response.error;
    } else {
      const response = await supabase.from('pacientes').insert([dadosParaSalvar]);
      error = response.error;
    }

    if (error) {
      setLoading(false);
      if (error.code === '23505') {
        setErroCpf('Este CPF já está cadastrado para outro paciente.');
      } else {
        alert('Erro ao salvar paciente: ' + error.message);
      }
      return;
    }

    if (arquivoFoto && fotoAnteriorUrl && fotoAnteriorUrl.includes('/fotos_pacientes/')) {
      const nomeAntigo = fotoAnteriorUrl.split('/fotos_pacientes/').pop();
      if (nomeAntigo) {
        await supabase.storage.from('fotos_pacientes').remove([nomeAntigo]);
      }
    }

    setLoading(false);
    onSuccess();
    onClose();
  }

  return (
    <>
      {modalRecorte}
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overflow-y-auto">
        <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl overflow-hidden my-auto">
          <div className="flex items-center justify-between px-6 py-4 border-b bg-slate-50">
            <h2 className="text-lg font-bold text-slate-800">
              {pacienteParaEditar ? 'Editar Ficha do Paciente' : 'Cadastrar Novo Paciente'}
            </h2>
            <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
              <X size={24} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div className="flex items-center gap-4 pb-2">
              <div ref={menuContainerRef} className="relative shrink-0">
                <button
                  type="button"
                  onClick={handleClicarCirculoFoto}
                  className="relative w-20 h-20 rounded-full bg-slate-100 border-2 border-dashed border-slate-300 hover:border-marca-500 flex items-center justify-center overflow-hidden cursor-pointer group focus:outline-none focus:ring-2 focus:ring-marca-500"
                  title={previewFoto ? 'Clique para ver ou alterar a foto' : 'Clique para adicionar foto do rosto'}
                >
                  {previewFoto ? (
                     
                    <ImgPrivada src={previewFoto} alt="Foto do paciente" className="w-full h-full object-cover" />
                  ) : (
                    <User size={32} className="text-slate-400 group-hover:text-marca-600" />
                  )}
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                    <Camera size={24} className="text-white" />
                  </div>
                </button>

                {menuFotoAberto && previewFoto && (
                  <div className="absolute left-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-slate-200 py-1 z-20">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuFotoAberto(false);
                        setFotoAmpliadaAberta(true);
                      }}
                      className="w-full px-3.5 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                    >
                      <Eye size={20} className="text-marca-600" />
                      Ver imagem ampliada
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuFotoAberto(false);
                        inputFotoRef.current?.click();
                      }}
                      className="w-full px-3.5 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                    >
                      <Upload size={20} className="text-marca-600" />
                      Enviar nova foto
                    </button>
                  </div>
                )}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => inputFotoRef.current?.click()}
                  className="text-sm font-semibold text-marca-700 hover:text-marca-800 flex items-center gap-1.5"
                >
                  <Camera size={20} />
                  {previewFoto ? 'Alterar foto do rosto' : 'Adicionar foto do rosto'}
                </button>
                <p className="text-xs text-slate-400 mt-0.5">
                  {previewFoto
                    ? 'Clique na foto para ampliar ou substituir.'
                    : 'Formatos JPG ou PNG. Exibida no cabeçalho do prontuário clínico.'}
                </p>
                <input
                  ref={inputFotoRef}
                  type="file"
                  accept="image/*"
                  onChange={handleSelecionarFoto}
                  className="hidden"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-1">Nome Completo *</label>
                <input
                  type="text"
                  required
                  value={formData.nome}
                  onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-marca-500"
                  placeholder="Ex: Maria Silva Oliveira"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">CPF</label>
                <input
                  type="text"
                  maxLength={14}
                  value={formData.cpf}
                  onChange={handleCpfChange}
                  className={`w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 ${
                    erroCpf
                      ? 'border-red-500 focus:ring-red-500 bg-red-50/30'
                      : 'border-slate-300 focus:ring-marca-500'
                  }`}
                  placeholder="000.000.000-00"
                />
                {erroCpf && <p className="text-xs text-red-600 mt-1">{erroCpf}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Telefone / WhatsApp</label>
                <input
                  type="text"
                  maxLength={15}
                  value={formData.telefone}
                  onChange={handleTelefoneChange}
                  className={`w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 ${
                    erroTelefone
                      ? 'border-red-500 focus:ring-red-500 bg-red-50/30'
                      : 'border-slate-300 focus:ring-marca-500'
                  }`}
                  placeholder="(15) 99999-9999"
                />
                {erroTelefone && <p className="text-xs text-red-600 mt-1">{erroTelefone}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Data de Nascimento</label>
                <input
                  type="date"
                  value={formData.data_nascimento}
                  onChange={(e) => setFormData({ ...formData, data_nascimento: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-marca-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Profissão</label>
                <input
                  type="text"
                  value={formData.profissao}
                  onChange={(e) => setFormData({ ...formData, profissao: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-marca-500"
                  placeholder="Ex: Engenheira Civil"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-1">Endereço Completo</label>
                <input
                  type="text"
                  value={formData.endereco}
                  onChange={(e) => setFormData({ ...formData, endereco: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-marca-500"
                  placeholder="Rua, número, bairro, cidade"
                />
              </div>

              <div className="md:col-span-2">
                <label className="flex items-center gap-1.5 text-sm font-medium text-red-700 mb-1">
                  <AlertTriangle size={20} /> Alergias ou Alertas Médicos
                </label>
                <textarea
                  rows={2}
                  value={formData.alergias}
                  onChange={(e) => setFormData({ ...formData, alergias: e.target.value })}
                  className="w-full border border-red-200 bg-red-50/40 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-red-500"
                  placeholder="Ex: Alergia a Penicilina, Dipirona, Látex..."
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex items-center gap-2 px-5 py-2 bg-marca-600 hover:bg-marca-700 text-white rounded-lg font-medium disabled:opacity-50"
              >
                <Save size={22} />
                {loading ? 'Salvando...' : pacienteParaEditar ? 'Atualizar Ficha' : 'Salvar Ficha'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Modal de Visualização Ampliada (Lightbox) */}
      {fotoAmpliadaAberta && previewFoto && (
        <div
          onClick={() => setFotoAmpliadaAberta(false)}
          className="fixed inset-0 bg-black/80 flex items-center justify-center z-[60] p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-lg w-full bg-white rounded-2xl overflow-hidden shadow-2xl"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b bg-slate-50">
              <span className="text-sm font-semibold text-slate-700">
                {formData.nome || 'Foto do Paciente'}
              </span>
              <button
                type="button"
                onClick={() => setFotoAmpliadaAberta(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X size={24} />
              </button>
            </div>

            <div className="bg-slate-900 flex items-center justify-center max-h-[70vh] overflow-hidden">
              { }
              <ImgPrivada
                src={previewFoto}
                alt="Foto ampliada do paciente"
                className="w-full h-auto max-h-[70vh] object-contain"
              />
            </div>

            <div className="flex justify-end gap-2 px-4 py-3 bg-slate-50 border-t">
              <button
                type="button"
                onClick={() => {
                  setFotoAmpliadaAberta(false);
                  inputFotoRef.current?.click();
                }}
                className="px-3.5 py-1.5 text-sm font-medium text-marca-700 hover:bg-marca-50 rounded-lg flex items-center gap-1.5"
              >
                <Upload size={20} />
                Enviar nova foto
              </button>
              <button
                type="button"
                onClick={() => setFotoAmpliadaAberta(false)}
                className="px-4 py-1.5 text-sm font-medium bg-slate-800 text-white hover:bg-slate-900 rounded-lg"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
