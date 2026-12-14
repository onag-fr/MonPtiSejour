import { RotateCcw } from 'lucide-react';
export function ColorPicker({
  label,
  value,
  onChange,
  initial,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  initial?: string;
}) {
  const valid = /^#[0-9a-f]{6}$/i.test(value);
  return (
    <div className="color-picker">
      <input
        type="color"
        aria-label={label + ' : sélecteur'}
        value={valid ? value : '#52715f'}
        onChange={(e) => onChange(e.target.value)}
      />
      <input
        type="text"
        aria-label={label + ' : code hexadécimal'}
        aria-invalid={!valid}
        value={value}
        maxLength={7}
        onChange={(e) => onChange(e.target.value)}
      />
      {initial && (
        <button
          type="button"
          className="settings-icon"
          title="Réinitialiser la couleur"
          aria-label={'Réinitialiser ' + label}
          onClick={() => onChange(initial)}
        >
          <RotateCcw size={16} />
        </button>
      )}
    </div>
  );
}
