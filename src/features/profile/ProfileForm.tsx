import { useEffect, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { CONDITIONS, stage, type Profile } from '../../shared/domain';
import { mergeProfile } from '../../shared/lib/merge-profile';
export function ProfileForm({
  profile,
  onSave,
  onReset,
  syncEnabled,
}: {
  profile: Profile;
  onSave: (p: Profile) => void;
  onReset: () => void;
  syncEnabled: boolean;
}) {
  const [draft, setDraft] = useState(profile);
  const lastProfile = useRef(profile);
  useEffect(() => {
    const previous = lastProfile.current;
    lastProfile.current = profile;
    setDraft((current) => mergeProfile(current, profile, previous));
  }, [profile]);
  const info = stage(draft);
  return (
    <form
      className="profile-form"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(draft);
      }}
    >
      <label>
        Nombre (opcional)
        <input
          maxLength={100}
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          placeholder="Tu nombre"
        />
      </label>
      <h3>Etapa del embarazo</h3>
      <div className="segmented native-segmented" role="group" aria-label="Calcular etapa">
        {(['manual', 'date'] as const).map((m) => (
          <label key={m}>
            <input
              type="radio"
              name="stage-mode"
              checked={draft.stageMode === m}
              onChange={() => setDraft({ ...draft, stageMode: m })}
            />
            <span>{m === 'manual' ? 'Manual' : 'Fecha prevista'}</span>
          </label>
        ))}
      </div>
      {draft.stageMode === 'date' ? (
        <label>
          Fecha prevista de parto
          <input
            type="date"
            value={draft.dueDate}
            onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })}
          />
          <small>
            {info.week !== null
              ? `${info.label} · ${info.trimester}.º trimestre`
              : 'Introduce una fecha válida de embarazo (aproximación).'}{' '}
          </small>
        </label>
      ) : (
        <div className="stage-slider">
          <output>
            {draft.trimester === 0 ? 'Sin definir' : draft.trimester + '.º trimestre'}
          </output>
          <input
            type="range"
            min={0}
            max={3}
            step={1}
            value={draft.trimester}
            aria-label="Trimestre del embarazo"
            aria-valuetext={
              draft.trimester === 0 ? 'Sin definir' : draft.trimester + '.º trimestre'
            }
            onChange={(e) =>
              setDraft({ ...draft, trimester: Number(e.target.value) as Profile['trimester'] })
            }
          />
          <div className="stage-ticks" aria-hidden="true">
            <span>Sin definir</span>
            <span>1.º</span>
            <span>2.º</span>
            <span>3.º</span>
          </div>
        </div>
      )}
      <p className="small">
        La etapa se muestra en tu perfil. Las precauciones alimentarias generales se aplican durante
        todo el embarazo.
      </p>
      <h3>Condiciones personales</h3>
      <p className="small">
        Selecciona únicamente las que te correspondan. No diagnosticamos ni sustituimos tu pauta
        clínica.
      </p>
      {['Condición', 'Intolerancia', 'Alergia', 'Sensibilidad'].map((group) => (
        <div className="condition-section" key={group}>
          <h4>
            {group === 'Alergia'
              ? 'Alergias'
              : group === 'Condición'
                ? 'Condiciones'
                : group === 'Intolerancia'
                  ? 'Intolerancias'
                  : 'Sensibilidades'}
          </h4>
          <div className="condition-grid">
            {CONDITIONS.filter((c) => c.group === group).map((c) => (
              <label
                key={c.id}
                className={'condition ' + (draft.conditions.includes(c.id) ? 'selected' : '')}
              >
                <input
                  type="checkbox"
                  checked={draft.conditions.includes(c.id)}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      conditions: e.target.checked
                        ? [...draft.conditions, c.id]
                        : draft.conditions.filter((x) => x !== c.id),
                    })
                  }
                />
                <span aria-hidden="true">{c.icon}</span>
                <span>{c.label}</span>
              </label>
            ))}
          </div>
        </div>
      ))}
      <button type="button" className="text-button danger" onClick={onReset}>
        <Trash2 size={17} />
        {syncEnabled ? 'Borrar datos de este perfil' : 'Borrar todos mis datos locales'}
      </button>
      <div className="profile-actions">
        <button className="primary full">Guardar preferencias</button>
      </div>
    </form>
  );
}
