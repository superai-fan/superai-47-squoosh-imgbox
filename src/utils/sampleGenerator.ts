import { injectSampleExifIntoJpeg } from './exifParser';

/**
 * Programmatically generates a high-detail 1600x1066 studio landscape & color chart JPEG
 * embedded with a genuine standard JPEG APP1 EXIF + GPS header, allowing users to test
 * real extreme compression and real EXIF/GPS privacy scrubbing with one click.
 */
export async function generateSamplePhotoFile(): Promise<File> {
  const width = 1600;
  const height = 1066;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('无法创建示例图像画布');
  }

  // 1. Atmospheric sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height * 0.62);
  skyGrad.addColorStop(0, '#1e3a5f');
  skyGrad.addColorStop(0.45, '#3b73a5');
  skyGrad.addColorStop(0.78, '#d9a477');
  skyGrad.addColorStop(1, '#f4d9b5');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. Soft sun glow & subtle cloud layers
  const sunGrad = ctx.createRadialGradient(1180, 290, 20, 1180, 290, 260);
  sunGrad.addColorStop(0, 'rgba(255, 250, 232, 0.95)');
  sunGrad.addColorStop(0.4, 'rgba(255, 224, 178, 0.45)');
  sunGrad.addColorStop(1, 'rgba(255, 224, 178, 0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(880, 20, 600, 560);

  // Layered cloud ribbons
  for (let i = 0; i < 18; i++) {
    const cx = 120 + ((i * 97) % 1420);
    const cy = 110 + ((i * 43) % 240);
    const rx = 110 + (i % 5) * 45;
    const ry = 22 + (i % 4) * 10;
    ctx.fillStyle = `rgba(255, 250, 244, ${0.14 + (i % 3) * 0.06})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Layered distant mountain ridges
  const drawRidge = (baseY: number, amp: number, freq: number, color: string, phase: number) => {
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width; x += 12) {
      const y =
        baseY -
        Math.sin(x * freq + phase) * amp -
        Math.cos(x * freq * 2.3 + phase) * (amp * 0.35) -
        Math.sin(x * freq * 5.1) * (amp * 0.12);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };

  drawRidge(640, 120, 0.0032, '#4c657d', 0.4);
  drawRidge(695, 95, 0.0044, '#334b61', 1.8);
  drawRidge(745, 70, 0.0058, '#1e3244', 3.1);

  // 4. Architectural waterfront skyline silhouettes with crisp window grids (great for testing edge sharpness)
  const buildings = [
    { x: 140, w: 96, h: 250, c: '#172330' },
    { x: 250, w: 120, h: 320, c: '#1c2b3a' },
    { x: 385, w: 88, h: 220, c: '#15202b' },
    { x: 490, w: 148, h: 365, c: '#111b26' },
    { x: 655, w: 112, h: 280, c: '#1b2836' },
    { x: 785, w: 136, h: 310, c: '#14202c' },
    { x: 940, w: 92, h: 210, c: '#1f2e3d' },
  ];
  const waterlineY = 760;
  for (const b of buildings) {
    const topY = waterlineY - b.h;
    ctx.fillStyle = b.c;
    ctx.fillRect(b.x, topY, b.w, b.h);
    // Fine lit windows
    for (let wy = topY + 14; wy < waterlineY - 12; wy += 16) {
      for (let wx = b.x + 10; wx < b.x + b.w - 12; wx += 14) {
        const lit = (wx * 13 + wy * 7) % 11 > 4;
        ctx.fillStyle = lit ? 'rgba(255, 228, 168, 0.85)' : 'rgba(148, 178, 206, 0.22)';
        ctx.fillRect(wx, wy, 7, 9);
      }
    }
  }

  // 5. Reflective water foreground with high-frequency ripple lines
  const waterGrad = ctx.createLinearGradient(0, waterlineY, 0, height);
  waterGrad.addColorStop(0, '#2a4158');
  waterGrad.addColorStop(0.5, '#192a3d');
  waterGrad.addColorStop(1, '#0f1b29');
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, waterlineY, width, height - waterlineY);

  for (let y = waterlineY + 4; y < height; y += 5) {
    const alpha = 0.08 + ((y * 17) % 10) * 0.018;
    ctx.fillStyle = y % 15 === 0 ? `rgba(255, 224, 170, ${alpha})` : `rgba(200, 225, 248, ${alpha * 0.7})`;
    const segW = 40 + ((y * 37) % 180);
    const segX = (y * 91) % (width - segW);
    ctx.fillRect(segX, y, segW, 2);
  }

  // 6. High-detail Studio Color & Sharpness Reference Card in bottom-right corner
  const cardX = 1090;
  const cardY = 790;
  const cardW = 460;
  const cardH = 225;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.fillRect(cardX, cardY, cardW, cardH);
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2;
  ctx.strokeRect(cardX, cardY, cardW, cardH);

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('画质与细节测试样本 · 1600×1066', cardX + 20, cardY + 38);
  ctx.fillStyle = '#475569';
  ctx.font = '14px sans-serif';
  ctx.fillText('含高密纹理、渐变过渡与标准拍摄元数据（EXIF / GPS）', cardX + 20, cardY + 64);

  const swatches = [
    '#0F172A', '#334155', '#64748B', '#CBD5E1',
    '#DC2626', '#EA580C', '#CA8A04', '#16A34A',
    '#0284C7', '#2563EB', '#7C3AED', '#DB2777',
  ];
  swatches.forEach((hex, idx) => {
    const col = idx % 6;
    const row = Math.floor(idx / 6);
    ctx.fillStyle = hex;
    ctx.fillRect(cardX + 20 + col * 70, cardY + 84 + row * 48, 60, 38);
  });

  // Fine high-frequency resolution lines (sensitive to aggressive compression)
  for (let i = 0; i < 42; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#0F172A' : '#FFFFFF';
    ctx.fillRect(cardX + 20 + i * 10, cardY + 188, 5, 22);
  }

  // 7. Add subtle photographic grain so high-quality JPEG has realistic high byte size
  const imgData = ctx.getImageData(0, 0, width, height);
  const px = imgData.data;
  let seed = 133791;
  for (let i = 0; i < px.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const noise = ((seed >>> 24) % 15) - 7;
    px[i] = Math.max(0, Math.min(255, px[i] + noise));
    px[i + 1] = Math.max(0, Math.min(255, px[i + 1] + noise));
    px[i + 2] = Math.max(0, Math.min(255, px[i + 2] + noise));
  }
  ctx.putImageData(imgData, 0, 0);

  // Encode at very high JPEG quality (0.98) to simulate an uncompressed camera photo
  const rawBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('生成示例图片失败'))),
      'image/jpeg',
      0.98
    );
  });

  const rawBuf = await rawBlob.arrayBuffer();
  const withExifBytes = injectSampleExifIntoJpeg(rawBuf);
  return new File([withExifBytes.buffer as ArrayBuffer], '水岸暮色-含GPS隐私示例图.jpg', {
    type: 'image/jpeg',
    lastModified: Date.now(),
  });
}
