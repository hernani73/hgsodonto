// --- FUNÇÕES DE CPF ---
export function limparCPF(cpf: string): string {
  return cpf.replace(/\D/g, '');
}

export function formatarCPF(valor: string): string {
  const numeros = limparCPF(valor).slice(0, 11);
  return numeros
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
}

export function validarCPF(cpf: string): boolean {
  const numeros = limparCPF(cpf);

  if (numeros.length !== 11) return false;
  if (/^(\d)\1+$/.test(numeros)) return false;

  let soma = 0;
  for (let i = 0; i < 9; i++) {
    soma += parseInt(numeros.charAt(i)) * (10 - i);
  }
  let resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== parseInt(numeros.charAt(9))) return false;

  soma = 0;
  for (let i = 0; i < 10; i++) {
    soma += parseInt(numeros.charAt(i)) * (11 - i);
  }
  resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== parseInt(numeros.charAt(10))) return false;

  return true;
}

// --- FUNÇÕES DE TELEFONE ---
export function limparTelefone(telefone: string): string {
  return telefone.replace(/\D/g, '');
}

export function formatarTelefone(valor: string): string {
  const numeros = limparTelefone(valor).slice(0, 11);

  if (numeros.length <= 2) {
    return numeros.replace(/^(\d{0,2})/, '($1');
  }
  if (numeros.length <= 6) {
    return numeros.replace(/^(\d{2})(\d{0,4})/, '($1) $2');
  }
  if (numeros.length <= 10) {
    // Telefone fixo: (15) 3232-4455
    return numeros.replace(/^(\d{2})(\d{4})(\d{0,4})/, '($1) $2-$3');
  }
  // Celular com 9 dígitos: (15) 99999-9999
  return numeros.replace(/^(\d{2})(\d{5})(\d{0,4})/, '($1) $2-$3');
}

export function validarTelefone(telefone: string): boolean {
  const numeros = limparTelefone(telefone);
  // Aceita 10 dígitos (fixo com DDD) ou 11 dígitos (celular com DDD)
  if (numeros.length !== 10 && numeros.length !== 11) return false;
  // Bloqueia sequências repetidas como (11) 11111-1111
  if (/^(\d)\1+$/.test(numeros)) return false;
  return true;
}
