import React, { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Facebook, Instagram, Twitter, Linkedin } from 'lucide-react';
import logo from '../assets/workaholic-high-resolution-logo.png';
import '../design/style.css';
import '../design/footer.css';

gsap.registerPlugin(ScrollTrigger);

export default function Footer() {
  const footer = useRef(null);

  useLayoutEffect(() => {
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.timeline({
        scrollTrigger: { trigger: footer.current, start: 'top bottom', once: true },
        defaults: { duration: 0.65, ease: 'power3.out' },
      })
        .from('.footer-rule', { scaleX: 0, transformOrigin: 'left center' })
        .from('.footer-left, .footer-center', { y: 14, opacity: 0.45, stagger: 0.09 }, 0)
        .from('.social-icons svg', { y: 6, rotation: -18, scale: 0.75, stagger: 0.07 }, 0.12);
    }, footer);
    return () => media.revert();
  }, []);

  return (
    <footer className="footer network-footer" ref={footer}>
      <span className="footer-rule" aria-hidden="true" />
      <div className="footer-content">
        <div className="footer-left">
          <span className="company-name">WORKAHOLIC</span>
        </div>
        <div className="footer-center">
          <img src={logo} alt="Workaholic" className="footer-logo" />
          <span className="copyright-text"> 2025 All rights reserved</span>
        </div>
        <div className="footer-right">
          <div className="social-icons">
            <a href="https://www.facebook.com/" aria-label="Facebook" target="_blank" rel="noopener noreferrer">
              <Facebook size={20} />
            </a>
            <a href="https://www.instagram.com/" aria-label="Instagram" target="_blank" rel="noopener noreferrer">
              <Instagram size={20} />
            </a>
            <a href="https://x.com/" aria-label="Twitter" target="_blank" rel="noopener noreferrer">
              <Twitter size={20} />
            </a>
            <a href="https://in.linkedin.com/" aria-label="LinkedIn" target="_blank" rel="noopener noreferrer">
              <Linkedin size={20} />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}