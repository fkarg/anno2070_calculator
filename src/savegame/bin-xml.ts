export type BinNode = {
  tag: string;
  text?: string;
  bytes?: Uint8Array;
  children: BinNode[];
};

const BIN_MAGIC = 0x204e4942; // "BIN "
const END_MAGIC = 0x20444e45; // "END "
const MAP_MAGIC = 0x2050414d; // "MAP "
const SENTINEL = 0xffffffff;

const asciiDecoder = new TextDecoder('ascii');
const utf8Decoder = new TextDecoder('utf-8');

export function parseBinXml(bytes: Uint8Array): BinNode {
  if (bytes.length < 16) {
    throw new Error('Savegame world data is truncated.');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, true) !== BIN_MAGIC || view.getUint32(bytes.length - 8, true) !== END_MAGIC) {
    throw new Error('Savegame world data is not valid Anno 2070 BIN XML.');
  }

  const dictOffset = view.getUint32(bytes.length - 4, true);
  if (dictOffset < 4 || dictOffset + 8 > bytes.length - 8 || view.getUint32(dictOffset, true) !== MAP_MAGIC) {
    throw new Error('Savegame BIN XML tag map is corrupt.');
  }

  const tagCount = view.getUint32(dictOffset + 4, true);
  const tagNames = new Map<number, string>();
  let pos = dictOffset + 8;
  for (let i = 0; i < tagCount; i += 1) {
    const slen = bytes[pos++]!;
    const name = asciiDecoder.decode(bytes.subarray(pos, pos + slen - 1));
    pos += slen;
    const tagId = view.getUint32(pos, true);
    pos += 4;
    tagNames.set(tagId, name);
  }

  const root: BinNode = { tag: 'ROOT', children: [] };
  const stack: BinNode[] = [root];
  pos = 4;

  while (pos < dictOffset) {
    const tagId = view.getUint32(pos, true);
    pos += 4;
    if (tagId === SENTINEL) {
      if (stack.length > 1) stack.pop();
      continue;
    }

    const tag = tagNames.get(tagId) ?? `TAG_${tagId}`;
    const kind = view.getUint32(pos, true);
    pos += 4;

    if (kind === 0) {
      const node: BinNode = { tag, children: [] };
      stack[stack.length - 1]!.children.push(node);
      stack.push(node);
    } else if (kind === SENTINEL) {
      let end = pos;
      while (end < dictOffset && bytes[end] !== 0) end += 1;
      const text = utf8Decoder.decode(bytes.subarray(pos, end));
      pos = end + 1 + 4; // skip null terminator + 0xFFFFFFFF close tag
      stack[stack.length - 1]!.children.push({ tag, text, children: [] });
    } else {
      const slice = bytes.subarray(pos, pos + kind);
      pos += kind + 4; // skip payload + 0xFFFFFFFF close tag
      stack[stack.length - 1]!.children.push({ tag, bytes: slice, children: [] });
    }
  }

  return root.children[0] ?? root;
}

export function findChild(node: BinNode | undefined, tag: string): BinNode | undefined {
  return node?.children.find((child) => child.tag === tag);
}

export function readUint32At(bytes: Uint8Array | undefined, index: number): number {
  if (!bytes || (index + 1) * 4 > bytes.length) return 0;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return view.getUint32(index * 4, true);
}

export function decodeUtf16Field(bytes: Uint8Array | undefined): string {
  if (!bytes || bytes.length < 2) return '';
  const units: number[] = [];
  for (let i = 0; i + 1 < bytes.length; i += 2) {
    const code = bytes[i]! | (bytes[i + 1]! << 8);
    if (code === 0) break;
    units.push(code);
  }
  return String.fromCharCode(...units).trim();
}
