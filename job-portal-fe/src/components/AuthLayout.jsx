import React, { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Eye, EyeOff } from 'lucide-react';
import SpotlightCard from './reactbits/SpotlightCard.jsx';
import Footer from './Footer.js';
import '../design/auth.css';

export function AuthField({ id, label, type = 'text', invalid, ...input }) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>
      <div className="auth-input-wrap">
        <input {...input} id={id} type={visible ? 'text' : type} aria-invalid={Boolean(invalid)} />
        {type === 'password' && (
          <button type="button" className="auth-eye" aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`} onClick={() => setVisible(!visible)}>
            <Icon size={19} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

export default function AuthLayout({ title, subtitle, children, variant = 'signin' }) {
  const root = useRef(null);
  useLayoutEffect(() => {
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const timeline = gsap.timeline({ defaults: { ease: 'power3.out' } });
      timeline.from('.auth-art', { opacity: 0, scale: 0.96, duration: 0.65 })
        .from('.auth-panel header, .auth-field, .auth-submit, .auth-switch', {
          y: 16, opacity: 0, duration: 0.5, stagger: 0.065
        }, 0.06)
        .from('.auth-orbit', { rotation: '-=100', duration: 2.8, stagger: 0.14, ease: 'power2.out' }, 0);
    }, root);
    return () => media.revert();
  }, [variant]);

  return (
    <>
      <main className={`auth-scene auth-${variant}`} ref={root}>
        <div className="auth-shell">
          <SpotlightCard className="auth-art" spotlightColor="#93fff1" intensity={0.32} spotlightSize={340}>
            <strong className="auth-wordmark">Workaholic</strong>
            <div className="auth-orbits" aria-hidden="true">
              {[1, 2, 3, 4].map(n => <i key={n} className={`auth-orbit orbit-${n}`} />)}
              <span>W</span>
            </div>
          </SpotlightCard>
          <section className="auth-panel">
            <header><h1>{title}</h1><p>{subtitle}</p></header>
            {children}
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
