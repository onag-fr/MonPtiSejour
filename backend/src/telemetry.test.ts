import type { ClientRequest, IncomingMessage } from 'node:http';
import { describe, expect, it, vi } from 'vitest';
import { ConfigError } from './config';
import {
  ingestionCredential,
  isHttpInstrumented,
  redactIncomingRequest,
  startTelemetry,
  telemetryOptions,
} from './telemetry';

// Distribution simulée : aucun envoi réel de télémétrie pendant les tests.
const { useAzureMonitor } = vi.hoisted(() => ({ useAzureMonitor: vi.fn() }));
vi.mock('@azure/monitor-opentelemetry', () => ({ useAzureMonitor }));

const recorder = () => {
  const attributes: Record<string, string> = {};
  return { attributes, span: { setAttribute: (k: string, v: string) => (attributes[k] = v) } };
};
const incoming = (url: string | undefined, headers: Record<string, string> = {}) =>
  ({ url, headers }) as unknown as IncomingMessage;

describe('filtrage des adresses dans la télémétrie (AB09, GHSA-3v2p-hm54-8qcq)', () => {
  it('requête entrante : aucun paramètre d’adresse dans aucun attribut', () => {
    const { attributes, span } = recorder();
    redactIncomingRequest(
      span,
      incoming('/api/v1/reservations?nom=Dupont&sig=secret', {
        host: 'app.example',
        'x-forwarded-proto': 'https',
      }),
    );
    expect(attributes).toEqual({
      'http.target': '/api/v1/reservations',
      'http.url': 'https://app.example/api/v1/reservations',
      'url.path': '/api/v1/reservations',
      'url.full': 'https://app.example/api/v1/reservations',
      'url.query': '',
    });
    expect(JSON.stringify(attributes)).not.toMatch(/Dupont|secret/);
  });

  it('valeurs par défaut : chemin racine, hôte local, http', () => {
    const { attributes, span } = recorder();
    redactIncomingRequest(span, incoming(undefined));
    expect(attributes['url.full']).toBe('http://localhost/');
    redactIncomingRequest(span, { url: '/x?y=1' } as unknown as IncomingMessage);
    expect(attributes['http.url']).toBe('http://localhost/x');
  });

  it('requête sortante : laissée à la bibliothèque', () => {
    const { attributes, span } = recorder();
    redactIncomingRequest(span, { getHeader: () => undefined } as unknown as ClientRequest);
    expect(attributes).toEqual({});
  });
});

describe('démarrage de la télémétrie (ADR-045)', () => {
  it('inactive sans chaîne de connexion : la distribution n’est pas chargée', async () => {
    const load = vi.fn();
    expect(await startTelemetry({}, load)).toBe(false);
    expect(await startTelemetry({ APPLICATIONINSIGHTS_CONNECTION_STRING: '  ' }, load)).toBe(false);
    expect(load).not.toHaveBeenCalled();
  });

  it('active : modules HTTP chargés par require après la distribution (régression du POC)', async () => {
    const calls: string[] = [];
    const active = await startTelemetry(
      { APPLICATIONINSIGHTS_CONNECTION_STRING: 'InstrumentationKey=z' },
      async () => ({ useAzureMonitor: () => calls.push('distribution') }),
      (id) => calls.push(id),
    );
    expect(active).toBe(true);
    expect(calls).toEqual(['distribution', 'node:http', 'node:https']);
  });

  it('inactive : aucun module chargé', async () => {
    const requireModule = vi.fn();
    expect(await startTelemetry({}, vi.fn(), requireModule)).toBe(false);
    expect(requireModule).not.toHaveBeenCalled();
  });

  it('détection de l’instrumentation des requêtes entrantes', () => {
    const wrapped = Object.assign(() => undefined, { __wrapped: true });
    expect(isHttpInstrumented({ prototype: { emit: wrapped } })).toBe(true);
    expect(isHttpInstrumented({ prototype: { emit: () => undefined } })).toBe(false);
    expect(typeof isHttpInstrumented()).toBe('boolean');
  });

  it('active : sans échantillonnage, avec le filtrage des adresses', async () => {
    const useAzureMonitor = vi.fn();
    const active = await startTelemetry(
      { APPLICATIONINSIGHTS_CONNECTION_STRING: ' InstrumentationKey=x ' },
      async () => ({ useAzureMonitor }),
    );
    expect(active).toBe(true);
    expect(useAzureMonitor).toHaveBeenCalledWith(telemetryOptions('InstrumentationKey=x'));
    const options = useAzureMonitor.mock.calls[0][0];
    expect(options.samplingRatio).toBe(1);
    expect(options.instrumentationOptions.http.requestHook).toBe(redactIncomingRequest);
  });

  it('ingestion authentifiée par Entra (identité managée), réglage incohérent refusé', async () => {
    const UAMI = '99999999-8888-4777-8666-555555555555';
    const credential = { getToken: async () => null };
    const create = vi.fn(() => credential);
    const useAzureMonitor = vi.fn();
    const env = {
      APPLICATIONINSIGHTS_CONNECTION_STRING: 'InstrumentationKey=e',
      APPLICATIONINSIGHTS_AUTHENTICATION: ' Entra ',
      AZURE_CLIENT_ID: UAMI,
    };
    expect(await startTelemetry(env, async () => ({ useAzureMonitor }), vi.fn(), create)).toBe(
      true,
    );
    expect(create).toHaveBeenCalledWith(UAMI);
    expect(useAzureMonitor.mock.calls[0][0].azureMonitorExporterOptions).toEqual({
      connectionString: 'InstrumentationKey=e',
      credential,
    });
    expect(() => ingestionCredential({ APPLICATIONINSIGHTS_AUTHENTICATION: 'clé' })).toThrow(
      ConfigError,
    );
    expect(() => ingestionCredential({ APPLICATIONINSIGHTS_AUTHENTICATION: 'entra' })).toThrow(
      /AZURE_CLIENT_ID/,
    );
    expect(ingestionCredential({})).toBeUndefined();
    expect(
      ingestionCredential({ APPLICATIONINSIGHTS_AUTHENTICATION: 'entra', AZURE_CLIENT_ID: UAMI }),
    ).toBeDefined();
  });

  it('chargeur par défaut : distribution Azure Monitor', async () => {
    expect(
      await startTelemetry({ APPLICATIONINSIGHTS_CONNECTION_STRING: 'InstrumentationKey=y' }),
    ).toBe(true);
    expect(useAzureMonitor).toHaveBeenCalledWith(telemetryOptions('InstrumentationKey=y'));
  });
});
