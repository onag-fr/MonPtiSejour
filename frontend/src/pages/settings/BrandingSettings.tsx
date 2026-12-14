import { AppWindow, House, Image } from 'lucide-react';
import { LIMITS } from '@monptisejour/shared/limits';
import { SettingsField } from '../../components/SettingsField';
import { LogoPicker } from '../../components/LogoPicker';
import type { RubricProps } from './types';

/** Rubrique « Identité visuelle ». */
export function BrandingSettings({ s, change }: RubricProps) {
  return (
    <div className="settings-fields branding-fields">
      <SettingsField
        label="Nom de l’application"
        Icon={AppWindow}
        description="Nom affiché dans l’en-tête et l’onglet du navigateur."
      >
        <input
          aria-label="Nom de l’application"
          maxLength={LIMITS.name}
          value={s.appName}
          onChange={(e) => change('appName', e.target.value)}
        />
      </SettingsField>
      <SettingsField
        label="Nom de l’hébergement"
        Icon={House}
        description="Nom utilisé dans les impressions et les partages."
      >
        <input
          aria-label="Nom de l’hébergement"
          maxLength={LIMITS.name}
          value={s.propertyName}
          onChange={(e) => change('propertyName', e.target.value)}
        />
      </SettingsField>
      <div className="branding-logo-heading">
        <Image size={20} aria-hidden="true" />
        <span className="settings-field-text">
          <strong>Logo de l’application</strong>
          <small>PNG, JPEG ou WebP — 2 Mo maximum.</small>
        </span>
      </div>
      <LogoPicker value={s.logo} onChange={(v) => change('logo', v)} />
    </div>
  );
}
