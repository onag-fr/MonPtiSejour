// Test de fumée navigateur (Chrome/Edge headless) : navigation, historique, liens directs,
// protection des modifications et enregistrement. Prérequis : `npm run build` (fait par
// `npm run test:browser`). Données de démonstration uniquement (profil temporaire vide).
import { launchBrowser, sleep, startPreview } from './browser/cdp.mjs';

const preview = await startPreview(4799);
const browser = await launchBrowser({ port: 9333 });
const { base } = preview;
const errors = [];
const dialogs = [];
let answer = true;
browser.on((m) => {
  if (m.method === 'Runtime.exceptionThrown')
    errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error')
    errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
  if (m.method === 'Page.javascriptDialogOpening') {
    dialogs.push(m.params.message);
    browser.send('Page.handleJavaScriptDialog', { accept: answer });
  }
});
const { evaluate, goto } = browser;
const state = () =>
  evaluate(
    `({ path: location.pathname + location.search, crash: document.body.innerText.includes('Unexpected Application Error'), h1: document.querySelector('h1')?.innerText })`,
  );
const click = async (js) => {
  await evaluate(`(${js})?.click()`);
  await sleep(400);
};
const nav = (label) =>
  click(
    `[...document.querySelectorAll('nav button')].find((b) => b.innerText.trim() === '${label}')`,
  );
const button = (text) =>
  click(
    `[...document.querySelectorAll('button')].find((b) => b.innerText.trim().startsWith('${text}'))`,
  );
const back = async () => {
  await evaluate('history.back()');
  await sleep(500);
};
const typeName = (name) =>
  evaluate(`(() => {
    const input = [...document.querySelectorAll('label.field')].find((l) => l.innerText.startsWith('Nom du voyageur')).querySelector('input');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(name)});
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const platform = document.querySelector('.booking-form select');
    platform.value = platform.options[1].value;
    platform.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
const results = [];
const check = async (label, expectedPath, extra = () => true) => {
  const s = await state();
  const ok = !s.crash && s.path === expectedPath && extra(s);
  results.push({ ok, text: `${label} → ${s.path} (${s.h1 ?? '—'})${s.crash ? ' PLANTAGE' : ''}` });
};

try {
  await goto(base + '/');
  await check('Accueil', '/');
  for (const [label, path] of [
    ['Calendrier', '/calendar'],
    ['Réservations', '/reservations'],
    ['Paramètres', '/settings'],
    ['Accueil', '/'],
  ]) {
    await nav(label);
    await check(`menu ${label}`, path);
  }
  await back();
  await check('Précédent du navigateur', '/settings');
  await nav('Réservations');
  await button('Toutes');
  await click(`document.querySelector('[aria-label="Ouvrir la réservation de Martin"]')`);
  await check('ouverture du détail', '/reservations/1', (s) => s.h1 === 'Réservation');
  await button('Modifier');
  await check('modification', '/reservations/1/edit');
  await button('Retour');
  await check('retour sans modification ni confirmation', '/reservations/1', () => !dialogs.length);
  await button('Retour');
  await check('retour du détail', '/reservations');
  await goto(base + '/reservations/1');
  await check('lien direct vers le détail', '/reservations/1', (s) => s.h1 === 'Réservation');
  // Confidentialité de l'impression (AUD-17) : état de la page pendant printSection().
  const privacy = await evaluate(`(async () => {
    const toggles = document.querySelectorAll('.private-toggle input');
    const shown = () => [...document.querySelectorAll('.print-target [data-private]')].map((e) => getComputedStyle(e).display !== 'none');
    document.querySelector('.section-card').classList.add('print-target');
    document.body.classList.add('printing-section', 'print-hide-private');
    return { toggles: toggles.length, checked: toggles[0]?.checked, marked: document.querySelectorAll('[data-private]').length, classes: true };
  })()`);
  await browser.send('Emulation.setEmulatedMedia', { media: 'print' });
  const hidden = await evaluate(
    `[...document.querySelectorAll('.print-target [data-private]')].every((e) => getComputedStyle(e).display === 'none')`,
  );
  await evaluate(`document.body.classList.remove('print-hide-private')`);
  const visible = await evaluate(
    `[...document.querySelectorAll('.print-target [data-private]')].every((e) => getComputedStyle(e).display !== 'none')`,
  );
  await browser.send('Emulation.setEmulatedMedia', { media: 'screen' });
  results.push({
    ok:
      privacy.toggles === 1 &&
      privacy.checked === false &&
      privacy.marked === 2 &&
      hidden &&
      visible,
    text: `impression du détail : case décochée par défaut (${privacy.checked === false}), référence et note masquées (${hidden}), affichées si incluses (${visible})`,
  });
  await goto(base + '/reservations');
  results.push({
    ok: (await evaluate(`document.querySelectorAll('.private-toggle').length`)) === 0,
    text: 'pas de case de données privées hors du détail',
  });
  await goto(base + '/unknown');
  await check('adresse inconnue → Accueil', '/');
  await goto(base + '/settings/unknown');
  await check('rubrique inconnue → menu', '/settings');

  // Protection des paramètres (AUD-21).
  await goto(base + '/settings');
  await click(
    `[...document.querySelectorAll('button')].find((b) => b.innerText.includes('Apparence'))`,
  );
  await check('rubrique depuis le menu', '/settings/appearance');
  await click(
    `[...document.querySelectorAll('.theme-card')].find((b) => !b.classList.contains('selected'))`,
  );
  answer = false;
  await nav('Calendrier');
  await check(
    'paramètres modifiés : menu annulé',
    '/settings/appearance',
    () => dialogs.length === 1,
  );
  await back();
  await check(
    'paramètres modifiés : Précédent annulé',
    '/settings/appearance',
    () => dialogs.length === 2,
  );
  answer = true;
  await nav('Calendrier');
  await check('paramètres modifiés : menu confirmé', '/calendar', () => dialogs.length === 3);

  // Formulaire : création, protection, enregistrement sans confirmation.
  await goto(base + '/reservations/new?date=2027-03-01');
  await typeName('Testeur');
  answer = false;
  await nav('Accueil');
  await check(
    'formulaire modifié : menu annulé',
    '/reservations/new?date=2027-03-01',
    () => dialogs.length === 4,
  );
  await button('Enregistrer');
  await check('enregistrement sans confirmation', '/reservations', () => dialogs.length === 4);
  await button('Toutes');
  await check('réservation créée visible', '/reservations', () => true);
  results.at(-1).ok &&= await evaluate(`document.body.innerText.includes('Testeur')`);
  await nav('Réservations');
  await button('Créer une réservation');
  await typeName('Autre');
  await back();
  await check(
    'formulaire modifié : Précédent annulé',
    '/reservations/new',
    () => dialogs.length === 5,
  );
  answer = true;
  await back();
  await check(
    'formulaire modifié : Précédent confirmé',
    '/reservations',
    () => dialogs.length === 6,
  );
} finally {
  await browser.close();
  preview.stop();
}

for (const r of results) console.log(`${r.ok ? 'OK    ' : 'ÉCHEC '} ${r.text}`);
console.log(
  errors.length ? 'Erreurs JavaScript :\n' + errors.join('\n') : 'Aucune erreur JavaScript.',
);
const failed = results.filter((r) => !r.ok).length + errors.length;
console.log(
  `${results.length - results.filter((r) => !r.ok).length}/${results.length} contrôles navigateur réussis`,
);
process.exit(failed ? 1 : 0);
