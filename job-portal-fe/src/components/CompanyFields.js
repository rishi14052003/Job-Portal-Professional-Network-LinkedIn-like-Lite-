import React, { useId } from 'react';

export default function CompanyFields({ name, location, onNameChange, onLocationChange, focusName = false }) {
  const id = useId();
  return (
    <div className="fl-fields">
      <div>
        <label htmlFor={id + '-name'}>Company name</label>
        <input id={id + '-name'} value={name} autoFocus={focusName} placeholder="Enter company name"
          onChange={event => onNameChange(event.target.value)} />
      </div>
      <div>
        <label htmlFor={id + '-location'}>Location</label>
        <input id={id + '-location'} value={location} placeholder="Enter location"
          onChange={event => onLocationChange(event.target.value)} />
      </div>
    </div>
  );
}
