import { CompressionOptions, CompressionPreset } from '../types';

export const DEFAULT_OPTIONS: CompressionOptions = {
  format: 'webp',
  quality: 80,
  enableResize: false,
  maxEdge: 1600,
  quantize: false,
  quantizeColors: 128,
  stripExif: true,
};

export const BUILTIN_PRESETS: CompressionPreset[] = [
  {
    id: 'ecommerce-balanced',
    name: '电商主图均衡',
    description: 'WebP 82% · 长边 1200px · 清除拍摄隐私',
    builtin: true,
    options: {
      format: 'webp',
      quality: 82,
      enableResize: true,
      maxEdge: 1200,
      quantize: false,
      quantizeColors: 128,
      stripExif: true,
    },
  },
  {
    id: 'web-fast-webp',
    name: '网页极速轻量',
    description: 'WebP 72% · 长边 1600px · 清除拍摄隐私',
    builtin: true,
    options: {
      format: 'webp',
      quality: 72,
      enableResize: true,
      maxEdge: 1600,
      quantize: false,
      quantizeColors: 128,
      stripExif: true,
    },
  },
  {
    id: 'social-privacy-jpeg',
    name: '社媒发图去定位',
    description: 'JPEG 85% · 长边 2048px · 一键抹除定位与机身信息',
    builtin: true,
    options: {
      format: 'jpeg',
      quality: 85,
      enableResize: true,
      maxEdge: 2048,
      quantize: false,
      quantizeColors: 128,
      stripExif: true,
    },
  },
  {
    id: 'extreme-shrink',
    name: '极限体积极致压缩',
    description: 'WebP 58% · 色彩量化 64 级 · 长边 1080px',
    builtin: true,
    options: {
      format: 'webp',
      quality: 58,
      enableResize: true,
      maxEdge: 1080,
      quantize: true,
      quantizeColors: 64,
      stripExif: true,
    },
  },
  {
    id: 'lossless-png',
    name: '透明图精简归档',
    description: 'PNG · 保留原尺寸 · 色彩量化 128 级 · 净化元数据',
    builtin: true,
    options: {
      format: 'png',
      quality: 100,
      enableResize: false,
      maxEdge: 1920,
      quantize: true,
      quantizeColors: 128,
      stripExif: true,
    },
  },
];
