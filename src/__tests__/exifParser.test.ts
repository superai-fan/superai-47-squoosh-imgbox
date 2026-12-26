import { describe, expect, it } from 'vitest';
import {
  buildSampleExifApp1Segment,
  injectSampleExifIntoJpeg,
  parseExifFromBuffer,
  stripExifFromJpeg,
} from '../utils/exifParser';

function makeMinimalJpeg(): ArrayBuffer {
  // Minimal JPEG frame: SOI (FFD8) + SOS (FFDA) + dummy payload + EOI (FFD9)
  const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0x00, 0x04, 0x11, 0x22, 0xff, 0xd9]);
  return bytes.buffer;
}

describe('Pure-TS JPEG EXIF & GPS Parser / Stripper', () => {
  it('detects zero EXIF tags on a clean JPEG buffer', () => {
    const report = parseExifFromBuffer(makeMinimalJpeg());
    expect(report.hasApp1Exif).toBe(false);
    expect(report.hasGps).toBe(false);
    expect(report.tags).toHaveLength(0);
  });

  it('injects a standard APP1 EXIF+GPS header and parses device, timestamp, and GPS coordinates accurately', () => {
    const withExif = injectSampleExifIntoJpeg(makeMinimalJpeg());
    const report = parseExifFromBuffer(withExif.buffer as ArrayBuffer);

    expect(report.hasApp1Exif).toBe(true);
    expect(report.hasGps).toBe(true);
    expect(report.tags.length).toBeGreaterThanOrEqual(7);

    const keys = report.tags.map((t) => t.key);
    expect(keys).toContain('Make');
    expect(keys).toContain('Model');
    expect(keys).toContain('DateTimeOriginal');
    expect(keys).toContain('BodySerialNumber');
    expect(keys).toContain('GPSLatitude');
    expect(keys).toContain('GPSLongitude');

    const lat = report.tags.find((t) => t.key === 'GPSLatitude');
    expect(lat?.value).toContain('31°14');
  });

  it('completely strips APP1 EXIF segment at byte level leaving zero privacy tags', () => {
    const withExif = injectSampleExifIntoJpeg(makeMinimalJpeg());
    const seg = buildSampleExifApp1Segment();
    expect(seg[0]).toBe(0xff);
    expect(seg[1]).toBe(0xe1);

    const stripped = stripExifFromJpeg(withExif.buffer as ArrayBuffer);
    expect(stripped.length).toBeLessThan(withExif.length);
    const afterReport = parseExifFromBuffer(stripped.buffer as ArrayBuffer);
    expect(afterReport.hasApp1Exif).toBe(false);
    expect(afterReport.hasGps).toBe(false);
    expect(afterReport.tags).toHaveLength(0);
  });
});
