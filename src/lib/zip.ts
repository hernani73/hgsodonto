import { createCipheriv, createHmac, pbkdf2Sync, randomBytes, randomInt } from 'node:crypto';
import { deflateRawSync } from 'node:zlib';

// Escritor mínimo de ZIP, entrada por entrada, para enviar o backup em fluxo
// sem montar o arquivo inteiro na memória. Não usa ZIP64: até 4 GB e 65535 arquivos.
// Todas as entradas são criptografadas com AES-256 no formato WinZip AE-2
// (abre no 7-Zip e no WinRAR; o descompactador do Windows Explorer não abre).
// Os NOMES dos arquivos dentro do ZIP não são criptografados pelo formato.
export const LIMITE_BYTES_ZIP = 0xffffffff;
export const LIMITE_ENTRADAS_ZIP = 0xffff;

// Sem caracteres que se confundem (0/O, 1/l/I). 24 posições ≈ 139 bits.
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';

export function gerarSenha(): string {
  const letras = Array.from({ length: 24 }, () => ALFABETO[randomInt(ALFABETO.length)]).join('');
  return letras.match(/.{6}/g)!.join('-');
}

// AES-256 em modo contador, com o contador little-endian começando em 1 (exigência
// do formato; o 'aes-256-ctr' do Node conta em big-endian).
function cifrar(chave: Buffer, dados: Uint8Array): Buffer {
  const contadores = Buffer.alloc(Math.ceil(dados.length / 16) * 16);
  for (let bloco = 0; bloco * 16 < contadores.length; bloco++) {
    contadores.writeUInt32LE(bloco + 1, bloco * 16);
  }
  const ecb = createCipheriv('aes-256-ecb', chave, null).setAutoPadding(false);
  const fluxo = ecb.update(contadores);
  const saida = Buffer.alloc(dados.length);
  for (let i = 0; i < dados.length; i++) saida[i] = dados[i] ^ fluxo[i];
  return saida;
}

function proteger(senha: string, dados: Uint8Array): Buffer {
  const sal = randomBytes(16);
  const chaves = pbkdf2Sync(senha, sal, 1000, 66, 'sha1');
  const cifrado = cifrar(chaves.subarray(0, 32), dados);
  const selo = createHmac('sha1', chaves.subarray(32, 64)).update(cifrado).digest().subarray(0, 10);
  return Buffer.concat([sal, chaves.subarray(64), cifrado, selo]);
}

export class EscritorZip {
  private central: Buffer[] = [];
  private posicao = 0;

  constructor(private senha: string) {}

  // Devolve os bytes da entrada, para serem enviados na ordem.
  entrada(nome: string, conteudo: Uint8Array, comprimir: boolean): Buffer {
    const nomeBytes = Buffer.from(nome, 'utf8');
    const dados = proteger(this.senha, comprimir ? deflateRawSync(conteudo) : conteudo);

    // Campo extra AES: versão AE-2, AES-256 e o método de compressão verdadeiro.
    const extra = Buffer.from([0x01, 0x99, 7, 0, 2, 0, 0x41, 0x45, 3, comprimir ? 8 : 0, 0]);

    const inicio = this.posicao;
    const total = 30 + nomeBytes.length + extra.length + dados.length;
    if (inicio + total > LIMITE_BYTES_ZIP || this.central.length >= LIMITE_ENTRADAS_ZIP) {
      throw new Error('backup grande demais para um único ZIP');
    }

    // Campos iguais no cabeçalho local e no índice central.
    const comum = Buffer.alloc(26);
    comum.writeUInt16LE(51, 0); // versão necessária
    comum.writeUInt16LE(0x0801, 2); // criptografado; nomes em UTF-8
    comum.writeUInt16LE(99, 4); // método AES
    comum.writeUInt32LE(0x00210000, 6); // data fixa: 01/01/1980
    // CRC fica zerado no AE-2: a integridade é conferida pelo selo HMAC.
    comum.writeUInt32LE(dados.length, 14);
    comum.writeUInt32LE(conteudo.length, 18);
    comum.writeUInt16LE(nomeBytes.length, 22);
    comum.writeUInt16LE(extra.length, 24);

    const local = Buffer.alloc(4);
    local.writeUInt32LE(0x04034b50, 0);

    const indice = Buffer.alloc(46);
    indice.writeUInt32LE(0x02014b50, 0);
    indice.writeUInt16LE(51, 4);
    comum.copy(indice, 6);
    indice.writeUInt32LE(inicio, 42);
    this.central.push(Buffer.concat([indice, nomeBytes, extra]));

    this.posicao += total;
    return Buffer.concat([local, comum, nomeBytes, extra, dados]);
  }

  fim(): Buffer {
    const indice = Buffer.concat(this.central);
    const rodape = Buffer.alloc(22);
    rodape.writeUInt32LE(0x06054b50, 0);
    rodape.writeUInt16LE(this.central.length, 8);
    rodape.writeUInt16LE(this.central.length, 10);
    rodape.writeUInt32LE(indice.length, 12);
    rodape.writeUInt32LE(this.posicao, 16);
    return Buffer.concat([indice, rodape]);
  }
}
