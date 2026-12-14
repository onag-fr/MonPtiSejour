import { useState } from 'react';
import { Trash2, Plus } from 'lucide-react';
import type { AccommodationOption } from '@monptisejour/shared/settings';
import type { Booking } from '@monptisejour/shared/domain';
import { newId } from '@monptisejour/shared/ids';
import { LIMITS } from '@monptisejour/shared/limits';
export function OptionsEditor({
  options,
  bookings,
  change,
}: {
  options: AccommodationOption[];
  bookings: Booking[];
  change: (v: AccommodationOption[]) => void;
}) {
  const [name, setName] = useState('');
  const duplicate = options.some((o) => o.name.trim().toLowerCase() === name.trim().toLowerCase());
  const update = (id: string, v: Partial<AccommodationOption>) =>
    change(options.map((o) => (o.id === id ? { ...o, ...v } : o)));
  return (
    <>
      <p className="muted">
        Définissez les équipements et prestations pouvant être associés à vos réservations.
      </p>
      <div className="option-add">
        <input
          aria-label="Nom de la nouvelle option"
          maxLength={LIMITS.name}
          placeholder="Nom de la nouvelle option"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button
          disabled={!name.trim() || duplicate}
          onClick={() => {
            change([...options, { id: newId(), name: name.trim(), active: true }]);
            setName('');
          }}
        >
          <Plus size={16} /> Ajouter
        </button>
      </div>
      {duplicate && <p role="alert">Cette option existe déjà.</p>}
      {options.map((o) => {
        const used = bookings.some((b) => b.optionIds?.includes(o.id));
        return (
          <div className="platform-editor option-editor" key={o.id}>
            <label className="field">
              Nom de l’option
              <input
                maxLength={LIMITS.name}
                value={o.name}
                onChange={(e) => update(o.id, { name: e.target.value })}
              />
            </label>
            <label className="platform-active">
              <input
                type="checkbox"
                checked={o.active}
                onChange={(e) => update(o.id, { active: e.target.checked })}
              />{' '}
              Active
            </label>
            <button
              className="settings-icon delete-platform"
              aria-label={'Supprimer ' + o.name}
              title={used ? 'Option utilisée : désactivez-la plutôt' : 'Supprimer'}
              onClick={() => {
                if (used) {
                  alert(
                    'L’option « ' +
                      o.name +
                      ' » est associée à une ou plusieurs réservations et ne peut pas être supprimée. Vous pouvez toutefois la désactiver.',
                  );
                  return;
                }
                if (confirm('Supprimer ' + o.name + ' ?'))
                  change(options.filter((x) => x.id !== o.id));
              }}
            >
              <Trash2 size={18} />
            </button>
          </div>
        );
      })}
      {!options.length && <p className="muted">Aucune option configurée.</p>}
    </>
  );
}
