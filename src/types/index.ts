export type OutputFormat = 'webp' | 'jpeg' | 'png';

export type PrivacyRiskLevel = 'high' | 'medium' | 'low';

export interface ExifTagItem {
  key: string;
  label: string;
  value: string;
  category: 'location' | 'device' | 'time' | 'identity' | 'software';
  risk: PrivacyRiskLevel;
}

export interface ExifReport {
  hasApp1Exif: boolean;
  tags: ExifTagItem[];
  hasGps: boolean;
  rawSegmentBytes: number;
}

export interface CompressionOptions {
  format: OutputFormat;
  quality: number; // 1..100
  enableResize: boolean;
  maxEdge: number; // e.g. 1920, 1200, 800
  quantize: boolean;
  quantizeColors: number; // 32 | 64 | 128 | 256
  stripExif: boolean;
}

export interface CompressionPreset {
  id: string;
  name: string;
  description: string;
  options: CompressionOptions;
  builtin?: boolean;
}

export interface ImageTaskItem {
  id: string;
  fileName: string;
  originalFile: File;
  originalUrl: string;
  originalBytes: number;
  originalWidth: number;
  originalHeight: number;
  originalFormat: string;
  exifReport: ExifReport;
  status: 'processing' | 'done' | 'error';
  errorMessage?: string;
  compressedBlob?: Blob;
  compressedUrl?: string;
  compressedBytes?: number;
  outputWidth?: number;
  outputHeight?: number;
  outputFormat?: OutputFormat;
  outputExifRemaining?: number;
  durationMs?: number;
  engineUsed?: 'local' | 'service';
}

export interface AppSettings {
  useLocalService: boolean;
  serviceUrl: string;
  modelBaseUrl: string;
  modelAccessKey: string;
  modelName: string;
  customToken: string;
}

export const DEFAULT_SETTINGS: AppSettings = {
  useLocalService: false,
  serviceUrl: '',
  modelBaseUrl: '',
  modelAccessKey: '',
  modelName: '',
  customToken: '',
};
