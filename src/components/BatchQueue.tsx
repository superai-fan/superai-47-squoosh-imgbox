import React from 'react';
import {
  Archive,
  CheckCircle2,
  Download,
  Loader2,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { ImageTaskItem } from '../types';
import { calcSavedPercent, formatBytes, formatPercent } from '../utils/formatters';

interface BatchQueueProps {
  items: ImageTaskItem[];
  selectedId: string | null;
  stripExif: boolean;
  isZipping: boolean;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onClearAll: () => void;
  onDownloadSingle: (item: ImageTaskItem) => void;
  onDownloadZip: () => void;
}

export const BatchQueue: React.FC<BatchQueueProps> = ({
  items,
  selectedId,
  stripExif,
  isZipping,
  onSelect,
  onRemove,
  onClearAll,
  onDownloadSingle,
  onDownloadZip,
}) => {
  const completedItems = items.filter((it) => it.status === 'done' && it.compressedBytes !== undefined);
  const totalOriginal = completedItems.reduce((sum, it) => sum + it.originalBytes, 0);
  const totalCompressed = completedItems.reduce((sum, it) => sum + (it.compressedBytes ?? 0), 0);
  const totalSavedBytes = Math.max(0, totalOriginal - totalCompressed);
  const totalSavedPct = calcSavedPercent(totalOriginal, totalCompressed);

  return (
    <aside className="w-full lg:w-[316px] shrink-0 bg-[#F9FAFB] border-t lg:border-t-0 lg:border-l border-[#E5E7EB] flex flex-col">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#E5E7EB] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-semibold text-[#0F172A]">批量处理队列</h2>
          <span className="px-1.5 py-0.5 text-[11px] font-mono rounded bg-white border border-[#E5E7EB] text-[#475569]">
            {items.length}
          </span>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex items-center gap-1 text-[11px] text-[#475569] hover:text-[#0F172A] transition-colors"
          >
            <Trash2 className="w-3 h-3" />
            清空列表
          </button>
        )}
      </div>

      {/* Queue List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {items.length === 0 ? (
          <div className="py-12 px-4 text-center">
            <p className="text-xs font-medium text-[#475569]">暂无待处理图片</p>
            <p className="text-[11px] text-[#94A3B8] mt-1">
              导入图片或点击“载入示例测试图”即可在此管理批量输出
            </p>
          </div>
        ) : (
          items.map((item) => {
            const active = item.id === selectedId;
            const savedPct =
              item.compressedBytes !== undefined
                ? calcSavedPercent(item.originalBytes, item.compressedBytes)
                : 0;

            return (
              <div
                key={item.id}
                onClick={() => onSelect(item.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(item.id);
                  }
                }}
                className={`rounded-xl border p-2.5 cursor-pointer transition-colors ${
                  active
                    ? 'bg-white border-[#0F172A] ring-1 ring-[#0F172A]'
                    : 'bg-white border-[#E5E7EB] hover:border-[#0F172A]/40'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <img
                    src={item.compressedUrl || item.originalUrl}
                    alt={item.fileName}
                    className="w-11 h-11 rounded-lg object-cover border border-[#E5E7EB] shrink-0 bg-[#F9FAFB]"
                  />

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-1">
                      <p className="text-xs font-medium text-[#0F172A] truncate">
                        {item.fileName}
                      </p>
                      <button
                        type="button"
                        aria-label={`移除 ${item.fileName}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemove(item.id);
                        }}
                        className="p-0.5 text-[#94A3B8] hover:text-[#0F172A] rounded"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="mt-1 flex items-center justify-between gap-2">
                      {item.status === 'processing' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#475569]">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          压缩中...
                        </span>
                      ) : item.status === 'error' ? (
                        <span className="text-[11px] text-[#DC2626] truncate">
                          {item.errorMessage || '处理失败'}
                        </span>
                      ) : (
                        <div className="flex items-center gap-1.5 text-[11px] font-mono">
                          <span className="text-[#94A3B8]">
                            {formatBytes(item.originalBytes)}
                          </span>
                          <span className="text-[#94A3B8]">→</span>
                          <span className="font-semibold text-[#0F172A]">
                            {formatBytes(item.compressedBytes ?? 0)}
                          </span>
                        </div>
                      )}

                      {item.status === 'done' && (
                        <span
                          className={`text-[11px] font-mono font-semibold ${
                            savedPct >= 0 ? 'text-[#16A34A]' : 'text-[#475569]'
                          }`}
                        >
                          {formatPercent(savedPct)}
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[10px] text-[#94A3B8]">
                        {item.status === 'done' && (
                          <span className="inline-flex items-center gap-0.5 text-[#16A34A]">
                            <CheckCircle2 className="w-3 h-3" />
                            已完成
                          </span>
                        )}
                        {stripExif && item.exifReport.tags.length > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-[#16A34A]">
                            <ShieldCheck className="w-3 h-3" />
                            已去隐私
                          </span>
                        )}
                      </div>

                      {item.status === 'done' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDownloadSingle(item);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded border border-[#E5E7EB] bg-[#F9FAFB] text-[#0F172A] hover:border-[#0F172A]"
                        >
                          <Download className="w-3 h-3" />
                          下载
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Bottom Sticky Summary & Zip Export */}
      <div className="p-4 bg-white border-t border-[#E5E7EB] space-y-3">
        <div className="space-y-1 text-xs">
          <div className="flex items-center justify-between text-[#475569]">
            <span>批量体积对比</span>
            <span className="font-mono text-[#0F172A]">
              {formatBytes(totalOriginal)} → {formatBytes(totalCompressed)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#475569]">累计节省空间</span>
            <span className="font-mono font-semibold text-[#16A34A]">
              {totalOriginal > 0
                ? `${formatBytes(totalSavedBytes)} (${totalSavedPct.toFixed(1)}%)`
                : '0 B'}
            </span>
          </div>
        </div>

        <button
          type="button"
          disabled={completedItems.length === 0 || isZipping}
          onClick={onDownloadZip}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium rounded-lg bg-[#0F172A] text-white hover:bg-[#1E293B] disabled:opacity-40 transition-colors"
        >
          {isZipping ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              正在打包压缩成品...
            </>
          ) : (
            <>
              <Archive className="w-4 h-4" />
              打包下载全部成品 (.zip)
            </>
          )}
        </button>
      </div>
    </aside>
  );
};
