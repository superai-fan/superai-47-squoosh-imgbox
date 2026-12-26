import { CompressionOptions, ExifTagItem } from '../types';

export interface ServiceHealthResponse {
  status: string;
  service: string;
  pillow_version: string;
  supported_formats: string[];
  presets_count: number;
  jobs_count: number;
}

export interface ServiceCompressResponse {
  original_bytes: number;
  compressed_bytes: number;
  saved_bytes: number;
  saved_percent: number;
  original_width: number;
  original_height: number;
  output_width: number;
  output_height: number;
  output_format: string;
  mime_type: string;
  exif_removed: boolean;
  stripped_exif_tags: Array<{ key: string; value: string }>;
  remaining_exif_count: number;
  output_base64: string;
}

function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

export async function checkLocalServiceHealth(baseUrl: string): Promise<ServiceHealthResponse> {
  const target = normalizeBaseUrl(baseUrl);
  if (!target) {
    throw new Error('请先填写本地加速服务地址');
  }
  const resp = await fetch(`${target}/api/health`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!resp.ok) {
    throw new Error(`服务响应异常 (${resp.status})`);
  }
  return (await resp.json()) as ServiceHealthResponse;
}

export async function compressViaLocalService(
  baseUrl: string,
  file: File,
  options: CompressionOptions
): Promise<{
  blob: Blob;
  width: number;
  height: number;
  outputExifRemaining: number;
  strippedTags: ExifTagItem[];
  durationMs: number;
}> {
  const start = performance.now();
  const target = normalizeBaseUrl(baseUrl);
  const formData = new FormData();
  formData.append('file', file);
  formData.append('output_format', options.format);
  formData.append('quality', String(options.quality));
  if (options.enableResize && options.maxEdge > 0) {
    formData.append('max_edge', String(options.maxEdge));
  }
  formData.append('quantize', String(options.quantize));
  formData.append('quantize_colors', String(options.quantizeColors));
  formData.append('strip_exif', String(options.stripExif));

  const resp = await fetch(`${target}/api/image/compress`, {
    method: 'POST',
    body: formData,
  });

  if (!resp.ok) {
    throw new Error(`加速服务处理失败 (${resp.status})`);
  }

  const data = (await resp.json()) as ServiceCompressResponse;
  const binStr = atob(data.output_base64);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: data.mime_type });

  const strippedTags: ExifTagItem[] = (data.stripped_exif_tags || []).map((t) => ({
    key: t.key,
    label: t.key,
    value: t.value,
    category: t.key.toLowerCase().includes('gps') ? 'location' : 'device',
    risk: t.key.toLowerCase().includes('gps') ? 'high' : 'medium',
  }));

  return {
    blob,
    width: data.output_width,
    height: data.output_height,
    outputExifRemaining: data.remaining_exif_count,
    strippedTags,
    durationMs: Math.max(1, Math.round(performance.now() - start)),
  };
}
