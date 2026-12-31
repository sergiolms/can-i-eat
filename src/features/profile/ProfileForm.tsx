import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Check, Heart, Plus, UserRound } from 'lucide-react';
import { CONDITIONS, stage, type Profile } from '../../shared/domain';
import { mergeProfile } from '../../shared/lib/merge-profile';
import './ProfileForm.css';

const CONDITION_GROUPS = [
  { id: 'Condición', title: 'Condiciones' },
  { id: 'Intolerancia', title: 'Intolerancias' },
  { id: 'Alergia', title: 'Alergias' },
  { id: 'Sensibilidad', title: 'Sensibilidades' },
] as const;

function conditionName(label: string, group: string) {
  if (group === 'Intolerancia') return label === 'Intolerancia a la lactosa' ? 'Lactosa' : 'Fructosa';
  if (group === 'Sensibilidad') return 'Sulfitos';
  if (group !== 'Alergia') return label;
  const name = label.replace(/^Alergia (?:al |a la |a )/, '');
  return name.charAt(0).toUpperCase() + name.slice(1);
}
export function ProfileForm({
  profile,
  formId,
  onSave,
}: {
  profile: Profile;
  formId: string;
  onSave: (p: Profile) => void;
}) {
  const [draft, setDraft] = useState(profile);
  const lastProfile = useRef(profile);
  useEffect(() => {
    const previous = lastProfile.current;
    lastProfile.current = profile;
    setDraft((current) => mergeProfile(current, profile, previous));
  }, [profile]);
  const info = stage(draft);
  const validDate = draft.stageMode !== 'date' || info.week !== null;
  const stageLabel = !validDate ? 'Elige tu fecha' : info.trimester ? info.label : 'Elige tu etapa';
  return (
    <form
      id={formId}
      className="profile-form"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(draft);
      }}
    >
      <label className="profile-field name-field">
        <span className="name-avatar" aria-hidden="true"><UserRound size={23} /></span>
        <span className="name-copy"><span>Nombre (opcional)</span>
        <input
          maxLength={100}
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          placeholder="Tu nombre"
        /></span>
      </label>
      <section className="pregnancy-card" aria-label="Etapa del embarazo">
        <div className="pregnancy-heading">
          <div className="pregnancy-copy">
            <h3>Tu embarazo</h3>
            <p>{stageLabel}</p>
          </div>
          <div className="stage-orbit" data-stage={validDate ? info.trimester : 0} aria-hidden="true">
            <span className="stage-orbit-heart"><Heart size={25} fill="currentColor" strokeWidth={0} /></span>
            <i/><i/><i/>
          </div>
        </div>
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
        <label className="profile-field">
          Fecha prevista de parto
          <input
            type="date"
            value={draft.dueDate}
            onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })}
          />
          <small>{info.week !== null ? info.trimester + '.º trimestre · Estimación a partir de la fecha prevista.' : 'Introduce una fecha válida de embarazo.'}</small>
        </label>
      ) : (
        <div className="stage-slider">
          <input
            type="range"
            min={0}
            max={3}
            step={1}
            value={draft.trimester}
            style={{ '--progress': (draft.trimester / 3 * 100) + '%' } as CSSProperties}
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
        <p className="small stage-note">Las precauciones generales se aplican durante todo el embarazo.</p>
      </section>
      <div className="profile-section-heading">
        <h3>Condiciones personales</h3>
        <span aria-live="polite">{draft.conditions.length} {draft.conditions.length === 1 ? 'seleccionada' : 'seleccionadas'}</span>
      </div>
      <p className="small">
        Selecciona únicamente las que te correspondan. No diagnosticamos ni sustituimos tu pauta
        clínica.
      </p>
      {CONDITION_GROUPS.map(({ id, title }) => (
        <fieldset className="condition-section" key={id}>
          <legend>{title}</legend>
          <div className="condition-grid">
            {CONDITIONS.filter((c) => c.group === id).map((c) => (
              <label
                key={c.id}
                className={'condition' + (draft.conditions.includes(c.id) ? ' selected' : '')}
              >
                <input
                  type="checkbox"
                  aria-label={c.label}
                  checked={draft.conditions.includes(c.id)}
                  onChange={(e) =>
                    setDraft((current) => ({
                      ...current,
                      conditions: e.target.checked
                        ? [...current.conditions, c.id]
                        : current.conditions.filter((x) => x !== c.id),
                    }))
                  }
                />
                <span className="condition-icon" aria-hidden="true">{c.icon}</span>
                <span className="condition-name">{conditionName(c.label, c.group)}</span>
                <span className="condition-indicator" aria-hidden="true">{draft.conditions.includes(c.id) ? <Check size={13} strokeWidth={3} /> : <Plus size={14} strokeWidth={2} />}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </form>
  );
}
