import { useSettings } from '../app/SettingsContext';
import { useState, useRef } from 'react';
import { Printer, FileSpreadsheet, Share2, Copy, Mail } from 'lucide-react';
import { type SectionData, csv, shareText } from '../sectionExport';
export function SectionActions({
  data,
  printSection,
}: {
  data: SectionData;
  printSection: (includePrivate: boolean) => void;
}) {
  const settings = useSettings();
  const [preview, setPreview] = useState(false),
    [privateData, setPrivateData] = useState(false),
    [message, setMessage] = useState('');
  const hasPrivate = !!data.privateColumns?.length;
  const dialog = useRef<HTMLDialogElement>(null),
    text = shareText(data, privateData, settings);
  const download = () => {
    const url = URL.createObjectURL(
      new Blob([csv(data, privateData)], { type: 'text/csv;charset=utf-8' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = `${settings.propertyName.replace(/[^a-zA-Z0-9]+/g, '-')}-${data.title
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/-$/, '')}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const close = () => {
    dialog.current?.close();
    setPreview(false);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setMessage('Informations copiées.');
    } catch {
      setMessage('Copie automatique indisponible : sélectionnez et copiez le texte ci-dessous.');
    }
  };
  const share = async () => {
    try {
      await navigator.share({ title: data.title, text });
      setMessage('Partage terminé.');
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError'))
        setMessage('Partage indisponible. Utilisez la copie ou l’e-mail.');
    }
  };
  return (
    <>
      <div className="section-actions">
        {hasPrivate && (
          // Choix commun à l'impression, au CSV et au partage ; exclusion par défaut (AUD-17).
          <label className="private-toggle">
            <input
              type="checkbox"
              checked={privateData}
              onChange={(e) => setPrivateData(e.target.checked)}
            />
            Inclure la référence et les notes
          </label>
        )}
        <button
          type="button"
          title="Imprimer la section"
          aria-label="Imprimer la section"
          onClick={() => printSection(privateData)}
        >
          <Printer size={18} />
        </button>
        <button
          type="button"
          title="Exporter au format CSV"
          aria-label="Exporter au format CSV"
          onClick={download}
        >
          <FileSpreadsheet size={18} />
        </button>
        <button
          type="button"
          title="Partager les informations"
          aria-label="Partager les informations"
          onClick={() => {
            setMessage('');
            setPreview(true);
            dialog.current?.showModal();
          }}
        >
          <Share2 size={18} />
        </button>
      </div>
      <dialog ref={dialog} className="share-dialog" onClose={() => setPreview(false)}>
        <div className="bar spread">
          <h2>Partager les informations</h2>
          <button onClick={close} aria-label="Fermer">
            ×
          </button>
        </div>
        {preview && (
          <>
            {hasPrivate && (
              <label>
                <input
                  type="checkbox"
                  checked={privateData}
                  onChange={(e) => setPrivateData(e.target.checked)}
                />{' '}
                Inclure la référence et les notes privées
              </label>
            )}
            <textarea aria-label="Aperçu du partage" readOnly value={text} rows={12} />
            <div className="bar">
              <button onClick={copy}>
                <Copy size={16} /> Copier
              </button>
              <button
                onClick={() => {
                  window.location.href = `mailto:?subject=${encodeURIComponent(settings.propertyName + ' – ' + data.title)}&body=${encodeURIComponent(text)}`;
                }}
              >
                <Mail size={16} /> E-mail
              </button>
              {typeof navigator.share === 'function' && (
                <button onClick={share}>
                  <Share2 size={16} /> Partager
                </button>
              )}
            </div>
            <p role="status">{message}</p>
          </>
        )}
      </dialog>
    </>
  );
}
