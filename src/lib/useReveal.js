import { useEffect, useRef, useState } from 'react';

/**
 * Reveal-on-scroll, built so it can never strand content.
 *
 * The first version drove opacity through Motion's animation loop with
 * `whileInView`. Two ways that leaves an element invisible for good:
 *
 *   1. The component remounts on navigation (back out of a stay, tap a tab)
 *      and starts at opacity 0 again. If the observer does not re-fire, the
 *      content never comes back.
 *   2. The animation loop is rAF-driven. If frames stall, the tween never
 *      advances and the element sits at its start value.
 *
 * Both were reproducible: every card in the grid at opacity 0.
 *
 * So the visible state is a class, the motion is a CSS transition (off the
 * main thread, cannot be starved), and a timer forces the reveal if the
 * observer has not fired. Content showing without its animation is a much
 * smaller failure than content that never shows.
 */
export default function useReveal({ margin = '0px 0px -40px 0px', fallbackMs = 700 } = {}) {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (shown) return undefined;

    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setShown(true);
      return undefined;
    }

    // Already on screen at mount: show immediately, no observer round trip.
    const box = el.getBoundingClientRect();
    if (box.top < window.innerHeight && box.bottom > 0) {
      setShown(true);
      return undefined;
    }

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { rootMargin: margin },
    );
    io.observe(el);

    // Fail-safe. Never leave content hidden because a reveal did not fire.
    const timer = setTimeout(() => setShown(true), fallbackMs);

    return () => {
      io.disconnect();
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return [ref, shown];
}
