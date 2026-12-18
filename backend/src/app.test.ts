import express, { type Response } from 'express';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from './app';
import { loadConfig } from './config';
import { HealthSchema, MeSchema, ProblemSchema } from './contracts';
import { PRINCIPAL_ID_HEADER, PRINCIPAL_NAME_HEADER } from './identity';
import { createLogger } from './logger';
import { errorHandler, HttpProblem, sendProblem } from './problem';
import { CLIENT_HEADER } from './security';

const OWNER = '11111111-2222-4333-8444-555555555555';
const STRANGER = '99999999-2222-4333-8444-555555555555';
const ORIGIN = 'https://monptisejour.example';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function setup(env: Record<string, string> = {}, routers: express.Router[] = []) {
  const lines: Record<string, unknown>[] = [];
  const logger = createLogger('debug', (l) => lines.push(JSON.parse(l)));
  const config = loadConfig({
    NODE_ENV: 'production',
    ALLOWED_USER_OBJECT_IDS: OWNER,
    PUBLIC_ORIGIN: ORIGIN,
    // Configuration de production complète ; aucune persistance n'est créée par ces tests.
    STORAGE_ACCOUNT_DATA: 'stmonptisejour',
    STORAGE_ACCOUNT_BACKUP: 'stmonptisejourbck',
    AZURE_CLIENT_ID: '99999999-8888-4777-8666-555555555555',
    ...env,
  });
  return { app: createApp({ config, logger, routers }), lines };
}

/** Routes de test (écritures, erreurs) : les modules métier arrivent aux lots suivants. */
function testRouter() {
  const r = express.Router();
  r.post('/echo', (req, res) => {
    res.json(req.body);
  });
  r.get('/boom', () => {
    throw Error('détail interne Dupont 1 234,56 €');
  });
  r.get('/string', () => {
    throw 'chaîne';
  });
  r.get('/teapot', () => {
    throw new HttpProblem(418, 'TEAPOT');
  });
  r.get('/conflict', () => {
    throw new HttpProblem(409, 'OVERLAP', 'Chevauchement avec une autre réservation');
  });
  r.get('/partial', (_req, res, next) => {
    res.write('début');
    next(Error('après envoi'));
  });
  return r;
}

const asOwner = { [PRINCIPAL_ID_HEADER]: OWNER, [PRINCIPAL_NAME_HEADER]: 'Propriétaire' };
const writeHeaders = { ...asOwner, origin: ORIGIN, [CLIENT_HEADER]: '1' };

describe('santé publique (AB12)', () => {
  it('renvoie seulement { status: "ok" }, sans authentification ni cache', async () => {
    const { app } = setup();
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(HealthSchema.parse(res.body)).toEqual({ status: 'ok' });
    expect(Object.keys(res.body)).toEqual(['status']);
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('en-têtes de sécurité (ADR-042)', async () => {
    const { app } = setup();
    const res = await request(app).get('/api/v1/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(res.headers['content-security-policy']).toContain("script-src 'self'");
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['referrer-policy']).toBe('no-referrer');
    expect(res.headers['strict-transport-security']).toBeDefined();
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('identité et autorisation (AB10)', () => {
  it('401 sans identité Easy Auth, au format RFC 9457', async () => {
    const { app } = setup();
    const res = await request(app).get('/api/v1/me');
    expect(res.status).toBe(401);
    expect(res.headers['content-type']).toMatch(/^application\/problem\+json/);
    const p = ProblemSchema.parse(res.body);
    expect(p).toMatchObject({
      type: 'urn:monptisejour:problem:UNAUTHENTICATED',
      title: 'Authentification requise',
      status: 401,
      code: 'UNAUTHENTICATED',
    });
    expect(p.traceId).toMatch(UUID);
  });

  it('utilisateur autorisé : identité lue dans les en-têtes Easy Auth', async () => {
    const { app } = setup();
    const res = await request(app).get('/api/v1/me').set(asOwner);
    expect(res.status).toBe(200);
    // Déconnexion proposée derrière Easy Auth (V0.9.1.0, décision E4).
    expect(MeSchema.parse(res.body)).toEqual({
      objectId: OWNER,
      name: 'Propriétaire',
      signOut: true,
    });
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('identifiant en majuscules accepté ; nom absent remplacé par l’identifiant', async () => {
    const { app } = setup();
    const res = await request(app).get('/api/v1/me').set(PRINCIPAL_ID_HEADER, OWNER.toUpperCase());
    expect(res.body).toEqual({
      objectId: OWNER.toUpperCase(),
      name: OWNER.toUpperCase(),
      signOut: true,
    });
  });

  it('403 pour une identité non autorisée, tracé sans autre donnée', async () => {
    const { app, lines } = setup();
    const res = await request(app).get('/api/v1/me').set(PRINCIPAL_ID_HEADER, STRANGER);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
    expect(lines).toContainEqual(
      expect.objectContaining({
        message: 'traceability',
        operation: 'access',
        result: 'denied',
        userObjectId: STRANGER,
        traceId: res.body.traceId,
      }),
    );
  });

  it('identité simulée en mode local (développement uniquement)', async () => {
    const { app } = setup({
      NODE_ENV: 'development',
      AUTH_MODE: 'local',
      PUBLIC_ORIGIN: '',
      ALLOWED_USER_OBJECT_IDS: '',
    });
    const res = await request(app).get('/api/v1/me').set(PRINCIPAL_ID_HEADER, STRANGER);
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('Utilisateur local');
    // Aucune déconnexion possible avec l'identité simulée (V0.9.1.0, décision E4).
    expect(res.body.signOut).toBe(false);
  });
});

describe('protection CSRF des écritures (ADR-042)', () => {
  const post = (headers: Record<string, string>) =>
    request(setup({}, [testRouter()]).app)
      .post('/api/v1/echo')
      .set(headers)
      .send({ a: 1 });

  it('acceptée avec l’origine autorisée et l’en-tête de l’interface', async () => {
    const res = await post(writeHeaders);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ a: 1 });
  });

  it.each([
    ['sans origine', { ...asOwner, [CLIENT_HEADER]: '1' }],
    ['origine étrangère', { ...writeHeaders, origin: 'https://autre.example' }],
    ['sans en-tête de l’interface', { ...asOwner, origin: ORIGIN }],
    ['en-tête de l’interface invalide', { ...writeHeaders, [CLIENT_HEADER]: 'oui' }],
  ])('refusée %s', async (_, headers) => {
    const res = await post(headers);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('CSRF_REJECTED');
  });

  it('écriture sans identité : 401 avant tout contrôle', async () => {
    const res = await post({ origin: ORIGIN, [CLIENT_HEADER]: '1' });
    expect(res.status).toBe(401);
  });
});

describe('erreurs (RFC 9457, ADR-038)', () => {
  const { app, lines } = setup({}, [testRouter()]);

  it('JSON invalide : 400 INVALID_JSON', async () => {
    const res = await request(app)
      .post('/api/v1/echo')
      .set(writeHeaders)
      .set('content-type', 'application/json')
      .send('{ invalide');
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_JSON');
  });

  it('corps de plus de 1 Mo : 413 PAYLOAD_TOO_LARGE', async () => {
    const res = await request(app)
      .post('/api/v1/echo')
      .set(writeHeaders)
      .send({ texte: 'x'.repeat(1_100_000) });
    expect(res.status).toBe(413);
    expect(res.body.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('erreur inattendue : 500 générique, ni message ni pile, type seul journalisé', async () => {
    const res = await request(app).get('/api/v1/boom').set(asOwner);
    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      type: 'urn:monptisejour:problem:INTERNAL_ERROR',
      title: 'Erreur interne',
      status: 500,
      code: 'INTERNAL_ERROR',
      traceId: expect.stringMatching(UUID),
    });
    expect(JSON.stringify(lines)).not.toContain('Dupont');
    expect(lines).toContainEqual(
      expect.objectContaining({ message: 'unexpected_error', errorName: 'Error' }),
    );
  });

  it('valeur lancée qui n’est pas une erreur', async () => {
    const res = await request(app).get('/api/v1/string').set(asOwner);
    expect(res.status).toBe(500);
    expect(lines).toContainEqual(expect.objectContaining({ errorName: 'string' }));
  });

  it('problème métier : code, titre et détail ; titre générique pour un statut sans titre', async () => {
    const res = await request(app).get('/api/v1/conflict').set(asOwner);
    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({
      code: 'OVERLAP',
      title: 'Conflit',
      detail: 'Chevauchement avec une autre réservation',
    });
    const other = await request(app).get('/api/v1/teapot').set(asOwner);
    expect(other.status).toBe(418);
    expect(other.body).toMatchObject({ code: 'TEAPOT', title: 'Erreur' });
  });

  it('erreur après le début de la réponse : laissée à Express (connexion interrompue)', async () => {
    const outcome = await request(app)
      .get('/api/v1/partial')
      .set(asOwner)
      .then(
        (r) => r.status,
        (e: Error) => e.message,
      );
    expect(outcome).not.toBe(500);
    expect(JSON.stringify(lines)).not.toContain('INTERNAL_ERROR');
  });

  it('identité simulée exclue de la liste autorisée explicite : 403', async () => {
    const local = setup({ NODE_ENV: 'development', AUTH_MODE: 'local', PUBLIC_ORIGIN: '' });
    expect((await request(local.app).get('/api/v1/me')).status).toBe(403);
  });

  it('adresses inconnues : 404 sous /api, 401 avant authentification', async () => {
    expect((await request(app).get('/api/v1/inconnue').set(asOwner)).body.code).toBe('NOT_FOUND');
    expect((await request(app).get('/api/v1/inconnue')).status).toBe(401);
    const other = await request(app).get('/api/v2/x');
    expect(other.status).toBe(404);
    expect(other.headers['cache-control']).toBe('no-store');
  });

  it('identifiant de corrélation vide hors requête journalisée', () => {
    const sent: { status?: number; body?: unknown } = {};
    const res = {
      locals: {},
      status(s: number) {
        sent.status = s;
        return this;
      },
      type() {
        return this;
      },
      json(b: unknown) {
        sent.body = b;
        return this;
      },
      headersSent: false,
    } as unknown as Response;
    sendProblem(res, 503, 'MAINTENANCE');
    expect(sent).toEqual({
      status: 503,
      body: {
        type: 'urn:monptisejour:problem:MAINTENANCE',
        title: 'Service indisponible',
        status: 503,
        code: 'MAINTENANCE',
        traceId: '',
      },
    });
    errorHandler(createLogger('error', () => {}))(null, {} as never, res, () => {});
    expect(sent.status).toBe(500);
  });
});

describe('journal des requêtes (ADR-046, ADR-063)', () => {
  it('chemin sans paramètres, statut, durée et corrélation ; jamais le corps', async () => {
    const { app, lines } = setup({}, [testRouter()]);
    await request(app).get('/api/v1/health?nom=Dupont');
    await request(app).post('/api/v1/echo').set(writeHeaders).send({ nom: 'Martin' });
    const requests = lines.filter((l) => l.message === 'request');
    expect(requests[0]).toMatchObject({ method: 'GET', path: '/api/v1/health', status: 200 });
    expect(typeof requests[0].durationMs).toBe('number');
    expect(requests[0].traceId).toMatch(UUID);
    const all = JSON.stringify(lines);
    expect(all).not.toContain('Dupont');
    expect(all).not.toContain('Martin');
  });
});

describe('frontend compilé servi par Express', () => {
  const dist = mkdtempSync(join(tmpdir(), 'monptisejour-dist-'));
  mkdirSync(join(dist, 'assets'));
  writeFileSync(join(dist, 'index.html'), '<!doctype html><h1>MonPtiSéjour</h1>');
  writeFileSync(join(dist, 'assets', 'app.js'), 'console.log(1)');
  afterAll(() => rmSync(dist, { recursive: true, force: true }));
  const { app } = setup({ FRONTEND_DIST: dist });

  it.each(['/', '/calendar', '/reservations/abc/edit', '/settings/pricing'])(
    'adresse %s : index.html, revalidé à chaque visite',
    async (path) => {
      const res = await request(app).get(path).set(PRINCIPAL_ID_HEADER, OWNER);
      expect(res.status).toBe(200);
      expect(res.text).toContain('<h1>MonPtiSéjour</h1>');
      expect(res.headers['cache-control']).toBe('no-cache');
    },
  );

  it('fichiers statiques et adresses d’API distincts du frontend', async () => {
    expect((await request(app).get('/assets/app.js')).text).toBe('console.log(1)');
    const api = await request(app).get('/api/inconnue');
    expect(api.status).toBe(404);
    expect(api.headers['content-type']).toMatch(/problem\+json/);
  });

  it('page sans session (Easy Auth) : redirection vers la connexion et retour (V0.4.1.0)', async () => {
    const res = await request(app).get('/reservations/abc?x=1');
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe(
      '/.auth/login/aad?post_login_redirect_uri=%2Freservations%2Fabc%3Fx%3D1',
    );
    expect(res.headers['cache-control']).toBe('no-store');
    // Adresse de retour toujours locale.
    const odd = await request(app).get('//autre.example/');
    expect(odd.headers.location).toBe('/.auth/login/aad?post_login_redirect_uri=%2F');
    // API : 401, jamais de redirection (ADR-065) ; fichiers statiques servis sans session.
    expect((await request(app).get('/api/v1/me')).status).toBe(401);
    expect((await request(app).get('/assets/app.js')).status).toBe(200);
  });

  it('identité simulée (local) : pages servies sans redirection', async () => {
    const local = setup({ NODE_ENV: 'development', FRONTEND_DIST: dist });
    expect((await request(local.app).get('/calendar')).status).toBe(200);
  });

  it('refuse de démarrer sans index.html', () => {
    expect(() => setup({ FRONTEND_DIST: join(dist, 'assets') })).toThrow(
      /Frontend compilé introuvable/,
    );
  });
});
