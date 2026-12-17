// Mesures de performance (AUD-25), dans Chrome/Edge headless, contre le serveur (V0.4.6.0) :
// chargement et changement de page avec 100, 1 000 et 5 000 réservations, taille du bundle.
// Prérequis : builds du backend et du frontend (faits par `npm run perf`). Données générées, fictives.
import { readdirSync, statSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { launchBrowser, sleep, startServer } from './browser/cdp.mjs';

const SIZES = [100, 1000, 5000];
const REPEAT = 5;

/**
 * Tarification complète (V0.2.9.4) : les revenus sont mesurés avec des données financières ;
 * suivi des versements activé (V0.2.9.7), cas le plus coûteux.
 */
const PRICING = {
  mode: 'auto',
  weekdayRateCents: 12900,
  weekdayRateSource: 'auto',
  weekendRateCents: 14900,
  weekendRateSource: 'auto',
  actualNightsCents: null,
  discountKind: 'none',
  discountValue: 0,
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
  taxStatus: 'auto',
  taxCents: null,
  taxCollector: 'host',
  taxRules: [{ year: 2026, communalRateBp: 500, surchargeBp: 1000, capCents: 460 }],
  taxExemptCount: null,
};

/** Séjours de 2 nuits enchaînés avec rotation le jour du départ (pire cas réaliste). */
function bookings(n, platforms) {
  return Array.from({ length: n }, (_, i) => {
    const start = new Date(Date.UTC(2026, 11, 1 - n + 2 * i + 2 * Math.floor(n / 2)));
    const end = new Date(start.getTime() + 2 * 86400000);
    return {
      id: 'perf-' + i,
      name: 'Voyageur ' + i,
      platform: platforms[i % platforms.length],
      start: start.toISOString().slice(0, 10),
      end: end.toISOString().slice(0, 10),
      arrival: '16:00',
      departure: '11:00',
      adults: 2,
      children: 1,
      babies: 0,
      reference: 'REF' + i,
      welcome: 'À définir',
      notes: '',
      vehicleCount: 1,
      optionIds: [],
      pricing: PRICING,
      payments:
        i % 2
          ? []
          : [
              {
                id: 'v' + i,
                date: start.toISOString().slice(0, 10),
                amountCents: 20000,
                taxCents: 0,
                label: '',
              },
            ],
    };
  });
}

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

// Depuis V0.4.6.0 (décision D8) : build servi par le backend Express sur Azurite ; réservations
// importées par l'API (comme une restauration), suivi des versements activé.
const preview = await startServer(4803, { outDir: 'dist' });
const browser = await launchBrowser({ port: 9338 });
const rows = [];
/** Remplace toutes les données du serveur par celles données (import confirmé par l'API). */
async function importData(data) {
  const file = Buffer.from(JSON.stringify(data));
  const res = await fetch(preview.base + '/api/v1/backups/import', {
    method: 'POST',
    headers: {
      Origin: preview.base,
      'x-monptisejour-request': '1',
      'Content-Type': 'application/json',
      'X-Backup-Sha256': createHash('sha256').update(file).digest('hex'),
      'X-Accept-Warnings': 'true',
    },
    body: file,
  });
  if (!res.ok) throw Error(`Import refusé (${res.status}) : ${await res.text()}`);
}
try {
  // Instant du premier rendu de l'application (apparition du titre de page), noté dans la page.
  await browser.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `new MutationObserver((_, o) => { if (document.querySelector('h1')) { window.__firstRender = performance.now(); o.disconnect(); } }).observe(document, { childList: true, subtree: true });`,
  });
  // Paramètres initiaux du serveur, au format des sauvegardes.
  const boot = await preview.api('/bootstrap');
  const general = Object.fromEntries(
    Object.entries(boot.settings).filter(([k]) => k !== 'logoContentType'),
  );
  const settings = { ...general, platforms: boot.platforms, options: boot.options, logo: '' };
  const platforms = boot.platforms.map((p) => p.id);
  for (const n of SIZES) {
    await importData({
      schemaVersion: 7,
      settings: { ...settings, trackPayments: true },
      bookings: bookings(n, platforms),
    });
    const loads = [];
    for (let k = 0; k < REPEAT; k++) {
      await browser.goto(preview.base + '/');
      // Du début de la navigation au premier rendu de l'application (noté dans la page), données
      // du serveur comprises.
      for (let w = 0; w < 200 && !(await browser.evaluate('window.__firstRender')); w++)
        await sleep(50);
      loads.push(await browser.evaluate('window.__firstRender'));
    }
    const switches = {};
    for (const [label, section, title] of [
      ['Calendrier', 'Calendrier', 'Calendrier'],
      ['Réservations', 'Réservations', 'Réservations'],
      ['Accueil', 'Accueil', 'Tableau de bord'],
      ['Revenus', 'Revenus', 'Revenus'],
    ]) {
      const times = [];
      for (let k = 0; k < REPEAT; k++) {
        if (k) {
          await browser.evaluate(
            `[...document.querySelectorAll('nav button')].find((b) => b.innerText.trim() === 'Paramètres').click()`,
          );
          await sleep(150);
        }
        times.push(
          await browser.evaluate(`(async () => {
            const t = performance.now();
            [...document.querySelectorAll('nav button')].find((b) => b.innerText.trim() === '${section}').click();
            // Navigation en transition : attendre le titre de la nouvelle page (et, pour les Revenus,
            // les chiffres lus sur le serveur, V0.4.6.0), puis l'affichage.
            while (document.querySelector('h1')?.innerText !== '${title}' || ('${section}' === 'Revenus' && !document.querySelector('.revenue-tabs'))) await new Promise((r) => setTimeout(r, 1));
            await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
            return performance.now() - t;
          })()`),
        );
      }
      switches[label] = median(times);
    }
    // Onglets des revenus (V0.2.9.7), depuis la Synthèse affichée par la dernière mesure.
    const tabs = { 'Détail des revenus': [], 'Comparaison des plateformes': [] };
    for (let k = 0; k < REPEAT; k++)
      for (const title of [...Object.keys(tabs), 'Synthèse']) {
        const t = await browser.evaluate(`(async () => {
          const t = performance.now();
          [...document.querySelectorAll('.revenue-tabs button')].find((b) => b.innerText.trim() === '${title}').click();
          while (document.querySelector('.revenue-tabs [aria-current=page]')?.innerText.trim() !== '${title}' || document.querySelector('main [role=status]')) await new Promise((r) => setTimeout(r, 1));
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          return performance.now() - t;
        })()`);
        tabs[title]?.push(t);
      }
    switches.Détail = median(tabs['Détail des revenus']);
    switches.Comparaison = median(tabs['Comparaison des plateformes']);
    rows.push({ n, load: median(loads), ...switches });
  }
} finally {
  await browser.close();
  await preview.stop();
}

const fmt = (ms) => `${Math.round(ms)} ms`;
console.log(
  '| Réservations | Chargement initial | Calendrier | Réservations | Accueil | Revenus | Détail des revenus | Comparaison |',
);
console.log('|---|---|---|---|---|---|---|---|');
for (const r of rows)
  console.log(
    `| ${r.n} | ${fmt(r.load)} | ${fmt(r.Calendrier)} | ${fmt(r.Réservations)} | ${fmt(r.Accueil)} | ${fmt(r.Revenus)} | ${fmt(r.Détail)} | ${fmt(r.Comparaison)} |`,
  );
console.log(
  `\nMédiane de ${REPEAT} mesures. Chargement : du début de la navigation au premier rendu de l'application. Changement de page : du clic à l'affichage de la nouvelle page.`,
);
const assets = readdirSync('dist/assets').map((f) => {
  const file = 'dist/assets/' + f;
  return `${f} : ${(statSync(file).size / 1024).toFixed(1)} Ko (gzip ${(gzipSync(readFileSync(file)).length / 1024).toFixed(1)} Ko)`;
});
console.log('\nBundle (build normal) :\n' + assets.join('\n'));
