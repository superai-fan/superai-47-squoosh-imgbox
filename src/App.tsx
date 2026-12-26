import { useCallback, useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import { TopBar } from './components/TopBar';
import { LeftControls } from './components/LeftControls';
import { EmptyStage } from './components/EmptyStage';
import { CompareSlider } from './components/CompareSlider';
import { PrivacyInspector } from './components/PrivacyInspector';
import { BatchQueue } from './components/BatchQueue';
import { SettingsModal } from './components/SettingsModal';
import { BUILTIN_PRESETS, DEFAULT_OPTIONS } from './constants/presets';
import {
  AppSettings,
  CompressionOptions,
  CompressionPreset,
  DEFAULT_SETTINGS,
  ImageTaskItem,
  OutputFormat,
} from './types';
import { parseExifFromBuffer } from './utils/exifParser';
import { compressImageLocally, readImageDimensions } from './utils/imageCompressor';
import { generateSamplePhotoFile } from './utils/sampleGenerator';
import { buildOutputFileName, formatBytes } from './utils/formatters';
import { compressViaLocalService } from './api/bridgeClient';

const PRESETS_STORAGE_KEY = 'superai_imgbox_custom_presets_v1';

function loadSavedCustomPresets(): CompressionPreset[] {
  try {
    const raw = localStorage.getItem(PRESETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (p): p is CompressionPreset =>
        p && typeof p.id === 'string' && typeof p.name === 'string' && p.options
    );
  } catch {
    return [];
  }
}

function readBlobAsArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === 'function') {
    return blob.arrayBuffer();
  }
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(new Error('读取文件内容失败'));
    reader.readAsArrayBuffer(blob);
  });
}

function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function App() {
  const [options, setOptions] = useState<CompressionOptions>(DEFAULT_OPTIONS);
  const [customPresets, setCustomPresets] = useState<CompressionPreset[]>(() =>
    loadSavedCustomPresets()
  );
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [items, setItems] = useState<ImageTaskItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isGeneratingSample, setIsGeneratingSample] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const itemsRef = useRef<ImageTaskItem[]>([]);
  itemsRef.current = items;
  const runVersionRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);

  const allPresets = [...BUILTIN_PRESETS, ...customPresets];

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2800);
  }, []);

  const runCompressionForItem = useCallback(
    async (
      item: ImageTaskItem,
      targetOptions: CompressionOptions,
      targetSettings: AppSettings,
      versionToken: number
    ) => {
      try {
        let blob: Blob;
        let width: number;
        let height: number;
        let outputExifRemaining: number;
        let durationMs: number;
        let engineUsed: 'local' | 'service' = 'local';

        if (targetSettings.useLocalService && targetSettings.serviceUrl.trim()) {
          try {
            const res = await compressViaLocalService(
              targetSettings.serviceUrl,
              item.originalFile,
              targetOptions
            );
            blob = res.blob;
            width = res.width;
            height = res.height;
            outputExifRemaining = res.outputExifRemaining;
            durationMs = res.durationMs;
            engineUsed = 'service';
          } catch {
            const fallback = await compressImageLocally(
              item.originalFile,
              item.originalUrl,
              targetOptions
            );
            blob = fallback.blob;
            width = fallback.width;
            height = fallback.height;
            outputExifRemaining = fallback.outputExifRemaining;
            durationMs = fallback.durationMs;
          }
        } else {
          const res = await compressImageLocally(
            item.originalFile,
            item.originalUrl,
            targetOptions
          );
          blob = res.blob;
          width = res.width;
          height = res.height;
          outputExifRemaining = res.outputExifRemaining;
          durationMs = res.durationMs;
        }

        if (versionToken !== runVersionRef.current) return;

        const nextUrl = URL.createObjectURL(blob);
        setItems((prev) =>
          prev.map((curr) => {
            if (curr.id !== item.id) return curr;
            if (curr.compressedUrl) {
              URL.revokeObjectURL(curr.compressedUrl);
            }
            return {
              ...curr,
              status: 'done',
              errorMessage: undefined,
              compressedBlob: blob,
              compressedUrl: nextUrl,
              compressedBytes: blob.size,
              outputWidth: width,
              outputHeight: height,
              outputFormat: targetOptions.format,
              outputExifRemaining,
              durationMs,
              engineUsed,
            };
          })
        );
      } catch (err) {
        if (versionToken !== runVersionRef.current) return;
        const message = err instanceof Error ? err.message : '压缩处理失败';
        setItems((prev) =>
          prev.map((curr) =>
            curr.id === item.id
              ? { ...curr, status: 'error', errorMessage: message }
              : curr
          )
        );
      }
    },
    []
  );

  // Re-compress all existing images whenever compression options or service settings change
  useEffect(() => {
    if (itemsRef.current.length === 0) return;
    const version = ++runVersionRef.current;
    const timer = window.setTimeout(() => {
      const snapshot = itemsRef.current;
      if (snapshot.length === 0) return;
      setItems((prev) => prev.map((it) => ({ ...it, status: 'processing' })));
      for (const it of snapshot) {
        void runCompressionForItem(it, options, settings, version);
      }
    }, 90);

    return () => window.clearTimeout(timer);
  }, [options, settings, runCompressionForItem]);

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => {
      for (const it of itemsRef.current) {
        URL.revokeObjectURL(it.originalUrl);
        if (it.compressedUrl) URL.revokeObjectURL(it.compressedUrl);
      }
    };
  }, []);

  const handleFilesSelected = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList).filter((f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(f.name));
      if (files.length === 0) {
        showToast('请选择有效的图片文件（JPG / PNG / WebP）');
        return;
      }

      const version = runVersionRef.current;
      const created: ImageTaskItem[] = [];

      for (const file of files) {
        try {
          const [buf, dims] = await Promise.all([
            readBlobAsArrayBuffer(file),
            readImageDimensions(file),
          ]);
          const exifReport = parseExifFromBuffer(buf);
          const id = `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
          created.push({
            id,
            fileName: file.name,
            originalFile: file,
            originalUrl: dims.objectUrl,
            originalBytes: file.size,
            originalWidth: dims.width,
            originalHeight: dims.height,
            originalFormat: file.type || file.name.split('.').pop() || 'image',
            exifReport,
            status: 'processing',
          });
        } catch {
          showToast(`无法读取图片：${file.name}`);
        }
      }

      if (created.length === 0) return;

      setItems((prev) => [...created, ...prev]);
      setSelectedId(created[0].id);

      for (const item of created) {
        void runCompressionForItem(item, options, settings, version);
      }
    },
    [options, settings, runCompressionForItem, showToast]
  );

  const handleLoadSample = useCallback(async () => {
    setIsGeneratingSample(true);
    try {
      const sampleFile = await generateSamplePhotoFile();
      await handleFilesSelected([sampleFile]);
      showToast('已载入高清示例测试图（含真实 GPS 与相机拍摄元数据）');
    } catch {
      showToast('生成示例测试图失败，请重试');
    } finally {
      setIsGeneratingSample(false);
    }
  }, [handleFilesSelected, showToast]);

  const handleOptionsChange = useCallback((next: CompressionOptions) => {
    setActivePresetId(null);
    setOptions(next);
  }, []);

  const handleFormatChange = useCallback((format: OutputFormat) => {
    setActivePresetId(null);
    setOptions((prev) => ({ ...prev, format }));
  }, []);

  const handleSelectPreset = useCallback(
    (preset: CompressionPreset) => {
      setActivePresetId(preset.id);
      setOptions({ ...preset.options });
      showToast(`已切换方案：${preset.name}`);
    },
    [showToast]
  );

  const handleSavePreset = useCallback(
    (name: string) => {
      const desc = `${options.format.toUpperCase()} ${options.quality}% · ${
        options.enableResize ? `长边 ${options.maxEdge}px` : '保持原尺寸'
      }${options.quantize ? ` · ${options.quantizeColors}色量化` : ''}`;
      const created: CompressionPreset = {
        id: `custom-${Date.now()}`,
        name,
        description: desc,
        options: { ...options },
        builtin: false,
      };
      setCustomPresets((prev) => {
        const next = [...prev, created];
        try {
          localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
        return next;
      });
      setActivePresetId(created.id);
      showToast(`已保存自定义方案：${name}`);
    },
    [options, showToast]
  );

  const handleDeletePreset = useCallback(
    (id: string) => {
      setCustomPresets((prev) => {
        const next = prev.filter((p) => p.id !== id);
        try {
          localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
        return next;
      });
      if (activePresetId === id) setActivePresetId(null);
      showToast('已删除自定义方案');
    },
    [activePresetId, showToast]
  );

  const handleRemoveItem = useCallback((id: string) => {
    setItems((prev) => {
      const target = prev.find((it) => it.id === id);
      if (target) {
        URL.revokeObjectURL(target.originalUrl);
        if (target.compressedUrl) URL.revokeObjectURL(target.compressedUrl);
      }
      const remaining = prev.filter((it) => it.id !== id);
      setSelectedId((curr) => (curr === id ? remaining[0]?.id ?? null : curr));
      return remaining;
    });
  }, []);

  const handleClearAll = useCallback(() => {
    for (const it of itemsRef.current) {
      URL.revokeObjectURL(it.originalUrl);
      if (it.compressedUrl) URL.revokeObjectURL(it.compressedUrl);
    }
    setItems([]);
    setSelectedId(null);
    showToast('已清空批量处理队列');
  }, [showToast]);

  const handleDownloadSingle = useCallback((item: ImageTaskItem) => {
    if (!item.compressedBlob || !item.outputFormat) return;
    const outName = buildOutputFileName(item.fileName, item.outputFormat);
    triggerBlobDownload(item.compressedBlob, outName);
  }, []);

  const handleDownloadZip = useCallback(async () => {
    const doneItems = items.filter(
      (it) => it.status === 'done' && it.compressedBlob && it.outputFormat
    );
    if (doneItems.length === 0) return;

    setIsZipping(true);
    try {
      const zip = new JSZip();
      const usedNames = new Map<string, number>();

      for (const it of doneItems) {
        const baseOut = buildOutputFileName(it.fileName, it.outputFormat!);
        const count = usedNames.get(baseOut) ?? 0;
        usedNames.set(baseOut, count + 1);
        let finalName = baseOut;
        if (count > 0) {
          const dot = baseOut.lastIndexOf('.');
          finalName =
            dot > 0
              ? `${baseOut.slice(0, dot)}-${count + 1}${baseOut.slice(dot)}`
              : `${baseOut}-${count + 1}`;
        }
        zip.file(finalName, it.compressedBlob!);
      }

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      triggerBlobDownload(zipBlob, 'SuperAI-极速图压箱-批量成品.zip');
      showToast(`已打包导出 ${doneItems.length} 张图片（${formatBytes(zipBlob.size)}）`);
    } catch {
      showToast('批量打包失败，请尝试单张下载');
    } finally {
      setIsZipping(false);
    }
  }, [items, showToast]);

  const selectedItem = items.find((it) => it.id === selectedId) ?? items[0] ?? null;

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-white text-[#0F172A]">
      <TopBar
        format={options.format}
        stripExif={options.stripExif}
        useLocalService={settings.useLocalService && Boolean(settings.serviceUrl.trim())}
        isGeneratingSample={isGeneratingSample}
        onFormatChange={handleFormatChange}
        onToggleStripExif={() =>
          handleOptionsChange({ ...options, stripExif: !options.stripExif })
        }
        onLoadSample={handleLoadSample}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        <LeftControls
          options={options}
          presets={allPresets}
          activePresetId={activePresetId}
          isGeneratingSample={isGeneratingSample}
          onOptionsChange={handleOptionsChange}
          onSelectPreset={handleSelectPreset}
          onSavePreset={handleSavePreset}
          onDeletePreset={handleDeletePreset}
          onFilesSelected={handleFilesSelected}
          onLoadSample={handleLoadSample}
        />

        {/* Center Main Stage */}
        <main className="flex-1 min-w-0 bg-white overflow-y-auto flex flex-col">
          {!selectedItem ? (
            <EmptyStage
              isGeneratingSample={isGeneratingSample}
              onFilesSelected={handleFilesSelected}
              onLoadSample={handleLoadSample}
            />
          ) : (
            <div className="p-4 md:p-6 space-y-4 max-w-5xl w-full mx-auto">
              <CompareSlider
                item={selectedItem}
                onDownloadSingle={handleDownloadSingle}
              />
              <PrivacyInspector
                item={selectedItem}
                stripExif={options.stripExif}
              />
            </div>
          )}
        </main>

        <BatchQueue
          items={items}
          selectedId={selectedItem?.id ?? null}
          stripExif={options.stripExif}
          isZipping={isZipping}
          onSelect={setSelectedId}
          onRemove={handleRemoveItem}
          onClearAll={handleClearAll}
          onDownloadSingle={handleDownloadSingle}
          onDownloadZip={handleDownloadZip}
        />
      </div>

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onSave={(next) => {
          setSettings(next);
          showToast('偏好设置已更新');
        }}
        onClose={() => setSettingsOpen(false)}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#0F172A] text-white text-xs font-medium shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
