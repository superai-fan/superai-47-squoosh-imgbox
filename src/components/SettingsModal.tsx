import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, X } from 'lucide-react';
import { AppSettings } from '../types';
import { checkLocalServiceHealth } from '../api/bridgeClient';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  onSave: (next: AppSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [testing, setTesting] = useState(false);
  const [testMsg, setTestMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setDraft(settings);
    setTestMsg(null);
  }, [settings, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleTestService = async () => {
    setTesting(true);
    setTestMsg(null);
    try {
      const info = await checkLocalServiceHealth(draft.serviceUrl);
      setTestMsg({
        ok: true,
        text: `连接成功 · 图像处理引擎就绪（支持 ${info.supported_formats.join(' / ').toUpperCase()}）`,
      });
    } catch (err) {
      setTestMsg({
        ok: false,
        text: err instanceof Error ? err.message : '无法连接本地加速服务',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(draft);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/25 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl bg-white border border-[#E5E7EB] shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
          <div>
            <h2 id="settings-modal-title" className="text-sm font-semibold text-[#0F172A]">
              偏好设置与服务连接
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              默认纯本地离线处理，凭据仅保存在当前会话，按 Esc 可随时关闭
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭设置弹窗"
            className="p-1.5 rounded-lg text-[#475569] hover:text-[#0F172A] hover:bg-[#F9FAFB]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4">
          {/* Local Acceleration Service */}
          <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-[#0F172A]">
                  启用本地桌面加速服务
                </div>
                <div className="text-[11px] text-[#475569]">
                  关闭时使用内置极速引擎，开启后可将批量压缩交由本机服务执行
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={draft.useLocalService}
                aria-label="启用本地桌面加速服务"
                onClick={() =>
                  setDraft((prev) => ({ ...prev, useLocalService: !prev.useLocalService }))
                }
                className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${
                  draft.useLocalService ? 'bg-[#0F172A]' : 'bg-[#E5E7EB]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform mt-0.5 ${
                    draft.useLocalService ? 'ml-[18px]' : 'ml-[2px]'
                  }`}
                />
              </button>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="service-url-input" className="block text-xs font-medium text-[#475569]">
                本地服务地址
              </label>
              <div className="flex gap-2">
                <input
                  id="service-url-input"
                  type="text"
                  value={draft.serviceUrl}
                  onChange={(e) => setDraft((p) => ({ ...p, serviceUrl: e.target.value }))}
                  placeholder="http://127.0.0.1:11434/v1"
                  className="flex-1 px-3 py-2 text-xs rounded-lg border border-[#E5E7EB] bg-white text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0F172A]"
                />
                <button
                  type="button"
                  onClick={handleTestService}
                  disabled={testing || !draft.serviceUrl.trim()}
                  className="px-3 py-2 text-xs font-medium rounded-lg border border-[#E5E7EB] bg-white text-[#0F172A] hover:border-[#0F172A] disabled:opacity-40 shrink-0"
                >
                  {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : '检测连通'}
                </button>
              </div>
              {testMsg && (
                <p
                  className={`text-[11px] flex items-center gap-1 ${
                    testMsg.ok ? 'text-[#16A34A]' : 'text-[#DC2626]'
                  }`}
                >
                  {testMsg.ok && <CheckCircle2 className="w-3 h-3" />}
                  {testMsg.text}
                </p>
              )}
            </div>
          </div>

          {/* Optional External Extension Credentials (all default "") */}
          <div className="space-y-3">
            <div className="text-xs font-semibold text-[#0F172A]">可选扩展服务凭据</div>

            <div>
              <label htmlFor="model-base-url" className="block text-xs font-medium text-[#475569] mb-1">
                智能命名接口地址
              </label>
              <input
                id="model-base-url"
                type="text"
                value={draft.modelBaseUrl}
                onChange={(e) => setDraft((p) => ({ ...p, modelBaseUrl: e.target.value }))}
                placeholder="https://api.example.com/v1"
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#E5E7EB] bg-white text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0F172A]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="model-access-key" className="block text-xs font-medium text-[#475569] mb-1">
                  访问密钥
                </label>
                <input
                  id="model-access-key"
                  type="password"
                  autoComplete="off"
                  value={draft.modelAccessKey}
                  onChange={(e) => setDraft((p) => ({ ...p, modelAccessKey: e.target.value }))}
                  placeholder="留空即可纯离线运行"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E5E7EB] bg-white text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0F172A]"
                />
              </div>

              <div>
                <label htmlFor="custom-token" className="block text-xs font-medium text-[#475569] mb-1">
                  扩展服务令牌
                </label>
                <input
                  id="custom-token"
                  type="password"
                  autoComplete="off"
                  value={draft.customToken}
                  onChange={(e) => setDraft((p) => ({ ...p, customToken: e.target.value }))}
                  placeholder="可选凭据"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E5E7EB] bg-white text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0F172A]"
                />
              </div>
            </div>
          </div>

          {/* License Attribution */}
          <div className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2.5 text-[11px] text-[#475569] leading-relaxed">
            SuperAI 极速图压箱 · 灵感源自开源图像压缩工程 Squoosh（Apache-2.0 许可）。所有图像压缩与 EXIF / GPS 隐私抹除均在本地完成。
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-[#E5E7EB] bg-white text-[#475569] hover:text-[#0F172A]"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium rounded-lg bg-[#0F172A] text-white hover:bg-[#1E293B]"
            >
              保存设置
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
