import React, { useRef, useState } from 'react';
import { ImagePlus, ShieldCheck, SlidersHorizontal, Sparkles, Zap } from 'lucide-react';

interface EmptyStageProps {
  isGeneratingSample: boolean;
  onFilesSelected: (files: FileList | File[]) => void;
  onLoadSample: () => void;
}

export const EmptyStage: React.FC<EmptyStageProps> = ({
  isGeneratingSample,
  onFilesSelected,
  onLoadSample,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 md:p-10 bg-white">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onFilesSelected(e.target.files);
            e.target.value = '';
          }
        }}
      />

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            onFilesSelected(e.dataTransfer.files);
          }
        }}
        className={`w-full max-w-xl rounded-2xl border border-dashed p-8 md:p-10 text-center transition-colors ${
          dragging ? 'border-[#0F172A] bg-[#F9FAFB]' : 'border-[#E5E7EB] bg-white'
        }`}
      >
        <div className="w-12 h-12 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] flex items-center justify-center mx-auto mb-4">
          <ImagePlus className="w-6 h-6 text-[#0F172A]" />
        </div>

        <h2 className="text-lg font-semibold text-[#0F172A] tracking-tight">
          拖入本地图片，立即开始极速瘦身与隐私净化
        </h2>
        <p className="text-sm text-[#475569] mt-2 leading-relaxed">
          支持单张或多张图片批量导入，全程在您的设备本地离线完成压缩、格式互转与
          EXIF / GPS 拍摄信息彻底抹除，绝不泄露原图隐私。
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-[#0F172A] text-white hover:bg-[#1E293B] transition-colors"
          >
            <ImagePlus className="w-4 h-4" />
            选择本地图片
          </button>

          <button
            type="button"
            onClick={onLoadSample}
            disabled={isGeneratingSample}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg border border-[#E5E7EB] bg-white text-[#0F172A] hover:bg-[#F9FAFB] hover:border-[#0F172A]/40 disabled:opacity-50 transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            {isGeneratingSample ? '正在生成示例测试图...' : '载入示例测试图'}
          </button>
        </div>

        <p className="text-xs text-[#94A3B8] mt-4">
          支持 WebP、JPEG、PNG 格式互转 · 批量压缩后支持一键打包导出
        </p>
      </div>

      {/* Three concise highlights */}
      <div className="w-full max-w-xl grid grid-cols-1 sm:grid-cols-3 gap-3 mt-6">
        <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3.5">
          <Zap className="w-4 h-4 text-[#0F172A] mb-1.5" />
          <div className="text-xs font-semibold text-[#0F172A]">极限体积压缩</div>
          <p className="text-[11px] text-[#475569] mt-0.5 leading-relaxed">
            智能画质调节、等比尺寸缩放与色彩深度量化协同瘦身
          </p>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3.5">
          <SlidersHorizontal className="w-4 h-4 text-[#0F172A] mb-1.5" />
          <div className="text-xs font-semibold text-[#0F172A]">卷帘细节对比</div>
          <p className="text-[11px] text-[#475569] mt-0.5 leading-relaxed">
            左右拖动分割线，直观对比压缩前后边缘细节与体积节省
          </p>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3.5">
          <ShieldCheck className="w-4 h-4 text-[#16A34A] mb-1.5" />
          <div className="text-xs font-semibold text-[#0F172A]">拍摄隐私抹除</div>
          <p className="text-[11px] text-[#475569] mt-0.5 leading-relaxed">
            自动识别 GPS 经纬度、相机型号、序列号并一键彻底剥离
          </p>
        </div>
      </div>
    </div>
  );
};
