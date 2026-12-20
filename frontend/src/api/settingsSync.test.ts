/**
 * Enregistrement des paramètres sur le serveur (V0.4.2.0, D3) : requêtes produites par rubrique,
 * ordre, état après chaque opération, conversions du logo, reconstitution depuis `/bootstrap`.
 */
import { describe, expect, it } from 'vitest';
import { defaults, type Settings } from '@monptisejour/shared/settings';
import {
  bytesDataUrl,
  dataUrlBytes,
  GENERAL_FIELDS,
  planSettings,
  settingsFromBootstrap,
} from './settingsSync';

const base = (): Settings => ({
  ...structuredClone(defaults),
  options: [{ id: 'o1', name: 'Wifi', active: true }],
});
const summary = (before: Settings, after: Settings) =>
  planSettings(before, after).map((o) => (o.kind === 'json' ? `${o.method} ${o.path}` : o.kind));
/** Applique toutes les opérations : on doit retrouver les paramètres enregistrés. */
const replay = (before: Settings, after: Settings) =>
  planSettings(before, after).reduce((s, op) => op.apply(s), before);

describe('planification des requêtes des paramètres', () => {
  it('aucune modification : aucune requête', () => {
    expect(planSettings(base(), base())).toEqual([]);
  });

  it('rubriques générales : une seule requête PUT /settings avec les treize champs', () => {
    const after = { ...base(), appName: 'Mon gîte', capacity: 6, adults: 5, primary: '#112233' };
    const ops = planSettings(base(), after);
    expect(ops).toHaveLength(1);
    expect(ops[0]).toMatchObject({ kind: 'json', method: 'PUT', path: '/settings' });
    const body = (ops[0] as { body: Record<string, unknown> }).body;
    expect(Object.keys(body)).toEqual([...GENERAL_FIELDS]);
    expect(body).toMatchObject({ appName: 'Mon gîte', capacity: 6, adults: 5 });
    expect(replay(base(), after)).toEqual(after);
  });

  it('tarification : une seule requête atomique avec les taux des plateformes existantes', () => {
    const after = base();
    after.pricing = { ...after.pricing, cleaningCents: 8000 };
    after.trackPayments = true;
    after.platforms[0] = { ...after.platforms[0], commissionRateBp: 1600, taxCollector: 'host' };
    const ops = planSettings(base(), after);
    expect(ops.map((o) => o.kind === 'json' && o.path)).toEqual(['/settings/pricing']);
    expect((ops[0] as { body: unknown }).body).toEqual({
      pricing: after.pricing,
      touristTaxRules: after.touristTaxRules,
      trackPayments: true,
      platforms: after.platforms.map((p) => ({
        id: p.id,
        commissionRateBp: p.commissionRateBp,
        commissionVatBp: p.commissionVatBp,
        taxCollector: p.taxCollector,
      })),
    });
    expect(replay(base(), after)).toEqual(after);
  });

  it('règles de taxe seules : requête de tarification', () => {
    const after = base();
    after.touristTaxRules = [];
    expect(summary(base(), after)).toEqual(['PUT /settings/pricing']);
  });

  it('checklist par défaut (V0.9.2.0) : une requête dédiée, rien d’autre', () => {
    const after = base();
    after.preparation = {
      enabled: true,
      categories: [{ id: 'c', name: 'Chambres' }],
      tasks: [{ id: 't', categoryId: 'c', label: 'Changer le linge' }],
    };
    expect(summary(base(), after)).toEqual(['PUT /settings/preparation']);
    expect(replay(base(), after)).toEqual(after);
  });

  it('plateformes : suppression, puis modification et création dans l’ordre ; taux conservés', () => {
    const before = base();
    const after = base();
    after.platforms = [
      { ...before.platforms[0], name: 'Airbnb FR', managementUrl: 'https://a.example' },
      before.platforms[2],
      {
        id: 'p-new',
        name: 'Gîtes',
        color: '#64748b',
        active: false,
        commissionRateBp: null,
        commissionVatBp: null,
        taxCollector: null,
      },
    ];
    expect(summary(before, after)).toEqual([
      'DELETE /platforms/Booking',
      'PUT /platforms/Airbnb',
      'POST /platforms',
    ]);
    const ops = planSettings(before, after);
    expect((ops[2] as { body: unknown }).body).toEqual({
      id: 'p-new',
      name: 'Gîtes',
      color: '#64748b',
      active: false,
      commissionRateBp: null,
      commissionVatBp: null,
      taxCollector: null,
    });
    expect((ops[1] as { body: unknown }).body).toEqual({
      name: 'Airbnb FR',
      color: before.platforms[0].color,
      active: true,
      managementUrl: 'https://a.example',
    });
    expect(replay(before, after)).toEqual(after);
  });

  it('adresse de gestion vide ou absente : équivalentes ; vidée : envoyée sans adresse', () => {
    const before = base();
    before.platforms[0].managementUrl = 'https://a.example';
    const blank = base();
    blank.platforms[0].managementUrl = '  ';
    const ops = planSettings(before, blank);
    expect(ops).toHaveLength(1);
    expect((ops[0] as { body: unknown }).body).not.toHaveProperty('managementUrl');
    const empty = base();
    empty.platforms[0].managementUrl = '';
    expect(planSettings(base(), empty)).toEqual([]);
  });

  it('options : suppression, puis modification et création dans l’ordre', () => {
    const before = base();
    before.options.push({ id: 'o2', name: 'Parking', active: true });
    const after = base();
    after.options = [
      { id: 'o1', name: 'Wifi fibre', active: false },
      { id: 'o3', name: 'Jardin', active: true },
    ];
    expect(summary(before, after)).toEqual([
      'DELETE /options/o2',
      'PUT /options/o1',
      'POST /options',
    ]);
    const ops = planSettings(before, after);
    expect((ops[2] as { body: unknown }).body).toEqual({ id: 'o3', name: 'Jardin', active: true });
    expect((ops[1] as { body: unknown }).body).toEqual({ name: 'Wifi fibre', active: false });
    expect(replay(before, after)).toEqual(after);
  });

  it('identifiants encodés dans l’adresse', () => {
    const before = base();
    before.options = [{ id: 'a b', name: 'X', active: true }];
    expect(summary(before, base())).toEqual(['DELETE /options/a%20b', 'POST /options']);
  });

  it('logo ajouté, remplacé ou retiré : requête dédiée, après les paramètres', () => {
    const logo = 'data:image/png;base64,iVBORw0KGgo=';
    const after = { ...base(), appName: 'X', logo };
    expect(summary(base(), after)).toEqual(['PUT /settings', 'logo']);
    expect(replay(base(), after)).toEqual(after);
    const removed = { ...after, logo: '' };
    expect(summary(after, removed)).toEqual(['deleteLogo']);
    expect(replay(after, removed)).toEqual(removed);
  });

  it('échec en cours de route : l’état partiel n’envoie ensuite que le reste', () => {
    const after = { ...base(), appName: 'X' };
    after.options = [...after.options, { id: 'o9', name: 'Spa', active: true }];
    const [first] = planSettings(base(), after);
    const partial = first.apply(base());
    expect(summary(partial, after)).toEqual(['PUT /settings']);
  });
});

describe('logo et reconstitution', () => {
  it('conversion data: ⇄ octets sans perte, y compris au-delà d’un bloc', () => {
    const bytes = new Uint8Array(70_000).map((_, i) => (i * 31) % 256);
    const url = bytesDataUrl('image/png', bytes);
    expect(url.startsWith('data:image/png;base64,')).toBe(true);
    const back = dataUrlBytes(url);
    expect(back.type).toBe('image/png');
    expect(back.bytes).toEqual(bytes);
    expect(() => dataUrlBytes('https://x')).toThrow();
  });

  it('paramètres reconstitués depuis /bootstrap, sans le type du logo', () => {
    const { platforms, options, logo: _l, ...settings } = base();
    const s = settingsFromBootstrap(
      { settings: { ...settings, logoContentType: 'image/png' }, platforms, options },
      'data:image/png;base64,AA==',
    );
    expect(s).toEqual({ ...base(), logo: 'data:image/png;base64,AA==' });
    expect(s).not.toHaveProperty('logoContentType');
  });
});
