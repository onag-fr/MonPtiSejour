import { defaults } from '@monptisejour/shared/settings';
import { InfoPanel } from '../../components/InfoPanel';
import { ColorPicker } from '../../components/ColorPicker';
import { ThemeCard } from '../../components/SettingsUI';
import type { RubricProps } from './types';
import {
  contrastRatio,
  formatRatio,
  LIGHT_TEXT,
  MIN_CONTRAST,
  PAGE_BACKGROUND,
} from '../../colors';

/** Thèmes prédéfinis : nom, couleur principale, couleur de navigation (contraste ≥ 4,5:1). */
export const themes: [string, string, string][] = [
  ['Vert naturel', '#52715f', '#24332c'],
  ['Bleu ardoise', '#52789a', '#253746'],
  // Assombri de 8 % en V0.2.8.4 (contraste 3,9:1 → 4,5:1 avec le texte blanc).
  ['Terracotta', '#9f6952', '#49332b'],
  ['Violet', '#80639d', '#382b47'],
  ['Anthracite', '#64748b', '#24282e'],
];

/** Rubrique « Apparence ». */
export function AppearanceSettings({ s, setS, change }: RubricProps) {
  // Avertissement non bloquant : texte blanc sur les boutons (couleur principale) et sur la
  // navigation, texte de couleur de navigation sur le fond des pages.
  const valid = (c: string) => /^#[0-9a-f]{6}$/i.test(c);
  const weak = [
    valid(s.primary) && {
      label: 'couleur principale (texte blanc des boutons)',
      ratio: contrastRatio(s.primary, LIGHT_TEXT),
    },
    valid(s.nav) && {
      label: 'couleur de navigation (texte blanc et texte des pages)',
      ratio: Math.min(contrastRatio(s.nav, LIGHT_TEXT), contrastRatio(s.nav, PAGE_BACKGROUND)),
    },
  ].filter((c): c is { label: string; ratio: number } => !!c && c.ratio < MIN_CONTRAST);
  return (
    <>
      <InfoPanel title="Thèmes prédéfinis" icon="info">
        <div className="theme-grid">
          {themes.map(([n, p, v]) => (
            <ThemeCard
              key={n}
              name={n}
              primary={p}
              nav={v}
              selected={s.primary.toLowerCase() === p && s.nav.toLowerCase() === v}
              onClick={() => setS((x) => ({ ...x, primary: p, nav: v }))}
            />
          ))}
        </div>
      </InfoPanel>
      <InfoPanel title="Personnalisation des couleurs" icon="info">
        <div className="appearance-colors">
          <div>
            Couleur principale
            <ColorPicker
              label="Couleur principale"
              value={s.primary}
              initial={defaults.primary}
              onChange={(v) => change('primary', v)}
            />
          </div>
          <div>
            Couleur de navigation
            <ColorPicker
              label="Navigation"
              value={s.nav}
              initial={defaults.nav}
              onChange={(v) => change('nav', v)}
            />
          </div>
        </div>
      </InfoPanel>
      {weak.map((c) => (
        <p key={c.label} role="alert" className="notice">
          Contraste insuffisant pour la {c.label} : {formatRatio(c.ratio)} (minimum 4,5:1). Le texte
          risque d’être difficile à lire ; choisissez une couleur plus foncée.
        </p>
      ))}
      <InfoPanel title="Aperçu de l’application" icon="info">
        <div className="theme-preview">
          <div className="preview-nav">
            <span style={{ background: s.nav, color: 'white' }}>Accueil</span> Calendrier ·
            Réservations · Paramètres
          </div>
          <div className="preview-panel">
            <b>L’hébergement est actuellement</b>
            <p style={{ color: '#247650' }}>Disponible</p>
            <span className="preview-action" style={{ background: s.primary, color: 'white' }}>
              + Créer une réservation
            </span>
          </div>
        </div>
      </InfoPanel>
      <button onClick={() => setS((x) => ({ ...x, primary: defaults.primary, nav: defaults.nav }))}>
        Réinitialiser le thème
      </button>
    </>
  );
}
