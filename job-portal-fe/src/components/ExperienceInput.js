import React, { useId } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle } from 'lucide-react';

export const MAX_EXPERIENCE_YEARS = 70;

export default function ExperienceInput({ value, onChange, className, labelClassName }) {
  const id = useId();
  const errorId = `${id}-error`;
  const overLimit = Number(value) > MAX_EXPERIENCE_YEARS;

  return (
    <>
      <label htmlFor={id} className={labelClassName}>Experience (years)</label>
      <input
        id={id}
        type="number"
        min="0"
        max={MAX_EXPERIENCE_YEARS}
        step="any"
        placeholder="Years of experience"
        value={value}
        onChange={event => onChange(event.target.value)}
        onInvalid={event => { if (overLimit) event.preventDefault(); }}
        aria-invalid={overLimit || undefined}
        aria-describedby={overLimit ? errorId : undefined}
        className={className}
      />
      {overLimit && createPortal(
        <div id={errorId} role="alert" className="experience-error-toast">
          <AlertCircle size={20} aria-hidden="true" />
          <span>Enter 70 years of experience or less.</span>
        </div>,
        document.body
      )}
    </>
  );
}
