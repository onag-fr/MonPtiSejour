import { ExternalLink, Trash2 } from 'lucide-react';
import { safeManagementUrl, validManagementUrl } from '@monptisejour/shared/settings';
import { LIMITS } from '@monptisejour/shared/limits';
import { newId } from '@monptisejour/shared/ids';
import { ColorPicker } from '../../components/ColorPicker';
import type { RubricProps } from './types';

/** Rubrique « Plateformes de réservation ». */
export function PlatformsSettings({ s, change, data }: RubricProps) {
  return (
    <>
      {s.platforms.map((p) => (
        <div className="platform-editor" key={p.id}>
          <label className="field">
            Nom de la plateforme
            <input
              maxLength={LIMITS.name}
              value={p.name}
              onChange={(e) =>
                change(
                  'platforms',
                  s.platforms.map((x) => (x.id === p.id ? { ...x, name: e.target.value } : x)),
                )
              }
            />
          </label>
          <div>
            <span className="settings-label">Couleur</span>
            <ColorPicker
              label={'Couleur ' + p.name}
              value={p.color}
              onChange={(v) =>
                change(
                  'platforms',
                  s.platforms.map((x) => (x.id === p.id ? { ...x, color: v } : x)),
                )
              }
            />
          </div>
          <label className="platform-active">
            <input
              type="checkbox"
              checked={p.active}
              onChange={(e) =>
                change(
                  'platforms',
                  s.platforms.map((x) => (x.id === p.id ? { ...x, active: e.target.checked } : x)),
                )
              }
            />{' '}
            Active
          </label>
          <button
            className="settings-icon delete-platform"
            aria-label={'Supprimer ' + p.name}
            title={
              data.bookings.some((r) => r.platform === p.id)
                ? 'Plateforme utilisée : désactivez-la plutôt'
                : 'Supprimer'
            }
            onClick={() => {
              if (data.bookings.some((r) => r.platform === p.id)) {
                alert(
                  'La plateforme « ' +
                    p.name +
                    ' » est associée à une ou plusieurs réservations et ne peut pas être supprimée. Vous pouvez toutefois la désactiver.',
                );
                return;
              }
              if (confirm('Supprimer ' + p.name + ' ?'))
                change(
                  'platforms',
                  s.platforms.filter((x) => x.id !== p.id),
                );
            }}
          >
            <Trash2 size={18} />
          </button>
          <div className="platform-url">
            <label className="field">
              URL de gestion (facultative)
              <input
                type="url"
                maxLength={LIMITS.url}
                placeholder="https://…"
                value={p.managementUrl ?? ''}
                aria-invalid={!validManagementUrl(p.managementUrl)}
                onChange={(e) =>
                  change(
                    'platforms',
                    s.platforms.map((x) =>
                      x.id === p.id ? { ...x, managementUrl: e.target.value } : x,
                    ),
                  )
                }
              />
            </label>
            {safeManagementUrl(p.managementUrl) && (
              <a
                href={safeManagementUrl(p.managementUrl)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={'Ouvrir ' + p.name}
              >
                <ExternalLink size={18} />
              </a>
            )}
            {!validManagementUrl(p.managementUrl) && (
              <small className="url-error">Saisissez une URL HTTP ou HTTPS valide.</small>
            )}
          </div>
        </div>
      ))}
      <button
        onClick={() =>
          change('platforms', [
            ...s.platforms,
            {
              id: newId(),
              name: 'Nouvelle plateforme ' + (s.platforms.length + 1),
              color: '#64748b',
              active: true,
              // Nouvelle plateforme : taux et collecteur non renseignés (A13, A14).
              commissionRateBp: null,
              commissionVatBp: null,
              taxCollector: null,
            },
          ])
        }
      >
        + Ajouter une plateforme
      </button>
    </>
  );
}
