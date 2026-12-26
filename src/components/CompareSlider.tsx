import React, { useRef, useState } from 'react';
import { ChevronsLeftRight, Download, Loader2, ZoomIn, ZoomOut } from 'lucide-react';
import { ImageTaskItem } from '../types';
import { calcSavedPercent, formatBytes, formatPercent, getFormatLabel } from '../utils/formatters';

interface CompareSliderProps {
  item: ImageTaskItem;
  onDownloadSingle: (item: ImageTaskItem) => void;
}

export const CompareSlider: React.FC<CompareSliderProps> = ({ item, onDownloadSingle }) => {
  const [position, setPosition] = useState(50);
  const [zoomed, setZoomed] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const updateFromClientX = (clientX: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.max(2, Math.min(98, Math.round(pct * 10) / 10)));
  };

  const savedPct =
    item.compressedBytes !== undefined
      ? calcSavedPercent(item.originalBytes, item.compressedBytes)
      : 0;

  return (
    <div className="flex flex-col gap-3">
      {/* Metrics Summary Strip */}
      <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-[#0F172A] truncate max-w-[260px] sm:max-w-[360px]">
              {item.fileName}
            </h2>
            <span className="px-2 py-0.5 text-[11px] font-medium rounded border border-[#E5E7EB] bg-white text-[#475569]">
              {getFormatLabel(item.originalFormat)}
              {item.outputFormat ? ` → ${getFormatLabel(item.outputFormat)}` : ''}
            </span>
          </div>
          <div className="text-xs text-[#475569] mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono">
            <span>
              原图 {item.originalWidth}×{item.originalHeight} ({formatBytes(item.originalBytes)})
            </span>
            {item.status === 'done' && item.compressedBytes !== undefined && (
              <>
                <span className="text-[#94A3B8]">→</span>
                <span className="font-semibold text-[#0F172A]">
                  成品 {item.outputWidth}×{item.outputHeight} ({formatBytes(item.compressedBytes)})
                </span>
                <span
                  className={`font-semibold ${
                    savedPct >= 0 ? 'text-[#16A34A]' : 'text-[#475569]'
                  }`}
                >
                  {savedPct >= 0 ? `节省 ${savedPct.toFixed(1)}%` : formatPercent(savedPct)}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#E5E7EB] bg-white text-[#475569] hover:text-[#0F172A] transition-colors"
          >
            {zoomed ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
            {zoomed ? '适应窗口' : '放大查看'}
          </button>

          <button
            type="button"
            disabled={item.status !== 'done' || !item.compressedBlob}
            onClick={() => onDownloadSingle(item)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#0F172A] text-white hover:bg-[#1E293B] disabled:opacity-40 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            下载此图
          </button>
        </div>
      </div>

      {/* Interactive Split-Curtain Canvas */}
      <div className="relative rounded-xl border border-[#E5E7EB] checkerboard-bg overflow-hidden">
        <div
          ref={stageRef}
          onPointerDown={(e) => {
            draggingRef.current = true;
            e.currentTarget.setPointerCapture?.(e.pointerId);
            updateFromClientX(e.clientX);
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current) return;
            updateFromClientX(e.clientX);
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          onPointerCancel={() => {
            draggingRef.current = false;
          }}
          className={`relative w-full select-none touch-none cursor-ew-resize overflow-hidden flex items-center justify-center ${
            zoomed ? 'h-[520px]' : 'h-[360px] md:h-[420px]'
          }`}
        >
          {/* Compressed Image (Full Right Layer) */}
          {item.compressedUrl ? (
            <img
              src={item.compressedUrl}
              alt="压缩后效果预览"
              draggable={false}
              className={`w-full h-full pointer-events-none ${
                zoomed ? 'object-cover scale-125' : 'object-contain'
              }`}
            />
          ) : (
            <img
              src={item.originalUrl}
              alt="原图预览"
              draggable={false}
              className={`w-full h-full pointer-events-none opacity-60 ${
                zoomed ? 'object-cover scale-125' : 'object-contain'
              }`}
            />
          )}

          {/* Original Image (Clipped Left Layer) */}
          <div
            className="absolute inset-0 pointer-events-none overflow-hidden"
            style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
          >
            <img
              src={item.originalUrl}
              alt="原图对比图层"
              draggable={false}
              className={`w-full h-full ${
                zoomed ? 'object-cover scale-125' : 'object-contain'
              }`}
            />
          </div>

          {/* Curtain Divider & Handle */}
          <div
            className="absolute top-0 bottom-0 w-px bg-[#0F172A] shadow-[0_0_0_1px_rgba(255,255,255,0.85)] pointer-events-none"
            style={{ left: `${position}%` }}
          >
            <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-[#0F172A] text-white border-2 border-white shadow-md flex items-center justify-center">
              <ChevronsLeftRight className="w-4 h-4" />
            </div>
          </div>

          {/* Left Badge: Original */}
          <div className="absolute top-3 left-3 pointer-events-none px-2.5 py-1 rounded-md bg-white/95 border border-[#E5E7EB] shadow-sm text-[11px] font-medium text-[#0F172A] flex items-center gap-1.5">
            <span>原图</span>
            <span className="font-mono text-[#475569]">{formatBytes(item.originalBytes)}</span>
          </div>

          {/* Right Badge: Compressed */}
          <div className="absolute top-3 right-3 pointer-events-none px-2.5 py-1 rounded-md bg-white/95 border border-[#E5E7EB] shadow-sm text-[11px] font-medium text-[#0F172A] flex items-center gap-1.5">
            <span>压缩成品</span>
            {item.status === 'processing' ? (
              <span className="inline-flex items-center gap-1 text-[#475569]">
                <Loader2 className="w-3 h-3 animate-spin" />
                处理中
              </span>
            ) : item.compressedBytes !== undefined ? (
              <>
                <span className="font-mono text-[#0F172A]">
                  {formatBytes(item.compressedBytes)}
                </span>
                <span
                  className={`font-mono font-semibold ${
                    savedPct >= 0 ? 'text-[#16A34A]' : 'text-[#475569]'
                  }`}
                >
                  {formatPercent(savedPct)}
                </span>
              </>
            ) : null}
          </div>

          {/* Processing Overlay */}
          {item.status === 'processing' && (
            <div className="absolute inset-0 bg-white/60 flex items-center justify-center">
              <div className="px-4 py-2 rounded-lg bg-white border border-[#E5E7EB] shadow-sm flex items-center gap-2 text-xs font-medium text-[#0F172A]">
                <Loader2 className="w-4 h-4 animate-spin" />
                正在执行压缩与隐私净化...
              </div>
            </div>
          )}
        </div>

        {/* Accessible Fine Slider Bar */}
        <div className="px-4 py-2 bg-[#F9FAFB] border-t border-[#E5E7EB] flex items-center gap-3">
          <span className="text-[11px] text-[#475569] shrink-0">原图</span>
          <input
            type="range"
            min={2}
            max={98}
            value={Math.round(position)}
            aria-label="拖动对比原图与压缩成品"
            onChange={(e) => setPosition(Number(e.target.value))}
            className="ink-slider flex-1"
          />
          <span className="text-[11px] text-[#475569] shrink-0">压缩成品</span>
        </div>
      </div>
    </div>
  );
};
