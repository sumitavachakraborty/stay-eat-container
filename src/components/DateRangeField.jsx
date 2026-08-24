import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import Calendar, { shortLabel, nightsBetween } from './Calendar.jsx';
import Icon from './Icon.jsx';

/**
 * The check-in / check-out control on the reserve card.
 *
 * Replaces two side-by-side `<input type="date">` fields. Those had three
 * problems on a phone: the pair never fitted the card width so the native
 * control was clipped, tapping one handed off to the OS picker with no idea
 * a range was being chosen, and nothing stopped you picking a check-out
 * before the check-in until the form was submitted.
 *
 * Desktop opens a popover under the field; phones get a bottom sheet, since
 * a popover anchored inside a narrow card has nowhere to go.
 */
export default function DateRangeField({
  checkIn,
  checkOut,
  onChange,
  invalid = false,
  unavailable = new Set(),
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!open) return undefined;
    function onPointer(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    function onKey(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const nights = nightsBetween(checkIn, checkOut);

  return (
    <div className="drf" ref={ref}>
      <button
        type="button"
        className={`drf-field${open ? ' open' : ''}${invalid ? ' invalid' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Choose check-in and check-out dates"
      >
        <span className="drf-half">
          <span className="drf-label">Check in</span>
          <span className={`drf-value${checkIn ? '' : ' muted'}`}>{shortLabel(checkIn) || 'Add date'}</span>
        </span>
        <span className="drf-divider" aria-hidden="true" />
        <span className="drf-half">
          <span className="drf-label">Check out</span>
          <span className={`drf-value${checkOut ? '' : ' muted'}`}>{shortLabel(checkOut) || 'Add date'}</span>
        </span>
        <span className="drf-icon" aria-hidden="true"><Icon.Calendar size={16} /></span>
      </button>

      {nights > 0 && (
        <div className="drf-nights">{nights} night{nights === 1 ? '' : 's'}</div>
      )}

      <AnimatePresence>
        {open && (
          <>
            {/* Backdrop exists only at the sheet breakpoint; on desktop CSS
                hides it so the popover behaves like a popover. */}
            <motion.div
              className="drf-backdrop"
              onClick={() => setOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            />
            <motion.div
              className="drf-pop"
              role="dialog"
              aria-label="Select dates"
              initial={reduce ? { opacity: 0 } : { opacity: 0, transform: 'scale(0.98) translateY(-6px)' }}
              animate={{ opacity: 1, transform: 'scale(1) translateY(0px)' }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, transform: 'scale(0.99) translateY(-4px)' }}
              transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
            >
              <div className="drf-pop-head">
                <span className="mono">Select dates</span>
                <button
                  type="button"
                  className="sheet-close"
                  onClick={() => setOpen(false)}
                  aria-label="Close calendar"
                >
                  <Icon.X size={15} />
                </button>
              </div>

              <Calendar
                checkIn={checkIn}
                checkOut={checkOut}
                months={1}
                unavailable={unavailable}
                onChange={onChange}
              />

              <button
                type="button"
                className="btn-primary drf-done"
                onClick={() => setOpen(false)}
                disabled={Boolean(checkIn) && !checkOut}
              >
                {checkIn && !checkOut ? 'Pick a check-out date' : 'Done'}
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
