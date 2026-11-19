import React from 'react';

export default function PasswordRules({ password, confirmPassword }) {
  const requirements = [
    { label: '8 characters', met: password.length >= 8 },
    { label: 'Uppercase letter', met: /[A-Z]/.test(password) },
    { label: 'Passwords match', met: Boolean(password) && password === confirmPassword },
  ];

  return (
    <ul className="auth-rules" id="password-rules" aria-label="Password requirements">
      {requirements.map(({ label, met }) => (
        <li key={label} data-met={met}>
          <span aria-hidden="true">{met ? '✓' : '○'}</span> {label}
          <span className="auth-sr"> {met ? 'met' : 'required'}</span>
        </li>
      ))}
    </ul>
  );
}
