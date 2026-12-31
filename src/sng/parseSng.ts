import { translate } from "../i18n/runtime";
/**
 * Clone Hero / YARG `.sng` container (SNGPKG v1).
 * Little-endian header, key/value metadata, file index, then XOR-masked payloads.
 * File bytes are unmasked only when a caller asks for that entry.
 */

const MAGIC = "SNGPKG";
const HEADER_BYTES = 26;
const MAX_FILES = 512;
const MAX_METADATA = 256;

export class SngParseError extends Error {
  readonly code: "invalid" | "truncated";
  /** How many prefix bytes would be enough to finish the index, when known. */
  readonly needed: number | null;

  constructor(code: "invalid" | "truncated", message: string, needed: number | null = null) {
    super(message);
    this.name = translate("sngparseerror");
    this.code = code;
    this.needed = needed;
  }
}

export type SngEntry = {
  name: string;
  /** Offset of the masked payload from the start of the container. */
  offset: number;
  size: number;
};

export type SngPackage = {
  version: number;
  mask: Uint8Array;
  metadata: Record<string, string>;
  entries: SngEntry[];
};

export function parseSng(data: Uint8Array): SngPackage {
  if (data.length < HEADER_BYTES) {
    throw new SngParseError("truncated", translate("o_pacote_sng_esta_incompleto"), HEADER_BYTES);
  }
  const magic = ascii(data, 0, 6);
  if (magic !== MAGIC) {
    throw new SngParseError("invalid", translate("este_arquivo_nao_e_um_pacote_sng_cabecalho_sngpkg_ausent"));
  }
  const version = readU32(data, 6);
  if (version !== 1) {
    throw new SngParseError("invalid", translate("a_versao_deste_sng_nao_e_suportada"));
  }
  const mask = data.slice(10, 26);

  const metaLen = readU64(data, 26);
  const metaEnd = 34 + metaLen;
  if (metaEnd > data.length) {
    throw new SngParseError("truncated", translate("o_pacote_sng_esta_incompleto"), metaEnd);
  }
  const metaCount = readU64(data, 34);
  if (metaCount > MAX_METADATA) {
    throw new SngParseError("invalid", translate("o_indice_do_sng_esta_corrompido"));
  }
  let pos = 42;
  const metadata: Record<string, string> = {};
  for (let i = 0; i < metaCount; i++) {
    const pair = readPair(data, pos, metaEnd);
    metadata[pair.key] = pair.value;
    pos = pair.next;
  }
  if (pos !== metaEnd) {
    throw new SngParseError("invalid", translate("o_indice_do_sng_esta_corrompido"));
  }

  if (data.length < metaEnd + 8) {
    throw new SngParseError("truncated", translate("o_pacote_sng_esta_incompleto"), metaEnd + 8);
  }
  const indexLen = readU64(data, metaEnd);
  const indexEnd = metaEnd + 8 + indexLen;
  if (indexEnd > data.length) {
    throw new SngParseError("truncated", translate("o_pacote_sng_esta_incompleto"), indexEnd);
  }
  const fileCount = readU64(data, metaEnd + 8);
  if (fileCount > MAX_FILES) {
    throw new SngParseError("invalid", translate("o_indice_do_sng_esta_corrompido"));
  }
  pos = metaEnd + 16;
  const entries: SngEntry[] = [];
  for (let i = 0; i < fileCount; i++) {
    const entry = readEntry(data, pos, indexEnd);
    entries.push(entry.entry);
    pos = entry.next;
  }
  if (pos !== indexEnd) {
    throw new SngParseError("invalid", translate("o_indice_do_sng_esta_corrompido"));
  }

  return { version, mask, metadata, entries };
}

/** Unmask one file. The same XOR masks and unmasks a byte. */
export function readSngEntry(data: Uint8Array, mask: Uint8Array, entry: SngEntry): Uint8Array {
  if (mask.length !== 16) {
    throw new SngParseError("invalid", translate("o_indice_do_sng_esta_corrompido"));
  }
  if (entry.size < 0 || entry.offset < 0 || entry.size > data.length || entry.offset > data.length - entry.size) {
    throw new SngParseError("truncated", translate("o_arquivo_no_sng_esta_incompleto", { v0: entry.name }));
  }
  const out = new Uint8Array(entry.size);
  for (let i = 0; i < entry.size; i++) {
    out[i] = data[entry.offset + i]! ^ mask[i & 15]! ^ (i & 0xff);
  }
  return out;
}

/** `[song]` ini text. Metadata is the song.ini the container does not store as a file. */
export function songIniFromMetadata(metadata: Record<string, string>): string {
  const lines = ["[song]"];
  for (const [rawKey, rawValue] of Object.entries(metadata)) {
    const key = rawKey.trim().toLowerCase();
    if (!key || /[=;\r\n\0]/.test(key)) continue;
    const value = rawValue.replace(/[\r\n\0]/g, " ").trim();
    lines.push(translate("msg_22cfbc4b", { key, value }));
  }
  return lines.length === 1 ? "" : `${lines.join("\n")}\n`;
}

function readPair(data: Uint8Array, pos: number, end: number): { key: string; value: string; next: number } {
  const keyLen = readI32(data, pos, end);
  const keyStart = pos + 4;
  const keyEnd = keyStart + keyLen;
  const valueLen = readI32(data, keyEnd, end);
  const valueStart = keyEnd + 4;
  const valueEnd = valueStart + valueLen;
  if (valueEnd > end) throw new SngParseError("invalid", translate("o_indice_do_sng_esta_corrompido"));
  return { key: utf8(data, keyStart, keyEnd), value: utf8(data, valueStart, valueEnd), next: valueEnd };
}

function readEntry(data: Uint8Array, pos: number, end: number): { entry: SngEntry; next: number } {
  if (pos >= end) throw new SngParseError("invalid", translate("o_indice_do_sng_esta_corrompido"));
  const nameLen = data[pos]!;
  const nameStart = pos + 1;
  const nameEnd = nameStart + nameLen;
  if (nameLen === 0 || nameEnd + 16 > end) {
    throw new SngParseError("invalid", translate("o_indice_do_sng_esta_corrompido"));
  }
  const name = utf8(data, nameStart, nameEnd);
  if (!name || name.includes("\0")) {
    throw new SngParseError("invalid", translate("o_indice_do_sng_esta_corrompido"));
  }
  const size = readU64(data, nameEnd);
  const offset = readU64(data, nameEnd + 8);
  return { entry: { name, offset, size }, next: nameEnd + 16 };
}

function readI32(data: Uint8Array, offset: number, end: number): number {
  if (offset < 0 || offset + 4 > end || offset + 4 > data.length) {
    throw new SngParseError("invalid", translate("o_indice_do_sng_esta_corrompido"));
  }
  const value = view(data).getInt32(offset, true);
  if (value < 0) throw new SngParseError("invalid", translate("o_indice_do_sng_esta_corrompido"));
  return value;
}

function readU32(data: Uint8Array, offset: number): number {
  return view(data).getUint32(offset, true);
}

function readU64(data: Uint8Array, offset: number): number {
  if (offset < 0 || offset + 8 > data.length) {
    throw new SngParseError("truncated", translate("o_pacote_sng_esta_incompleto"), offset + 8);
  }
  const value = view(data).getBigUint64(offset, true);
  if (value > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new SngParseError("invalid", translate("o_sng_tem_um_tamanho_que_o_navegador_nao_consegue_ler"));
  }
  return Number(value);
}

function view(data: Uint8Array): DataView {
  return new DataView(data.buffer, data.byteOffset, data.byteLength);
}

function ascii(data: Uint8Array, offset: number, length: number): string {
  let text = "";
  for (let i = 0; i < length; i++) text += String.fromCharCode(data[offset + i]!);
  return text;
}

function utf8(data: Uint8Array, start: number, end: number): string {
  return new TextDecoder("utf-8", { fatal: false }).decode(data.subarray(start, end));
}
