import React from 'react';
import { Settings, ShieldCheck, ShieldOff, Sparkles } from 'lucide-react';
import { OutputFormat } from '../types';

interface TopBarProps {
  format: OutputFormat;
  stripExif: boolean;
  useLocalService: boolean;
  isGeneratingSample: boolean;
  onFormatChange: (format: OutputFormat) => void;
  onToggleStripExif: () => void;
  onLoadSample: () => void;
  onOpenSettings: () => void;
}

const FORMAT_ITEMS: Array<{ value: OutputFormat; label: string }> = [
  { value: 'webp', label: 'WebP' },
  { value: 'jpeg', label: 'JPEG' },
  { value: 'png', label: 'PNG' },
];

export const TopBar: React.FC<TopBarProps> = ({
  format,
  stripExif,
  useLocalService,
  isGeneratingSample,
  onFormatChange,
  onToggleStripExif,
  onLoadSample,
  onOpenSettings,
}) => {
  return (
    <header className="h-14 shrink-0 bg-white border-b border-[#E5E7EB] px-4 flex items-center justify-between gap-4 select-none">
      {/* Brand Area */}
      <div className="flex items-center gap-2.5 min-w-0">
        <img
          src="./superai-icon.svg"
          alt="SuperAI 极速图压箱"
          className="w-7 h-7 rounded-md shrink-0"
        />
        <div className="flex items-center gap-2 min-w-0">
          <h1 className="text-[15px] font-semibold tracking-tight text-[#0F172A] truncate">
            SuperAI 极速图压箱
          </h1>
          <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-full border border-[#E5E7EB] bg-[#F9FAFB] text-[#475569]">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                useLocalService ? 'bg-[#0F172A]' : 'bg-[#16A34A]'
              }`}
            />
            {useLocalService ? '本地加速服务' : '离线本地引擎'}
          </span>
        </div>
      </div>

      {/* Quick Format Segmented Control */}
      <div
        className="hidden md:flex items-center p-0.5 rounded-lg bg-[#F9FAFB] border border-[#E5E7EB]"
        role="group"
        aria-label="输出格式快捷切换"
      >
        {FORMAT_ITEMS.map((item) => {
          const active = format === item.value;
          return (
            <button
              key={item.value}
              type="button"
              onClick={() => onFormatChange(item.value)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                active
                  ? 'bg-[#0F172A] text-white'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Right Actions */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleStripExif}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
            stripExif
              ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#16A34A]'
              : 'bg-white border-[#E5E7EB] text-[#475569] hover:border-[#0F172A]/40'
          }`}
          title="切换是否自动清除照片中的位置与设备元数据"
        >
          {stripExif ? (
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <ShieldOff className="w-3.5 h-3.5 shrink-0" />
          )}
          <span className="hidden sm:inline">
            {stripExif ? '隐私抹除已开启' : '保留原元数据'}
          </span>
        </button>

        <button
          type="button"
          onClick={onLoadSample}
          disabled={isGeneratingSample}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#E5E7EB] bg-white text-[#0F172A] hover:bg-[#F9FAFB] hover:border-[#0F172A]/40 disabled:opacity-50 transition-colors"
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden lg:inline">
            {isGeneratingSample ? '生成中...' : '载入示例测试图'}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="打开偏好设置"
          className="p-2 rounded-lg border border-[#E5E7EB] bg-white text-[#475569] hover:text-[#0F172A] hover:bg-[#F9FAFB] transition-colors"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
