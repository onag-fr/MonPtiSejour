import { describe, expect, it } from 'vitest';
import { clockOf, ConfigError, DEFAULT_LOCAL_USER_ID, loadConfig } from './config';

const OWNER = '11111111-2222-4333-8444-555555555555';
const UAMI = '99999999-8888-4777-8666-555555555555';
const prod = {
  NODE_ENV: 'production',
  ALLOWED_USER_OBJECT_IDS: OWNER,
  PUBLIC_ORIGIN: 'https://monptisejour.example',
  STORAGE_ACCOUNT_DATA: 'stmonptisejour',
  STORAGE_ACCOUNT_BACKUP: 'stmonptisejourbck',
  AZURE_CLIENT_ID: UAMI,
};
const issues = (env: Record<string, string>) => {
  try {
    loadConfig(env);
  } catch (e) {
    expect(e).toBeInstanceOf(ConfigError);
    return (e as ConfigError).issues;
  }
  throw Error('configuration acceptée à tort');
};

describe('configuration technique (ADR-033)', () => {
  it('développement : identité simulée et origines locales par défaut', () => {
    const c = loadConfig({});
    expect(c).toEqual({
      env: 'development',
      port: 3000,
      authMode: 'local',
      allowedUserObjectIds: [DEFAULT_LOCAL_USER_ID],
      localUser: { objectId: DEFAULT_LOCAL_USER_ID, name: 'Utilisateur local' },
      publicOrigins: ['http://localhost:5173', 'http://localhost:3000'],
      frontendDist: null,
      logLevel: 'debug',
      storage: { kind: 'memory' },
      simulatedNow: null,
    });
  });

  it('heure simulée (démonstration, V0.4.6.0) : départ donné, avance au rythme réel', () => {
    const c = loadConfig({ SIMULATED_NOW: '2026-12-03T17:30:00.000Z' });
    expect(c.simulatedNow).toBe('2026-12-03T17:30:00.000Z');
    const start = Date.now();
    const now = clockOf(c, start - 5000);
    const t = now().getTime() - Date.parse('2026-12-03T17:30:00.000Z');
    expect(t).toBeGreaterThanOrEqual(5000);
    expect(t).toBeLessThan(60_000);
    const real = clockOf(loadConfig({}));
    expect(Math.abs(real().getTime() - Date.now())).toBeLessThan(1000);
    for (const bad of ['2026-12-03', '2026-12-03T17:30', 'demain', '2026-13-40T10:00:00Z'])
      expect(() => loadConfig({ SIMULATED_NOW: bad }), bad).toThrow(
        'SIMULATED_NOW : date et heure ISO 8601 avec fuseau attendues',
      );
    expect(() => loadConfig({ ...prod, SIMULATED_NOW: '2026-12-03T17:30:00Z' })).toThrow(
      'SIMULATED_NOW (heure simulée) interdit en production',
    );
  });

  it('production : Easy Auth, identités autorisées en minuscules, journaux INFO', () => {
    const c = loadConfig({
      ...prod,
      ALLOWED_USER_OBJECT_IDS: `${OWNER.toUpperCase()}, ${OWNER.replace('1', '9')}`,
      PORT: '8080',
      FRONTEND_DIST: '/srv/public',
    });
    expect(c.authMode).toBe('easyauth');
    expect(c.localUser).toBeNull();
    expect(c.allowedUserObjectIds).toEqual([OWNER, OWNER.replace('1', '9')]);
    expect(c.port).toBe(8080);
    expect(c.frontendDist).toBe('/srv/public');
    expect(c.logLevel).toBe('info');
    expect(c.storage).toEqual({
      kind: 'azure',
      tablePrefix: '',
      dataAccount: 'stmonptisejour',
      backupAccount: 'stmonptisejourbck',
      managedIdentityClientId: UAMI,
    });
  });

  it('stockage hors production : Azurite avec préfixe de tables, Azure avec préfixe', () => {
    expect(loadConfig({ STORAGE_BACKEND: 'azurite', TABLE_PREFIX: 'dev' }).storage).toEqual({
      kind: 'azurite',
      tablePrefix: 'dev',
    });
    expect(loadConfig({ STORAGE_BACKEND: 'azurite' }).storage).toEqual({
      kind: 'azurite',
      tablePrefix: '',
    });
    expect(
      loadConfig({
        STORAGE_BACKEND: 'azure',
        TABLE_PREFIX: 't1',
        STORAGE_ACCOUNT_DATA: 'staccount',
        STORAGE_ACCOUNT_BACKUP: 'stbackup',
        AZURE_CLIENT_ID: UAMI,
      }).storage,
    ).toEqual({
      kind: 'azure',
      tablePrefix: 't1',
      dataAccount: 'staccount',
      backupAccount: 'stbackup',
      managedIdentityClientId: UAMI,
    });
  });

  it('stockage en production : Azure uniquement, sans préfixe, compte et identité exigés', () => {
    expect(issues({ ...prod, STORAGE_BACKEND: 'azurite' })).toEqual([
      'STORAGE_BACKEND=azurite interdit en production (Azure Storage uniquement)',
    ]);
    expect(issues({ ...prod, STORAGE_BACKEND: 'memory' })).toContain(
      'STORAGE_BACKEND=memory interdit en production (Azure Storage uniquement)',
    );
    expect(issues({ ...prod, TABLE_PREFIX: 'dev' })).toEqual([
      'TABLE_PREFIX interdit en production',
    ]);
    expect(issues({ ...prod, STORAGE_ACCOUNT_DATA: 'Nom-Invalide', AZURE_CLIENT_ID: 'x' })).toEqual(
      [
        'STORAGE_ACCOUNT_DATA : nom de compte de stockage invalide ou absent',
        'AZURE_CLIENT_ID doit être le GUID de l’identité managée de données',
      ],
    );
    expect(issues({ ...prod, STORAGE_ACCOUNT_BACKUP: '' })).toEqual([
      'STORAGE_ACCOUNT_BACKUP : nom de compte de stockage invalide ou absent',
    ]);
    expect(issues({ ...prod, STORAGE_ACCOUNT_BACKUP: 'stmonptisejour' })).toEqual([
      'STORAGE_ACCOUNT_BACKUP doit désigner un compte distinct du compte métier',
    ]);
    expect(issues({ STORAGE_BACKEND: 'azurite', TABLE_PREFIX: '1-Mauvais' })).toEqual([
      'TABLE_PREFIX : lettres minuscules et chiffres, 20 caractères au plus',
    ]);
  });

  it('valeurs explicites du mode local', () => {
    const c = loadConfig({
      LOCAL_USER_OBJECT_ID: OWNER,
      LOCAL_USER_NAME: 'Propriétaire de test',
      LOG_LEVEL: 'warn',
      PUBLIC_ORIGIN: 'http://localhost:4000',
    });
    expect(c.localUser).toEqual({ objectId: OWNER, name: 'Propriétaire de test' });
    expect(c.allowedUserObjectIds).toEqual([OWNER]);
    expect(c.logLevel).toBe('warn');
    expect(c.publicOrigins).toEqual(['http://localhost:4000']);
  });

  it('refuse l’identité simulée en production (ADR-032)', () => {
    expect(issues({ ...prod, AUTH_MODE: 'local' })).toContain(
      'AUTH_MODE=local (identité simulée) interdit en production',
    );
  });

  it('exige les identités autorisées et l’origine publique', () => {
    expect(
      issues({
        NODE_ENV: 'production',
        STORAGE_ACCOUNT_DATA: 'staccount',
        STORAGE_ACCOUNT_BACKUP: 'stbackup',
        AZURE_CLIENT_ID: UAMI,
      }),
    ).toEqual([
      'ALLOWED_USER_OBJECT_IDS est obligatoire',
      'PUBLIC_ORIGIN est obligatoire en production',
    ]);
    expect(issues({ AUTH_MODE: 'easyauth' })).toEqual(['ALLOWED_USER_OBJECT_IDS est obligatoire']);
  });

  it('refuse les identifiants, origines et valeurs invalides', () => {
    expect(issues({ ...prod, ALLOWED_USER_OBJECT_IDS: 'pas-un-guid' })).toEqual([
      'ALLOWED_USER_OBJECT_IDS : chaque identifiant doit être un GUID',
    ]);
    expect(
      issues({ ...prod, ALLOWED_USER_OBJECT_IDS: Array.from({ length: 11 }, () => OWNER).join() }),
    ).toEqual(['ALLOWED_USER_OBJECT_IDS : 10 identifiants au plus']);
    expect(issues({ LOCAL_USER_OBJECT_ID: 'x' })).toContain(
      'LOCAL_USER_OBJECT_ID doit être un GUID',
    );
    expect(issues({ ...prod, PUBLIC_ORIGIN: 'http://monptisejour.example' })).toEqual([
      'PUBLIC_ORIGIN invalide : http://monptisejour.example',
    ]);
    expect(issues({ PUBLIC_ORIGIN: 'https://a.example/chemin' })).toEqual([
      'PUBLIC_ORIGIN invalide : https://a.example/chemin',
    ]);
    expect(issues({ PUBLIC_ORIGIN: 'pas une adresse' })).toEqual([
      'PUBLIC_ORIGIN invalide : pas une adresse',
    ]);
    expect(issues({ PORT: '70000' })[0]).toMatch(/^PORT : /);
    expect(issues({ AUTH_MODE: 'autre' })[0]).toMatch(/^AUTH_MODE : /);
  });
});
