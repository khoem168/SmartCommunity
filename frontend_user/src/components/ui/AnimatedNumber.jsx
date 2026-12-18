import { useEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "framer-motion";

export default function AnimatedNumber({ value = "", duration = 900 }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, amount: 0.3 });
  const reduceMotion = useReducedMotion();

  const raw = String(value);
  const match = raw.match(/^([^0-9]*)(\d+)(.*)$/);
  const prefix = match ? match[1] : "";
  const target = match ? Number(match[2]) : null;
  const suffix = match ? match[3] : "";

  const [displayNum, setDisplayNum] = useState(
    reduceMotion || target === null ? target : 0,
  );

  useEffect(() => {
    if (target === null) return undefined;
    if (reduceMotion) {
      const id = requestAnimationFrame(() => setDisplayNum(target));
      return () => cancelAnimationFrame(id);
    }
    if (!inView) return undefined;

    let rafId = 0;
    const start = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      // Crisp ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayNum(Math.round(eased * target));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [inView, target, duration, reduceMotion]);

  if (target === null) {
    return <span ref={ref}>{raw}</span>;
  }

  return (
    <span ref={ref}>
      {prefix}
      {displayNum}
      {suffix}
    </span>
  );
}
