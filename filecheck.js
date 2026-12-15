// Equalis — fayl turini kengaytmasidan emas, ichidan aniqlash
'use strict';
const fs = require('fs');

function sniff(file) {
  const fd = fs.openSync(file, 'r');
  try {
    const size = fs.fstatSync(fd).size;
    const b = Buffer.alloc(Math.min(size, 65536));
    fs.readSync(fd, b, 0, b.length, 0);
    const ascii = (s, at = 0) => b.subarray(at, at + s.length).toString('latin1') === s;
    if (ascii('%PDF-')) return 'pdf';
    if (ascii('ftyp', 4)) return ascii('M4A', 8) ? 'm4a' : ascii('qt  ', 8) ? 'mov' : 'mp4';
    if (b.length > 4 && b.readUInt32BE(0) === 0x1A45DFA3) return b.includes('webm') ? 'webm' : 'mkv';
    if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from('D0CF11E0A1B11AE1', 'hex'))) return contains(fd, size, Buffer.from('WordDocument', 'utf16le')) ? 'doc' : 'ole';
    if (ascii('PK\x03\x04')) return contains(fd, size, Buffer.from('word/document.xml')) ? 'docx' : 'zip';
    if (ascii('RIFF') && ascii('WAVE', 8)) return 'wav';
    if (ascii('OggS')) return 'ogg';
    if (ascii('ID3') || (b.length > 2 && b[0] === 0xFF && (b[1] & 0xE6) === 0xE2)) return 'mp3';
    if (/^﻿?WEBVTT(\s|$)/.test(b.toString('utf8').slice(0, 20))) return 'vtt';
    return null;
  } finally { fs.closeSync(fd); }
}
function contains(fd, size, needle) {
  const CH = 1 << 20, buf = Buffer.alloc(CH + needle.length);
  for (let pos = 0; pos < size; pos += CH) {
    const n = fs.readSync(fd, buf, 0, buf.length, pos);
    if (buf.subarray(0, n).includes(needle)) return true;
  }
  return false;
}
module.exports = { sniff };
