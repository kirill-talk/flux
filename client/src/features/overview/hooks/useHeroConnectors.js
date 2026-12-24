import { useLayoutEffect, useState } from 'react';

/**
 * Computes exact pixel lengths for vertical lines from Solar -> outer ring top
 * and outer ring bottom -> Battery SOC label so they connect on any viewport height.
 */
export function useHeroConnectors(solarRef, ringRef, socRef, deps = []) {
  const [lens, setLens] = useState({ topH: 96, bottomH: 124 });

  useLayoutEffect(() => {
    let cancelled = false;
    const measure = () => {
      if (cancelled || !solarRef.current || !ringRef.current || !socRef.current) return;
      const ring = ringRef.current.getBoundingClientRect();
      const solar = solarRef.current.getBoundingClientRect();
      const soc = socRef.current.getBoundingClientRect();
      if (!ring.height || !solar.height || !soc.height) return;
      const rimGap = ring.height * ((152 - 140.5) / 304);
      const outerTop = ring.top + rimGap;
      const outerBottom = ring.bottom - rimGap;
      const topH = Math.max(36, Math.round(outerTop - solar.bottom - 12));
      const bottomH = Math.max(56, Math.round(soc.top - outerBottom - 8));
      setLens((prev) => (Math.abs(prev.topH - topH) > 1 || Math.abs(prev.bottomH - bottomH) > 1 ? { topH, bottomH } : prev));
    };

    measure();
    document.fonts?.ready?.then(measure).catch(() => {});
    const ro = new ResizeObserver(measure);
    for (const ref of [solarRef, ringRef, socRef]) {
      if (ref.current) ro.observe(ref.current);
      if (ref.current?.parentElement) ro.observe(ref.current.parentElement);
    }
    window.addEventListener('resize', measure);
    const t = setTimeout(measure, 400);
    return () => { cancelled = true; clearTimeout(t); ro.disconnect(); window.removeEventListener('resize', measure); };
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps

  return lens;
}
