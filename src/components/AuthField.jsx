// Labelled input with an inline error slot. Keeps Login and Signup identical
// in look and in how they surface validation.

export default function AuthField({
  label,
  type = 'text',
  value,
  onChange,
  error,
  hint,
  placeholder,
  autoComplete,
  autoFocus = false,
  onBlur,
  children,
}) {
  const invalid = Boolean(error);
  const id = `field-${label.toLowerCase().replace(/[^a-z]+/g, '-')}`;

  return (
    <div style={{ marginBottom: 18 }}>
      <label
        htmlFor={id}
        style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-near-black)', display: 'block', marginBottom: 6 }}
      >
        {label}
      </label>

      <div style={{ position: 'relative' }}>
        <input
          id={id}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          placeholder={placeholder}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          aria-invalid={invalid}
          aria-describedby={invalid ? `${id}-error` : hint ? `${id}-hint` : undefined}
          className="auth-input"
          style={{
            width: '100%',
            padding: children ? '12px 44px 12px 16px' : '12px 16px',
            border: `1px solid ${invalid ? 'var(--c-error)' : 'var(--c-hairline)'}`,
            borderRadius: 12,
            fontSize: 14,
            fontFamily: 'var(--f-body)',
            color: 'var(--c-ink)',
            background: invalid ? '#fffafa' : '#fff',
            outline: 'none',
            transition: 'border-color .15s, background .15s',
          }}
        />
        {children}
      </div>

      {invalid ? (
        <div
          id={`${id}-error`}
          role="alert"
          style={{ display: 'flex', gap: 6, alignItems: 'flex-start', marginTop: 6, fontSize: 12.5, color: 'var(--c-error)' }}
        >
          <span aria-hidden="true" style={{ lineHeight: 1.35 }}>⚠</span>
          <span>{error}</span>
        </div>
      ) : hint ? (
        <div id={`${id}-hint`} style={{ marginTop: 6, fontSize: 12.5, color: 'var(--c-muted)' }}>
          {hint}
        </div>
      ) : null}
    </div>
  );
}
