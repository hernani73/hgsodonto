'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Contrast,
  Maximize2,
  RefreshCcw,
  ExternalLink,
} from 'lucide-react';
import { ImgPrivada, LinkPrivado } from '@/components/ArquivoPrivado';

interface NegatoscopioModalProps {
  imagemUrl: string;
  titulo?: string;
  onFechar: () => void;
}

const ZOOM_MIN = 0.2;
const ZOOM_MAX = 8;

export function NegatoscopioModal({ imagemUrl, titulo, onFechar }: NegatoscopioModalProps) {
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [rotacao, setRotacao] = useState(0);
  const [brilho, setBrilho] = useState(100);
  const [contraste, setContraste] = useState(100);
  const [invertido, setInvertido] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(false);

  const arrastando = useRef(false);
  const [emArrasto, setEmArrasto] = useState(false); // só para o cursor/transição
  const ultimo = useRef({ x: 0, y: 0 });

  const resetar = useCallback(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setRotacao(0);
    setBrilho(100);
    setContraste(100);
    setInvertido(false);
  }, []);

  const alterarZoom = useCallback((delta: number) => {
    setZoom((z) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Number((z + delta).toFixed(2)))));
  }, []);

  // Fecha com ESC, atalhos + / - e trava a rolagem da página ao fundo
  useEffect(() => {
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function aoTeclar(e: KeyboardEvent) {
      if (e.key === 'Escape') onFechar();
      if (e.key === '+' || e.key === '=') alterarZoom(0.25);
      if (e.key === '-') alterarZoom(-0.25);
      if (e.key === '0') resetar();
    }
    window.addEventListener('keydown', aoTeclar);

    return () => {
      document.body.style.overflow = overflowAnterior;
      window.removeEventListener('keydown', aoTeclar);
    };
  }, [onFechar, alterarZoom, resetar]);

  if (typeof document === 'undefined') return null;

  const btn =
    'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold transition';

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-black flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label="Negatoscópio"
    >
      {/* Barra superior */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900 border-b border-slate-700 px-3 py-2 shrink-0">
        <div className="min-w-0">
          <div className="text-sm font-bold text-white truncate">
            Negatoscópio{titulo ? ` — ${titulo}` : ''}
          </div>
          <div className="text-[13px] text-slate-300">
            Arraste para mover • Role o mouse para zoom • ESC para fechar
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" className={btn} onClick={() => alterarZoom(-0.25)} title="Diminuir zoom (-)">
            <ZoomOut size={18} />
          </button>
          <span className="text-xs font-bold text-white w-12 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button type="button" className={btn} onClick={() => alterarZoom(0.25)} title="Aumentar zoom (+)">
            <ZoomIn size={18} />
          </button>
          <button
            type="button"
            className={btn}
            onClick={() => setRotacao((r) => (r + 90) % 360)}
            title="Girar 90°"
          >
            <RotateCw size={18} /> Girar
          </button>
          <button
            type="button"
            className={`${btn} ${invertido ? '!bg-marca-600 hover:!bg-marca-500' : ''}`}
            onClick={() => setInvertido((v) => !v)}
            title="Inverter tons (negativo)"
          >
            <Contrast size={18} /> Inverter
          </button>
          <button type="button" className={btn} onClick={resetar} title="Restaurar visualização (0)">
            <RefreshCcw size={18} /> Restaurar
          </button>
          <LinkPrivado
            href={imagemUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={btn}
            title="Abrir imagem original em nova aba"
          >
            <Maximize2 size={18} /> Original
          </LinkPrivado>
          <button
            type="button"
            onClick={onFechar}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition"
            title="Fechar (ESC)"
          >
            <X size={18} /> Fechar
          </button>
        </div>
      </div>

      {/* Ajustes de brilho e contraste */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 bg-slate-800 px-3 py-1.5 shrink-0 text-xs font-semibold text-slate-100">
        <label className="flex items-center gap-2">
          Brilho
          <input
            type="range"
            min={30}
            max={250}
            value={brilho}
            onChange={(e) => setBrilho(Number(e.target.value))}
            className="w-32 accent-marca-500"
          />
          <span className="w-10 text-right">{brilho}%</span>
        </label>
        <label className="flex items-center gap-2">
          Contraste
          <input
            type="range"
            min={30}
            max={300}
            value={contraste}
            onChange={(e) => setContraste(Number(e.target.value))}
            className="w-32 accent-marca-500"
          />
          <span className="w-10 text-right">{contraste}%</span>
        </label>
      </div>

      {/* Área da imagem */}
      <div
        className="relative flex-1 overflow-hidden flex items-center justify-center select-none touch-none"
        style={{ cursor: emArrasto ? 'grabbing' : 'grab' }}
        onWheel={(e) => alterarZoom(e.deltaY < 0 ? 0.15 : -0.15)}
        onPointerDown={(e) => {
          arrastando.current = true;
          setEmArrasto(true);
          ultimo.current = { x: e.clientX, y: e.clientY };
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!arrastando.current) return;
          const dx = e.clientX - ultimo.current.x;
          const dy = e.clientY - ultimo.current.y;
          ultimo.current = { x: e.clientX, y: e.clientY };
          setOffset((o) => ({ x: o.x + dx, y: o.y + dy }));
        }}
        onPointerUp={() => {
          arrastando.current = false;
          setEmArrasto(false);
        }}
        onPointerCancel={() => {
          arrastando.current = false;
          setEmArrasto(false);
        }}
        onDoubleClick={resetar}
      >
        {carregando && !erro && (
          <div className="absolute text-sm font-semibold text-slate-200">Carregando imagem...</div>
        )}

        {erro ? (
          <div className="max-w-md text-center space-y-3 px-4">
            <p className="text-sm font-bold text-white">Não foi possível carregar a imagem.</p>
            <p className="text-xs text-slate-300">
              O arquivo pode ter sido removido, estar em formato que o navegador não exibe
              (por exemplo ZIP ou DICOM) ou o bucket do Supabase pode estar privado.
            </p>
            <LinkPrivado
              href={imagemUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-marca-600 hover:bg-marca-500 text-white text-xs font-bold"
            >
              <ExternalLink size={16} /> Testar o link da imagem
            </LinkPrivado>
          </div>
        ) : (
           
          <ImgPrivada
            src={imagemUrl}
            alt={titulo || 'Exame'}
            draggable={false}
            onLoad={() => setCarregando(false)}
            onError={() => {
              setCarregando(false);
              setErro(true);
            }}
            className="max-w-full max-h-full object-contain"
            style={{
              transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom}) rotate(${rotacao}deg)`,
              transition: emArrasto ? 'none' : 'transform 0.08s ease-out',
              filter: `brightness(${brilho}%) contrast(${contraste}%) invert(${invertido ? 1 : 0})`,
              opacity: carregando ? 0 : 1,
            }}
          />
        )}
      </div>
    </div>,
    document.body
  );
}
