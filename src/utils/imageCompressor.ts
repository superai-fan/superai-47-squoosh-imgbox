import { CompressionOptions } from '../types';
import {
  extractApp1ExifSegment,
  insertApp1SegmentIntoJpeg,
  parseExifFromBuffer,
} from './exifParser';
import { getMimeForFormat } from './formatters';

export interface LocalCompressionResult {
  blob: Blob;
  width: number;
  height: number;
  outputExifRemaining: number;
  durationMs: number;
}

function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('无法解析该图片文件，请确认格式正确'));
    img.src = url;
  });
}

/**
 * Pure-TS perceptual color depth quantization on Canvas ImageData.
 * Maps total target palette size (32..256) to per-channel quantization levels
 * with subtle 2x2 Bayer ordered dithering to avoid harsh banding while reducing entropy.
 */
export function quantizeImageData(imageData: ImageData, targetColors: number): ImageData {
  const data = imageData.data;
  const width = imageData.width;
  const height = imageData.height;

  // Approximate per-channel levels: cbrt(targetColors) tuned for crisp visuals
  const levels = Math.max(3, Math.min(32, Math.round(Math.cbrt(Math.max(8, targetColors)) * 1.45)));
  const step = 255 / (levels - 1);
  const bayer2x2 = [
    [-0.25, 0.25],
    [0.125, -0.125],
  ];

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width * 4;
    const bayerRow = bayer2x2[y & 1];
    for (let x = 0; x < width; x++) {
      const idx = rowOffset + x * 4;
      const dither = bayerRow[x & 1] * step * 0.55;

      for (let c = 0; c < 3; c++) {
        const val = Math.max(0, Math.min(255, data[idx + c] + dither));
        const q = Math.round(val / step) * step;
        data[idx + c] = Math.max(0, Math.min(255, Math.round(q)));
      }
      // Quantize alpha lightly only when semi-transparent
      const a = data[idx + 3];
      if (a > 0 && a < 255) {
        data[idx + 3] = Math.round(a / 17) * 17;
      }
    }
  }
  return imageData;
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('浏览器未能生成压缩输出'));
        }
      },
      mime,
      mime === 'image/png' ? undefined : Math.max(0.01, Math.min(1, quality / 100))
    );
  });
}

export async function readImageDimensions(
  file: File
): Promise<{ width: number; height: number; objectUrl: string }> {
  const objectUrl = URL.createObjectURL(file);
  const img = await loadImageFromUrl(objectUrl);
  return {
    width: img.naturalWidth || img.width,
    height: img.naturalHeight || img.height,
    objectUrl,
  };
}

export async function compressImageLocally(
  file: File,
  sourceUrl: string,
  options: CompressionOptions
): Promise<LocalCompressionResult> {
  const start = performance.now();
  const img = await loadImageFromUrl(sourceUrl);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;

  let dstW = srcW;
  let dstH = srcH;
  if (options.enableResize && options.maxEdge > 0) {
    const longest = Math.max(srcW, srcH);
    if (longest > options.maxEdge) {
      const ratio = options.maxEdge / longest;
      dstW = Math.max(1, Math.round(srcW * ratio));
      dstH = Math.max(1, Math.round(srcH * ratio));
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = dstW;
  canvas.height = dstH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('当前环境不支持图像处理上下文');
  }

  // Fill white backdrop for JPEG output so transparent PNGs never turn black
  if (options.format === 'jpeg') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, dstW, dstH);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, dstW, dstH);

  if (options.quantize) {
    const imageData = ctx.getImageData(0, 0, dstW, dstH);
    quantizeImageData(imageData, options.quantizeColors);
    ctx.putImageData(imageData, 0, 0);
  }

  const mime = getMimeForFormat(options.format);
  let outBlob = await canvasToBlob(canvas, mime, options.quality);

  // Canvas re-encoding naturally strips all EXIF/GPS metadata.
  // If the user explicitly turned OFF stripExif and outputs JPEG, preserve original APP1 segment if available.
  if (!options.stripExif && options.format === 'jpeg') {
    const origBuf = await file.arrayBuffer();
    const origApp1 = extractApp1ExifSegment(origBuf);
    if (origApp1) {
      const outBuf = await outBlob.arrayBuffer();
      const restored = insertApp1SegmentIntoJpeg(outBuf, origApp1);
      outBlob = new Blob([restored.buffer as ArrayBuffer], { type: mime });
    }
  }

  // Verify output EXIF state directly on output bytes
  const verifyBuf = await outBlob.arrayBuffer();
  const verifyExif = parseExifFromBuffer(verifyBuf);

  return {
    blob: outBlob,
    width: dstW,
    height: dstH,
    outputExifRemaining: verifyExif.tags.length,
    durationMs: Math.max(1, Math.round(performance.now() - start)),
  };
}
