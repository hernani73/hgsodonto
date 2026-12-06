'use client';

import { useState } from 'react';
import { IconeProcedimento } from '@/components/prontuario/IconeProcedimento';
import { siglaProcedimento, tipoDaEspecialidade } from '@/lib/iconesProcedimento';
import { CATEGORIA_MAIS_USADOS, comMaisUsados, type CategoriaProcedimentos } from '@/lib/procedimentos';

interface SeletorVisualProcedimentosProps {
  catalogo: CategoriaProcedimentos[];
  procedimentoSelecionado: string;
  onSelecionar: (nome: string) => void;
}

const ABREVIACAO_ESPECIALIDADE: Record<string, string> = {
  [CATEGORIA_MAIS_USADOS]: 'Mais usados',
  'Diagnóstico & Prevenção': 'Diagnóstico',
  'Radiologia & Documentação': 'Radiologia',
  'Dentística (Restaurações & Estética)': 'Dentística',
  'Endodontia (Tratamento de Canal)': 'Endodontia',
  'Periodontia (Gengiva & Suporte)': 'Periodontia',
  'Cirurgia Oral Menor': 'Cirurgia',
  'Prótese Dentária & Reabilitação': 'Prótese',
  Implantodontia: 'Implante',
  'Ortodontia & Ortopedia': 'Ortodontia',
  Odontopediatria: 'Pediatria',
  'Harmonização Orofacial (HOF) & DTM': 'HOF & DTM',
  'Harmonização Orofacial (HOF)': 'HOF',
  'DTM, Dor Orofacial & Sono': 'DTM',
  'Laserterapia (Fotobiomodulação & Cirurgia a Laser)': 'Laser',
};

function abreviarEspecialidade(nome: string): string {
  return ABREVIACAO_ESPECIALIDADE[nome] ?? nome.split(/[(&,]/)[0].trim();
}

/**
 * Barra de categorias (como a do EasyDental): um ícone por categoria
 * (Dentística, Endodontia, Cirurgia...). Ao escolher a categoria, os
 * procedimentos dela aparecem abaixo em texto. O filtro/select de texto
 * continua disponível para busca.
 */
export function SeletorVisualProcedimentos({
  catalogo,
  procedimentoSelecionado,
  onSelecionar,
}: SeletorVisualProcedimentosProps) {
  // Categoria escolhida à mão; enquanto não escolher nenhuma, segue a categoria do
  // procedimento selecionado no momento (sincroniza com o <select> de texto).
  const [abaEscolhida, setAbaEscolhida] = useState<string | null>(null);
  // "Mais usados" é uma categoria extra na frente; o procedimento selecionado abre a
  // categoria "Mais usados" se estiver nela, senão a sua categoria de origem.
  const comAtalhos = comMaisUsados(catalogo);
  const grupoAtivo =
    (abaEscolhida && comAtalhos.find((g) => g.especialidade === abaEscolhida)) ||
    comAtalhos.find((g) => g.itens.includes(procedimentoSelecionado)) ||
    comAtalhos.at(0);

  if (comAtalhos.length === 0 || !grupoAtivo) return null;

  return (
    <div className="space-y-1.5 baixa:space-y-1">
      <div className="flex gap-1 overflow-x-auto overflow-y-hidden py-1 baixa:py-0.5 -mx-0.5 px-1 border-b border-slate-200">
        {comAtalhos.map((grupo) => {
          const ativa = grupo.especialidade === grupoAtivo.especialidade;
          return (
            <button
              key={grupo.especialidade}
              type="button"
              onClick={() => setAbaEscolhida(grupo.especialidade)}
              title={grupo.especialidade}
              aria-pressed={ativa}
              className={`shrink-0 w-16 baixa:w-[58px] flex flex-col items-center gap-0.5 baixa:gap-0 px-1 py-1 baixa:py-0.5 rounded-lg text-[12px] baixa:text-[11px] [&_svg]:w-9 [&_svg]:h-9 baixa:[&_svg]:w-6 baixa:[&_svg]:h-6 font-semibold leading-tight transition ${
                ativa
                  ? 'bg-marca-100 text-marca-800 ring-2 ring-marca-500'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <IconeProcedimento tipo={tipoDaEspecialidade(grupo.especialidade)} tamanho={36} />
              <span className="truncate max-w-full">{abreviarEspecialidade(grupo.especialidade)}</span>
            </button>
          );
        })}
      </div>

      {/* Um ícone com sigla por procedimento, numa linha só; o nome aparece ao passar o mouse. */}
      <div className="flex gap-1 overflow-x-auto overflow-y-hidden p-1 bg-slate-50 rounded border border-slate-200">
        {grupoAtivo.itens.map((item) => {
          const selecionado = item === procedimentoSelecionado;
          return (
            <button
              key={item}
              type="button"
              onClick={() => onSelecionar(item)}
              title={item}
              aria-label={item}
              aria-pressed={selecionado}
              className={`shrink-0 w-10 baixa:w-9 flex flex-col items-center py-0.5 baixa:py-0 rounded-lg border transition ${
                selecionado
                  ? 'border-marca-600 ring-1 ring-marca-400 bg-marca-100'
                  : 'border-slate-200 bg-white hover:border-marca-300'
              }`}
            >
              <IconeProcedimento nome={item} tamanho={24} className="baixa:w-[18px] baixa:h-[18px]" />
              <span className="text-[10px] baixa:text-[9px] font-semibold leading-tight text-slate-700 whitespace-nowrap">
                {siglaProcedimento(item)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
