// Test de fumée navigateur (Chrome/Edge headless) : navigation, historique, liens directs,
// protection des modifications et enregistrement. Prérequis : `npm run build` (fait par
// `npm run test:browser`). Données de démonstration uniquement (profil temporaire vide).
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launchBrowser, sleep, startServer } from './browser/cdp.mjs';

// Suite principale sur le build de démonstration (données fictives, horloge simulée), servi par
// `vite preview` ou, avec --server=api, par le backend Express (V0.3.2.0).
const viaApi = process.argv.includes('--server=api');
const preview = await startServer(4799, 'dist-demo');
let normal;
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
  // Politique de sécurité du contenu (Helmet, --server=api) : toute violation est une erreur.
  if (m.method === 'Log.entryAdded' && /Content Security Policy/i.test(m.params.entry.text))
    errors.push('Politique de sécurité du contenu : ' + m.params.entry.text);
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
    // Libellé exact en priorité, sinon début du libellé.
    `((bs) => bs.find((b) => b.innerText.trim() === '${text}') ?? bs.find((b) => b.innerText.trim().startsWith('${text}')))([...document.querySelectorAll('button')])`,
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
// Liste des réservations : statut « Toutes » (liste déroulante depuis V0.2.9.5).
const showAll = async () => {
  await evaluate(
    `(() => { const s = [...document.querySelectorAll('label.field')].find((l) => l.innerText.trim().startsWith('Statut'))?.querySelector('select'); if (s) { s.value = 'all'; s.dispatchEvent(new Event('change', { bubbles: true })); } })()`,
  );
  await sleep(300);
};
const results = [];
const check = async (label, expectedPath, extra = () => true) => {
  const s = await state();
  const ok = !s.crash && s.path === expectedPath && extra(s);
  results.push({ ok, text: `${label} → ${s.path} (${s.h1 ?? '—'})${s.crash ? ' PLANTAGE' : ''}` });
};

try {
  await goto(base + '/');
  await check('Accueil', '/');
  results.push({
    ok:
      (
        await evaluate(`document.querySelector('.notice[role="note"]')?.innerText ?? ''`)
      ).startsWith('Mode démonstration') &&
      (await evaluate(`!!document.querySelector('.demo-clock')`)),
    text: 'démonstration : bandeau et horloge simulée affichés',
  });
  for (const [label, path] of [
    ['Calendrier', '/calendar'],
    ['Réservations', '/reservations'],
    ['Revenus', '/revenue'],
    ['Paramètres', '/settings'],
    ['Accueil', '/'],
  ]) {
    await nav(label);
    await check(`menu ${label}`, path);
  }
  await back();
  await check('Précédent du navigateur', '/settings');
  await nav('Calendrier');
  await click(`document.querySelector('header a.brand-home')`);
  await check('logo du bandeau → Accueil', '/', () => true);
  results.at(-1).ok &&=
    (await evaluate(`document.querySelector('header a.brand-home').getAttribute('aria-label')`)) ===
    'Accueil';
  await nav('Réservations');
  await showAll();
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
  // Exports (décision du propriétaire, V0.2.8.4) : référence et note toujours incluses, sans case.
  await button('Modifier');
  await evaluate(`(() => {
    const set = (el, v) => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
    set([...document.querySelectorAll('label.field')].find((l) => l.innerText.startsWith('Référence')).querySelector('input'), 'REF-TEST');
    set(document.querySelector('.booking-form textarea'), 'Note de test');
  })()`);
  await sleep(300);
  await button('Enregistrer');
  await click(`document.querySelector('[aria-label="Partager les informations"]')`);
  const exported = await evaluate(
    `({ toggles: document.querySelectorAll('.section-actions input, .share-dialog input[type=checkbox]').length, share: document.querySelector('[aria-label="Aperçu du partage"]').value })`,
  );
  const included = exported.share.includes('REF-TEST') && exported.share.includes('Note de test');
  results.push({
    ok: exported.toggles === 0 && included,
    text: `exports du détail : aucune case, référence et note incluses dans le partage (${included})`,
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
  // Texte blanc sur les bandes de toutes les plateformes (décision du propriétaire, V0.2.8.4).
  await goto(base + '/calendar');
  const bandColors = await evaluate(
    `[...document.querySelectorAll('.calendar-band')].map((b) => getComputedStyle(b).color)`,
  );
  results.push({
    ok: bandColors.length > 0 && bandColors.every((c) => c === 'rgb(255, 255, 255)'),
    text: `texte blanc sur les ${bandColors.length} bandes du calendrier`,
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
  await showAll();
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

  // Audit d'accessibilité axe-core (WCAG 2.1 A/AA et bonnes pratiques) sur toutes les pages.
  // Exception acceptée par le propriétaire : contraste du texte blanc des bandes du calendrier.
  answer = true;
  const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
  const audited = [];
  const auditedPaths = [
    '/',
    '/calendar',
    '/reservations',
    '/reservations/1',
    '/reservations/new',
    '/revenue',
    '/revenue/details',
    '/revenue/platforms',
    '/settings',
    ...[
      'branding',
      'accommodation',
      'schedule',
      'platforms',
      'appearance',
      'backup',
      'options',
      'pricing',
    ].map((r) => '/settings/' + r),
  ];
  for (const path of auditedPaths) {
    await goto(base + path);
    await evaluate(axe);
    const found =
      await evaluate(`axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] }).then((r) => r.violations
      .map((v) => ({ ...v, nodes: v.nodes.filter((n) => !(v.id === 'color-contrast' && n.target.join(' ').includes('calendar-band'))) }))
      .filter((v) => v.nodes.length)
      .map((v) => \`\${v.impact} \${v.id} ×\${v.nodes.length} (\${v.nodes[0].target.join(' ')})\`))`);
    audited.push(...found.map((v) => `${path} : ${v}`));
  }
  results.push({
    ok: audited.length === 0,
    text: `accessibilité axe-core sur ${auditedPaths.length} pages : ${audited.length ? audited.join(' ; ') : 'aucune violation'}`,
  });

  // Parcours complets (AUD-23).
  const fill = (tab, label, value) =>
    tab.evaluate(`(() => {
      const el = [...document.querySelectorAll('label.field, .settings-field')].find((l) => l.innerText.trim().startsWith(${JSON.stringify(label)}))?.querySelector('input, textarea');
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, ${JSON.stringify(value)});
      el.dispatchEvent(new Event('input', { bubbles: true }));
      const platform = document.querySelector('.booking-form select');
      if (platform && !platform.value) { platform.value = platform.options[1].value; platform.dispatchEvent(new Event('change', { bubbles: true })); }
    })()`);
  const textOf = (tab = browser) => tab.evaluate('document.body.innerText');
  // Paramètres : enregistrement.
  await goto(base + '/settings/branding');
  await evaluate(
    `(() => { const i = document.querySelector('input[aria-label="Nom de l’hébergement"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'Maison Test'); i.dispatchEvent(new Event('input', { bubbles: true })); })()`,
  );
  await button('Enregistrer');
  results.push({
    ok:
      (await textOf()).includes('Paramètres enregistrés.') &&
      (await evaluate(`document.querySelector('header small').innerText`)).includes('Maison Test'),
    text: 'paramètres : enregistrement et nom de l’hébergement mis à jour dans l’en-tête',
  });
  // Plateformes : ajout visible dans les filtres.
  await goto(base + '/settings/platforms');
  await button('+ Ajouter une plateforme');
  await button('Enregistrer');
  await goto(base + '/reservations');
  results.push({
    ok: await evaluate(
      `[...document.querySelectorAll('.list-filter-bar option')].some((o) => o.textContent === 'Nouvelle plateforme 4')`,
    ),
    text: 'plateformes : ajout proposé dans le filtre de plateforme de la liste',
  });
  {
    const pick = (label, value) =>
      evaluate(
        `(() => { const s = [...document.querySelectorAll('label.field')].find((l) => l.innerText.trim().startsWith(${JSON.stringify(label)})).querySelector('select'); s.value = ${JSON.stringify(value)}; s.dispatchEvent(new Event('change', { bubbles: true })); })()`,
      );
    const count = async () => Number((await textOf()).match(/(\d+) réservation\(s\)/)?.[1] ?? -1);
    await showAll();
    const allCount = await count();
    await pick('Plateforme', 'Airbnb');
    await sleep(300);
    const airbnbCount = await count();
    const expected = JSON.parse(
      await evaluate(`localStorage.getItem('lcds-host-manager-v1:demonstration')`),
    ).bookings.filter((b) => b.platform === 'Airbnb').length;
    await pick('Statut', 'future');
    await sleep(300);
    const futureAirbnb = await count();
    await nav('Calendrier');
    await nav('Réservations');
    const kept = await evaluate(
      `[...document.querySelectorAll('.list-filter-bar select')].map((s) => s.value).join('|')`,
    );
    await pick('Plateforme', '');
    await nav('Calendrier');
    const legendAll = await evaluate(`document.querySelectorAll('.platform-legend li').length`);
    const bandsAll = await evaluate(`document.querySelectorAll('.calendar-band').length`);
    await pick('Plateforme', 'Booking');
    await sleep(300);
    const legendOne = await evaluate(`document.querySelector('.platform-legend').innerText.trim()`);
    const bandsOne = await evaluate(`document.querySelectorAll('.calendar-band').length`);
    const checkboxes = await evaluate(`document.querySelectorAll('.platform-checkbox').length`);
    await pick('Plateforme', '');
    results.push({
      ok:
        allCount > airbnbCount &&
        airbnbCount === expected &&
        futureAirbnb <= airbnbCount &&
        kept === 'future|Airbnb' &&
        legendAll >= 3 &&
        legendOne === 'Booking' &&
        bandsOne < bandsAll &&
        checkboxes === 0,
      text: `filtres en listes déroulantes : statut et plateforme (${allCount} → ${airbnbCount} Airbnb), conservés ; calendrier filtré (${bandsAll} → ${bandsOne} bandes) avec légende`,
    });
  }
  // Tarification (V0.2.9.0) : saisie, enregistrement, conservation, saisie invalide bloquante.
  const setInput = (label, value) =>
    evaluate(
      `(() => { const i = document.querySelector('input[aria-label="${label}"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(value)}); i.dispatchEvent(new Event('input', { bubbles: true })); })()`,
    );

  // Tarification du formulaire (V0.2.9.1) : exemple de contrôle, valeur saisie et retour aux
  // paramètres, changement de plateforme, montant à vérifier, saisie invalide, mode non renseigné.
  const chooseSelect = (js, value) =>
    evaluate(
      `(() => { const s = ${js}; s.value = ${JSON.stringify(value)}; s.dispatchEvent(new Event('change', { bubbles: true })); })()`,
    );
  const platformSelect = `document.querySelector('.booking-form select')`;
  const modeSelect = `[...document.querySelectorAll('select')].find((s) => s.querySelector('option[value="actual"]'))`;
  const flatText = async () => (await textOf()).replace(/\s+/g, ' ');
  const summaryText = async () =>
    (await evaluate(`document.querySelector('.pricing-summary')?.innerText ?? ''`)).replace(
      /\s+/g,
      ' ',
    );
  await goto(base + '/reservations/new?date=2027-03-04');
  await fill(browser, 'Nom du voyageur', 'Tarif');
  await chooseSelect(platformSelect, 'Booking');
  await click(
    `[...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? '').startsWith('Date de départ'))`,
  );
  await click(`document.querySelector('[data-date="2027-03-07"]')`);
  const example = await summaryText();
  await setInput('Nuit en semaine (€)', '100');
  await sleep(200);
  const manual = await summaryText();
  const resetShown = await evaluate(`!!document.querySelector('.pricing-reset')`);
  await button('↺ Revenir aux paramètres');
  const rateRestored = await evaluate(
    `({ value: document.querySelector('input[aria-label="Nuit en semaine (€)"]').value, reset: !!document.querySelector('.pricing-reset') })`,
  );
  await chooseSelect(platformSelect, 'Airbnb');
  await sleep(200);
  const airbnb = await summaryText();
  await click(`[...document.querySelectorAll('.pricing-check input')][0]`);
  await setInput('Commission réelle (€)', '80');
  await chooseSelect(platformSelect, 'Booking');
  await sleep(200);
  const reviewNotice = await textOf();
  const afterReview = await summaryText();
  results.push({
    ok:
      [
        '1 nuit × 129,00 € + 2 nuits × 149,00 €',
        '497,00 €',
        'Commission HT (15 %) 74,55 €',
        'TVA sur commission (20 %) 14,91 €',
        'Commission TTC (18 %) − 89,46 €',
        '407,54 €',
      ].every((t) => example.includes(t)) &&
      manual.includes('468,00 €') &&
      resetShown &&
      rateRestored.value === '129' &&
      !rateRestored.reset &&
      [
        'Commission HT (15,5 %) 77,04 €',
        '15,41 €',
        'Commission TTC (18,6 %) − 92,45 €',
        '404,55 €',
      ].every((t) => airbnb.includes(t)) &&
      reviewNotice.includes(
        'Montants saisis à vérifier après la modification du séjour : commission',
      ) &&
      afterReview.includes('Commission HT 80,00 €') &&
      afterReview.includes('− 96,00 €') &&
      afterReview.includes('401,00 €'),
    text: `tarification du formulaire : 497 € / 74,55 € / TVA 14,91 € / 407,54 €, retour aux paramètres, Airbnb 15,5 %, commission saisie conservée et signalée`,
  });
  await setInput('Prestations complémentaires (€)', 'abc');
  await sleep(200);
  const invalidState = await evaluate(
    `({ disabled: [...document.querySelectorAll('button')].find((b) => b.innerText.trim() === 'Enregistrer').disabled, alert: document.body.innerText.includes('Vérifiez les montants de la tarification.') })`,
  );
  await setInput('Prestations complémentaires (€)', '');
  await button('Enregistrer');
  const stored = JSON.parse(
    await evaluate(`localStorage.getItem('lcds-host-manager-v1:demonstration')`),
  ).bookings.find((b) => b.name === 'Tarif')?.pricing;
  results.push({
    ok:
      invalidState.disabled &&
      invalidState.alert &&
      (await state()).path === '/reservations' &&
      stored?.mode === 'auto' &&
      stored.commissionCents === 8000 &&
      stored.commissionSource === 'manual' &&
      stored.commissionRateBp === 1500 &&
      stored.weekdayRateCents === 12900 &&
      stored.commissionVatBp === 2000,
    text: 'tarification du formulaire : saisie invalide bloquante, instantané enregistré avec la réservation',
  });
  // Détail (V0.2.9.2) : tarification et versements en lecture seule, statut financier.
  const tarifId = JSON.parse(
    await evaluate(`localStorage.getItem('lcds-host-manager-v1:demonstration')`),
  ).bookings.find((b) => b.name === 'Tarif')?.id;
  const flat = async () => (await textOf()).replace(/\s+/g, ' ');
  const axeViolations = async () => {
    await evaluate(axe);
    return evaluate(
      `axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] }).then((r) => r.violations.map((v) => v.id + ' ×' + v.nodes.length))`,
    );
  };
  // Suivi des versements désactivé par défaut (E1) : section « Tarification », sans statut ni
  // versements, Revenus sans mode Encaissements ; puis activation dans Paramètres → Tarification.
  await goto(base + '/reservations/' + tarifId);
  const offDetail = await flat();
  await goto(base + '/revenue');
  const offRevenue = await evaluate(
    `({ mode: [...document.querySelectorAll('button')].some((b) => b.innerText.trim() === 'Encaissements'), cards: document.querySelectorAll('.stat-card').length })`,
  );
  await goto(base + '/settings/pricing');
  await click(
    `[...document.querySelectorAll('label.pricing-check')].find((l) => l.innerText.includes('Suivre les versements')).querySelector('input')`,
  );
  await button('Enregistrer');
  results.push({
    ok:
      offDetail.includes('Revenu net attendu : 401,00 €') &&
      !offDetail.includes('En attente') &&
      !offDetail.includes('Versements') &&
      offDetail.includes('Modifier la tarification') &&
      !offRevenue.mode &&
      offRevenue.cards === 8,
    text: `suivi des versements désactivé par défaut : détail sans statut ni versements, Revenus sans encaissements (${offRevenue.cards} cartes) ; puis activé`,
  });
  await goto(base + '/reservations/' + tarifId);
  const detail = await flat();
  results.push({
    ok:
      detail.includes('Revenu net attendu : 401,00 €') &&
      detail.includes('En attente') &&
      detail.includes('Restant à encaisser : 401,00 €') &&
      detail.includes('Aucun versement.'),
    text: 'détail de la réservation : revenu net attendu 401,00 €, statut « En attente »',
  });
  // Page dédiée : TVA réelle, versements, remboursement, statuts, enregistrement.
  await button('Modifier la tarification et les versements');
  await check(
    'page Tarification et versements',
    '/reservations/' + tarifId + '/pricing',
    (st) => st.h1 === 'Tarification et versements',
  );
  const vatBox = `[...document.querySelectorAll('label.pricing-check')].find((l) => l.innerText.includes('montant réel de la TVA')).querySelector('input')`;
  await click(vatBox);
  await setInput('TVA réelle sur commission (€)', '15');
  await sleep(200);
  const vatManual = await summaryText();
  await click(vatBox);
  const setLabel = (n, value) =>
    evaluate(
      `(() => { const i = document.querySelector('[aria-label="Versement n° ${n}"] input:not([inputmode])'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(value)}); i.dispatchEvent(new Event('input', { bubbles: true })); })()`,
    );
  const amountOf = (n) =>
    evaluate(
      `document.querySelector('input[aria-label="Montant du versement n° ${n} (€)"]').value`,
    );
  await button('+ Ajouter un versement');
  const prefilled = await amountOf(1);
  await setInput('Montant du versement n° 1 (€)', '200');
  await setLabel(1, 'Acompte');
  await sleep(200);
  const partial = await flat();
  await button('+ Ajouter un versement');
  const prefilled2 = await amountOf(2);
  const paid = await flat();
  await button('+ Ajouter un versement');
  await setInput('Montant du versement n° 3 (€)', '-50');
  await sleep(200);
  const refundBlocked = await evaluate(
    `({ disabled: [...document.querySelectorAll('button')].find((b) => b.innerText.trim() === 'Enregistrer').disabled, alert: document.querySelector('[role="alert"]')?.innerText ?? '' })`,
  );
  await setLabel(3, 'Geste commercial');
  await sleep(200);
  const refunded = await flat();
  const pricingAxe = await axeViolations();
  results.push({
    ok:
      vatManual.includes('TVA sur commission 15,00 €') &&
      vatManual.includes('402,00 €') &&
      prefilled === '401' &&
      partial.includes('Partiellement encaissé') &&
      partial.includes('Restant à encaisser : 201,00 €') &&
      prefilled2 === '201' &&
      paid.includes('Encaissé (hors taxe) : 401,00 €') &&
      paid.includes('Restant à encaisser : 0,00 €') &&
      refundBlocked.disabled &&
      refundBlocked.alert.includes('motif du remboursement manquant') &&
      refunded.includes('Restant à encaisser : 50,00 €') &&
      pricingAxe.length === 0,
    text: `versements : TVA réelle, montant proposé (${prefilled}, ${prefilled2}), statuts partiel puis encaissé, remboursement avec motif obligatoire, axe-core : ${pricingAxe.join(', ') || 'aucune violation'}`,
  });
  await button('Enregistrer');
  const savedPayments = JSON.parse(
    await evaluate(`localStorage.getItem('lcds-host-manager-v1:demonstration')`),
  ).bookings.find((b) => b.id === tarifId)?.payments;
  const detailPaid = await flat();
  const detailAxe = await axeViolations();
  results.push({
    ok:
      (await state()).path === '/reservations/' + tarifId &&
      JSON.stringify(savedPayments?.map((x) => [x.amountCents, x.label])) ===
        JSON.stringify([
          [20000, 'Acompte'],
          [20100, ''],
          [-5000, 'Geste commercial'],
        ]) &&
      detailPaid.includes('Partiellement encaissé') &&
      detailPaid.includes('Encaissé (hors taxe) : 351,00 €') &&
      detailPaid.includes('Geste commercial') &&
      detailAxe.length === 0,
    text: `versements enregistrés et affichés dans le détail, axe-core : ${detailAxe.join(', ') || 'aucune violation'}`,
  });
  // Suppression : la confirmation signale les versements (B8) ; annulée ici.
  answer = false;
  await button('Supprimer');
  await sleep(300);
  results.push({
    ok:
      (dialogs.at(-1) ?? '').startsWith('Cette réservation a 3 versements') &&
      (await state()).path === '/reservations/' + tarifId,
    text: 'suppression : confirmation signalant les 3 versements, annulation sans effet',
  });
  answer = true;
  // Revenus (V0.2.9.4) : filtres, cohérence carte / graphique / tableau / anneau, encaissements,
  // onglets et historique, filtres conservés, adresse inconnue.
  const choose = (label, value) =>
    evaluate(
      `(() => { const s = [...document.querySelectorAll('.select-filters label.field')].find((l) => l.innerText.trim().startsWith(${JSON.stringify(label)})).querySelector('select'); s.value = ${JSON.stringify(value)}; s.dispatchEvent(new Event('change', { bubbles: true })); })()`,
    );
  const marchNet = await evaluate(
    `JSON.parse(localStorage.getItem('lcds-host-manager-v1:demonstration')).bookings.filter((b) => b.start.startsWith('2027-03')).length`,
  );
  await nav('Revenus');
  await choose('Année', '2027');
  await sleep(300);
  const rev = await evaluate(`({
    card: document.querySelector('.revenue-stats .stat-card-value').innerText,
    total: document.querySelector('.revenue-totals b').innerText,
    center: document.querySelector('.donut-total')?.textContent ?? '',
    march: [...document.querySelectorAll('.chart-data tr')].find((r) => r.textContent.startsWith('mars')).querySelector('td').textContent,
    bars: document.querySelectorAll('.column-chart path.chart-bar').length,
  })`);
  const norm = (t) => t.replace(/\s+/g, ' ');
  await button('Encaissements');
  await choose('Année', '2026');
  await sleep(300);
  const collected = norm(await evaluate(`document.querySelector('.revenue-totals b').innerText`));
  const revenueAxe = await axeViolations();
  await button('Détail des revenus');
  const detailPath = (await state()).path;
  const detailText = await flatText();
  await back();
  const backPath = (await state()).path;
  await nav('Calendrier');
  await nav('Revenus');
  const kept = await evaluate(
    `({ year: [...document.querySelectorAll('.select-filters select')][0].value, mode: document.querySelector('.select-filters [aria-pressed="true"]').innerText })`,
  );
  // Indicateurs et comparaison des plateformes (V0.2.9.6).
  await goto(base + '/revenue');
  await choose('Année', '2027');
  await button('Activité');
  await sleep(300);
  const indicators = await evaluate(`({
    cards: document.querySelectorAll('.revenue-stats-5 .stat-card').length,
    occupancy: [...document.querySelectorAll('.stat-card-label')].find((l) => l.innerText.startsWith('Taux d’occupation'))?.innerText ?? '',
    net: document.querySelector('.revenue-stats .stat-card-value').innerText,
    deltas: document.querySelectorAll('.delta').length,
  })`);
  await button('Comparaison des plateformes');
  const comparison = await evaluate(`({
    path: location.pathname,
    total: [...document.querySelectorAll('.revenue-table tr.pricing-total td')].map((td) => td.innerText),
    rows: document.querySelectorAll('.revenue-table tbody tr').length,
  })`);
  const comparisonAxe = await axeViolations();
  results.push({
    ok:
      indicators.cards === 5 &&
      /\d+ nuits \/ 365/.test(indicators.occupancy) &&
      indicators.deltas >= 6 &&
      comparison.path === '/revenue/platforms' &&
      comparison.rows >= 4 &&
      norm(comparison.total[4] ?? '') === norm(indicators.net) &&
      comparisonAxe.length === 0,
    text: `indicateurs : 5 cartes, ${indicators.occupancy}, évolutions vs 2026 ; comparaison des plateformes : total ${norm(comparison.total[4] ?? '?')} = synthèse ${norm(indicators.net)}, axe-core : ${comparisonAxe.join(', ') || 'aucune violation'}`,
  });
  await goto(base + '/revenue/inconnu');
  const unknownPath = (await state()).path;
  results.push({
    ok:
      marchNet >= 1 &&
      norm(rev.card) === norm(rev.total) &&
      norm(rev.total) === norm(rev.center) &&
      norm(rev.total) === norm(rev.march) &&
      rev.bars === 1 &&
      collected === '351,00 €' &&
      revenueAxe.length === 0 &&
      detailPath === '/revenue/details' &&
      detailText.includes('Total des revenus — toutes années') &&
      detailText.includes('Restant à encaisser') &&
      backPath === '/revenue' &&
      kept.year === '2026' &&
      kept.mode === 'Encaissements' &&
      unknownPath === '/revenue',
    text: `revenus : carte, total, mars et anneau identiques (${norm(rev.total)}), encaissements 2026 ${collected}, onglet Détail et Précédent, filtres conservés, adresse inconnue, axe-core : ${revenueAxe.join(', ') || 'aucune violation'}`,
  });
  // Cas Booking réel (29 au 31 décembre 2026) : taxe calculée 3,91 €, total 251,51 €.
  const pickField = (label, value) =>
    evaluate(
      `(() => { const s = [...document.querySelectorAll('label.field')].find((l) => l.innerText.trim().startsWith(${JSON.stringify(label)})).querySelector('select, input'); if (s.tagName === 'SELECT') { s.value = ${JSON.stringify(value)}; s.dispatchEvent(new Event('change', { bubbles: true })); } else { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(s, ${JSON.stringify(value)}); s.dispatchEvent(new Event('input', { bubbles: true })); } })()`,
    );
  await goto(base + '/reservations/new?date=2026-12-29');
  await chooseSelect(platformSelect, 'Booking');
  await pickField('Adultes', '2');
  await pickField('Enfants', '3');
  await setInput('Nuit en semaine (€)', '111');
  await chooseSelect(
    `[...document.querySelectorAll('select')].find((x) => x.querySelector('option[value="percent"]'))`,
    'percent',
  );
  await setInput('Remise (%)', '20');
  await sleep(300);
  const bookingCase = await summaryText();
  const taxNote = await flatText();
  const ttcBox = `[...document.querySelectorAll('label.pricing-check')].find((l) => l.innerText.includes('commission réelle TTC')).querySelector('input')`;
  await click(ttcBox);
  await setInput('Commission réelle TTC (€)', '50');
  await sleep(200);
  const ttcReal = await summaryText();
  const ttcNote = await flatText();
  await setInput('Commission réelle TTC (€)', '0');
  await sleep(200);
  const ttcZero = await summaryText();
  await pickField('Personnes exonérées', '6');
  await sleep(200);
  const exemptBlocked = await evaluate(
    `({ disabled: [...document.querySelectorAll('button')].find((b) => b.innerText.trim() === 'Enregistrer').disabled, alert: document.body.innerText.includes('Vérifiez les montants de la tarification.') })`,
  );
  await pickField('Personnes exonérées', '5');
  await sleep(200);
  const allExempt = await summaryText();
  results.push({
    ok:
      ['247,60 €', 'Taxe de séjour (calculée) 3,91 €', 'Total du séjour avec taxe 251,51 €'].every(
        (t) => bookingCase.includes(t),
      ) &&
      taxNote.includes('Taxe calculée pour 2 personnes sur 5 occupants') &&
      ttcReal.includes('Commission TTC (montant réel) − 50,00 €') &&
      ttcReal.includes('Commission théorique TTC, pour comparaison 44,57 €') &&
      ttcNote.includes('écart : 5,43 €') &&
      ttcZero.includes('Commission TTC (montant réel) − 0,00 €') &&
      ttcZero.includes('Revenu net attendu 247,60 €') &&
      exemptBlocked.disabled &&
      exemptBlocked.alert &&
      allExempt.includes('Taxe de séjour (calculée) 0,00 €'),
    text: 'cas Booking réel : taxe calculée 3,91 €, total 251,51 € ; commission réelle TTC (50 €, 0 €) prioritaire avec théorique conservé ; exonérés bornés',
  });
  await goto(base + '/reservations/new?date=2027-04-01');
  const dialogsBefore = dialogs.length;
  await chooseSelect(modeSelect, 'none');
  await sleep(200);
  const noneText = await textOf();
  const noneSummary = await evaluate(`!!document.querySelector('.pricing-summary')`);
  await chooseSelect(modeSelect, 'actual');
  await sleep(200);
  const actualText = await textOf();
  results.push({
    ok:
      dialogs.length === dialogsBefore + 1 &&
      noneText.includes('Aucune tarification') &&
      !noneSummary &&
      actualText.includes('Montant des nuitées, remise incluse'),
    text: 'tarification du formulaire : mode « Non renseignée » confirmé, puis montants réels',
  });
  await goto(base + '/reservations');
  await goto(base + '/settings/pricing');
  const initialPricing = await evaluate(
    `['Nuit en semaine (€)', 'Nuit en week-end (€)', 'Frais de ménage (€)', 'Commission Airbnb (%)', 'Commission Booking (%)', 'Commission Direct (%)'].map((l) => document.querySelector('input[aria-label="' + l + '"]').value)`,
  );
  await setInput('Nuit en week-end (€)', '');
  await setInput('Commission Airbnb (%)', '12,5');
  await evaluate(
    `(() => { const s = document.querySelector('select[aria-label="Collecteur de la taxe de séjour Booking"]'); s.value = 'host'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`,
  );
  await button('Enregistrer');
  await goto(base + '/settings/pricing');
  const savedPricing = await evaluate(
    `({ weekend: document.querySelector('input[aria-label="Nuit en week-end (€)"]').value, airbnb: document.querySelector('input[aria-label="Commission Airbnb (%)"]').value, collector: document.querySelector('select[aria-label="Collecteur de la taxe de séjour Booking"]').value })`,
  );
  await setInput('Frais de ménage (€)', '70,123');
  const blocked = await evaluate(
    `({ disabled: [...document.querySelectorAll('button')].find((b) => b.innerText.trim() === 'Enregistrer').disabled, alert: document.body.innerText.includes('montants et taux de tarification valides'), invalid: document.querySelector('input[aria-label="Frais de ménage (€)"]').getAttribute('aria-invalid') })`,
  );
  results.push({
    ok:
      initialPricing.join('|') === '129|149|70|15,5|15|0' &&
      savedPricing.weekend === '' &&
      savedPricing.airbnb === '12,5' &&
      savedPricing.collector === 'host' &&
      blocked.disabled &&
      blocked.alert &&
      blocked.invalid === 'true',
    text: `tarification : valeurs initiales (${initialPricing.join(' / ')}), enregistrement conservé, saisie invalide bloquante`,
  });
  await goto(base + '/settings/pricing');
  const rules0 = await evaluate(
    `['Taux communal 2026 (%)', 'Majoration départementale 2026 (%)', 'Plafond 2026 par personne et par nuit, avant majoration (€)'].map((l) => document.querySelector('input[aria-label="' + l + '"]').value)`,
  );
  const settingsText = await flatText();
  await button('+ Ajouter une année');
  await setInput('Taux communal 2027 (%)', '6');
  await button('Enregistrer');
  await goto(base + '/settings/pricing');
  const rules1 = await evaluate(
    `document.querySelector('input[aria-label="Taux communal 2027 (%)"]')?.value ?? ''`,
  );
  results.push({
    ok:
      rules0.join('|') === '5|10|4,60' &&
      settingsText.includes('Taux effectif 5,5 %') &&
      settingsText.includes('plafond majoré 5,06 €') &&
      settingsText.includes('commission TTC : 18 % (information)') &&
      rules1 === '6',
    text: `taxe de séjour : règle 2026 (${rules0.join(' / ')}), taux effectif 5,5 %, année 2027 ajoutée et enregistrée ; taux TTC informatif`,
  });
  answer = true;
  await goto(base + '/settings');

  // Suppression d'une réservation (confirmation acceptée).
  await goto(base + '/reservations/2');
  await button('Supprimer');
  await sleep(300);
  await showAll();
  results.push({
    ok: !(await textOf()).includes('Dupont') && (await state()).path === '/reservations',
    text: 'suppression d’une réservation : retour à la liste, réservation absente',
  });
  // Restauration d'un fichier de sauvegarde.
  const backupFile = join(tmpdir(), 'monptisejour-test-restauration.json');
  const current = JSON.parse(
    await evaluate(`localStorage.getItem('lcds-host-manager-v1:demonstration')`),
  );
  writeFileSync(
    backupFile,
    JSON.stringify({
      schemaVersion: 2,
      settings: current.settings,
      bookings: [{ ...current.bookings[0], id: 'restaure-1', name: 'Restauré' }],
    }),
  );
  await browser.send('Page.setDownloadBehavior', { behavior: 'deny' });
  await goto(base + '/settings/backup');
  const { root } = (await browser.send('DOM.getDocument')).result;
  const { nodeId } = (
    await browser.send('DOM.querySelector', { nodeId: root.nodeId, selector: 'input[type=file]' })
  ).result;
  await browser.send('DOM.setFileInputFiles', { nodeId, files: [backupFile] });
  await sleep(600);
  const summary = await textOf();
  await button('Confirmer la restauration');
  await sleep(400);
  const restored = await textOf();
  await goto(base + '/reservations');
  await showAll();
  results.push({
    ok:
      summary.includes('1 réservation(s)') &&
      restored.includes('Données restaurées') &&
      (await textOf()).includes('Restauré'),
    text: 'restauration d’un fichier : résumé, confirmation, données remplacées',
  });
  // Avertissement avant le téléchargement d'une sauvegarde (AB22, ADR-069, V0.4.5.0) : refusé,
  // aucun téléchargement ni message.
  await goto(base + '/settings/backup');
  answer = false;
  const before = dialogs.length;
  await button('Sauvegarder');
  answer = true;
  results.push({
    ok:
      (dialogs[before] ?? '').startsWith(
        'Ce fichier de sauvegarde peut contenir des données personnelles et financières. Il n’est pas chiffré.',
      ) && !(await textOf()).includes('Téléchargement de la sauvegarde lancé'),
    text: 'sauvegarde : avertissement (données personnelles, non chiffré) avant le téléchargement, refus sans effet',
  });
  // Deux onglets (AUD-02) : mise à jour automatique puis refus d'un enregistrement obsolète.
  const tabB = await browser.openTab(base + '/');
  const dialogsB = [];
  tabB.on((m) => {
    if (m.method === 'Page.javascriptDialogOpening') {
      dialogsB.push(m.params.message);
      tabB.send('Page.handleJavaScriptDialog', { accept: true });
    }
  });
  await goto(base + '/reservations/new?date=2026-12-14');
  await fill(browser, 'Nom du voyageur', 'Onglet A');
  await button('Enregistrer');
  await sleep(800);
  const bSeesA = (await textOf(tabB)).includes('Onglet A');
  await tabB.goto(base + '/reservations/new?date=2026-12-29');
  await fill(tabB, 'Nom du voyageur', 'Onglet B');
  await goto(base + '/reservations/new?date=2026-12-30');
  await fill(browser, 'Nom du voyageur', 'Onglet A2');
  await button('Enregistrer');
  await sleep(800);
  const banner = (await textOf(tabB)).includes('modifiées dans un autre onglet');
  await tabB.evaluate(
    `[...document.querySelectorAll('button')].find((b) => b.innerText.trim() === 'Enregistrer').click()`,
  );
  await sleep(500);
  const saved = JSON.parse(
    await evaluate(`localStorage.getItem('lcds-host-manager-v1:demonstration')`),
  ).bookings.map((r) => r.name);
  results.push({
    ok:
      bSeesA &&
      banner &&
      dialogsB.some((d) => d.includes('Enregistrement refusé')) &&
      saved.includes('Onglet A2') &&
      !saved.includes('Onglet B'),
    text: `deux onglets : mise à jour automatique (${bSeesA}), bandeau (${banner}), enregistrement obsolète refusé sans écraser l’autre onglet`,
  });

  // Mode normal (AUD-04, AUD-05) : installation vide, horloge réelle de l'hébergement.
  normal = await startServer(4798, 'dist');
  const paris = (options) =>
    new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', ...options }).format(new Date());
  await goto(normal.base + '/');
  const home = await evaluate(
    `({ demoClock: !!document.querySelector('.demo-clock'), banner: !!document.querySelector('.notice[role="note"]'), text: document.body.innerText })`,
  );
  results.push({
    ok:
      !home.demoClock &&
      !home.banner &&
      home.text.includes('Aucune réservation à venir.') &&
      home.text.includes('Disponible'),
    text: 'mode normal : installation vide, sans horloge ni bandeau de démonstration',
  });
  await goto(normal.base + '/calendar');
  const month = await evaluate(
    `document.querySelector('.month-label').innerText.trim().toLowerCase()`,
  );
  const today = await evaluate(
    `[...document.querySelectorAll('button')].some((b) => b.innerText.trim() === 'Aujourd’hui')`,
  );
  results.push({
    ok: month === paris({ month: 'long', year: 'numeric' }).toLowerCase() && today,
    text: `mode normal : calendrier sur le mois courant à Paris (${month}), bouton « Aujourd’hui »`,
  });
  await goto(normal.base + '/reservations/new');
  const arrival = await evaluate(`document.querySelector('.date-trigger').innerText.trim()`);
  results.push({
    ok: arrival === paris({ day: 'numeric', month: 'long', year: 'numeric' }),
    text: `mode normal : arrivée proposée à la date du jour à Paris (${arrival})`,
  });
} finally {
  await browser.close();
  preview.stop();
  normal?.stop();
}

for (const r of results) console.log(`${r.ok ? 'OK    ' : 'ÉCHEC '} ${r.text}`);
console.log(
  errors.length ? 'Erreurs JavaScript :\n' + errors.join('\n') : 'Aucune erreur JavaScript.',
);
const failed = results.filter((r) => !r.ok).length + errors.length;
console.log(
  `${results.length - results.filter((r) => !r.ok).length}/${results.length} contrôles navigateur réussis` +
    (viaApi ? ' (frontend servi par le backend Express)' : ''),
);
process.exit(failed ? 1 : 0);
