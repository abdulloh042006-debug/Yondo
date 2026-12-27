import { t } from '../i18n';
import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';

interface Common {
  label: string;
  hint?: ReactNode;
  error?: string;
}

type Control = Common & {
  id?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: React.AriaAttributes['aria-invalid'];
  className?: string;
};

function useControl(props: Control, live?: ReactNode) {
  const autoId = useId();
  const id = props.id ?? autoId;
  const { error, hint } = props;
  const descriptions = [
    props['aria-describedby'],
    error || hint ? `${id}-description` : null,
    live !== undefined ? `${id}-status` : null,
  ].filter(Boolean);
  return {
    label: <label htmlFor={id}>{props.label}</label>,
    attributes: {
      id,
      className: ['input', props.className].filter(Boolean).join(' '),
      'aria-invalid': error ? true : (props['aria-invalid'] ?? false),
      'aria-describedby': descriptions.join(' ') || undefined,
    },
    feedback: <>
      {live !== undefined && <span id={`${id}-status`} role="status" className="hint">{live}</span>}
      {error ? (
        <span id={`${id}-description`} className="err" role="alert">{error}</span>
      ) : hint ? (
        <span id={`${id}-description`} className="hint">{hint}</span>
      ) : null}
    </>,
  };
}

/** `live`: a polite status line under the field, e.g. username availability. */
export function Field({ label, hint, error, live, ...rest }: Common & { live?: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  const control = useControl({ label, hint, error, ...rest }, live);
  return (
    <div className="field">
      {control.label}
      <input {...rest} {...control.attributes} />
      {control.feedback}
    </div>
  );
}

export function TextArea({ label, hint, error, ...rest }: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const control = useControl({ label, hint, error, ...rest });
  return (
    <div className="field">
      {control.label}
      <textarea {...rest} {...control.attributes} />
      {control.feedback}
    </div>
  );
}

export function Select({ label, hint, error, children, ...rest }: Common & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const control = useControl({ label, hint, error, ...rest });
  return (
    <div className="field">
      {control.label}
      <select {...rest} {...control.attributes}>{children}</select>
      {control.feedback}
    </div>
  );
}

/** One "show password" box per form; it changes every password field of that form. */
export function ShowPassword({ id, checked, onChange }: { id: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="consent" htmlFor={id}>
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{t('login.pw.show')}</span>
    </label>
  );
}
