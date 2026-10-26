import React, { useId } from 'react';
import ExperienceInput from './ExperienceInput.js';

export default function FreelancerSkillFields({ skill, experience, onSkillChange, onExperienceChange, focusSkill = false }) {
  const id = useId();
  return (
    <div className="fl-fields">
      <div>
        <label htmlFor={id}>Skill</label>
        <input id={id} autoFocus={focusSkill} value={skill} onChange={e => onSkillChange(e.target.value)} placeholder="e.g. Product design" />
      </div>
      <div>
        <ExperienceInput value={experience} onChange={onExperienceChange} />
      </div>
    </div>
  );
}
