import { useRef, useState } from 'react';
import { House, Upload, RotateCcw } from 'lucide-react';
export function LogoPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const sequence = useRef(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function select(file: File) {
    const request = ++sequence.current;
    setError('');
    setBusy(false);
    if (file.size > 2000000 || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Choisissez une image PNG, JPEG ou WebP de 2 Mo maximum.');
      return;
    }
    setBusy(true);
    try {
      const url = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      const img = new Image();
      img.src = url;
      await img.decode();
      if (request === sequence.current) onChange(url);
    } catch {
      if (request === sequence.current) setError('Impossible de lire cette image.');
    } finally {
      if (request === sequence.current) setBusy(false);
    }
  }
  return (
    <div className="logo-picker">
      <div className="logo-preview">
        {value ? (
          <img src={value} alt="Aperçu du logo" />
        ) : (
          <House size={48} aria-label="Logo par défaut" />
        )}
      </div>
      <div className="logo-picker-actions">
        <strong>Logo actuel</strong>
        <input
          ref={input}
          hidden
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void select(file);
          }}
        />
        <button
          type="button"
          className="logo-upload"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          <Upload size={16} /> {busy ? 'Lecture de l’image…' : 'Modifier le logo'}
        </button>
        {value && (
          <button
            type="button"
            className="settings-back logo-reset"
            onClick={() => {
              sequence.current++;
              setBusy(false);
              setError('');
              onChange('');
            }}
          >
            <RotateCcw size={16} /> Rétablir le logo par défaut
          </button>
        )}
        {error && <small role="alert">{error}</small>}
      </div>
    </div>
  );
}
