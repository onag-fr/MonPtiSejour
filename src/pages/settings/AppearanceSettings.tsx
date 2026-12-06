import { defaults } from '../../settings';
import { InfoPanel } from '../../components/InfoPanel';
import { ColorPicker } from '../../components/ColorPicker';
import { ThemeCard } from '../../components/SettingsUI';
import type { RubricProps } from './types';

/** Rubrique « Apparence ». */
export function AppearanceSettings({ s, setS, change }: RubricProps) {
  return (
    <>
      <InfoPanel title="Thèmes prédéfinis" icon="info">
        <div className="theme-grid">
          {[
            ['Vert naturel', '#52715f', '#24332c'],
            ['Bleu ardoise', '#52789a', '#253746'],
            ['Terracotta', '#ad7259', '#49332b'],
            ['Violet', '#80639d', '#382b47'],
            ['Anthracite', '#64748b', '#24282e'],
          ].map(([n, p, v]) => (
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
