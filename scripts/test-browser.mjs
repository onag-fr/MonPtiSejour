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
  // Accessibilité (AUD-22) : sélecteur de dates au clavier.
  const codes = {
    ArrowLeft: 37,
    ArrowUp: 38,
    ArrowRight: 39,
    ArrowDown: 40,
    PageUp: 33,
    PageDown: 34,
    Home: 36,
    End: 35,
    Escape: 27,
    Enter: 13,
  };
  const press = async (key) => {
    for (const type of ['keyDown', 'keyUp'])
      await browser.send('Input.dispatchKeyEvent', {
        type,
        key,
        code: key,
        windowsVirtualKeyCode: codes[key],
        // Entrée active le bouton focalisé seulement si le caractère est transmis.
        ...(key === 'Enter' && type === 'keyDown' ? { text: String.fromCharCode(13) } : {}),
      });
    await sleep(250);
  };
  const focused = () =>
    evaluate(
      `({ date: document.activeElement?.dataset.date ?? null, trigger: document.activeElement?.classList.contains('date-trigger'), open: !!document.querySelector('.date-popup') })`,
    );
  await goto(base + '/reservations/new?date=2027-03-01');
  await click(`document.querySelector('.date-trigger')`);
  const k0 = await focused();
  await press('ArrowRight');
  const k1 = await focused();
  await press('ArrowDown');
  const k2 = await focused();
  await press('PageDown');
  const k3 = await focused();
  await press('Escape');
  const k4 = await focused();
  results.push({
    ok:
      k0.date === '2027-03-01' &&
      k1.date === '2027-03-02' &&
      k2.date === '2027-03-09' &&
      k3.date === '2027-04-09' &&
      !k4.open &&
      k4.trigger,
    text: `sélecteur de dates au clavier : ouverture ${k0.date}, → ${k1.date}, ↓ ${k2.date}, Page suivante ${k3.date}, Échap → focus sur le bouton (${k4.trigger})`,
  });
  await click(`document.querySelector('.date-trigger')`);
  await press('ArrowRight');
  await press('Enter');
  const k5 = await focused();
  const chosen = await evaluate(`document.querySelector('.date-trigger').innerText.trim()`);
  results.push({
    ok: !k5.open && k5.trigger && chosen === '2 mars 2027',
    text: `sélection au clavier : ${chosen}, sélecteur fermé, focus sur le bouton (${k5.trigger})`,
  });
  // Contraste du texte des bandes du calendrier.
  await goto(base + '/calendar');
  const bands = await evaluate(`(() => {
    const lum = (rgb) => rgb.match(/\\d+/g).slice(0, 3).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
    return [...document.querySelectorAll('.calendar-band')].map((b) => { const cs = getComputedStyle(b); const [h, l] = [lum(cs.backgroundColor), lum(cs.color)].sort((x, y) => y - x); return (h + 0.05) / (l + 0.05); });
  })()`);
  results.push({
    ok: bands.length > 0 && bands.every((r) => r >= 4.5),
    text: `contraste des ${bands.length} bandes du calendrier ≥ 4,5:1 (minimum ${Math.min(...bands).toFixed(2)})`,
  });
  // Avertissement de contraste du thème.
  await goto(base + '/settings/appearance');
  await evaluate(`(() => {
    const input = document.querySelector('input[aria-label="Couleur principale : code hexadécimal"]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '#dddddd');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await sleep(300);
  const warning = await evaluate(
    `[...document.querySelectorAll('.notice[role="alert"]')].map((p) => p.innerText).join(' ')`,
  );
  results.push({
    ok: warning.includes('Contraste insuffisant pour la couleur principale'),
    text: `avertissement de contraste du thème : « ${warning.slice(0, 70)}… »`,
  });
  answer = true;
  await goto(base + '/unknown');
  await check('adresse inconnue → Accueil', '/');
  await goto(base + '/settings/unknown');
  await check('rubrique inconnue → menu', '/settings');

  // Protection des paramètres (AUD-21). Compteur remis à zéro : la page de thème modifiée
  // ci-dessus a pu déclencher l'alerte de sortie du navigateur.
  dialogs.length = 0;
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
