/**
 * Description OpenAPI 3.1 de l'API (ADR-040), produite à partir des contrats Zod (AB06), sans
 * dépendance supplémentaire. Enrichie à chaque lot ; versionnée dans backend/openapi/openapi.json
 * (test de cohérence : openapi.test.ts, mise à jour par `npm run openapi`). Jamais publiée.
 */
import { z } from 'zod';
import manifest from '../../version.json';
import { HealthSchema, MeSchema, ProblemSchema } from './contracts';
import { CLIENT_HEADER } from './security';

const schema = (s: z.ZodType) => z.toJSONSchema(s, { target: 'draft-2020-12' });
const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const problem = (description: string) => ({
  description,
  content: { 'application/problem+json': { schema: ref('Problem') } },
});
const json = (description: string, name: string) => ({
  description,
  content: { 'application/json': { schema: ref(name) } },
});
const authErrors = {
  '401': problem('Session absente ou expirée (UNAUTHENTICATED)'),
  '403': problem('Utilisateur non autorisé (FORBIDDEN)'),
};

export function buildOpenApiDocument() {
  return {
    openapi: '3.1.0',
    info: {
      title: 'MonPtiSéjour API',
      version: manifest.version,
      description:
        "API privée de MonPtiSéjour, même origine que l'interface. Écritures : en-têtes Origin " +
        `autorisé et ${CLIENT_HEADER}: 1 obligatoires (sinon 403 CSRF_REJECTED). Erreurs au ` +
        'format RFC 9457. Aucune réponse mise en cache.',
    },
    servers: [{ url: '/api/v1' }],
    paths: {
      '/health': {
        get: {
          summary: 'Santé publique minimale (sans authentification)',
          security: [],
          responses: { '200': json('Service disponible', 'Health') },
        },
      },
      '/me': {
        get: {
          summary: 'Utilisateur courant',
          responses: { '200': json('Utilisateur authentifié et autorisé', 'Me'), ...authErrors },
        },
      },
    },
    components: {
      securitySchemes: {
        easyAuth: {
          type: 'apiKey',
          in: 'cookie',
          name: 'AppServiceAuthSession',
          description: 'Session Easy Auth (Microsoft Entra ID) gérée par App Service.',
        },
      },
      schemas: {
        Problem: schema(ProblemSchema),
        Health: schema(HealthSchema),
        Me: schema(MeSchema),
      },
    },
    security: [{ easyAuth: [] }],
  };
}
