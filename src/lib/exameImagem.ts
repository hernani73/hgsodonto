import { supabase } from '@/lib/supabase';
import { clinicaAtualId } from '@/lib/clinica';
import { ehArquivoModelo3D } from '@/lib/modelo3d';

export type TipoExame = 'PANORAMICA' | 'PERIAPICAL' | 'TOMOGRAFIA' | 'DOCUMENTACAO';

/** Reduz a imagem a no máximo 3000 px (preserva o detalhe de panorâmicas) e converte para JPEG. */
export async function comprimirExameImagem(file: File): Promise<File> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.src = objectUrl;

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);

      const canvas = document.createElement('canvas');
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
          resolve(new File([blob], 'exame_clinico.jpg', { type: 'image/jpeg', lastModified: Date.now() }));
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

export interface NovoExameImagem {
  pacienteId: string;
  titulo: string;
  tipo: TipoExame;
  dente?: number | null;
  /** JPEG, PDF ou modelo 3D (STL/PLY/OBJ) já pronto (use comprimirExameImagem antes, se for imagem grande). */
  arquivo: File;
}

/** Envia o arquivo para o bucket "exames" e cadastra o exame no prontuário do paciente. */
export async function salvarExameImagem(n: NovoExameImagem): Promise<{ erro: string | null }> {
  const pdf = n.arquivo.type === 'application/pdf';
  // Modelos 3D de escaneamento oral (STL, PLY, OBJ) seguem como vieram.
  const modelo3d = ehArquivoModelo3D(n.arquivo.name);
  const extensao = modelo3d ? (n.arquivo.name.split('.').pop() ?? 'stl').toLowerCase() : pdf ? 'pdf' : 'jpg';
  const clinicaId = await clinicaAtualId();
  if (!clinicaId) return { erro: 'Clínica não encontrada. Recarregue a página.' };

  const caminho = `${clinicaId}/${n.pacienteId}/${Date.now()}_${Math.random().toString(36).substring(7)}.${extensao}`;

  const { error: erroEnvio } = await supabase.storage.from('exames').upload(caminho, n.arquivo, {
    contentType: modelo3d ? 'application/octet-stream' : pdf ? 'application/pdf' : 'image/jpeg',
    upsert: false,
  });
  if (erroEnvio) return { erro: 'Erro ao enviar arquivo para a nuvem: ' + erroEnvio.message };

  const { data } = supabase.storage.from('exames').getPublicUrl(caminho);

  const { error } = await supabase.from('exames_idoc').insert([
    {
      paciente_id: n.pacienteId,
      titulo: n.titulo,
      tipo: n.tipo,
      dente_relacionado: n.dente ?? null,
      url_idoc: null,
      imagem_url: data.publicUrl,
    },
  ]);
  if (error) {
    // Não deixa arquivo órfão no Storage se o cadastro falhar.
    await supabase.storage.from('exames').remove([caminho]);
    return { erro: 'Erro ao cadastrar exame: ' + error.message };
  }
  return { erro: null };
}
