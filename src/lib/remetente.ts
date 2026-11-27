// Limpa o remetente vindo das variáveis de ambiente da Vercel antes de mandar ao
// Resend. Valores colados costumam trazer sobras invisíveis (espaço ou quebra de
// linha no fim, aspas em volta, espaço "não separável", aspas tipográficas), e o
// Resend recusa com "Invalid `from` field".

const EMAIL = /[^\s<>"',;]+@[^\s<>"',;]+\.[^\s<>"',;]+/;

/**
 * Devolve "Nome <email@dominio>" (ou só "email@dominio") a partir de um valor
 * possivelmente sujo. Sem e-mail reconhecível, devolve `padrao`.
 */
export function normalizarRemetente(valor: string | undefined | null, padrao: string): string {
  if (!valor) return padrao;
  const limpo = valor
    .replace(/[\u200B-\u200D\uFEFF]/g, '') // caracteres de largura zero
    .replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g, ' ') // espaços especiais
    .replace(/[\u201C\u201D\u2018\u2019\u00AB\u00BB]/g, '"') // aspas tipográficas
    .replace(/[\u2039\uFF1C]/g, '<')
    .replace(/[\u203A\uFF1E]/g, '>')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^["'\s]+|["'\s]+$/g, '');

  const email = limpo.match(EMAIL)?.[0];
  if (!email) return padrao;

  const antes = limpo.slice(0, limpo.indexOf(email)).replace(/[<>"']/g, '').trim();
  const nome = antes.replace(/[,;:]/g, ' ').replace(/\s+/g, ' ').trim();
  return nome ? `${nome} <${email}>` : email;
}
