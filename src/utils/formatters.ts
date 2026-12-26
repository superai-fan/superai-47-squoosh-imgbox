import { OutputFormat } from '../types';

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function calcSavedPercent(originalBytes: number, compressedBytes: number): number {
  if (originalBytes <= 0) return 0;
  return ((originalBytes - compressedBytes) / originalBytes) * 100;
}

export function formatPercent(pct: number): string {
  const rounded = Math.abs(pct) >= 10 ? pct.toFixed(1) : pct.toFixed(1);
  if (pct >= 0) return `-${rounded}%`;
  return `+${Math.abs(pct).toFixed(1)}%`;
}

export function getExtensionForFormat(format: OutputFormat): string {
  switch (format) {
    case 'webp':
      return 'webp';
    case 'jpeg':
      return 'jpg';
    case 'png':
      return 'png';
  }
}

export function getMimeForFormat(format: OutputFormat): string {
  switch (format) {
    case 'webp':
      return 'image/webp';
    case 'jpeg':
      return 'image/jpeg';
    case 'png':
      return 'image/png';
  }
}

export function getFormatLabel(format: string): string {
  const lower = format.toLowerCase();
  if (lower.includes('webp')) return 'WebP';
  if (lower.includes('jpeg') || lower.includes('jpg')) return 'JPEG';
  if (lower.includes('png')) return 'PNG';
  if (lower.includes('gif')) return 'GIF';
  if (lower.includes('bmp')) return 'BMP';
  return lower.toUpperCase() || '未知';
}

export function buildOutputFileName(originalName: string, format: OutputFormat): string {
  const ext = getExtensionForFormat(format);
  const dotIdx = originalName.lastIndexOf('.');
  const base = dotIdx > 0 ? originalName.slice(0, dotIdx) : originalName;
  return `${base}-compressed.${ext}`;
}
