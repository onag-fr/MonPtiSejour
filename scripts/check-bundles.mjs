// Contrôle des builds (V0.4.4.0, décision du propriétaire du 17 décembre 2026) : refuse un build
// dont un module est compilé en double. Constaté sur ce poste (QUALITE.md, « Incidents
// d'environnement ») : backend avec des classes d'erreur en double (un 412 devenait un 500) et
// frontend avec react-router en double (« SettingsContext absent ») ; le test de démarrage ne le
// détecte pas. Chaque témoin doit apparaître exactement une fois dans le build.
// Usage : node scripts/check-bundles.mjs (builds présents) ; code de sortie 1 en cas de doublon.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** Témoins par build : expression cherchée et description. */
const TARGETS = [
  {
    dir: 'backend/dist',
    witnesses: [
      ['class HttpProblem ', 'HttpProblem (erreurs RFC 9457)'],
      ['class NotInitializedError ', 'NotInitializedError (stockage)'],
      ['class VersionConflictError ', 'VersionConflictError (configuration)'],
      ['class ScheduleConflictError ', 'ScheduleConflictError (planning)'],
      ['class StorageConflictError ', 'StorageConflictError (stockage)'],
    ],
  },
  ...['frontend/dist', 'frontend/dist-server', 'frontend/dist-demo'].map((dir) => ({
    dir,
    witnesses: [
      ['SettingsContext absent', 'contexte des paramètres (application)'],
      ['Unexpected Application Error', 'react-router'],
    ],
  })),
];

function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.m?js$/.test(name) ? [path] : [];
  });
}

const count = (text, needle) => text.split(needle).length - 1;

/** Doublons d'un build : liste de messages (vide si conforme). */
export function duplicates(dir, witnesses) {
  const texts = files(dir).map((f) => readFileSync(f, 'utf8'));
  return witnesses.flatMap(([needle, label]) => {
    const n = texts.reduce((t, text) => t + count(text, needle), 0);
    return n === 1 ? [] : [`${dir} : ${label} présent ${n} fois (1 attendu)`];
  });
}

const checked = TARGETS.filter((t) => existsSync(t.dir));
const problems = checked.flatMap((t) => duplicates(t.dir, t.witnesses));
for (const t of checked) console.log(`Build contrôlé : ${t.dir}`);
if (problems.length) {
  console.error(
    'Build défectueux (module compilé en double) : reconstruire.\n' + problems.join('\n'),
  );
  process.exit(1);
}
console.log('Aucun module compilé en double.');
