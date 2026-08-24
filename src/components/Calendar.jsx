import { useMemo, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import Icon from './Icon.jsx';

/**
 * Check-in / check-out range picker.
 *
 * Dates are handled as plain 'YYYY-MM-DD' strings built from local
 * year/month/day parts. Deliberately never toISOString(): that converts to
 * UTC first, so anywhere east of Greenwich a morning selection lands on the
 * previous day. The API takes the same string format.
 *
 * Motion: the month grid is content the user is reading, so it does not
 * bounce or scale. Changing month gets a 160ms directional slide — that is
 * spatial consistency (which way you moved through time), not decoration,
 * and it is short enough to stay out of the way when paging repeatedly.
 */

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function toKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function fromKey(key) {
  if (!key) return null;
  const [y, m, d] = key.split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

export function nightsBetween(a, b) {
  const from = fromKey(a);
  const to = fromKey(b);
  if (!from || !to) return 0;
  return Math.max(0, Math.round((to - from) / 86400000));
}

/** Human label for a key, e.g. "12 Sep". Empty string when unset. */
export function shortLabel(key) {
  const d = fromKey(key);
  if (!d) return '';
  return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
}

/** Monday-first grid of the weeks covering one month, padded with nulls. */
function buildMonth(year, month) {
  const first = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  // getDay() is Sunday-first; shift so Monday is 0.
  const lead = (first.getDay() + 6) % 7;

  const cells = [];
  for (let i = 0; i < lead; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) cells.push(new Date(year, month, d));
  while (cells.length % 7 !== 0) cells.push(null);

  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

function MonthGrid({ year, month, checkIn, checkOut, hovered, onPick, onHover, minKey, unavailable }) {
  const weeks = useMemo(() => buildMonth(year, month), [year, month]);

  // While picking the second date, preview the range under the cursor.
  const rangeEnd = checkOut || (checkIn && hovered && hovered > checkIn ? hovered : '');

  return (
    <div className="cal-month">
      <div className="cal-month-name">{MONTHS[month]} {year}</div>

      <div className="cal-weekdays" aria-hidden="true">
        {WEEKDAYS.map((w) => <span key={w}>{w}</span>)}
      </div>

      <div className="cal-grid" role="grid">
        {weeks.map((week, wi) => (
          <div className="cal-week" role="row" key={wi}>
            {week.map((day, di) => {
              if (!day) return <span className="cal-cell empty" key={di} role="gridcell" />;

              const key = toKey(day);
              const disabled = key < minKey || unavailable.has(key);
              const isIn = key === checkIn;
              const isOut = key === checkOut;
              const inRange = checkIn && rangeEnd && key > checkIn && key < rangeEnd;

              const cls = [
                'cal-cell',
                disabled ? 'disabled' : '',
                isIn ? 'start' : '',
                isOut ? 'end' : '',
                inRange ? 'in-range' : '',
              ].filter(Boolean).join(' ');

              return (
                <button
                  key={di}
                  type="button"
                  role="gridcell"
                  className={cls}
                  disabled={disabled}
                  aria-label={`${day.getDate()} ${MONTHS[month]} ${year}`}
                  aria-selected={isIn || isOut}
                  onClick={() => onPick(key)}
                  onMouseEnter={() => onHover(key)}
                >
                  <span>{day.getDate()}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Calendar({
  checkIn = '',
  checkOut = '',
  onChange,
  months = 1,
  unavailable = new Set(),
}) {
  const reduce = useReducedMotion();
  const today = useMemo(() => new Date(), []);
  const minKey = toKey(today);

  // Open on the month of an existing selection, otherwise this month.
  const initial = fromKey(checkIn) || today;
  const [cursor, setCursor] = useState({ y: initial.getFullYear(), m: initial.getMonth() });
  const [dir, setDir] = useState(0);
  const [hovered, setHovered] = useState('');

  function step(delta) {
    setDir(delta);
    setCursor((c) => {
      const d = new Date(c.y, c.m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  }

  // Cannot page back past the current month.
  const atStart = cursor.y === today.getFullYear() && cursor.m === today.getMonth();

  function pick(key) {
    // No check-in yet, or a complete range already: start over from here.
    if (!checkIn || (checkIn && checkOut)) {
      onChange({ check_in: key, check_out: '' });
      return;
    }
    // Clicking on or before the check-in moves the check-in instead of
    // producing a zero/negative stay.
    if (key <= checkIn) {
      onChange({ check_in: key, check_out: '' });
      return;
    }
    onChange({ check_in: checkIn, check_out: key });
  }

  const shown = Array.from({ length: months }, (_, i) => {
    const d = new Date(cursor.y, cursor.m + i, 1);
    return { y: d.getFullYear(), m: d.getMonth() };
  });

  const slide = reduce ? 0 : 18;

  return (
    <div className="cal" onMouseLeave={() => setHovered('')}>
      <div className="cal-head">
        <button
          type="button"
          className="cal-nav"
          onClick={() => step(-1)}
          disabled={atStart}
          aria-label="Previous month"
        >
          <Icon.ChevronLeft size={16} />
        </button>
        <button type="button" className="cal-nav" onClick={() => step(1)} aria-label="Next month">
          <Icon.ChevronRight size={16} />
        </button>
      </div>

      <div className="cal-viewport">
        <AnimatePresence initial={false} mode="wait" custom={dir}>
          <motion.div
            key={`${cursor.y}-${cursor.m}`}
            className="cal-months"
            initial={{ opacity: 0, transform: `translateX(${dir > 0 ? slide : -slide}px)` }}
            animate={{ opacity: 1, transform: 'translateX(0px)' }}
            exit={{ opacity: 0, transform: `translateX(${dir > 0 ? -slide : slide}px)` }}
            transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
          >
            {shown.map((s) => (
              <MonthGrid
                key={`${s.y}-${s.m}`}
                year={s.y}
                month={s.m}
                checkIn={checkIn}
                checkOut={checkOut}
                hovered={hovered}
                onPick={pick}
                onHover={setHovered}
                minKey={minKey}
                unavailable={unavailable}
              />
            ))}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="cal-foot">
        <span className="cal-summary">
          {checkIn && checkOut
            ? `${shortLabel(checkIn)} → ${shortLabel(checkOut)} · ${nightsBetween(checkIn, checkOut)} night${nightsBetween(checkIn, checkOut) === 1 ? '' : 's'}`
            : checkIn
              ? 'Pick a check-out date'
              : 'Pick a check-in date'}
        </span>
        {(checkIn || checkOut) && (
          <button
            type="button"
            className="cal-clear"
            onClick={() => onChange({ check_in: '', check_out: '' })}
          >
            Clear
          </button>
        )}
      </div>
    </div>
  );
}
