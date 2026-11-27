'use client';

import { useState, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { ExameIdoc } from '@/types/database';
import { NegatoscopioModal } from '@/components/NegatoscopioModal';
import { ExternalLink, Plus, Trash2, Eye, Upload, FileText } from 'lucide-react';
import { ImgPrivada, LinkPrivado } from '@/components/ArquivoPrivado';

interface VisualizadorIdocProps {
  pacienteId: string;
  pacienteNome: string;
  exames: ExameIdoc[];
  onAtualizar: () => void;
}

const URL_IDOC = 'https://idoc.radiomemory.com.br/';

// Abre sempre na MESMA aba ("idoc"), reaproveitando o login já feito.
// Obs.: não usar "noopener" aqui, pois ele força abrir uma aba nova a cada clique.
function abrirIdoc(url: string = URL_IDOC) {
  window.open(url, 'idoc');
}

function ehPdf(url?: string | null) {
  return !!url && /\.pdf(\?|$)/i.test(url);
}

async function comprimirExameImagem(file: File): Promise<File> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.src = objectUrl;

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);

      const canvas = document.createElement('canvas');
      // 3000px preserva o detalhe de panorâmicas e periapicais (antes: 1600px)
      const MAX_SIZE = 3000;
      let width = img.width;
      let height = img.height;

      if (width > height) {
        if (width > MAX_SIZE) {
          height = Math.round(height * (MAX_SIZE / width));
          width = MAX_SIZE;
        }
      } else {
        if (height > MAX_SIZE) {
          width = Math.round(width * (MAX_SIZE / height));
          height = MAX_SIZE;
        }
      }

      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Erro ao inicializar canvas'));
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Falha ao comprimir exame'));
            return;
          }
          resolve(
            new File([blob], 'exame_clinico.jpg', {
              type: 'image/jpeg',
              lastModified: Date.now(),
            })
          );
        },
        'image/jpeg',
        0.88
      );
    };

    img.onerror = (err) => {
      URL.revokeObjectURL(objectUrl);
      reject(err);
    };
  });
}

export function VisualizadorIdoc({
  pacienteId,
  pacienteNome,
  exames,
  onAtualizar,
}: VisualizadorIdocProps) {
  const [titulo, setTitulo] = useState('');
  const [tipo, setTipo] = useState<'PANORAMICA' | 'PERIAPICAL' | 'TOMOGRAFIA' | 'DOCUMENTACAO'>(
    'PANORAMICA'
  );
  const [dente, setDente] = useState('');
  const [urlIdoc, setUrlIdoc] = useState('');
  const [imagemUrl, setImagemUrl] = useState('');
  const [arquivoSelecionado, setArquivoSelecionado] = useState<File | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [copiadoAviso, setCopiadoAviso] = useState(false);
  const inputArquivoRef = useRef<HTMLInputElement | null>(null);

  // Exame aberto no Negatoscópio (modal em tela cheia)
  const [exameAberto, setExameAberto] = useState<ExameIdoc | null>(null);

  async function abrirPortalComNome() {
    try {
      await navigator.clipboard.writeText(pacienteNome);
      setCopiadoAviso(true);
      setTimeout(() => setCopiadoAviso(false), 5000);
    } catch {
      // Ignora caso o navegador bloqueie a área de transferência
    }
    abrirIdoc();
  }

  async function handleSelecionarArquivo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.item(0);
    if (!file) {
      setArquivoSelecionado(null);
      return;
    }

    // PDF segue direto, sem compressão
    if (file.type === 'application/pdf') {
      setArquivoSelecionado(file);
      return;
    }

    try {
      const otimizado = await comprimirExameImagem(file);
      setArquivoSelecionado(otimizado);
    } catch {
      alert(
        'Não foi possível ler este arquivo como imagem. Use JPG, PNG ou WEBP (ou PDF). ' +
          'Arquivos ZIP, DICOM (.dcm) e TIF precisam ser convertidos antes.'
      );
      setArquivoSelecionado(null);
      e.target.value = '';
    }
  }

  async function handleAdicionarExame(e: React.FormEvent) {
    e.preventDefault();
    if (!titulo.trim()) return;

    setSalvando(true);
    let urlFinalImagem = imagemUrl.trim() || null;

    if (arquivoSelecionado) {
      const arquivoPdf = arquivoSelecionado.type === 'application/pdf';
      const extensao = arquivoPdf ? 'pdf' : 'jpg';
      const nomeUnico = `${pacienteId}/${Date.now()}_${Math.random()
        .toString(36)
        .substring(7)}.${extensao}`;

      const { error: uploadError } = await supabase.storage
        .from('exames')
        .upload(nomeUnico, arquivoSelecionado, {
          contentType: arquivoPdf ? 'application/pdf' : 'image/jpeg',
          upsert: false,
        });

      if (uploadError) {
        alert('Erro ao enviar arquivo para a nuvem: ' + uploadError.message);
        setSalvando(false);
        return;
      }

      const { data: publicUrlData } = supabase.storage.from('exames').getPublicUrl(nomeUnico);

      urlFinalImagem = publicUrlData.publicUrl;
    }

    const { error } = await supabase.from('exames_idoc').insert([
      {
        paciente_id: pacienteId,
        titulo,
        tipo,
        dente_relacionado: dente ? parseInt(dente) : null,
        url_idoc: urlIdoc.trim() || null,
        imagem_url: urlFinalImagem,
      },
    ]);

    setSalvando(false);

    if (error) {
      alert('Erro ao cadastrar exame: ' + error.message);
      return;
    }

    setTitulo('');
    setDente('');
    setUrlIdoc('');
    setImagemUrl('');
    setArquivoSelecionado(null);
    if (inputArquivoRef.current) inputArquivoRef.current.value = '';
    onAtualizar();
  }

  async function excluirExame(id: string) {
    const confirmou = window.confirm('Deseja remover este exame do prontuário?');
    if (!confirmou) return;

    const { error } = await supabase.from('exames_idoc').delete().eq('id', id);
    if (!error) {
      if (exameAberto?.id === id) setExameAberto(null);
      onAtualizar();
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white p-5 rounded-xl border border-slate-200 h-fit">
          <h3 className="font-bold text-slate-800 mb-1">Adicionar Exame / iDoc</h3>
          <p className="text-xs text-slate-600 mb-4">
            Baixe o exame na iDoc e envie o arquivo aqui, ou tire uma foto pelo celular. Exames
            enviados como arquivo abrem direto no sistema, sem precisar de login na iDoc.
          </p>

          <form onSubmit={handleAdicionarExame} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Descrição do Exame *
              </label>
              <input
                type="text"
                required
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Ex: Panorâmica Digital Inicial"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-marca-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tipo</label>
                <select
                  value={tipo}
                  onChange={(e) =>
                    setTipo(
                      e.target.value as 'PANORAMICA' | 'PERIAPICAL' | 'TOMOGRAFIA' | 'DOCUMENTACAO'
                    )
                  }
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-marca-500"
                >
                  <option value="PANORAMICA">Panorâmica</option>
                  <option value="PERIAPICAL">Periapical</option>
                  <option value="TOMOGRAFIA">Tomografia</option>
                  <option value="DOCUMENTACAO">Documentação</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Dente (Opcional)
                </label>
                <input
                  type="number"
                  min={11}
                  max={85}
                  value={dente}
                  onChange={(e) => setDente(e.target.value)}
                  placeholder="Ex: 16"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-marca-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Foto da Câmera ou Arquivo (JPG, PNG, WEBP ou PDF)
              </label>
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-marca-500 bg-slate-50 hover:bg-marca-50/40 rounded-lg p-3 cursor-pointer transition">
                <Upload size={20} className="text-marca-600 mb-1" />
                <span className="text-xs font-medium text-slate-700 text-center truncate max-w-full px-2">
                  {arquivoSelecionado
                    ? arquivoSelecionado.name
                    : 'Toque para tirar foto ou escolher arquivo'}
                </span>
                <input
                  ref={inputArquivoRef}
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={handleSelecionarArquivo}
                  className="hidden"
                />
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Link do Exame no Portal iDoc (Opcional)
              </label>
              <input
                type="url"
                value={urlIdoc}
                onChange={(e) => setUrlIdoc(e.target.value)}
                placeholder="https://idoc.radiomemory.com.br/..."
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-marca-500"
              />
            </div>

            {!arquivoSelecionado && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ou URL Externa da Imagem
                </label>
                <input
                  type="url"
                  value={imagemUrl}
                  onChange={(e) => setImagemUrl(e.target.value)}
                  placeholder="https://.../radiografia.jpg"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-marca-500"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={salvando}
              className="w-full flex items-center justify-center gap-2 bg-marca-600 hover:bg-marca-700 text-white py-2.5 rounded-lg text-sm font-medium transition disabled:opacity-50"
            >
              <Plus size={18} />
              {salvando ? 'Enviando arquivo...' : 'Adicionar ao Prontuário'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b bg-slate-50 flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-sm text-slate-800">
              Exames e Documentações Vinculadas ({exames.length})
            </span>

            <div className="flex items-center gap-2">
              {copiadoAviso && (
                <span className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md">
                  Nome copiado! Cole (Ctrl+V) na busca do iDoc
                </span>
              )}
              <button
                type="button"
                onClick={abrirPortalComNome}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-marca-600 hover:bg-marca-700 text-white rounded-lg text-xs font-semibold transition shadow-sm"
              >
                Buscar &quot;{pacienteNome.split(' ').at(0)}&quot; no iDoc <ExternalLink size={13} />
              </button>
            </div>
          </div>

          {exames.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-600">
              Nenhum exame ou link iDoc cadastrado para este paciente.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {exames.map((exame) => {
                const temArquivo = Boolean(exame.imagem_url);
                const arquivoPdf = ehPdf(exame.imagem_url);
                const semNada = !temArquivo && !exame.url_idoc;

                return (
                  <div
                    key={exame.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {/* Miniatura do exame */}
                      {temArquivo &&
                        (arquivoPdf ? (
                          <LinkPrivado
                            href={exame.imagem_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Abrir PDF"
                            className="shrink-0 w-20 h-14 rounded bg-slate-100 border border-slate-300 flex items-center justify-center text-slate-600 hover:bg-slate-200"
                          >
                            <FileText size={24} />
                          </LinkPrivado>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setExameAberto(exame)}
                            title="Abrir no Negatoscópio"
                            className="shrink-0 w-20 h-14 rounded bg-black overflow-hidden border border-slate-300 cursor-pointer"
                          >
                            { }
                            <ImgPrivada
                              src={exame.imagem_url ?? ''}
                              alt={exame.titulo}
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ))}

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 bg-marca-100 text-marca-800 text-xs font-bold rounded">
                            {exame.tipo}
                          </span>
                          {exame.dente_relacionado && (
                            <span className="px-2 py-0.5 bg-slate-800 text-white text-xs font-bold rounded">
                              Dente {exame.dente_relacionado}
                            </span>
                          )}
                          <span className="text-xs font-medium text-slate-600">
                            {exame.data_exame}
                          </span>
                        </div>
                        <div className="font-semibold text-slate-800 text-sm mt-1">
                          {exame.titulo}
                        </div>
                        {semNada && (
                          <div className="text-xs text-amber-700 mt-0.5">
                            Sem arquivo nem link anexado. Exclua e cadastre novamente com o arquivo.
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {temArquivo && !arquivoPdf && (
                        <button
                          type="button"
                          onClick={() => setExameAberto(exame)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-700 text-white rounded-lg text-xs font-semibold transition cursor-pointer"
                        >
                          <Eye size={14} />
                          Negatoscópio
                        </button>
                      )}

                      {temArquivo && arquivoPdf && (
                        <LinkPrivado
                          href={exame.imagem_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-700 text-white rounded-lg text-xs font-semibold transition"
                        >
                          <FileText size={14} />
                          Abrir PDF
                        </LinkPrivado>
                      )}

                      {exame.url_idoc && (
                        <button
                          type="button"
                          onClick={() => abrirIdoc(exame.url_idoc ?? URL_IDOC)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-marca-50 hover:bg-marca-100 text-marca-800 rounded-lg text-xs font-semibold transition cursor-pointer"
                        >
                          <ExternalLink size={14} />
                          Abrir iDoc
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => excluirExame(exame.id)}
                        title="Excluir exame"
                        className="p-1.5 text-slate-500 hover:text-red-600 rounded-lg cursor-pointer"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Negatoscópio em tela cheia (sempre visível, independente da rolagem) */}
      {exameAberto && exameAberto.imagem_url && (
        <NegatoscopioModal
          imagemUrl={exameAberto.imagem_url}
          titulo={`${exameAberto.titulo} — ${pacienteNome}`}
          onFechar={() => setExameAberto(null)}
        />
      )}
    </div>
  );
}
