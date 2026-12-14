// Archive ZIP du paquet déployable (V0.3.2.x), sans dépendance : création, extraction et
// suppression de dossier. Utilisé par Build-Package.ps1 à la place de l'API ZIP de .NET
// Framework, limitée à 260 caractères de chemin sous Windows PowerShell 5.1 (dépendances de
// télémétrie aux chemins profonds). Entrées en « / » (lisibles sous Linux), compression deflate,
// format ZIP classique (moins de 65 535 entrées et de 4 Gio).
//   node scripts/zip.mjs create <dossier> <archive.zip>
//   node scripts/zip.mjs extract <archive.zip> <dossier>
//   node scripts/zip.mjs remove <dossier>
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { crc32, deflateRawSync, inflateRawSync } from 'node:zlib';

const [command, a, b] = process.argv.slice(2);

function* files(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* files(path);
    else if (entry.isFile()) yield path; // liens symboliques ignorés
  }
}

function create(dir, archive) {
  const root = resolve(dir);
  const chunks = [];
  const central = [];
  let offset = 0;
  for (const path of files(root)) {
    const name = Buffer.from(relative(root, path).split(sep).join('/'), 'utf8');
    const data = readFileSync(path);
    const packed = deflateRawSync(data, { level: 9 });
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0);
    header.writeUInt16LE(20, 4); // version requise
    header.writeUInt16LE(0x0800, 6); // noms en UTF-8
    header.writeUInt16LE(8, 8); // deflate
    header.writeUInt32LE(0, 10); // date et heure DOS (non significatives)
    header.writeUInt32LE(crc32(data), 14);
    header.writeUInt32LE(packed.length, 18);
    header.writeUInt32LE(data.length, 22);
    header.writeUInt16LE(name.length, 26);
    header.writeUInt16LE(0, 28);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(0x0314, 4); // créé par : Unix, version 2.0
    header.copy(entry, 6, 4, 26); // version, drapeaux, méthode, date, CRC, tailles
    entry.writeUInt16LE(name.length, 28);
    entry.writeUInt32LE((0o100644 << 16) >>> 0, 38); // droits Unix rw-r--r--
    entry.writeUInt32LE(offset, 42);
    chunks.push(header, name, packed);
    central.push(entry, name);
    offset += header.length + name.length + packed.length;
  }
  const count = central.length / 2;
  if (count > 0xffff || offset > 0xffffffff)
    throw Error('Archive trop grande pour le format ZIP classique.');
  const centralBuffer = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(count, 8);
  end.writeUInt16LE(count, 10);
  end.writeUInt32LE(centralBuffer.length, 12);
  end.writeUInt32LE(offset, 16);
  writeFileSync(archive, Buffer.concat([...chunks, centralBuffer, end]));
  console.log(`${count} fichiers archivés.`);
}

function extract(archive, dir) {
  const zip = readFileSync(archive);
  const endAt = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (endAt < 0) throw Error('Archive ZIP invalide.');
  const count = zip.readUInt16LE(endAt + 10);
  let at = zip.readUInt32LE(endAt + 16);
  const root = resolve(dir);
  for (let i = 0; i < count; i++) {
    if (zip.readUInt32LE(at) !== 0x02014b50) throw Error('Répertoire central invalide.');
    const method = zip.readUInt16LE(at + 10);
    const crc = zip.readUInt32LE(at + 16);
    const packedSize = zip.readUInt32LE(at + 20);
    const size = zip.readUInt32LE(at + 24);
    const nameLength = zip.readUInt16LE(at + 28);
    const extra = zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
    const local = zip.readUInt32LE(at + 42);
    const name = zip.toString('utf8', at + 46, at + 46 + nameLength);
    at += 46 + nameLength + extra;
    if (name.includes('\\')) throw Error(`Entrée avec « \\ » : ${name}`);
    const target = resolve(root, name);
    if (!target.startsWith(root + sep)) throw Error(`Entrée hors du dossier : ${name}`);
    const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    const packed = zip.subarray(start, start + packedSize);
    const data = method === 8 ? inflateRawSync(packed) : packed;
    if (data.length !== size || crc32(data) !== crc) throw Error(`Contenu altéré : ${name}`);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, data);
  }
  console.log(`${count} fichiers extraits, contrôles CRC réussis.`);
}

if (command === 'create') create(a, b);
else if (command === 'extract') extract(a, b);
else if (command === 'remove') rmSync(resolve(a), { recursive: true, force: true });
else throw Error('Usage : zip.mjs create|extract|remove …');
