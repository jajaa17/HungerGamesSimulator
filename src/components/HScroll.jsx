import React, { useRef } from 'react';

// A side-scrolling row with arrow buttons on desktop and swipe on touch screens.
export default function HScroll({ children, className = '', hint = true, label = 'Scrollable row' }) {
  const ref = useRef(null);
  const by = dir => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.85, behavior: 'smooth' });
  return (
    <div className="hs-wrap">
      <button className="hs-btn l" aria-label="Scroll left" onClick={() => by(-1)}>‹</button>
      <div ref={ref} className={`hscroll scroll-thin ${className}`} tabIndex={0} role="region" aria-label={label}>{children}</div>
      <button className="hs-btn r" aria-label="Scroll right" onClick={() => by(1)}>›</button>
      {hint && <div className="scroll-hint d-md-none">SWIPE ⇠ ⇢</div>}
    </div>
  );
}
