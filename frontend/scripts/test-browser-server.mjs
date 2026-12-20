// Tests navigateur en mode serveur (V0.4.1.0, décisions D2 à D6) : frontend construit (dist/, données
// sur le serveur, seul mode depuis V0.4.6.0), servi par le backend Express compilé, stockage Azurite (tables et
// conteneurs préfixés, données fictives, supprimés à la fin), identité simulée. Scénarios :
// utilisateur connecté, maintenance posée dans Azurite, session expirée et accès refusé (réponses
// simulées par le protocole DevTools), serveur injoignable puis arrêté ; saisie conservée ;
// axe-core. Depuis V0.4.2.0 : rubriques des paramètres enregistrées sur le serveur (logo,
// tarification en une requête, plateformes, options), modification par une autre session (mise à
// jour ou conflit), enregistrement rejoué après reconnexion, maintenance, rubrique Sauvegarde.
// Depuis V0.4.3.0 : réservations sur le serveur (création, modification, suppression, calendrier,
// liste), modifiées ou supprimées par une autre session, chevauchement apparu entre-temps, session
// expirée puis rejeu, maintenance, 50 versements au plus, aucune donnée dans le navigateur.
// Depuis V0.4.4.0 : revenus lus sur le serveur (réservations réelles anonymisées Airbnb et
// Booking, filtres, onglets, encaissements, réservation sans tarification), échec puis
// « Réessayer », réservation ajoutée par une autre session, Accueil. Depuis V0.4.5.0 : sauvegardes
// du serveur (liste, sauvegarde manuelle, téléchargement précédé de l'avertissement AB22,
// restauration, import des formats 1 à 8, fichier refusé, avertissements avant confirmation,
// maintenance). Depuis V0.4.6.0 : anciennes données du navigateur (bandeau, téléchargement, import,
// suppression).
// Prérequis : `npm run test:browser:server` (construit le backend et le frontend).
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchBrowser, sleep } from './browser/cdp.mjs';

const require = createRequire(import.meta.url);
const backendDir = dirname(require.resolve('@monptisejour/backend/package.json'));
const { ensureAzurite } = await import(
  pathToFileURL(join(backendDir, 'scripts/azurite-process.mjs')).href
);
const backendRequire = createRequire(join(backendDir, 'package.json'));
const { TableClient } = await import(
  pathToFileURL(backendRequire.resolve('@azure/data-tables')).href
);
const { BlobServiceClient } = await import(
  pathToFileURL(backendRequire.resolve('@azure/storage-blob')).href
);

const PORT = 4797;
const base = `http://localhost:${PORT}`;
const prefix = `br${Date.now().toString(36)}`;
const USER = 'Utilisateur de test';
const server = join(backendDir, 'dist/server.js');
if (!existsSync(server)) throw Error(`Backend compilé introuvable : ${server}`);
if (!existsSync(resolve('dist/index.html')))
  throw Error('Frontend compilé introuvable (vite build).');

const stopAzurite = await ensureAzurite();
const proc = spawn(process.execPath, [server], {
  stdio: 'ignore',
  env: {
    ...process.env,
    NODE_ENV: 'development',
    AUTH_MODE: 'local',
    LOCAL_USER_NAME: USER,
    PORT: String(PORT),
    PUBLIC_ORIGIN: base,
    FRONTEND_DIST: resolve('dist'),
    STORAGE_BACKEND: 'azurite',
    TABLE_PREFIX: prefix,
    LOG_LEVEL: 'warn',
  },
});
let ready = false;
for (let i = 0; i < 80 && !ready; i++) {
  try {
    ready = (await fetch(base + '/api/v1/health')).ok;
  } catch {
    // pas encore prêt
  }
  if (!ready) await sleep(250);
}
if (!ready) {
  proc.kill();
  await stopAzurite();
  throw Error('Le backend ne répond pas.');
}

const table = (name) =>
  TableClient.fromConnectionString('UseDevelopmentStorage=true', prefix + name, {
    allowInsecureConnection: true,
  });
const setMaintenance = (on) =>
  table('Configuration').updateEntity(
    {
      partitionKey: 'CONFIGURATION',
      rowKey: 'SYSTEM',
      maintenanceEnabled: on,
      ...(on ? { maintenanceReason: 'restore', maintenanceSince: new Date().toISOString() } : {}),
    },
    'Merge',
  );

// API vue par une autre session (identité simulée) : lecture et écriture des paramètres.
const api = async (method, path, body, version) => {
  const res = await fetch(base + '/api/v1' + path, {
    method,
    headers: {
      'x-monptisejour-request': '1',
      Origin: base,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(version !== undefined ? { 'If-Match': `"${version}"` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: res.status === 204 ? null : await res.json() };
};
const serverSettings = async () => (await api('GET', '/bootstrap')).body;
// Logo PNG 1 × 1 valide, complété jusqu'à près de 2 Mo (limite de l'interface et du serveur) :
// régression de la recette V0.4.2.0 (logo copié dans le stockage du navigateur, quota dépassé).
const tmp = mkdtempSync(join(tmpdir(), 'monptisejour-logo-'));
const logoFile = join(tmp, 'logo.png');
const LOGO_BYTES = 1_990_000;
const tinyPng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
writeFileSync(logoFile, Buffer.concat([tinyPng, Buffer.alloc(LOGO_BYTES - tinyPng.length)]));

const browser = await launchBrowser({ port: 9334 });
const errors = [];
const results = [];
// Réponses simulées : null (aucune), 401, 403 ou panne réseau, pour /bootstrap et le renouvellement.
let simulate = null;
// Boîte de dialogue non interceptée par la page : consignée puis fermée, sans quoi Chrome
// cesserait de répondre au pilotage.
const dialogs = [];
browser.on((m) => {
  if (m.method === 'Page.javascriptDialogOpening') {
    dialogs.push(m.params.message);
    void browser.send('Page.handleJavaScriptDialog', { accept: true });
  }
  if (m.method === 'Runtime.exceptionThrown')
    errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
  if (m.method === 'Log.entryAdded' && /Content Security Policy/i.test(m.params.entry.text))
    errors.push('Politique de sécurité du contenu : ' + m.params.entry.text);
  if (m.method === 'Fetch.requestPaused') {
    const { requestId } = m.params;
    if (!simulate) return void browser.send('Fetch.continueRequest', { requestId });
    if (simulate === 'network')
      return void browser.send('Fetch.failRequest', {
        requestId,
        errorReason: 'ConnectionRefused',
      });
    const status = simulate;
    const body = Buffer.from(
      JSON.stringify({ status, code: status === 401 ? 'UNAUTHENTICATED' : 'FORBIDDEN' }),
    ).toString('base64');
    browser.send('Fetch.fulfillRequest', {
      requestId,
      responseCode: status,
      responseHeaders: [{ name: 'Content-Type', value: 'application/problem+json' }],
      body,
    });
  }
});
const { evaluate, goto, send } = browser;
const check = (ok, text) => results.push({ ok: !!ok, text });
const banner = () =>
  evaluate(`[...document.querySelectorAll('main .notice')].map((n) => n.innerText).join(' | ')`);
// Nouveau contrôle immédiat (retour sur l'onglet), puis attente de la réponse.
const recheck = async () => {
  await evaluate(`window.dispatchEvent(new Event('focus'))`);
  await sleep(700);
};
// Champ identifié par son nom accessible, modifié comme par une saisie.
const setField = (label, value) =>
  evaluate(`(() => {
    const input = document.querySelector('input[aria-label=' + ${JSON.stringify(JSON.stringify(label))} + ']');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(String(value))});
    input.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
const fieldValue = (label) =>
  evaluate(
    `document.querySelector('input[aria-label=' + ${JSON.stringify(JSON.stringify(label))} + ']')?.value`,
  );
// Bouton de la page (hors bandeaux) d'après son texte ; confirmations acceptées.
const pageButton = async (text) => {
  await evaluate(`(() => {
    window.confirm = () => true;
    [...document.querySelectorAll('main button, main [role=button]')].find((b) => b.innerText.trim() === ${JSON.stringify(text)} || b.getAttribute('aria-label') === ${JSON.stringify(text)})?.click();
  })()`);
  await sleep(900);
};
// Glisser-déposer à la souris : de l'élément `from` (sélecteur CSS) à l'élément désigné par
// l'expression `to`, par des événements de souris réels (pointeurs compris).
const mouseDrag = async (from, to) => {
  const { a, b } = await evaluate(`(() => {
    const from = document.querySelector(${JSON.stringify(from)});
    from.scrollIntoView({ block: 'center' });
    const c = (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    };
    return { a: c(from), b: c(${to}) };
  })()`);
  const mouse = (type, x, y) =>
    send('Input.dispatchMouseEvent', {
      type,
      x,
      y,
      button: 'left',
      buttons: type === 'mouseReleased' ? 0 : 1,
      clickCount: 1,
    });
  await mouse('mousePressed', a.x, a.y);
  for (let i = 1; i <= 6; i++)
    await mouse('mouseMoved', a.x + ((b.x - a.x) * i) / 6, a.y + ((b.y - a.y) * i) / 6);
  await mouse('mouseReleased', b.x, b.y);
  await sleep(300);
};
const settingsStatus = () =>
  evaluate(`document.querySelector('.settings-page p[role=status]')?.innerText ?? ''`);
const toastText = () => evaluate(`document.querySelector('.toast')?.innerText ?? ''`);
const clickButton = async (text) => {
  await evaluate(
    `[...document.querySelectorAll('main .notice button')].find((b) => b.innerText.trim() === ${JSON.stringify(text)})?.click()`,
  );
  await sleep(700);
};
const axe = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const axeViolations = async () => {
  await evaluate(axe);
  return evaluate(
    `axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] }).then((r) => r.violations.map((v) => v.id + ' ×' + v.nodes.length))`,
  );
};

try {
  await send('Fetch.enable', {
    patterns: [{ urlPattern: '*/api/v1/*' }, { urlPattern: '*/.auth/refresh*' }],
  });
  await goto(base + '/');
  await sleep(800);
  for (let i = 0; i < 40 && !(await evaluate(`!!document.querySelector('footer')`)); i++)
    await sleep(150);
  const footer = await evaluate(
    `document.querySelector('footer')?.innerText ?? 'Page : ' + document.body.innerText`,
  );
  check(
    footer.includes(`Connecté : ${USER}`) && !(await banner()),
    `démarrage : utilisateur connecté dans le pied de page (« ${footer} »), aucun bandeau`,
  );
  check(
    footer.startsWith('Données enregistrées sur le serveur'),
    'pied de page : données enregistrées sur le serveur',
  );

  // --- Réservations sur le serveur (V0.4.3.0).
  const reservations = async () => (await api('GET', '/reservations')).body.reservations;
  const named = async (name) =>
    (await reservations()).find((r) => r.reservation.name === name) ?? null;
  const alerts = async () => [...(await evaluate(`window.__alerts ?? []`)), ...dialogs.splice(0)];
  /** Attend qu'une expression soit vraie (chargement des données du serveur). */
  const waitFor = async (expression) => {
    for (let i = 0; i < 40 && !(await evaluate(`!!(${expression})`)); i++) await sleep(150);
  };
  const typeBooking = async (name) => {
    await waitFor(`document.querySelector('.booking-form select')`);
    await evaluate(`(() => {
      window.__alerts = [];
      window.alert = (m) => window.__alerts.push(m);
      const input = [...document.querySelectorAll('label.field, .settings-field')].find((l) => l.textContent.trim().startsWith('Nom du voyageur')).querySelector('input');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(name)});
      input.dispatchEvent(new Event('input', { bubbles: true }));
      const platform = document.querySelector('.booking-form select');
      if (!platform.value) {
        platform.value = platform.options[1].value;
        platform.dispatchEvent(new Event('change', { bubbles: true }));
      }
    })()`);
  };
  const pageText = () => evaluate(`document.querySelector('main').innerText`);
  const fieldsOf = (r) => Object.fromEntries(Object.entries(r).filter(([k]) => k !== 'id'));
  /** Réservation créée par une autre session (API), du `start` au `end`. */
  const otherCreate = (id, name, start, end) =>
    api('POST', '/reservations', {
      id,
      name,
      platform: 'Booking',
      start,
      end,
      arrival: '16:00',
      departure: '11:00',
      adults: 2,
      children: 0,
      babies: 0,
      reference: '',
      welcome: '',
      notes: '',
    });

  // Création par le formulaire.
  await goto(base + '/reservations/new?date=2027-05-03');
  await typeBooking('Serveur A');
  await pageButton('Enregistrer');
  let a = await named('Serveur A');
  check(
    a?.version === 1 && (await toastText()).includes('Réservation créée'),
    'réservation créée par le formulaire : enregistrée sur le serveur (révision 1)',
  );
  const idA = a?.reservation.id;
  await goto(base + '/reservations');
  check(
    (await pageText()).includes('Serveur A'),
    'après rechargement : réservation lue sur le serveur dans la liste',
  );
  await goto(base + '/calendar');
  for (let i = 0; i < 5; i++)
    await evaluate(`document.querySelector('[aria-label="Mois suivant"]').click()`);
  await sleep(300);
  check(
    (
      await evaluate(`[...document.querySelectorAll('.band-label')].map((b) => b.innerText).join()`)
    ).includes('Séjour Serveur A'),
    'calendrier : réservation du serveur affichée (mai 2027)',
  );

  // Modification par le formulaire.
  await goto(base + `/reservations/${idA}/edit`);
  await typeBooking('Serveur A modifiée');
  await pageButton('Enregistrer');
  a = await named('Serveur A modifiée');
  check(
    a?.version === 2 && (await toastText()).includes('Réservation modifiée'),
    'réservation modifiée par le formulaire : révision 2 sur le serveur',
  );
  const vDetail = await axeViolations();
  check(
    !vDetail.length,
    `accessibilité axe-core, détail d’une réservation du serveur : ${vDetail.join(' ; ') || 'aucune violation'}`,
  );

  // Autre session sans saisie en cours : réservation ajoutée affichée automatiquement (D3).
  await goto(base + '/reservations');
  await otherCreate('autre-session-1', 'Créée ailleurs', '2027-06-01', '2027-06-04');
  await recheck();
  check(
    (await pageText()).includes('Créée ailleurs') &&
      (await toastText()).includes('Données mises à jour par une autre session'),
    'autre session, aucune saisie : réservation ajoutée affichée automatiquement, message',
  );

  // Autre session pendant la modification de la même réservation : bandeau, refus, saisie conservée.
  await goto(base + `/reservations/${idA}/edit`);
  await typeBooking('Ici');
  const other = await named('Serveur A modifiée');
  await api(
    'PUT',
    `/reservations/${idA}`,
    { ...fieldsOf(other.reservation), notes: 'Ailleurs' },
    other.version,
  );
  await recheck();
  const staleA = await banner();
  await pageButton('Enregistrer');
  await waitFor(`(window.__alerts ?? []).length || window.__dialogs`);
  check(
    staleA.includes('modifiées ailleurs') &&
      (await alerts()).join().includes('modifiée ailleurs') &&
      (await named('Ici')) === null &&
      (await evaluate(`location.pathname`)).endsWith('/edit'),
    'autre session pendant une modification : bandeau, refus (412), saisie conservée',
  );

  // Chevauchement apparu entre-temps (création ailleurs pendant une saisie) : refus du serveur.
  await goto(base + '/reservations/new?date=2027-07-05');
  await typeBooking('Chevauchement');
  await otherCreate('autre-session-2', 'Juillet ailleurs', '2027-07-04', '2027-07-08');
  await pageButton('Enregistrer');
  await waitFor(`(window.__alerts ?? []).length || window.__dialogs`);
  check(
    (await alerts())
      .join()
      .includes('Chevauchement avec une réservation enregistrée entre-temps') &&
      (await named('Chevauchement')) === null,
    'chevauchement apparu entre-temps : refusé par le serveur (409), saisie conservée',
  );

  // Session expirée à l'enregistrement, puis rejeu par « Réessayer ».
  await goto(base + '/reservations/new?date=2027-08-02');
  await typeBooking('Après reconnexion');
  simulate = 401;
  await pageButton('Enregistrer');
  await waitFor(`(window.__alerts ?? []).length || window.__dialogs`);
  check(
    (await alerts()).join().includes('Session expirée') &&
      (await banner()).includes('Votre session a expiré'),
    'réservation, session expirée : message et bandeau, saisie conservée',
  );
  simulate = null;
  await clickButton('Réessayer');
  await sleep(600);
  check(
    (await named('Après reconnexion')) !== null &&
      (await toastText()).includes('Modifications enregistrées'),
    'réservation, après reconnexion : « Réessayer » rejoue l’enregistrement',
  );

  // Maintenance : refus, saisie conservée.
  await goto(base + '/reservations/new?date=2027-09-06');
  await typeBooking('Pendant la maintenance');
  await setMaintenance(true);
  await pageButton('Enregistrer');
  await waitFor(`(window.__alerts ?? []).length || window.__dialogs`);
  check(
    (await alerts()).join().includes('maintenance') &&
      (await named('Pendant la maintenance')) === null,
    'réservation pendant une maintenance : refusée, saisie conservée',
  );
  await setMaintenance(false);

  // Suppression confirmée, puis suppression déjà faite ailleurs (D6).
  await goto(base + `/reservations/${idA}`);
  await pageButton('Supprimer');
  check(
    !(await reservations()).some((r) => r.reservation.id === idA) &&
      (await toastText()).includes('Réservation supprimée'),
    'suppression confirmée : réservation supprimée sur le serveur',
  );
  await goto(base + '/reservations/autre-session-1');
  await api('DELETE', '/reservations/autre-session-1', undefined, 1);
  await pageButton('Supprimer');
  check(
    (await toastText()).includes('déjà supprimée par une autre session') &&
      !(await pageText()).includes('Créée ailleurs'),
    'suppression déjà faite ailleurs : traitée comme faite, message dédié',
  );

  // 50 versements au plus (D7) : bouton d'ajout présent à 49, absent à 50.
  const boot = await serverSettings();
  const pricingBody = (trackPayments) => ({
    pricing: boot.settings.pricing,
    touristTaxRules: boot.settings.touristTaxRules,
    trackPayments,
    platforms: boot.platforms.map((p) => ({
      id: p.id,
      commissionRateBp: p.commissionRateBp,
      commissionVatBp: p.commissionVatBp,
      taxCollector: p.taxCollector,
    })),
  });
  await api('PUT', '/settings/pricing', pricingBody(true), boot.version);
  const withPayments = async (n) => {
    const current = await named('Juillet ailleurs');
    const payments = Array.from({ length: n }, (_, i) => ({
      id: `v${i}`,
      date: '2027-07-08',
      amountCents: 100,
      taxCents: 0,
      label: '',
    }));
    return api(
      'PUT',
      '/reservations/autre-session-2',
      { ...fieldsOf(current.reservation), payments },
      current.version,
    );
  };
  const addButton = () =>
    evaluate(
      `[...document.querySelectorAll('main button')].some((b) => b.innerText.includes('Ajouter un versement'))`,
    );
  const put49 = await withPayments(49);
  await goto(base + '/reservations/autre-session-2/pricing');
  const at49 = await addButton();
  const put50 = await withPayments(50);
  await goto(base + '/reservations/autre-session-2/pricing');
  check(
    put49.status === 200 && put50.status === 200 && at49 && !(await addButton()),
    `versements : ajout possible à 49 (${at49}), bouton absent à 50 (D7) ; réponses ${put49.status}, ${put50.status}`,
  );
  await api('PUT', '/settings/pricing', pricingBody(false), (await serverSettings()).version);

  // Aucune donnée métier dans le navigateur.
  check(
    (await evaluate(
      `Object.keys(localStorage).filter((k) => k.startsWith('lcds-host-manager')).length`,
    )) === 0,
    'aucune donnée métier dans le stockage du navigateur',
  );
  for (const r of await reservations())
    await api('DELETE', `/reservations/${r.reservation.id}`, undefined, r.version);

  // --- Revenus lus sur le serveur (V0.4.4.0).
  const pricing = (o = {}) => ({
    mode: 'auto',
    weekdayRateCents: 11100,
    weekdayRateSource: 'auto',
    weekendRateCents: 11100,
    weekendRateSource: 'auto',
    actualNightsCents: null,
    discountKind: 'percent',
    discountValue: 2000,
    cleaningCents: 7000,
    cleaningSource: 'auto',
    extrasCents: 0,
    otherFeesCents: 0,
    commissionRateBp: 1500,
    commissionRateSource: 'auto',
    commissionCents: null,
    commissionSource: 'auto',
    commissionVatBp: 2000,
    commissionVatSource: 'auto',
    commissionVatCents: null,
    commissionVatAmountSource: 'auto',
    commissionTtcCents: null,
    commissionTtcSource: 'auto',
    taxStatus: 'unknown',
    taxCents: null,
    taxCollector: null,
    taxRules: null,
    taxExemptCount: null,
    ...o,
  });
  const reservationBody = (id, name, platform, start, end, o = {}) => ({
    id,
    name,
    platform,
    start,
    end,
    arrival: '16:00',
    departure: '11:00',
    adults: 2,
    children: 0,
    babies: 0,
    reference: '',
    welcome: '',
    notes: '',
    ...o,
  });
  // Réservations réelles anonymisées (REVENUE_SPECIFICATION.md 12.4 et 12.5).
  await api(
    'POST',
    '/reservations',
    reservationBody('rev-airbnb', 'Airbnb réel', 'Airbnb', '2026-11-27', '2026-11-29', {
      pricing: pricing({ commissionRateBp: 1550 }),
    }),
  );
  await api(
    'POST',
    '/reservations',
    reservationBody('rev-booking', 'Booking réel', 'Booking', '2026-12-29', '2026-12-31', {
      children: 3,
      pricing: pricing({
        taxStatus: 'auto',
        taxCollector: 'host',
        taxRules: [{ year: 2026, communalRateBp: 500, surchargeBp: 1000, capCents: 460 }],
      }),
    }),
  );
  await api(
    'POST',
    '/reservations',
    reservationBody('rev-unpriced', 'Sans tarif', 'Direct', '2026-10-01', '2026-10-03'),
  );
  const revenueText = async () => {
    await waitFor(`!document.querySelector('main [role=status]')`);
    return (await pageText()).replace(/\s+/g, ' ');
  };
  const chooseFilter = async (label, value) => {
    await evaluate(
      `(() => { const s = [...document.querySelectorAll('.select-filters label.field')].find((l) => l.textContent.trim().startsWith(${JSON.stringify(label)})).querySelector('select'); s.value = ${JSON.stringify(value)}; s.dispatchEvent(new Event('change', { bubbles: true })); })()`,
    );
    await sleep(700);
  };
  const summary2026 = (await api('GET', '/revenues/summary?year=2026&mode=activity')).body;
  await goto(base + '/revenue');
  let text = await revenueText();
  check(
    summary2026.totals.netCents === 40457 &&
      text.includes('Revenu net 2026') &&
      text.includes('404,57') &&
      text.includes('1 réservation de 2026 sans tarification'),
    `revenus, synthèse : revenu net du serveur (${summary2026.totals.netCents} centimes) affiché, réservation sans tarification signalée`,
  );
  await chooseFilter('Plateforme', 'Airbnb');
  await revenueText();
  const netCard = await evaluate(
    `document.querySelector('.revenue-stats')?.firstElementChild?.innerText.replace(/\\s+/g, ' ') ?? ''`,
  );
  check(
    netCard.includes('201,54') && netCard.includes('Revenu net 2026'),
    `revenus, filtre Airbnb : carte « ${netCard} » (réservation réelle à 201,54 €, lue sur le serveur)`,
  );
  await chooseFilter('Plateforme', '');
  await goto(base + '/revenue/details');
  text = await revenueText();
  check(
    text.includes('Détail mensuel 2026') &&
      text.includes('404,57') &&
      text.includes('Évolution annuelle'),
    'revenus, détail : tableau mensuel, total et évolution annuelle',
  );
  await goto(base + '/revenue/platforms');
  text = await revenueText();
  check(
    text.includes('201,54') &&
      text.includes('203,03') &&
      text.includes('1 réservation(s) de 2026 sans tarification'),
    'revenus, comparaison des plateformes : Airbnb 201,54 €, Booking 203,03 €, sans tarification signalée',
  );
  const vRevenue = await axeViolations();
  check(
    !vRevenue.length,
    `accessibilité axe-core, comparaison des plateformes : ${vRevenue.join(' ; ') || 'aucune violation'}`,
  );

  // Encaissements : suivi activé, versement de la réservation Airbnb.
  let bootRev = await serverSettings();
  await api(
    'PUT',
    '/settings/pricing',
    {
      pricing: bootRev.settings.pricing,
      touristTaxRules: bootRev.settings.touristTaxRules,
      trackPayments: true,
      platforms: bootRev.platforms.map((p) => ({
        id: p.id,
        commissionRateBp: p.commissionRateBp,
        commissionVatBp: p.commissionVatBp,
        taxCollector: p.taxCollector,
      })),
    },
    bootRev.version,
  );
  const airbnb = await named('Airbnb réel');
  await api(
    'PUT',
    '/reservations/rev-airbnb',
    {
      ...fieldsOf(airbnb.reservation),
      payments: [{ id: 'p1', date: '2026-12-01', amountCents: 15000, taxCents: 0, label: '' }],
    },
    airbnb.version,
  );
  await goto(base + '/revenue');
  await waitFor(
    `[...document.querySelectorAll('main button')].some((b) => b.innerText.trim() === 'Encaissements')`,
  );
  await pageButton('Encaissements');
  text = await revenueText();
  check(
    text.includes('Revenus mensuels — encaissements 2026') && text.includes('150,00'),
    'revenus, mode Encaissements : versement de 150,00 € lu sur le serveur',
  );

  // Échec de lecture puis « Réessayer » (D5) : onglet Détail lu pendant une panne du réseau.
  simulate = 'network';
  await pageButton('Détail des revenus');
  await sleep(500);
  const failed = await pageText();
  simulate = null;
  await evaluate(
    `[...document.querySelectorAll('main .notice[role=alert]')].find((n) => n.innerText.includes('revenus indisponibles'))?.querySelector('button')?.click()`,
  );
  await sleep(900);
  text = await revenueText();
  check(
    failed.includes('revenus indisponibles') &&
      text.includes('Détail mensuel 2026') &&
      !text.includes('revenus indisponibles'),
    'revenus : échec de lecture signalé, puis « Réessayer » affiche les chiffres',
  );
  await clickButton('Réessayer');

  // Réservation ajoutée par une autre session : chiffres relus (D6).
  await pageButton('Activité');
  await api(
    'POST',
    '/reservations',
    reservationBody('rev-autre', 'Ailleurs tarifée', 'Direct', '2026-09-07', '2026-09-09', {
      pricing: pricing({
        commissionRateBp: 0,
        commissionVatBp: 0,
        discountKind: 'none',
        discountValue: 0,
      }),
    }),
  );
  await recheck();
  await sleep(500);
  const after = (await api('GET', '/revenues/summary?year=2026&mode=activity')).body.totals
    .netCents;
  text = await revenueText();
  check(
    after > 40457 && text.includes((after / 100).toFixed(2).replace('.', ',')),
    `revenus : réservation ajoutée par une autre session, chiffres relus (${after} centimes)`,
  );

  // Accueil (D7) : réservations du serveur.
  await goto(base + '/');
  await waitFor(`document.querySelector('footer')`);
  check(
    (await pageText()).includes('Booking réel'),
    'Accueil : prochaine réservation lue sur le serveur',
  );
  bootRev = await serverSettings();
  await api(
    'PUT',
    '/settings/pricing',
    {
      pricing: bootRev.settings.pricing,
      touristTaxRules: bootRev.settings.touristTaxRules,
      trackPayments: false,
      platforms: bootRev.platforms.map((p) => ({
        id: p.id,
        commissionRateBp: p.commissionRateBp,
        commissionVatBp: p.commissionVatBp,
        taxCollector: p.taxCollector,
      })),
    },
    bootRev.version,
  );
  for (const r of await reservations())
    await api('DELETE', `/reservations/${r.reservation.id}`, undefined, r.version);
  await goto(base + '/');

  // Déconnexion (V0.9.1.0, décisions E2 à E4) : absente avec l'identité simulée ; présente derrière
  // Easy Auth (second serveur en mode easyauth, en-têtes d'identité ajoutés par le navigateur comme
  // le ferait la plateforme). Le clic réel, qui partirait vers Microsoft, est couvert par les tests
  // unitaires (signOut.test.ts) : ici, seule la confirmation avant de perdre une saisie est vérifiée.
  await goto(base + '/');
  check(
    !(await evaluate(`!!document.querySelector('.sign-out')`)),
    'déconnexion : bouton absent avec l’identité simulée',
  );
  {
    const PORT2 = PORT + 1;
    const base2 = `http://localhost:${PORT2}`;
    const OWNER = '6f1c2a4e-1b2c-4d3e-8f40-123456789abc';
    const dialogsBefore = dialogs.length;
    const easy = spawn(process.execPath, [server], {
      stdio: 'ignore',
      env: {
        ...process.env,
        NODE_ENV: 'development',
        AUTH_MODE: 'easyauth',
        ALLOWED_USER_OBJECT_IDS: OWNER,
        PORT: String(PORT2),
        PUBLIC_ORIGIN: base2,
        FRONTEND_DIST: resolve('dist'),
        STORAGE_BACKEND: 'azurite',
        TABLE_PREFIX: prefix,
        LOG_LEVEL: 'warn',
      },
    });
    try {
      for (let i = 0; i < 80; i++) {
        try {
          if ((await fetch(base2 + '/api/v1/health')).ok) break;
        } catch {
          // pas encore prêt
        }
        await sleep(250);
      }
      await send('Network.enable');
      await send('Network.setExtraHTTPHeaders', {
        headers: {
          'X-MS-CLIENT-PRINCIPAL-ID': OWNER,
          'X-MS-CLIENT-PRINCIPAL-NAME': 'Propriétaire',
        },
      });
      await goto(base2 + '/settings/appearance');
      for (let i = 0; i < 25 && !(await evaluate(`!!document.querySelector('.sign-out')`)); i++)
        await sleep(200);
      check(
        (await evaluate(`document.querySelector('.sign-out')?.getAttribute('aria-label')`)) ===
          'Se déconnecter' &&
          (await evaluate(`document.querySelector('.sign-out').innerText.trim()`)) ===
            'Se déconnecter',
        'déconnexion : bouton « Se déconnecter » dans l’en-tête derrière Easy Auth',
      );
      const v = await axeViolations();
      check(
        !v.length,
        `accessibilité axe-core, en-tête avec déconnexion : ${v.join(' ; ') || 'aucune violation'}`,
      );
      await send('Emulation.setDeviceMetricsOverride', {
        width: 390,
        height: 800,
        deviceScaleFactor: 1,
        mobile: true,
      });
      await sleep(300);
      check(
        await evaluate(
          `getComputedStyle(document.querySelector('.sign-out span')).display === 'none' && document.querySelector('.sign-out').getBoundingClientRect().width >= 24`,
        ),
        'déconnexion : icône seule sur mobile, zone tactile d’au moins 24 px',
      );
      await send('Emulation.clearDeviceMetricsOverride');
      // Saisie en cours puis clic : confirmation demandée ; « Annuler » laisse sur la page.
      await evaluate(
        `(() => { const i = document.querySelector('input[aria-label="Nom de l’hébergement"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'Saisie non enregistrée'); i.dispatchEvent(new Event('input', { bubbles: true })); })()`,
      );
      await evaluate(
        `window.__asked = []; window.confirm = (m) => { window.__asked.push(m); return false; }; document.querySelector('.sign-out').click()`,
      );
      await sleep(500);
      check(
        (await evaluate(`location.href`)).startsWith(base2 + '/settings/appearance') &&
          (await evaluate(`window.__asked.join(' ')`)).includes('ne sont pas enregistrées'),
        'déconnexion avec une saisie en cours : confirmation, annulation sans quitter la page',
      );
    } finally {
      await send('Network.setExtraHTTPHeaders', { headers: {} });
      easy.kill();
      await goto(base + '/');
      // Alerte de sortie de la page modifiée ci-dessus : propre à ce contrôle, retirée du compte.
      dialogs.length = dialogsBefore;
    }
  }

  // Apparence et identité (V0.9.1.0) : nom enregistré sur le serveur, logo envoyé puis retiré.
  await goto(base + '/settings/appearance');
  await setField('Nom de l’application', 'Gîte serveur');
  const { root } = (await send('DOM.getDocument')).result;
  const { nodeId } = (
    await send('DOM.querySelector', { nodeId: root.nodeId, selector: 'input[type=file]' })
  ).result;
  await send('DOM.setFileInputFiles', { nodeId, files: [logoFile] });
  await sleep(800);
  let version = (await serverSettings()).version;
  await pageButton('Enregistrer');
  let remote = await serverSettings();
  check(
    (await settingsStatus()) === 'Paramètres enregistrés.' &&
      remote.settings.appName === 'Gîte serveur' &&
      remote.settings.logoContentType === 'image/png' &&
      remote.version === version + 2,
    `identité visuelle : nom et logo de ${LOGO_BYTES} octets enregistrés sur le serveur (deux requêtes, version ${version} → ${remote.version})`,
  );
  check(
    (await evaluate(`JSON.stringify(Object.entries(localStorage))`)).length < 1000,
    'logo jamais copié dans le stockage du navigateur',
  );
  await goto(base + '/');
  check(
    (await evaluate(`document.querySelector('header b').innerText`)) === 'Gîte serveur' &&
      (await evaluate(`document.querySelector('.brand-logo')?.src ?? ''`)).startsWith(
        'data:image/png;base64,',
      ),
    'après rechargement : nom et logo lus sur le serveur',
  );
  check(
    (await evaluate(`document.querySelector('link[rel=icon]')?.href ?? ''`)).startsWith(
      'data:image/png;base64,',
    ),
    'icône de l’onglet : logo personnalisé (V0.9.1.0)',
  );
  await goto(base + '/settings/appearance');
  await pageButton('Rétablir le logo par défaut');
  await pageButton('Enregistrer');
  remote = await serverSettings();
  check(remote.settings.logoContentType === null, 'logo retiré sur le serveur');
  // Icône du produit (V0.9.1.0, décision E6) : de retour sans logo, fichiers servis en images.
  await goto(base + '/');
  const icons = await evaluate(
    `Promise.all(['/favicon.svg', '/favicon.ico', '/apple-touch-icon.png'].map((p) => fetch(p).then((r) => r.status + ' ' + r.headers.get('content-type'))))`,
  );
  check(
    (await evaluate(`document.querySelector('link[rel=icon]')?.getAttribute('href')`)) ===
      '/favicon.svg' &&
      icons[0] === '200 image/svg+xml' &&
      /^200 image\/(x-icon|vnd\.microsoft\.icon)/.test(icons[1]) &&
      icons[2] === '200 image/png',
    `icône du produit sans logo, fichiers servis en images : ${icons.join(' ; ')}`,
  );

  // Tarification : une seule requête (enregistrement atomique).
  await goto(base + '/settings/pricing');
  version = (await serverSettings()).version;
  await evaluate(
    `[...document.querySelectorAll('label')].find((l) => l.innerText.includes('Suivre les versements')).querySelector('input').click()`,
  );
  await pageButton('Enregistrer');
  remote = await serverSettings();
  check(
    remote.settings.trackPayments === true && remote.version === version + 1,
    `tarification : suivi des versements enregistré en une requête (version ${version} → ${remote.version})`,
  );

  // Plateformes : ajout puis suppression.
  await goto(base + '/settings/platforms');
  await pageButton('+ Ajouter une plateforme');
  await pageButton('Enregistrer');
  remote = await serverSettings();
  const added = remote.platforms.find((p) => p.name === 'Nouvelle plateforme 4');
  check(
    remote.platforms.length === 4 && added?.commissionRateBp === null,
    'plateformes : ajout enregistré sur le serveur (taux non renseignés)',
  );
  await pageButton('Supprimer Nouvelle plateforme 4');
  await pageButton('Enregistrer');
  remote = await serverSettings();
  check(remote.platforms.length === 3, 'plateformes : suppression enregistrée sur le serveur');

  // Options : ajout, désactivation.
  await goto(base + '/settings/options');
  await setField('Nom de la nouvelle option', 'Jardin');
  await pageButton('Ajouter');
  await pageButton('Enregistrer');
  remote = await serverSettings();
  check(
    remote.options.length === 1 && remote.options[0].name === 'Jardin',
    'options : ajout enregistré sur le serveur',
  );

  // Autre session sans saisie en cours : mise à jour automatique (D5).
  await goto(base + '/settings/accommodation');
  remote = await serverSettings();
  // Champs de PUT /settings : paramètres généraux sans tarification ni logo.
  const general = Object.fromEntries(
    Object.entries(remote.settings).filter(
      ([k]) =>
        ![
          'logoContentType',
          'pricing',
          'touristTaxRules',
          'trackPayments',
          'preparation',
          'tasks',
        ].includes(k),
    ),
  );
  await api('PUT', '/settings', { ...general, minNights: 3 }, remote.version);
  await recheck();
  check(
    (await fieldValue('Durée minimale d’un séjour (nuits)')) === '3' &&
      (await toastText()).includes('Données mises à jour par une autre session'),
    'autre session, aucune saisie : paramètres mis à jour automatiquement, message affiché',
  );

  // Autre session pendant une saisie : bandeau, puis enregistrement refusé, saisie conservée.
  await setField('Nombre maximal de véhicules', '4');
  remote = await serverSettings();
  await api('PUT', '/settings', { ...general, minNights: 4 }, remote.version);
  await recheck();
  const staleBanner = await banner();
  await pageButton('Enregistrer');
  check(
    staleBanner.includes('modifiées ailleurs') &&
      (await settingsStatus()).includes('modifiés ailleurs') &&
      (await fieldValue('Nombre maximal de véhicules')) === '4' &&
      (await serverSettings()).settings.vehicles === 5,
    'autre session pendant une saisie : bandeau, enregistrement refusé (412), saisie conservée',
  );

  // Session expirée pendant l'enregistrement, puis rejeu par « Réessayer » (D6).
  await goto(base + '/settings/appearance');
  await setField('Nom de l’hébergement', 'Après reconnexion');
  simulate = 401;
  await pageButton('Enregistrer');
  const expired = await banner();
  check(
    (await settingsStatus()).includes('Session expirée') &&
      expired.includes('Votre session a expiré') &&
      (await fieldValue('Nom de l’hébergement')) === 'Après reconnexion',
    'session expirée à l’enregistrement : message, bandeau, saisie conservée',
  );
  simulate = null;
  await clickButton('Réessayer');
  await sleep(600);
  check(
    (await serverSettings()).settings.propertyName === 'Après reconnexion' &&
      (await toastText()).includes('Modifications enregistrées') &&
      !(await banner()),
    'après reconnexion : « Réessayer » rejoue l’enregistrement',
  );

  // Maintenance : enregistrement refusé, saisie conservée.
  await setField('Nom de l’hébergement', 'Pendant la maintenance');
  await setMaintenance(true);
  await pageButton('Enregistrer');
  check(
    (await settingsStatus()).includes('maintenance') &&
      (await fieldValue('Nom de l’hébergement')) === 'Pendant la maintenance',
    'maintenance : enregistrement refusé, saisie conservée',
  );
  await setMaintenance(false);
  await goto(base + '/');

  // --- Préparation de l'hébergement (V0.9.2.0) : rubrique, résumé de la fiche, checklist
  // (initialisation à l'ouverture, cases enregistrées, ajout, filtre, catégories repliables), deux
  // sessions sans perte, maintenance puis nouvel essai, tableau de bord, désactivation.
  {
    const typeIn = async (selector, value) => {
      await evaluate(`(() => {
        const i = document.querySelector(${JSON.stringify(selector)});
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(value)});
        i.dispatchEvent(new Event('input', { bubbles: true }));
      })()`);
      await sleep(150);
      await evaluate(
        `document.querySelector(${JSON.stringify(selector)}).closest('form').requestSubmit()`,
      );
      await sleep(300);
    };
    const checklistOf = async (id) => (await api('GET', `/reservations/${id}/checklist`)).body;
    await goto(base + '/settings');
    check(
      (await pageText()).includes('Préparation de l’hébergement'),
      'préparation : rubrique présente dans le menu des paramètres',
    );
    await goto(base + '/settings/preparation');
    check(
      (await pageText()).includes('Votre checklist de préparation est vide'),
      'préparation : état vide de la checklist par défaut',
    );
    await pageButton('Ajouter une catégorie');
    await typeIn('input[aria-label="Nom de la catégorie"]', 'Chambres');
    await pageButton('Ajouter une tâche');
    await typeIn('input[aria-label="Nouvelle tâche"]', 'Changer le linge de lit');
    await typeIn('input[aria-label="Nouvelle tâche"]', 'Nettoyer les sols');
    await evaluate(`document.getElementById('prep-enabled').click()`);
    await sleep(200);
    // Réorganisation au clavier : menu de la poignée, « Monter ».
    await evaluate(`(() => {
      const h = document.querySelector('button[aria-label="Déplacer « Nettoyer les sols »"]');
      h.focus();
      h.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    })()`);
    await sleep(200);
    await pageButton('Monter');
    // Glisser-déposer à la souris par la poignée (V0.9.3.0 : garde-fou de l'extraction des
    // briques communes, T13) : aller-retour, l'ordre enregistré ensuite reste celui du clavier.
    const taskOrder = () =>
      evaluate(
        `[...document.querySelectorAll('.prep-tpl-row[data-row=task] .prep-tpl-label')].map((x) => x.innerText).join()`,
      );
    await mouseDrag(
      `button[aria-label="Déplacer « Changer le linge de lit »"]`,
      `[...document.querySelectorAll('.prep-tpl-label')].find((x) => x.innerText === 'Nettoyer les sols')`,
    );
    const dragged = await taskOrder();
    await mouseDrag(
      `button[aria-label="Déplacer « Nettoyer les sols »"]`,
      `[...document.querySelectorAll('.prep-tpl-label')].find((x) => x.innerText === 'Changer le linge de lit')`,
    );
    check(
      dragged === 'Changer le linge de lit,Nettoyer les sols' &&
        (await taskOrder()) === 'Nettoyer les sols,Changer le linge de lit',
      `préparation : glisser-déposer à la souris par la poignée, aller et retour (${dragged})`,
    );
    const vSettings = await axeViolations();
    check(
      !vSettings.length,
      `préparation : rubrique sans violation axe-core (${vSettings.join(', ')})`,
    );
    version = (await serverSettings()).version;
    await pageButton('Enregistrer');
    remote = await serverSettings();
    const prep = remote.settings.preparation;
    check(
      prep.enabled &&
        prep.categories.map((x) => x.name).join() === 'Chambres' &&
        prep.tasks.map((x) => x.label).join() === 'Nettoyer les sols,Changer le linge de lit' &&
        remote.version === version + 1,
      `préparation : checklist par défaut activée, enregistrée et réordonnée en une requête (${prep.tasks.map((x) => x.label).join(' / ')})`,
    );

    // Cinq nuits : la durée minimale a été portée à 4 nuits plus haut (autre session).
    const createdPrep = await otherCreate(
      'prep-r1',
      'Voyageur préparation',
      '2027-06-10',
      '2027-06-15',
    );
    check(
      createdPrep.status === 201,
      `préparation : réservation de test créée (${createdPrep.status})`,
    );
    await goto(base + '/reservations/prep-r1');
    await sleep(600);
    let text = await pageText();
    check(
      text.includes('À préparer') &&
        text.includes('0 tâche réalisée sur 2') &&
        !(await checklistOf('prep-r1')).initialized,
      'préparation : résumé de la fiche calculé sur le modèle, sans créer de checklist',
    );
    await pageButton('Accéder à la checklist');
    await sleep(600);
    const opened = await checklistOf('prep-r1');
    check(
      (await evaluate('location.pathname')) === '/reservations/prep-r1/preparation' &&
        opened.initialized &&
        opened.checklist.tasks.length === 2,
      'préparation : checklist créée à l’ouverture de la page dédiée (copie du modèle)',
    );
    await evaluate(`document.querySelector('.prep-task input[type=checkbox]').click()`);
    await sleep(800);
    await goto(base + '/reservations/prep-r1/preparation');
    await sleep(800);
    check(
      (await checklistOf('prep-r1')).checklist.tasks.filter((t) => t.done).length === 1 &&
        (await evaluate(`document.querySelectorAll('.prep-task input:checked').length`)) === 1 &&
        (await evaluate(`document.querySelector('.prep-pct').innerText`)) === '50 %',
      'préparation : case cochée enregistrée automatiquement et retrouvée après rechargement',
    );
    await pageButton('Ajouter une tâche');
    await typeIn('#prep-new-label', 'Installer le lit bébé');
    let saved = (await checklistOf('prep-r1')).checklist;
    check(
      saved.tasks.length === 3 &&
        saved.tasks.at(-1).custom &&
        saved.tasks.at(-1).section === 'specific' &&
        (await pageText()).includes('Tâches spécifiques'),
      'préparation : tâche spécifique ajoutée par le formulaire intégré (Tâches spécifiques)',
    );
    // Autre session : une autre tâche cochée ailleurs, puis une troisième ici, sans perte.
    const second = saved.tasks.find((t) => !t.done && !t.custom);
    await api('PATCH', `/reservations/prep-r1/checklist/tasks/${second.id}`, { done: true });
    await recheck();
    await evaluate(
      `[...document.querySelectorAll('.prep-task input[type=checkbox]')].find((b) => !b.checked).click()`,
    );
    await sleep(800);
    saved = (await checklistOf('prep-r1')).checklist;
    check(
      saved.tasks.every((t) => t.done) && (await pageText()).includes('L’hébergement est prêt !'),
      'préparation : deux sessions cochant des tâches différentes, aucune perte ; « prêt » à 100 %',
    );
    await evaluate(
      `[...document.querySelectorAll('.prep-task input[type=checkbox]')].at(-1).click()`,
    );
    await sleep(600);
    await evaluate(`document.querySelector('.prep-filter input').click()`);
    await sleep(200);
    check(
      (await evaluate(`document.querySelectorAll('.prep-task').length`)) === 1 &&
        (await evaluate(`document.querySelector('.prep-count').innerText`)).startsWith('2/3') &&
        (await pageText()).includes('Toutes les tâches sont terminées.'),
      'préparation : tâches terminées masquées sans changer les compteurs',
    );
    await evaluate(`document.querySelector('.prep-cat-head').click()`);
    await sleep(150);
    check(
      (await evaluate(`document.querySelector('.prep-cat-head').getAttribute('aria-expanded')`)) ===
        'false',
      'préparation : catégorie repliée',
    );
    const vChecklist = await axeViolations();
    check(
      !vChecklist.length,
      `préparation : checklist sans violation axe-core (${vChecklist.join(', ')})`,
    );
    // Maintenance : case conservée sur la page, bandeau, puis nouvel essai réussi.
    await setMaintenance(true);
    await evaluate(`document.querySelector('.prep-filter input').click()`);
    await sleep(150);
    await evaluate(
      `[...document.querySelectorAll('.prep-task input[type=checkbox]')].find((b) => !b.checked).click()`,
    );
    await sleep(900);
    const during = await banner();
    await setMaintenance(false);
    await clickButton('Réessayer');
    await sleep(900);
    check(
      during.includes('maintenance') &&
        (await checklistOf('prep-r1')).checklist.tasks.every((t) => t.done),
      `préparation : maintenance, modification conservée puis renvoyée (« ${during.slice(0, 60)} »)`,
    );
    // Smartphone : aucun défilement horizontal.
    await send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    await goto(base + '/reservations/prep-r1/preparation');
    await sleep(800);
    check(
      !(await evaluate('document.documentElement.scrollWidth > window.innerWidth')),
      'préparation : checklist sur smartphone sans défilement horizontal',
    );
    await send('Emulation.clearDeviceMetricsOverride');
    // Tableau de bord : bloc de préparation dans la carte du prochain séjour.
    await goto(base + '/');
    await sleep(900);
    check(
      await evaluate(`!!document.querySelector('.situation .prep-home')`),
      'préparation : bloc dans la carte « Prochain séjour » du tableau de bord',
    );
    // Désactivation : aucune section, données conservées.
    remote = await serverSettings();
    await api(
      'PUT',
      '/settings/preparation',
      { ...remote.settings.preparation, enabled: false },
      remote.version,
    );
    await goto(base + '/reservations/prep-r1');
    await sleep(800);
    text = await pageText();
    check(
      !text.includes('Préparation de l’hébergement') &&
        (await checklistOf('prep-r1')).checklist.tasks.length === 3,
      'préparation : désactivée, section masquée, checklist conservée',
    );
    // Suppression de la réservation : checklist supprimée avec elle (aucun orphelin).
    const prepResa = await api('GET', '/reservations/prep-r1');
    await api('DELETE', '/reservations/prep-r1', undefined, prepResa.body.version);
    check(
      (await api('GET', '/reservations/prep-r1/checklist')).status === 404,
      'préparation : réservation supprimée avec sa checklist',
    );
  }

  // --- Sauvegardes du serveur (V0.4.5.0).
  await send('Browser.setDownloadBehavior', { behavior: 'deny' });
  const backupList = async () => (await api('GET', '/backups')).body.backups;
  const mainText = async () => (await pageText()).replace(/\s+/g, ' ');
  /** Bouton de la page d'après son texte ou son nom accessible ; confirmations notées. */
  const clickAnswering = async (text, answer = true) => {
    await evaluate(`(() => {
      window.__confirms = window.__confirms ?? [];
      window.confirm = (m) => { window.__confirms.push(m); return ${answer}; };
      [...document.querySelectorAll('main button')].find((b) => b.innerText.trim() === ${JSON.stringify(text)} || b.getAttribute('aria-label') === ${JSON.stringify(text)})?.click();
    })()`);
    await sleep(600);
  };
  const confirms = () => evaluate(`window.__confirms ?? []`);
  const setBackupFile = async (path) => {
    const { root } = (await send('DOM.getDocument')).result;
    const { nodeId } = (
      await send('DOM.querySelector', { nodeId: root.nodeId, selector: 'input[type=file]' })
    ).result;
    await send('DOM.setFileInputFiles', { nodeId, files: [path] });
  };
  const waitText = async (needle, tries = 80) => {
    for (let i = 0; i < tries && !(await mainText()).includes(needle); i++) await sleep(150);
  };
  // Messages affichés depuis le chargement de la page, relevés à chaque changement : un message
  // remplacé aussitôt par un autre (relecture après une modification) n'est pas manqué.
  const recordToasts = () =>
    evaluate(`(() => {
      window.__toasts = [];
      new MutationObserver(() => {
        const m = document.querySelector('.toast')?.innerText;
        if (m && window.__toasts.at(-1) !== m) window.__toasts.push(m);
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    })()`);
  const waitToast = async (needle, tries = 80) => {
    const seen = () =>
      evaluate(`(window.__toasts ?? []).find((m) => m.includes(${JSON.stringify(needle)})) ?? ''`);
    for (let i = 0; i < tries && !(await toastText()).includes(needle) && !(await seen()); i++)
      await sleep(150);
    return (await toastText()).includes(needle) ? toastText() : (await seen()) || toastText();
  };

  await goto(base + '/settings/backup');
  await waitText('Prochaine sauvegarde automatique');
  const before = (await backupList()).length;
  await clickAnswering('Sauvegarder maintenant');
  await waitText('enregistrée sur le serveur');
  let backups = await backupList();
  check(
    backups.length === before + 1 &&
      (await mainText()).includes('Manuelle') &&
      (await mainText()).includes('Prochaine sauvegarde automatique'),
    `sauvegardes : liste et état affichés, sauvegarde manuelle enregistrée (${before} → ${backups.length})`,
  );
  const v0 = await axeViolations();
  check(
    !v0.length,
    `accessibilité axe-core, sauvegardes du serveur : ${v0.join(' ; ') || 'aucune violation'}`,
  );

  // Téléchargement : avertissement AB22 ; refus sans effet, puis acceptation.
  const rowLabel = (verb) =>
    evaluate(
      `[...document.querySelectorAll('main button')].map((b) => b.getAttribute('aria-label') ?? '').find((l) => l.startsWith(${JSON.stringify(verb)})) ?? ''`,
    );
  const downloadLabel = await rowLabel('Télécharger la sauvegarde du');
  await clickAnswering(downloadLabel, false);
  const refused = await mainText();
  await clickAnswering(downloadLabel, true);
  await waitText('Téléchargement de la sauvegarde lancé');
  check(
    (await confirms()).every((m) =>
      m.startsWith(
        'Ce fichier de sauvegarde peut contenir des données personnelles et financières. Il n’est pas chiffré.',
      ),
    ) &&
      (await confirms()).length === 2 &&
      !refused.includes('Téléchargement de la sauvegarde lancé') &&
      (await mainText()).includes('Téléchargement de la sauvegarde lancé'),
    'téléchargement : avertissement AB22 avant chaque téléchargement, refus sans effet',
  );

  // Restauration d'une sauvegarde du serveur : réservation supprimée depuis, puis rétablie.
  // Cinq nuits : la durée minimale a été portée à 4 nuits plus haut (autre session).
  const created = await api(
    'POST',
    '/reservations',
    reservationBody('sauvee', 'Sauvée', 'Booking', '2027-02-01', '2027-02-06'),
  );
  if (created.status !== 201) throw Error(`Réservation de test refusée : ${created.status}`);
  await goto(base + '/settings/backup');
  await waitText('Prochaine sauvegarde automatique');
  await clickAnswering('Sauvegarder maintenant');
  await waitText('enregistrée sur le serveur');
  const saved = await named('Sauvée');
  await api('DELETE', '/reservations/sauvee', undefined, saved.version);
  await clickAnswering(await rowLabel('Restaurer la sauvegarde du'));
  await waitText('Confirmer la restauration');
  const analysis = await mainText();
  await clickAnswering('Confirmer la restauration');
  const restoredToast = await waitToast('Données restaurées');
  backups = await backupList();
  check(
    analysis.includes('Sauvegarde du serveur au format') &&
      analysis.includes('1 réservation') &&
      (await confirms()).some((m) => m.startsWith('Remplacer toutes les données du serveur')) &&
      restoredToast.includes('Sauvegarde préalable') &&
      (await named('Sauvée')) !== null &&
      backups.some((b) => b.kind === 'pre-restore'),
    `restauration d’une sauvegarde du serveur : résumé, confirmation, données rétablies, sauvegarde préalable (« ${restoredToast} »)`,
  );

  // Import des fichiers des formats 1 à 8 (fichiers fictifs, D8 ; format 8 depuis V0.9.2.0).
  const imported = [];
  for (let format = 1; format <= 8; format++) {
    await goto(base + '/settings/backup');
    await waitText('Prochaine sauvegarde automatique');
    await recordToasts();
    await setBackupFile(resolve(`scripts/fixtures/sauvegarde-format-${format}.json`));
    await waitText('Confirmer l’import');
    const shown = await mainText();
    await clickAnswering('Confirmer l’import');
    const toast = await waitToast('Données restaurées');
    const list = await reservations();
    if (
      shown.includes(`Fichier de sauvegarde au format ${format}`) &&
      toast.includes('Données restaurées') &&
      list.length === 1 &&
      list[0].reservation.name === 'Voyageur fictif'
    )
      imported.push(format);
  }
  check(
    imported.length === 8,
    `import des formats 1 à 8 par l’interface : formats importés ${imported.join(', ') || 'aucun'}`,
  );

  // Fichier refusé (illisible) et avertissements métier présentés avant confirmation.
  const badFile = join(tmp, 'illisible.json');
  writeFileSync(badFile, '{ pas du JSON');
  await goto(base + '/settings/backup');
  await waitText('Prochaine sauvegarde automatique');
  await setBackupFile(badFile);
  await waitText('refusé');
  const refusedText = await mainText();
  const format7 = JSON.parse(
    readFileSync(resolve('scripts/fixtures/sauvegarde-format-7.json'), 'utf8'),
  );
  const overlap = join(tmp, 'chevauchement.json');
  writeFileSync(
    overlap,
    JSON.stringify({
      ...format7,
      bookings: [...format7.bookings, { ...format7.bookings[0], id: 'double', name: 'Double' }],
    }),
  );
  await setBackupFile(overlap);
  await waitText('Avertissements');
  const warned = await mainText();
  await clickAnswering('Annuler');
  check(
    refusedText.includes('refusé') &&
      !refusedText.includes('Confirmer l’import') &&
      warned.includes('Avertissements') &&
      warned.includes('Confirmer l’import') &&
      (await reservations()).length === 1,
    'fichier illisible refusé ; avertissements métier affichés avant confirmation, annulation sans effet',
  );

  // Maintenance (restauration en cours ailleurs) : opération refusée, bandeau.
  await setMaintenance(true);
  await recheck();
  await clickAnswering('Sauvegarder maintenant');
  await waitText('maintenance');
  check(
    (await mainText()).includes('opération impossible pour le moment') &&
      (await banner()).includes('Maintenance en cours'),
    'sauvegardes pendant une maintenance : opération refusée, bandeau affiché',
  );
  await setMaintenance(false);
  for (const r of await reservations())
    await api('DELETE', `/reservations/${r.reservation.id}`, undefined, r.version);
  await goto(base + '/');

  // --- Anciennes données du navigateur (V0.4.6.0, décision D5) : bandeau, panneau, téléchargement
  // précédé de l'avertissement, import sur le serveur, suppression avec double confirmation.
  await evaluate(`(() => {
    localStorage.setItem('lcds-host-manager-v1', ${JSON.stringify(JSON.stringify(format7))});
    localStorage.setItem('lcds-host-manager-v1:avant-migration-format-6', '{illisible');
  })()`);
  await goto(base + '/');
  await waitFor(`document.querySelector('footer')`);
  const legacyBanner = await banner();
  await clickButton('Gérer ces données');
  await waitText('Données d’une ancienne version dans ce navigateur');
  const legacyPanel = await mainText();
  check(
    legacyBanner.includes('Des données d’une ancienne version sont encore présentes') &&
      (await evaluate('location.pathname')) === '/settings/backup' &&
      legacyPanel.includes('Données de l’application — 1 réservation') &&
      legacyPanel.includes('Copie avant migration (format 6) — contenu illisible'),
    'anciennes données du navigateur : bandeau, panneau avec chaque élément et son contenu',
  );
  await evaluate(`window.__confirms = []`);
  await clickAnswering('Télécharger : Données de l’application');
  await waitText('Téléchargement des anciennes données lancé');
  check(
    (await confirms())[0]?.startsWith(
      'Ce fichier de sauvegarde peut contenir des données personnelles',
    ) && (await mainText()).includes('Téléchargement des anciennes données lancé'),
    'anciennes données : téléchargement précédé de l’avertissement AB22',
  );
  await recordToasts();
  await clickAnswering('Importer sur le serveur : Données de l’application');
  await waitText('Confirmer l’import');
  await clickAnswering('Confirmer l’import');
  const legacyImport = await waitToast('Données restaurées');
  const afterImport = await reservations();
  check(
    legacyImport.includes('Données restaurées') &&
      afterImport.length === 1 &&
      afterImport[0].reservation.name === 'Voyageur fictif',
    'anciennes données : importées sur le serveur après analyse et confirmation',
  );
  await goto(base + '/settings/backup');
  await waitText('Données d’une ancienne version dans ce navigateur');
  await evaluate(`window.__confirms = []`);
  await clickAnswering('Supprimer de ce navigateur : Données de l’application');
  await clickAnswering('Supprimer de ce navigateur : Copie avant migration (format 6)');
  const deleteConfirms = await confirms();
  const remaining = await evaluate(
    `Object.keys(localStorage).filter((k) => k.startsWith('lcds-host-manager'))`,
  );
  await goto(base + '/');
  await waitFor(`document.querySelector('footer')`);
  check(
    deleteConfirms.length === 4 &&
      deleteConfirms[1] === 'Confirmer la suppression ? Cette action est définitive.' &&
      remaining.length === 0 &&
      !(await banner()).includes('ancienne version') &&
      (await reservations()).length === 1,
    `anciennes données : supprimées du navigateur après double confirmation, bandeau retiré, serveur intact (${remaining.length} restante(s))`,
  );
  for (const r of await reservations())
    await api('DELETE', `/reservations/${r.reservation.id}`, undefined, r.version);
  await goto(base + '/');

  // Maintenance posée dans le stockage (comme pendant une restauration).
  await setMaintenance(true);
  await recheck();
  const maintenance = await banner();
  check(maintenance.includes('Maintenance en cours'), `maintenance : bandeau affiché`);
  const v1 = await axeViolations();
  check(
    !v1.length,
    `accessibilité axe-core, bandeau de maintenance : ${v1.join(' ; ') || 'aucune violation'}`,
  );
  await setMaintenance(false);
  await clickButton('Réessayer');
  check(!(await banner()), 'maintenance levée : bandeau retiré après « Réessayer »');

  // Session expirée pendant une saisie : bandeau, saisie conservée, reconnexion dans un nouvel onglet.
  await goto(base + '/reservations/new');
  await evaluate(`(() => {
    const input = [...document.querySelectorAll('label.field')].find((l) => l.innerText.startsWith('Nom du voyageur')).querySelector('input');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'Saisie en cours');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    window.__opened = [];
    window.open = (...args) => { window.__opened.push(args); return null; };
  })()`);
  simulate = 401;
  await recheck();
  const session = await banner();
  const kept = () =>
    evaluate(
      `[...document.querySelectorAll('label.field')].find((l) => l.innerText.startsWith('Nom du voyageur')).querySelector('input').value`,
    );
  check(
    session.includes('Votre session a expiré') && (await kept()) === 'Saisie en cours',
    'session expirée (401 après renouvellement refusé) : bandeau, saisie conservée',
  );
  const v2 = await axeViolations();
  check(
    !v2.length,
    `accessibilité axe-core, bandeau de session : ${v2.join(' ; ') || 'aucune violation'}`,
  );
  await clickButton('Se reconnecter');
  const opened = await evaluate('window.__opened');
  check(
    opened.length === 1 &&
      opened[0][0] === '/.auth/login/aad?post_login_redirect_uri=%2Freservations%2Fnew' &&
      opened[0][1] === '_blank' &&
      opened[0][2] === 'noopener,noreferrer',
    `« Se reconnecter » : connexion ouverte dans un nouvel onglet (${opened[0]?.[0]})`,
  );
  simulate = null;
  await clickButton('Réessayer');
  check(
    !(await banner()) && (await kept()) === 'Saisie en cours',
    'session rétablie : bandeau retiré, saisie toujours présente',
  );

  // Accès refusé, puis serveur injoignable.
  simulate = 403;
  await recheck();
  check((await banner()).includes('Accès refusé'), 'accès refusé (403) : bandeau');
  simulate = 'network';
  await recheck();
  const unreachable = await banner();
  check(unreachable.includes('Serveur injoignable'), 'serveur injoignable (réseau) : bandeau');
  const v3 = await axeViolations();
  check(
    !v3.length,
    `accessibilité axe-core, bandeau « injoignable » : ${v3.join(' ; ') || 'aucune violation'}`,
  );
  simulate = null;
  await clickButton('Réessayer');
  check(!(await banner()), 'serveur de nouveau joignable : bandeau retiré');

  // Serveur réellement arrêté : bandeau, page toujours consultable.
  proc.kill();
  await sleep(500);
  await recheck();
  check(
    (await banner()).includes('Serveur injoignable') &&
      (await evaluate(`!!document.querySelector('h1')`)),
    'serveur arrêté : bandeau, page toujours affichée',
  );
  check((await kept()) === 'Saisie en cours', 'serveur arrêté : saisie conservée');
} finally {
  proc.kill();
  await browser.close();
  for (const name of ['Configuration', 'Planning'])
    await table(name)
      .deleteTable()
      .catch(() => undefined);
  const blobs = BlobServiceClient.fromConnectionString('UseDevelopmentStorage=true');
  for await (const c of blobs.listContainers({ prefix: prefix.toLowerCase() }))
    await blobs.deleteContainer(c.name).catch(() => undefined);
  rmSync(tmp, { recursive: true, force: true });
  await stopAzurite();
}

for (const r of results) console.log(`${r.ok ? 'OK    ' : 'ÉCHEC '} ${r.text}`);
if (errors.length) console.log('Erreurs JavaScript :\n' + errors.join('\n'));
else console.log('Aucune erreur JavaScript.');
const failed = results.filter((r) => !r.ok).length;
console.log(
  `${results.length - failed}/${results.length} contrôles navigateur en mode serveur réussis`,
);
if (failed || errors.length) process.exit(1);
