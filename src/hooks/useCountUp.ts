import { useEffect, useRef, useState } from "react";

/** Anime un nombre vers `target` avec easing cubique. */
export function useCountUp(target: number, duration = 850): number {
  const [value, setValue] = useState(target);
  const fromRef = useRef(target);

  useEffect(() => {
    const from = fromRef.current;
    if (from === target) {
      setValue(target);
      return;
    }
    let raf = 0;
    let start: number | null = null;
    const tick = (t: number) => {
      // Le premier timestamp rAF peut précéder performance.now() dans
      // certains navigateurs intégrés : on utilise donc le timestamp de la
      // première frame comme référence et on borne toujours la progression.
      if (start === null) start = t;
      const p = Math.min(1, Math.max(0, (t - start) / duration));
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(from + (target - from) * eased);
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        fromRef.current = target;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);

  return value;
}
