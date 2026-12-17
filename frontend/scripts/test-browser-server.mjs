// Tests navigateur en mode serveur (V0.4.1.0, décisions D2 à D6) : frontend construit en mode
// `server` (dist-server/), servi par le backend Express compilé, stockage Azurite (tables
// préfixées, données fictives, supprimées à la fin), identité simulée. Scénarios : utilisateur
// connecté, maintenance posée dans Azurite, session expirée et accès refusé (réponses simulées
// par le protocole DevTools), serveur injoignable puis arrêté ; saisie conservée ; axe-core.
// Prérequis : `npm run test:browser:server` (construit le backend et le frontend).
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchBrowser, sleep } from './browser/cdp.mjs';

const require = createRequire(import.meta.url);
const backendDir = dirname(require.resolve('@monptisejour/backend/package.json'));
const { ensureAzurite } = await import(
  pathToFileURL(join(backendDir, 'scripts/azurite-process.mjs')).href
);
const { TableClient } = await import(
  pathToFileURL(createRequire(join(backendDir, 'package.json')).resolve('@azure/data-tables')).href
);

const PORT = 4797;
const base = `http://localhost:${PORT}`;
const prefix = `br${Date.now().toString(36)}`;
const USER = 'Utilisateur de test';
const server = join(backendDir, 'dist/server.js');
if (!existsSync(server)) throw Error(`Backend compilé introuvable : ${server}`);
if (!existsSync(resolve('dist-server/index.html')))
  throw Error('Frontend en mode serveur introuvable (vite build --mode server).');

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
    FRONTEND_DIST: resolve('dist-server'),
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

const browser = await launchBrowser({ port: 9334 });
const errors = [];
const results = [];
// Réponses simulées : null (aucune), 401, 403 ou panne réseau, pour /bootstrap et le renouvellement.
let simulate = null;
browser.on((m) => {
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
    patterns: [{ urlPattern: '*/api/v1/bootstrap*' }, { urlPattern: '*/.auth/refresh*' }],
  });
  await goto(base + '/');
  await sleep(800);
  const footer = await evaluate(`document.querySelector('footer').innerText`);
  check(
    footer.includes(`Connecté : ${USER}`) && !(await banner()),
    `démarrage : utilisateur connecté dans le pied de page (« ${footer} »), aucun bandeau`,
  );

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
