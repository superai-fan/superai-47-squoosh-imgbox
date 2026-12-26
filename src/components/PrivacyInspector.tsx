import React from 'react';
import { CheckCircle2, MapPin, ShieldAlert, ShieldCheck } from 'lucide-react';
import { ImageTaskItem } from '../types';
import { formatBytes } from '../utils/formatters';

interface PrivacyInspectorProps {
  item: ImageTaskItem;
  stripExif: boolean;
}

export const PrivacyInspector: React.FC<PrivacyInspectorProps> = ({ item, stripExif }) => {
  const { exifReport } = item;
  const tagCount = exifReport.tags.length;
  const isCleanOutput = stripExif && (item.outputExifRemaining ?? 0) === 0;

  return (
    <section className="rounded-xl border border-[#E5E7EB] bg-white overflow-hidden">
      <div className="px-4 py-3 bg-[#F9FAFB] border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {tagCount > 0 && !isCleanOutput ? (
            <ShieldAlert className="w-4 h-4 text-[#0F172A]" />
          ) : (
            <ShieldCheck className="w-4 h-4 text-[#16A34A]" />
          )}
          <h3 className="text-xs font-semibold text-[#0F172A]">
            拍摄隐私体检（EXIF / GPS 元数据）
          </h3>
          {exifReport.rawSegmentBytes > 0 && (
            <span className="text-[11px] font-mono text-[#94A3B8]">
              原始头信息 {formatBytes(exifReport.rawSegmentBytes)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {exifReport.hasGps && (
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-full border ${
                isCleanOutput
                  ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#16A34A]'
                  : 'bg-[#FEF2F2] border-[#FECACA] text-[#DC2626]'
              }`}
            >
              <MapPin className="w-3 h-3" />
              {isCleanOutput ? 'GPS 定位已清除' : '含 GPS 定位信息'}
            </span>
          )}

          {tagCount > 0 ? (
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-medium rounded-full border ${
                isCleanOutput
                  ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#16A34A]'
                  : 'bg-white border-[#E5E7EB] text-[#475569]'
              }`}
            >
              {isCleanOutput ? (
                <>
                  <CheckCircle2 className="w-3 h-3" />
                  已彻底抹除 {tagCount} 项隐私标签
                </>
              ) : (
                `检出 ${tagCount} 项元数据（当前保留）`
              )}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-medium rounded-full bg-[#F0FDF4] border border-[#BBF7D0] text-[#16A34A]">
              <CheckCircle2 className="w-3 h-3" />
              未检出敏感拍摄隐私 · 成品安全
            </span>
          )}
        </div>
      </div>

      {tagCount > 0 ? (
        <div className="divide-y divide-[#E5E7EB]">
          {exifReport.tags.map((tag) => (
            <div
              key={tag.key}
              className="px-4 py-2.5 flex items-center justify-between gap-4 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-medium text-[#0F172A] shrink-0">{tag.label}</span>
                {tag.risk === 'high' && (
                  <span className="px-1.5 py-0.5 text-[10px] rounded bg-[#F9FAFB] border border-[#E5E7EB] text-[#475569]">
                    高敏感
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`font-mono text-[11px] truncate max-w-[200px] sm:max-w-[280px] ${
                    isCleanOutput ? 'line-through text-[#94A3B8]' : 'text-[#475569]'
                  }`}
                  title={tag.value}
                >
                  {tag.value}
                </span>
                <span
                  className={`shrink-0 text-[11px] font-medium ${
                    isCleanOutput ? 'text-[#16A34A]' : 'text-[#475569]'
                  }`}
                >
                  {isCleanOutput ? '已抹除' : '仍保留'}
                </span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="px-4 py-3 text-xs text-[#475569]">
          该图片未包含可读的相机型号、GPS 经纬度或机身序列号等 EXIF 隐私头信息；
          {stripExif
            ? '输出成品已通过纯净重编码，确保无隐性元数据残留。'
            : '当前已关闭隐私抹除开关。'}
        </div>
      )}
    </section>
  );
};
