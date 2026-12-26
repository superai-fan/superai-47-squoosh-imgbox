import { ExifReport, ExifTagItem } from '../types';

const TAG_META: Record<
  number,
  { key: string; label: string; category: ExifTagItem['category']; risk: ExifTagItem['risk'] }
> = {
  0x010f: { key: 'Make', label: '相机品牌', category: 'device', risk: 'medium' },
  0x0110: { key: 'Model', label: '设备型号', category: 'device', risk: 'medium' },
  0x0131: { key: 'Software', label: '拍摄 / 编辑软件', category: 'software', risk: 'low' },
  0x0132: { key: 'DateTime', label: '文件修改时间', category: 'time', risk: 'medium' },
  0x013b: { key: 'Artist', label: '拍摄者姓名', category: 'identity', risk: 'high' },
  0x8298: { key: 'Copyright', label: '版权归属', category: 'identity', risk: 'low' },
  0x9003: { key: 'DateTimeOriginal', label: '原始拍摄时间', category: 'time', risk: 'medium' },
  0x9004: { key: 'DateTimeDigitized', label: '数字化时间', category: 'time', risk: 'low' },
  0xa431: { key: 'BodySerialNumber', label: '机身序列号', category: 'identity', risk: 'high' },
  0xa434: { key: 'LensModel', label: '镜头型号', category: 'device', risk: 'low' },
};

const TYPE_SIZE: Record<number, number> = {
  1: 1, // BYTE
  2: 1, // ASCII
  3: 2, // SHORT
  4: 4, // LONG
  5: 8, // RATIONAL
  7: 1, // UNDEFINED
  9: 4, // SLONG
  10: 8, // SRATIONAL
};

function readAscii(view: DataView, start: number, count: number): string {
  const chars: string[] = [];
  const end = Math.min(start + count, view.byteLength);
  for (let i = start; i < end; i++) {
    const code = view.getUint8(i);
    if (code === 0) break;
    if (code >= 32 && code <= 126) {
      chars.push(String.fromCharCode(code));
    }
  }
  return chars.join('').trim();
}

function readRationals(
  view: DataView,
  start: number,
  count: number,
  littleEndian: boolean
): number[] {
  const result: number[] = [];
  for (let i = 0; i < count; i++) {
    const pos = start + i * 8;
    if (pos + 8 > view.byteLength) break;
    const num = view.getUint32(pos, littleEndian);
    const den = view.getUint32(pos + 4, littleEndian);
    result.push(den === 0 ? 0 : num / den);
  }
  return result;
}

function formatDms(vals: number[], ref: string): string {
  if (vals.length < 3) return vals.join(', ');
  const deg = Math.floor(vals[0]);
  const min = Math.floor(vals[1]);
  const sec = vals[2].toFixed(1);
  return `${deg}°${min}'${sec}" ${ref}`.trim();
}

interface ParsedIfd {
  exifOffset?: number;
  gpsOffset?: number;
  entries: Map<number, { type: number; count: number; valueOffset: number }>;
}

function parseIfd(
  view: DataView,
  tiffStart: number,
  ifdOffset: number,
  littleEndian: boolean
): ParsedIfd {
  const entries = new Map<number, { type: number; count: number; valueOffset: number }>();
  const base = tiffStart + ifdOffset;
  if (base + 2 > view.byteLength) return { entries };

  const count = view.getUint16(base, littleEndian);
  let exifOffset: number | undefined;
  let gpsOffset: number | undefined;

  for (let i = 0; i < count; i++) {
    const entryPos = base + 2 + i * 12;
    if (entryPos + 12 > view.byteLength) break;

    const tag = view.getUint16(entryPos, littleEndian);
    const type = view.getUint16(entryPos + 2, littleEndian);
    const valCount = view.getUint32(entryPos + 4, littleEndian);
    const unitSize = TYPE_SIZE[type] ?? 1;
    const totalBytes = unitSize * valCount;

    const valueOffset =
      totalBytes <= 4
        ? entryPos + 8
        : tiffStart + view.getUint32(entryPos + 8, littleEndian);

    if (tag === 0x8769) {
      exifOffset = view.getUint32(entryPos + 8, littleEndian);
    } else if (tag === 0x8825) {
      gpsOffset = view.getUint32(entryPos + 8, littleEndian);
    } else {
      entries.set(tag, { type, count: valCount, valueOffset });
    }
  }

  return { exifOffset, gpsOffset, entries };
}

/**
 * Pure-TypeScript JPEG APP1 EXIF & GPS parser.
 * Safely inspects raw bytes without external dependencies or binary codecs.
 */
export function parseExifFromBuffer(buffer: ArrayBuffer): ExifReport {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  // Check JPEG SOI marker 0xFF 0xD8
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return { hasApp1Exif: false, tags: [], hasGps: false, rawSegmentBytes: 0 };
  }

  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) break;
    // Skip fill 0xFF bytes
    while (offset < bytes.length && bytes[offset] === 0xff) {
      offset++;
    }
    if (offset >= bytes.length) break;
    const marker = bytes[offset];
    offset++;

    // Start of Scan (0xDA) or End of Image (0xD9) -> metadata ends
    if (marker === 0xda || marker === 0xd9) break;
    // Standalone markers without length
    if (marker >= 0xd0 && marker <= 0xd7) continue;

    if (offset + 2 > bytes.length) break;
    const segLength = view.getUint16(offset, false);
    if (segLength < 2 || offset + segLength > bytes.length) break;

    // APP1 marker = 0xE1
    if (marker === 0xe1 && segLength > 14) {
      const payloadStart = offset + 2;
      // Check "Exif\0\0"
      if (
        bytes[payloadStart] === 0x45 &&
        bytes[payloadStart + 1] === 0x78 &&
        bytes[payloadStart + 2] === 0x69 &&
        bytes[payloadStart + 3] === 0x66 &&
        bytes[payloadStart + 4] === 0x00 &&
        bytes[payloadStart + 5] === 0x00
      ) {
        const tiffStart = payloadStart + 6;
        if (tiffStart + 8 > bytes.length) {
          return {
            hasApp1Exif: true,
            tags: [],
            hasGps: false,
            rawSegmentBytes: segLength + 2,
          };
        }

        const byteOrder = view.getUint16(tiffStart, false);
        const littleEndian = byteOrder === 0x4949;
        if (byteOrder !== 0x4949 && byteOrder !== 0x4d4d) {
          return {
            hasApp1Exif: true,
            tags: [],
            hasGps: false,
            rawSegmentBytes: segLength + 2,
          };
        }

        const firstIfdOffset = view.getUint32(tiffStart + 4, littleEndian);
        const tags: ExifTagItem[] = [];
        const seenKeys = new Set<string>();

        const collectKnownTags = (ifd: ParsedIfd) => {
          for (const [tagId, info] of ifd.entries.entries()) {
            const meta = TAG_META[tagId];
            if (!meta || seenKeys.has(meta.key)) continue;
            if (info.type === 2) {
              const val = readAscii(view, info.valueOffset, info.count);
              if (val) {
                seenKeys.add(meta.key);
                tags.push({
                  key: meta.key,
                  label: meta.label,
                  value: val,
                  category: meta.category,
                  risk: meta.risk,
                });
              }
            }
          }
        };

        const ifd0 = parseIfd(view, tiffStart, firstIfdOffset, littleEndian);
        collectKnownTags(ifd0);

        if (ifd0.exifOffset !== undefined) {
          const exifIfd = parseIfd(view, tiffStart, ifd0.exifOffset, littleEndian);
          collectKnownTags(exifIfd);
        }

        let hasGps = false;
        if (ifd0.gpsOffset !== undefined) {
          const gpsIfd = parseIfd(view, tiffStart, ifd0.gpsOffset, littleEndian);
          const latRefEntry = gpsIfd.entries.get(0x0001);
          const latEntry = gpsIfd.entries.get(0x0002);
          const lonRefEntry = gpsIfd.entries.get(0x0003);
          const lonEntry = gpsIfd.entries.get(0x0004);
          const altEntry = gpsIfd.entries.get(0x0006);

          const latRef = latRefEntry
            ? readAscii(view, latRefEntry.valueOffset, latRefEntry.count)
            : 'N';
          const lonRef = lonRefEntry
            ? readAscii(view, lonRefEntry.valueOffset, lonRefEntry.count)
            : 'E';

          if (latEntry && latEntry.type === 5) {
            const latVals = readRationals(view, latEntry.valueOffset, latEntry.count, littleEndian);
            if (latVals.length >= 3) {
              hasGps = true;
              tags.unshift({
                key: 'GPSLatitude',
                label: 'GPS 拍摄纬度',
                value: formatDms(latVals, latRef),
                category: 'location',
                risk: 'high',
              });
            }
          }

          if (lonEntry && lonEntry.type === 5) {
            const lonVals = readRationals(view, lonEntry.valueOffset, lonEntry.count, littleEndian);
            if (lonVals.length >= 3) {
              hasGps = true;
              tags.splice(1, 0, {
                key: 'GPSLongitude',
                label: 'GPS 拍摄经度',
                value: formatDms(lonVals, lonRef),
                category: 'location',
                risk: 'high',
              });
            }
          }

          if (altEntry && altEntry.type === 5) {
            const altVals = readRationals(view, altEntry.valueOffset, 1, littleEndian);
            if (altVals.length === 1) {
              hasGps = true;
              tags.push({
                key: 'GPSAltitude',
                label: 'GPS 海拔高度',
                value: `${altVals[0].toFixed(1)} m`,
                category: 'location',
                risk: 'medium',
              });
            }
          }
        }

        return {
          hasApp1Exif: true,
          tags,
          hasGps,
          rawSegmentBytes: segLength + 2,
        };
      }
    }

    offset += segLength;
  }

  return { hasApp1Exif: false, tags: [], hasGps: false, rawSegmentBytes: 0 };
}

/**
 * Extracts raw APP1 EXIF segment (including 0xFF 0xE1 and length bytes) from a JPEG buffer.
 */
export function extractApp1ExifSegment(buffer: ArrayBuffer): Uint8Array | null {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;

  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) break;
    const markerStart = offset;
    offset++;
    const marker = bytes[offset];
    offset++;
    if (marker === 0xda || marker === 0xd9) break;
    if (marker >= 0xd0 && marker <= 0xd7) continue;
    if (offset + 2 > bytes.length) break;
    const segLength = view.getUint16(offset, false);
    if (segLength < 2 || offset + segLength > bytes.length) break;

    if (
      marker === 0xe1 &&
      segLength > 8 &&
      bytes[offset + 2] === 0x45 &&
      bytes[offset + 3] === 0x78 &&
      bytes[offset + 4] === 0x69 &&
      bytes[offset + 5] === 0x66 &&
      bytes[offset + 6] === 0x00 &&
      bytes[offset + 7] === 0x00
    ) {
      return bytes.slice(markerStart, offset + segLength);
    }
    offset += segLength;
  }
  return null;
}

/**
 * Strips all APP1 EXIF segments from a JPEG buffer at the byte level.
 */
export function stripExifFromJpeg(buffer: ArrayBuffer): Uint8Array {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return bytes;

  const chunks: Uint8Array[] = [bytes.slice(0, 2)];
  let offset = 2;

  while (offset < bytes.length) {
    if (bytes[offset] !== 0xff || offset + 1 >= bytes.length) {
      chunks.push(bytes.slice(offset));
      break;
    }
    const markerStart = offset;
    const marker = bytes[offset + 1];
    if (marker === 0xda || marker === 0xd9) {
      chunks.push(bytes.slice(markerStart));
      break;
    }
    if (marker >= 0xd0 && marker <= 0xd7) {
      chunks.push(bytes.slice(markerStart, markerStart + 2));
      offset += 2;
      continue;
    }
    if (offset + 4 > bytes.length) {
      chunks.push(bytes.slice(markerStart));
      break;
    }
    const segLength = view.getUint16(offset + 2, false);
    const segEnd = offset + 2 + segLength;
    if (segLength < 2 || segEnd > bytes.length) {
      chunks.push(bytes.slice(markerStart));
      break;
    }
    const isExifApp1 =
      marker === 0xe1 &&
      segLength > 8 &&
      bytes[offset + 4] === 0x45 &&
      bytes[offset + 5] === 0x78 &&
      bytes[offset + 6] === 0x69 &&
      bytes[offset + 7] === 0x66;

    if (!isExifApp1) {
      chunks.push(bytes.slice(markerStart, segEnd));
    }
    offset = segEnd;
  }

  const totalLen = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(totalLen);
  let cursor = 0;
  for (const c of chunks) {
    out.set(c, cursor);
    cursor += c.length;
  }
  return out;
}

/**
 * Inserts a raw APP1 segment right after the JPEG SOI (0xFFD8) marker.
 */
export function insertApp1SegmentIntoJpeg(
  jpegBuffer: ArrayBuffer,
  app1Segment: Uint8Array
): Uint8Array {
  const cleaned = stripExifFromJpeg(jpegBuffer);
  if (cleaned.length < 2 || cleaned[0] !== 0xff || cleaned[1] !== 0xd8) {
    return cleaned;
  }
  const out = new Uint8Array(cleaned.length + app1Segment.length);
  out.set(cleaned.slice(0, 2), 0);
  out.set(app1Segment, 2);
  out.set(cleaned.slice(2), 2 + app1Segment.length);
  return out;
}

interface BinaryIfdField {
  tag: number;
  type: number;
  count: number;
  data: Uint8Array;
}

function encodeAsciiField(tag: number, text: string): BinaryIfdField {
  const buf = new Uint8Array(text.length + 1);
  for (let i = 0; i < text.length; i++) {
    buf[i] = text.charCodeAt(i) & 0x7f;
  }
  buf[text.length] = 0;
  return { tag, type: 2, count: buf.length, data: buf };
}

function encodeRationalsField(tag: number, pairs: Array<[number, number]>): BinaryIfdField {
  const buf = new Uint8Array(pairs.length * 8);
  const view = new DataView(buf.buffer);
  pairs.forEach(([num, den], idx) => {
    view.setUint32(idx * 8, num, true);
    view.setUint32(idx * 8 + 4, den, true);
  });
  return { tag, type: 5, count: pairs.length, data: buf };
}

function encodeLongField(tag: number, value: number): BinaryIfdField {
  const buf = new Uint8Array(4);
  new DataView(buf.buffer).setUint32(0, value, true);
  return { tag, type: 4, count: 1, data: buf };
}

function measureIfdBlock(fields: BinaryIfdField[]): number {
  let size = 2 + fields.length * 12 + 4;
  for (const f of fields) {
    if (f.data.length > 4) {
      size += f.data.length + (f.data.length % 2);
    }
  }
  return size;
}

function writeIfdBlock(
  target: Uint8Array,
  view: DataView,
  tiffStart: number,
  ifdOffset: number,
  fields: BinaryIfdField[]
): number {
  const sorted = [...fields].sort((a, b) => a.tag - b.tag);
  const base = tiffStart + ifdOffset;
  view.setUint16(base, sorted.length, true);
  let dataOffset = ifdOffset + 2 + sorted.length * 12 + 4;

  sorted.forEach((f, idx) => {
    const entryPos = base + 2 + idx * 12;
    view.setUint16(entryPos, f.tag, true);
    view.setUint16(entryPos + 2, f.type, true);
    view.setUint32(entryPos + 4, f.count, true);
    if (f.data.length <= 4) {
      target.set(f.data, entryPos + 8);
    } else {
      view.setUint32(entryPos + 8, dataOffset, true);
      target.set(f.data, tiffStart + dataOffset);
      dataOffset += f.data.length + (f.data.length % 2);
    }
  });

  // Next IFD offset = 0
  view.setUint32(base + 2 + sorted.length * 12, 0, true);
  return dataOffset;
}

/**
 * Builds a valid standard JPEG APP1 EXIF/GPS segment for the programmatic sample test photo.
 */
export function buildSampleExifApp1Segment(): Uint8Array {
  const exifFields: BinaryIfdField[] = [
    encodeAsciiField(0x9003, '2026:05:18 14:32:09'),
    encodeAsciiField(0xa431, 'SN-4700-9821-SAMPLE'),
    encodeAsciiField(0xa434, 'FE 35mm F1.4 GM'),
  ];

  const gpsFields: BinaryIfdField[] = [
    encodeAsciiField(0x0001, 'N'),
    encodeRationalsField(0x0002, [
      [31, 1],
      [14, 1],
      [182, 10],
    ]),
    encodeAsciiField(0x0003, 'E'),
    encodeRationalsField(0x0004, [
      [121, 1],
      [29, 1],
      [245, 10],
    ]),
    encodeRationalsField(0x0006, [[185, 10]]),
  ];

  const baseIfd0Fields: BinaryIfdField[] = [
    encodeAsciiField(0x010f, 'SuperCam Optical'),
    encodeAsciiField(0x0110, 'SC-7R Mark V'),
    encodeAsciiField(0x0131, 'Studio RAW 4.2'),
    encodeAsciiField(0x0132, '2026:05:18 14:32:09'),
    encodeAsciiField(0x013b, 'Sample Photographer'),
  ];

  // Add placeholder pointers to compute exact IFD0 size
  const ifd0Offset = 8;
  const ifd0Size = measureIfdBlock([
    ...baseIfd0Fields,
    encodeLongField(0x8769, 0),
    encodeLongField(0x8825, 0),
  ]);
  const exifOffset = ifd0Offset + ifd0Size;
  const exifSize = measureIfdBlock(exifFields);
  const gpsOffset = exifOffset + exifSize;
  const gpsSize = measureIfdBlock(gpsFields);
  const tiffTotalSize = gpsOffset + gpsSize;

  const ifd0Fields: BinaryIfdField[] = [
    ...baseIfd0Fields,
    encodeLongField(0x8769, exifOffset),
    encodeLongField(0x8825, gpsOffset),
  ];

  // Segment: 2 (marker 0xFFE1) + 2 (length) + 6 ("Exif\0\0") + tiffTotalSize
  const segPayloadLen = 2 + 6 + tiffTotalSize;
  const out = new Uint8Array(2 + segPayloadLen);
  const view = new DataView(out.buffer);

  out[0] = 0xff;
  out[1] = 0xe1;
  view.setUint16(2, segPayloadLen, false);
  // "Exif\0\0"
  out[4] = 0x45;
  out[5] = 0x78;
  out[6] = 0x69;
  out[7] = 0x66;
  out[8] = 0x00;
  out[9] = 0x00;

  const tiffStart = 10;
  // Little-endian TIFF header "II" + 42 + offset 8
  out[tiffStart] = 0x49;
  out[tiffStart + 1] = 0x49;
  view.setUint16(tiffStart + 2, 0x002a, true);
  view.setUint32(tiffStart + 4, ifd0Offset, true);

  writeIfdBlock(out, view, tiffStart, ifd0Offset, ifd0Fields);
  writeIfdBlock(out, view, tiffStart, exifOffset, exifFields);
  writeIfdBlock(out, view, tiffStart, gpsOffset, gpsFields);

  return out;
}

export function injectSampleExifIntoJpeg(jpegBuffer: ArrayBuffer): Uint8Array {
  const segment = buildSampleExifApp1Segment();
  return insertApp1SegmentIntoJpeg(jpegBuffer, segment);
}
