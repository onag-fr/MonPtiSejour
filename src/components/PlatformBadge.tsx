import { ExternalLink } from 'lucide-react';
import { settings, platformName, platformColor, safeManagementUrl } from '../settings';
export function PlatformBadge({
  id,
  link = true,
  large = false,
}: {
  id: string;
  link?: boolean;
  large?: boolean;
}) {
  const url = link
    ? safeManagementUrl(settings.platforms.find((p) => p.id === id)?.managementUrl)
    : '';
  const cls = 'platform-badge' + (large ? ' platform-badge-large' : '');
  const content = (
    <>
      <span
        className="platform-badge-dot"
        style={{ backgroundColor: platformColor(id) }}
        aria-hidden="true"
      />
      <span>{platformName(id)}</span>
      {url && <ExternalLink size={14} aria-hidden="true" />}
    </>
  );
  return url ? (
    <a
      className={cls}
      href={url}
      onClick={(e) => e.stopPropagation()}
      target="_blank"
      rel="noopener noreferrer"
      title="Ouvrir la plateforme dans un nouvel onglet"
    >
      {content}
    </a>
  ) : (
    <span className={cls}>{content}</span>
  );
}
