import React, { useRef, useState } from 'react';
import {
  BookmarkPlus,
  ImagePlus,
  Layers,
  Maximize2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { CompressionOptions, CompressionPreset, OutputFormat } from '../types';

interface LeftControlsProps {
  options: CompressionOptions;
  presets: CompressionPreset[];
  activePresetId: string | null;
  isGeneratingSample: boolean;
  onOptionsChange: (next: CompressionOptions) => void;
  onSelectPreset: (preset: CompressionPreset) => void;
  onSavePreset: (name: string) => void;
  onDeletePreset: (id: string) => void;
  onFilesSelected: (files: FileList | File[]) => void;
  onLoadSample: () => void;
}

const FORMAT_OPTIONS: Array<{ value: OutputFormat; label: string; hint: string }> = [
  { value: 'webp', label: 'WebP', hint: '体积最小' },
  { value: 'jpeg', label: 'JPEG', hint: '通用兼容' },
  { value: 'png', label: 'PNG', hint: '支持透明' },
];

const EDGE_SHORTCUTS = [800, 1200, 1600, 1920];
const QUANTIZE_LEVELS = [32, 64, 128, 256];

export const LeftControls: React.FC<LeftControlsProps> = ({
  options,
  presets,
  activePresetId,
  isGeneratingSample,
  onOptionsChange,
  onSelectPreset,
  onSavePreset,
  onDeletePreset,
  onFilesSelected,
  onLoadSample,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isAddingPreset, setIsAddingPreset] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');

  const updateField = <K extends keyof CompressionOptions>(
    key: K,
    value: CompressionOptions[K]
  ) => {
    onOptionsChange({ ...options, [key]: value });
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesSelected(e.dataTransfer.files);
    }
  };

  const handleConfirmPreset = () => {
    const trimmed = newPresetName.trim();
    if (!trimmed) return;
    onSavePreset(trimmed);
    setNewPresetName('');
    setIsAddingPreset(false);
  };

  return (
    <aside className="w-full lg:w-[292px] shrink-0 bg-[#F9FAFB] border-b lg:border-b-0 lg:border-r border-[#E5E7EB] flex flex-col overflow-y-auto">
      <div className="p-4 space-y-5">
        {/* Upload & Sample Section */}
        <section>
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-xs font-semibold text-[#0F172A] tracking-wide">
              导入图片
            </h2>
            <span className="text-[11px] text-[#94A3B8]">支持批量拖入</span>
          </div>

          <input
            ref={fileInputRef}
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
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`cursor-pointer rounded-xl border border-dashed p-3.5 text-center transition-colors ${
              isDragging
                ? 'border-[#0F172A] bg-white'
                : 'border-[#E5E7EB] bg-white hover:border-[#0F172A]/50'
            }`}
          >
            <ImagePlus className="w-5 h-5 mx-auto mb-1.5 text-[#0F172A]" />
            <p className="text-xs font-medium text-[#0F172A]">
              点击选择或拖入本地图片
            </p>
            <p className="text-[11px] text-[#94A3B8] mt-0.5">
              JPG / PNG / WebP · 全程离线不上传
            </p>
          </div>

          <button
            type="button"
            onClick={onLoadSample}
            disabled={isGeneratingSample}
            className="mt-2 w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#E5E7EB] bg-white text-[#0F172A] hover:border-[#0F172A]/40 hover:bg-[#F9FAFB] disabled:opacity-50 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {isGeneratingSample ? '正在生成高清测试图...' : '载入示例测试图'}
          </button>
        </section>

        <hr className="border-[#E5E7EB]" />

        {/* Preset Profiles */}
        <section>
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-xs font-semibold text-[#0F172A] flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[#475569]" />
              快捷压缩方案
            </h2>
            <button
              type="button"
              onClick={() => setIsAddingPreset((v) => !v)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#475569] hover:text-[#0F172A]"
            >
              <BookmarkPlus className="w-3 h-3" />
              保存方案
            </button>
          </div>

          {isAddingPreset && (
            <div className="mb-2 flex items-center gap-1.5">
              <input
                type="text"
                value={newPresetName}
                onChange={(e) => setNewPresetName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleConfirmPreset();
                  if (e.key === 'Escape') setIsAddingPreset(false);
                }}
                placeholder="输入方案名称"
                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg border border-[#E5E7EB] bg-white text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0F172A]"
              />
              <button
                type="button"
                onClick={handleConfirmPreset}
                className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#0F172A] text-white shrink-0"
              >
                保存
              </button>
            </div>
          )}

          <div className="space-y-1.5">
            {presets.map((preset) => {
              const active = activePresetId === preset.id;
              return (
                <div
                  key={preset.id}
                  className={`group flex items-start justify-between gap-2 rounded-lg border px-2.5 py-2 transition-colors ${
                    active
                      ? 'bg-[#0F172A] border-[#0F172A] text-white'
                      : 'bg-white border-[#E5E7EB] text-[#0F172A] hover:border-[#0F172A]/40'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectPreset(preset)}
                    className="flex-1 text-left min-w-0"
                  >
                    <div className="text-xs font-medium truncate">{preset.name}</div>
                    <div
                      className={`text-[11px] mt-0.5 truncate ${
                        active ? 'text-white/75' : 'text-[#94A3B8]'
                      }`}
                    >
                      {preset.description}
                    </div>
                  </button>
                  {!preset.builtin && (
                    <button
                      type="button"
                      onClick={() => onDeletePreset(preset.id)}
                      aria-label={`删除方案 ${preset.name}`}
                      className={`p-1 rounded transition-colors ${
                        active
                          ? 'text-white/70 hover:text-white'
                          : 'text-[#94A3B8] hover:text-[#0F172A]'
                      }`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <hr className="border-[#E5E7EB]" />

        {/* Compression Parameters */}
        <section className="space-y-4">
          <h2 className="text-xs font-semibold text-[#0F172A] flex items-center gap-1.5">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#475569]" />
            精细压缩参数
          </h2>

          {/* Output Format */}
          <div>
            <label className="block text-xs font-medium text-[#475569] mb-1.5">
              输出格式
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {FORMAT_OPTIONS.map((item) => {
                const active = options.format === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => updateField('format', item.value)}
                    className={`rounded-lg border py-2 px-1.5 text-center transition-colors ${
                      active
                        ? 'bg-[#0F172A] border-[#0F172A] text-white'
                        : 'bg-white border-[#E5E7EB] text-[#0F172A] hover:border-[#0F172A]/40'
                    }`}
                  >
                    <div className="text-xs font-semibold">{item.label}</div>
                    <div
                      className={`text-[10px] mt-0.5 ${
                        active ? 'text-white/75' : 'text-[#94A3B8]'
                      }`}
                    >
                      {item.hint}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quality Slider */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="quality-slider" className="text-xs font-medium text-[#475569]">
                压缩画质
              </label>
              <span className="text-xs font-mono font-semibold text-[#0F172A] tabular-nums">
                {options.quality}%
              </span>
            </div>
            <input
              id="quality-slider"
              type="range"
              min={1}
              max={100}
              value={options.quality}
              disabled={options.format === 'png'}
              onChange={(e) => updateField('quality', Number(e.target.value))}
              className="ink-slider w-full disabled:opacity-40"
            />
            <div className="flex justify-between text-[10px] text-[#94A3B8] mt-1">
              <span>极小体积</span>
              <span>
                {options.format === 'png'
                  ? 'PNG 为无损编码，可搭配色彩量化瘦身'
                  : '推荐 72–85% 平衡画质与体积'}
              </span>
            </div>
          </div>

          {/* Proportional Resize */}
          <div className="rounded-lg border border-[#E5E7EB] bg-white p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Maximize2 className="w-3.5 h-3.5 text-[#475569]" />
                <span className="text-xs font-medium text-[#0F172A]">等比尺寸限制</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={options.enableResize}
                aria-label="等比尺寸限制"
                onClick={() => updateField('enableResize', !options.enableResize)}
                className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${
                  options.enableResize ? 'bg-[#0F172A]' : 'bg-[#E5E7EB]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform mt-0.5 ${
                    options.enableResize ? 'ml-[18px]' : 'ml-[2px]'
                  }`}
                />
              </button>
            </div>

            {options.enableResize && (
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="max-edge-input" className="text-[11px] text-[#475569]">
                    长边上限 (像素)
                  </label>
                  <input
                    id="max-edge-input"
                    type="number"
                    min={120}
                    max={8000}
                    step={40}
                    value={options.maxEdge}
                    onChange={(e) =>
                      updateField('maxEdge', Math.max(120, Math.min(8000, Number(e.target.value) || 1200)))
                    }
                    className="w-24 px-2 py-1 text-right text-xs font-mono rounded-md border border-[#E5E7EB] text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                  />
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {EDGE_SHORTCUTS.map((edge) => (
                    <button
                      key={edge}
                      type="button"
                      onClick={() => updateField('maxEdge', edge)}
                      className={`py-1 text-[11px] font-mono rounded border transition-colors ${
                        options.maxEdge === edge
                          ? 'bg-[#0F172A] border-[#0F172A] text-white'
                          : 'bg-[#F9FAFB] border-[#E5E7EB] text-[#475569] hover:border-[#0F172A]/40'
                      }`}
                    >
                      {edge}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Color Depth Quantization */}
          <div className="rounded-lg border border-[#E5E7EB] bg-white p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-[#0F172A]">色彩深度量化</div>
                <div className="text-[11px] text-[#94A3B8]">精简色阶进一步压缩体积</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={options.quantize}
                aria-label="色彩深度量化"
                onClick={() => updateField('quantize', !options.quantize)}
                className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${
                  options.quantize ? 'bg-[#0F172A]' : 'bg-[#E5E7EB]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform mt-0.5 ${
                    options.quantize ? 'ml-[18px]' : 'ml-[2px]'
                  }`}
                />
              </button>
            </div>

            {options.quantize && (
              <div className="grid grid-cols-4 gap-1 pt-1">
                {QUANTIZE_LEVELS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => updateField('quantizeColors', lvl)}
                    className={`py-1 text-[11px] font-mono rounded border transition-colors ${
                      options.quantizeColors === lvl
                        ? 'bg-[#0F172A] border-[#0F172A] text-white'
                        : 'bg-[#F9FAFB] border-[#E5E7EB] text-[#475569] hover:border-[#0F172A]/40'
                    }`}
                  >
                    {lvl}色
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* EXIF / GPS Privacy Scrub */}
          <div className="rounded-lg border border-[#E5E7EB] bg-white p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-start gap-2">
                <ShieldCheck
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    options.stripExif ? 'text-[#16A34A]' : 'text-[#94A3B8]'
                  }`}
                />
                <div>
                  <div className="text-xs font-medium text-[#0F172A]">
                    一键抹除 EXIF / GPS 隐私
                  </div>
                  <div className="text-[11px] text-[#94A3B8]">
                    彻底清除拍摄定位、设备型号与时间记录
                  </div>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={options.stripExif}
                aria-label="一键抹除 EXIF / GPS 隐私"
                onClick={() => updateField('stripExif', !options.stripExif)}
                className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${
                  options.stripExif ? 'bg-[#16A34A]' : 'bg-[#E5E7EB]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform mt-0.5 ${
                    options.stripExif ? 'ml-[18px]' : 'ml-[2px]'
                  }`}
                />
              </button>
            </div>
          </div>
        </section>
      </div>
    </aside>
  );
};
