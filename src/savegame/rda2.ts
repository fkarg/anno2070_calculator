import { inflateSync } from 'fflate';

const RDA2_MAGIC = 'Resource File V2.0';
const RDA2_FIRST_BLOCK_OFFSET = 0x414;
const RDA2_ENTRY_SIZE = 540;
const RDA2_NAME_BYTES = 520;
const ZZZZ_MAGIC = 0x5a5a5a5a;

function decodeUtf16Le(bytes: Uint8Array): string {
  const codeUnits: number[] = [];
  for (let i = 0; i + 1 < bytes.length; i += 2) {
    const unit = bytes[i]! | (bytes[i + 1]! << 8);
    if (unit === 0) break;
    codeUnits.push(unit);
  }
  return String.fromCharCode(...codeUnits);
}

// Anno 2070 wraps zlib streams with a 4-byte "ZZZZ" magic and a uint32
// uncompressed length, and often flushes with Z_SYNC_FLUSH (no final Adler-32
// trailer). Stripping the 2-byte zlib header lets fflate.inflateSync decode
// both standard and sync-flushed streams cleanly.
export function decompressZzzz(bytes: Uint8Array): Uint8Array {
  if (bytes.length < 10) return bytes;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, true) !== ZZZZ_MAGIC) return bytes;
  const expectedSize = view.getUint32(4, true);
  // Skip 8-byte ZZZZ header + 2-byte zlib header (0x78 0x??).
  const rawDeflate = bytes.subarray(10);
  const out = new Uint8Array(expectedSize);
  return inflateSync(rawDeflate, { out });
}

export function unpackRda2(bytes: Uint8Array): Map<string, Uint8Array> {
  if (bytes.length < RDA2_FIRST_BLOCK_OFFSET + 4) {
    throw new Error('File is too small to be an Anno 2070 savegame.');
  }
  const magic = decodeUtf16Le(bytes.subarray(0, 40));
  if (magic !== RDA2_MAGIC) {
    throw new Error('File is not an Anno 2070 .sww savegame (expected RDA 2.0 header).');
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pos = view.getUint32(RDA2_FIRST_BLOCK_OFFSET, true);
  const files = new Map<string, Uint8Array>();

  while (pos + 20 <= bytes.length) {
    const flags = view.getUint32(pos, true);
    const fileCount = view.getUint32(pos + 4, true);
    const dirSize = view.getUint32(pos + 8, true);
    const uncompDirSize = view.getUint32(pos + 12, true);
    const nextPos = view.getUint32(pos + 16, true);

    if (dirSize > pos) {
      throw new Error('Corrupt RDA 2.0 directory offset in savegame.');
    }
    let dirBytes = bytes.subarray(pos - dirSize, pos);
    if ((flags & 1) !== 0) {
      dirBytes = inflateSync(dirBytes.subarray(2), { out: new Uint8Array(uncompDirSize) });
    }
    const dirView = new DataView(dirBytes.buffer, dirBytes.byteOffset, dirBytes.byteLength);
    for (let i = 0; i < fileCount; i += 1) {
      const off = i * RDA2_ENTRY_SIZE;
      if (off + RDA2_ENTRY_SIZE > dirBytes.length) break;
      const name = decodeUtf16Le(dirBytes.subarray(off, off + RDA2_NAME_BYTES));
      const fOff = dirView.getUint32(off + RDA2_NAME_BYTES, true);
      const fComp = dirView.getUint32(off + RDA2_NAME_BYTES + 4, true);
      const fUncomp = dirView.getUint32(off + RDA2_NAME_BYTES + 8, true);
      if (fOff + fComp > bytes.length) {
        throw new Error(`Corrupt RDA 2.0 entry "${name}" in savegame.`);
      }
      let content = bytes.subarray(fOff, fOff + fComp);
      if ((flags & 1) !== 0) {
        content = inflateSync(content.subarray(2), { out: new Uint8Array(fUncomp) });
      }
      files.set(name.replace(/\\/g, '/'), content);
    }

    if (nextPos <= pos || nextPos >= bytes.length) break;
    pos = nextPos;
  }

  return files;
}
