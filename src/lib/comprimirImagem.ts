/**
 * Reduz a foto para no máximo `ladoMaximo` px (mantendo a proporção) e
 * converte para JPEG. Usado antes de enviar fotos de pacientes ao Storage.
 */
export async function comprimirImagem(
  arquivo: File,
  ladoMaximo = 800,
  qualidade = 0.8
): Promise<File> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(arquivo);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let largura = img.width;
      let altura = img.height;

      if (largura > altura) {
        if (largura > ladoMaximo) {
          altura = Math.round(altura * (ladoMaximo / largura));
          largura = ladoMaximo;
        }
      } else if (altura > ladoMaximo) {
        largura = Math.round(largura * (ladoMaximo / altura));
        altura = ladoMaximo;
      }

      const canvas = document.createElement('canvas');
      canvas.width = largura;
      canvas.height = altura;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Não foi possível iniciar o canvas.'));
        return;
      }
      ctx.drawImage(img, 0, 0, largura, altura);

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Erro ao comprimir a imagem.'));
            return;
          }
          const nomeNovo = arquivo.name.replace(/\.[^/.]+$/, '') + '.jpg';
          resolve(new File([blob], nomeNovo, { type: 'image/jpeg', lastModified: Date.now() }));
        },
        'image/jpeg',
        qualidade
      );
    };

    img.onerror = (erro) => {
      URL.revokeObjectURL(objectUrl);
      reject(erro);
    };

    img.src = objectUrl;
  });
}
