import React, { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import '@fontsource-variable/inter/index.css';
import SpotlightCard from './reactbits/SpotlightCard.jsx';
import '../design/freelancer.css';

export function useFreelancerMotion(enabled = true) {
  const root = useRef(null);
  useLayoutEffect(() => {
    if (!enabled || !root.current) return;
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const scroll = new Lenis({ autoRaf: true, anchors: true, lerp: 0.16 });
      const sections = root.current.querySelectorAll('[data-enter]');
      if (sections.length) gsap.from(sections, {
        y: 10, opacity: 0.4, duration: 0.35, stagger: 0.055, clearProps: 'transform,opacity'
      });
      return () => scroll.destroy();
    });
    return () => media.revert();
  }, [enabled]);
  return root;
}

export function FreelancerIdentity({ user, children }) {
  const name = user.name || 'Freelancer';
  const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('');
  return (
    <aside className="fl-identity" aria-label="Freelancer profile summary" data-enter>
      <SpotlightCard theme="light" spotlightColor="#4b9cc6" intensity={0.22} className="fl-id-card">
        <div className="fl-cover" aria-hidden="true" />
        <div className="fl-id-body">
          <div className="fl-avatar" aria-hidden="true">{initials}</div>
          <h2>{name}</h2>
          <p>Freelancer</p>
          {children}
        </div>
      </SpotlightCard>
    </aside>
  );
}
