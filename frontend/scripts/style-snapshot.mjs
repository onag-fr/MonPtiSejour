// Capture et comparaison du rendu réel (styles calculés, positions et textes de chaque élément)
// sur toutes les vues, en bureau, en mobile et en impression. Sert à prouver qu'une
// réorganisation CSS ne change rien, ou à lister exactement ce qu'une correction change.
//   node scripts/style-snapshot.mjs capture <fichier.json>   (après `npm run build`)
//   node scripts/style-snapshot.mjs compare <avant.json> <après.json>
// Option de capture : --remove <sélecteur> retire des éléments avant la mesure (par exemple un
// bandeau ajouté), pour vérifier que le reste de la page est inchangé.
import { readFileSync, writeFileSync } from 'node:fs';
import { launchBrowser, sleep, startServer } from './browser/cdp.mjs';

const PROPS = [
  'display',
  'position',
  'top',
  'right',
  'bottom',
  'left',
  'z-index',
  'float',
  'box-sizing',
  'width',
  'height',
  'min-width',
  'min-height',
  'max-width',
  'max-height',
  'margin-top',
  'margin-right',
  'margin-bottom',
  'margin-left',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left',
  'border-top',
  'border-right',
  'border-bottom',
  'border-left',
  'border-radius',
  'outline',
  'box-shadow',
  'opacity',
  'visibility',
  'overflow-x',
  'overflow-y',
  'color',
  'background-color',
  'background-image',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'line-height',
  'letter-spacing',
  'text-align',
  'text-decoration-line',
  'text-transform',
  'white-space',
  'text-overflow',
  'vertical-align',
  'cursor',
  'transform',
  'transition',
  'animation-name',
  'flex-direction',
  'flex-wrap',
  'flex-grow',
  'flex-shrink',
  'flex-basis',
  'justify-content',
  'align-items',
  'align-self',
  'gap',
  'grid-template-columns',
  'grid-template-rows',
  'grid-column',
  'grid-row',
  'order',
  'list-style-type',
  'content',
  'pointer-events',
];

const VIEWS = [
  { name: 'accueil', path: '/' },
  { name: 'calendrier', path: '/calendar' },
  { name: 'réservations', path: '/reservations' },
  {
    name: 'réservations-toutes',
    path: '/reservations',
    // Statut « Toutes » (liste déroulante depuis V0.2.9.5).
    script:
      "(() => { const s = [...document.querySelectorAll('label.field')].find((l) => l.innerText.trim().startsWith('Statut')).querySelector('select'); s.value = 'all'; s.dispatchEvent(new Event('change', { bubbles: true })); })()",
  },
  { name: 'détail', path: '/reservations/1' },
  {
    name: 'détail-partage',
    path: '/reservations/1',
    click: 'document.querySelector(\'[aria-label="Partager les informations"]\')',
  },
  // Préparation de l'hébergement (V0.9.2.0) : checklist en cours de la démonstration.
  { name: 'préparation', path: '/reservations/1/preparation' },
  // Gestion des tâches (V0.9.3.0) : liste, création et fiche d'une tâche fictive.
  { name: 'tâches', path: '/tasks' },
  { name: 'tâche-nouvelle', path: '/tasks/new' },
  { name: 'tâche-fiche', path: '/tasks/demo-tache-1' },
  { name: 'formulaire', path: '/reservations/new' },
  {
    name: 'formulaire-dates',
    path: '/reservations/new',
    click: "document.querySelector('.date-trigger')",
  },
  { name: 'revenus', path: '/revenue' },
  { name: 'revenus-détail', path: '/revenue/details' },
  { name: 'paramètres', path: '/settings' },
  ...[
    'accommodation',
    'schedule',
    'platforms',
    'appearance',
    'backup',
    'options',
    'pricing',
    'preparation',
    'tasks',
  ].map((r) => ({ name: 'paramètres-' + r, path: '/settings/' + r })),
];
const PRINT_VIEWS = ['détail', 'calendrier', 'accueil'];
const VIEWPORTS = [
  { name: 'bureau', width: 1280, height: 900, mobile: false },
  { name: 'mobile', width: 390, height: 844, mobile: true },
];

const collect = (props) => `(() => {
  const PROPS = ${JSON.stringify(props)};
  const key = (el) => {
    const parts = [];
    for (let e = el; e && e !== document.documentElement; e = e.parentElement)
      parts.unshift(e.tagName.toLowerCase() + ':' + [...e.parentElement.children].indexOf(e));
    return parts.join('>');
  };
  const style = (cs) => PROPS.map((p) => cs.getPropertyValue(p)).join('|');
  const out = [];
  for (const el of [document.documentElement, document.body, ...document.body.querySelectorAll('*')]) {
    const r = el.getBoundingClientRect();
    const text = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').replace(/\\d{2}\\/\\d{2}\\/\\d{4} \\d{2}:\\d{2}:\\d{2}/g, 'DATE').trim();
    const pseudo = ['::before', '::after'].map((p) => { const cs = getComputedStyle(el, p); return cs.content === 'none' ? '' : style(cs); }).join('§');
    out.push([key(el), el.className?.baseVal ?? el.className, text, [r.x, r.y, r.width, r.height].map((v) => Math.round(v)).join(','), style(getComputedStyle(el)), pseudo]);
  }
  return out;
})()`;

async function capture(file, remove) {
  // Démonstration : données fictives et horloge simulée, donc rendu reproductible. Depuis
  // V0.4.6.0 (décision D7), servie par le backend Express et Azurite.
  const preview = await startServer(4800, { outDir: 'dist-demo', demo: true });
  const browser = await launchBrowser({ port: 9335 });
  const snapshot = { props: PROPS, views: {} };
  try {
    for (const vp of VIEWPORTS) {
      await browser.send('Emulation.setDeviceMetricsOverride', {
        width: vp.width,
        height: vp.height,
        deviceScaleFactor: 1,
        mobile: vp.mobile,
      });
      for (const media of ['screen', 'print']) {
        await browser.send('Emulation.setEmulatedMedia', { media });
        for (const v of VIEWS) {
          if (media === 'print' && !PRINT_VIEWS.includes(v.name)) continue;
          await browser.goto(preview.base + v.path);
          // Données lues sur le serveur : attente du rendu de l'application (pied de page).
          for (let i = 0; i < 40; i++) {
            if (await browser.evaluate(`!!document.querySelector('footer')`)) break;
            await sleep(150);
          }
          await sleep(300);
          if (v.click) {
            await browser.evaluate(`(${v.click})?.click()`);
            await sleep(400);
          }
          if (v.script) {
            await browser.evaluate(v.script);
            await sleep(400);
          }
          if (remove) {
            await browser.evaluate(
              `document.querySelectorAll(${JSON.stringify(remove)}).forEach((e) => e.remove())`,
            );
            await sleep(100);
          }
          snapshot.views[`${vp.name}|${media}|${v.name}`] = await browser.evaluate(collect(PROPS));
        }
      }
    }
  } finally {
    await browser.close();
    await preview.stop();
  }
  writeFileSync(file, JSON.stringify(snapshot));
  const n = Object.values(snapshot.views).reduce((a, v) => a + v.length, 0);
  console.log(`${Object.keys(snapshot.views).length} vues, ${n} éléments capturés → ${file}`);
}

function compare(fileA, fileB) {
  const a = JSON.parse(readFileSync(fileA, 'utf8'));
  const b = JSON.parse(readFileSync(fileB, 'utf8'));
  const props = a.props;
  let differences = 0;
  const summary = {};
  for (const view of new Set([...Object.keys(a.views), ...Object.keys(b.views)])) {
    const before = new Map((a.views[view] ?? []).map((e) => [e[0], e]));
    const after = new Map((b.views[view] ?? []).map((e) => [e[0], e]));
    const lines = [];
    for (const [k, eb] of before) {
      const ea = after.get(k);
      if (!ea) {
        lines.push(`  − élément supprimé ${k} (.${eb[1]}) « ${eb[2]} »`);
        continue;
      }
      if (eb[1] !== ea[1]) lines.push(`  ~ classe ${k} : « ${eb[1]} » → « ${ea[1]} »`);
      if (eb[2] !== ea[2]) lines.push(`  ~ texte .${ea[1]} : « ${eb[2]} » → « ${ea[2]} »`);
      if (eb[3] !== ea[3]) lines.push(`  ~ position/taille .${ea[1]} : ${eb[3]} → ${ea[3]}`);
      const sb = eb[4].split('|'),
        sa = ea[4].split('|');
      props.forEach((p, i) => {
        if (sb[i] !== sa[i]) {
          lines.push(`  ~ ${p} .${ea[1] || k.split('>').at(-1)} : ${sb[i]} → ${sa[i]}`);
          summary[p] = (summary[p] ?? 0) + 1;
        }
      });
      if (eb[5] !== ea[5]) lines.push(`  ~ pseudo-éléments .${ea[1]}`);
    }
    for (const [k, ea] of after)
      if (!before.has(k)) lines.push(`  + élément ajouté ${k} (.${ea[1]}) « ${ea[2]} »`);
    if (lines.length) {
      differences += lines.length;
      console.log(`\n${view} : ${lines.length} différence(s)`);
      console.log(
        lines.slice(0, 40).join('\n') +
          (lines.length > 40 ? `\n  … ${lines.length - 40} autre(s)` : ''),
      );
    }
  }
  const views = Object.keys(b.views).length;
  console.log(
    differences
      ? `\n${differences} différence(s) ; propriétés : ${JSON.stringify(summary)}`
      : `\nAucune différence sur ${views} vues.`,
  );
  process.exit(differences ? 1 : 0);
}

const [mode, ...files] = process.argv.slice(2);
const removeAt = files.indexOf('--remove');
if (mode === 'capture' && files[0])
  await capture(files[0], removeAt > 0 ? files[removeAt + 1] : undefined);
else if (mode === 'compare' && files[1]) compare(files[0], files[1]);
else {
  console.log('Usage : capture <fichier.json> | compare <avant.json> <après.json>');
  process.exit(2);
}
