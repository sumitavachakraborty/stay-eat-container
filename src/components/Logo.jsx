/**
 * The stay and eat lockup: mark + Stay&Eat wordmark.
 *
 * The mark is a roof over a rule with a bowl beneath it — stay above,
 * eat below. Roof and rule are near-black, the bowl carries the coral.
 *
 * The wordmark is hidden below 768px (see .logo-wordmark in responsive.css)
 * so phones get the mark alone. Nothing here measures the viewport: the swap
 * is CSS, so it happens on resize with no re-render and no layout flash.
 */
export default function Logo({ size = 30, inverted = false }) {
  const ink = inverted ? '#ffffff' : '#17171c';

  return (
    <span className="logo-lockup">
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        focusable="false"
      >
        {/* roof */}
        <path
          d="M5.5 16.2 16 5.6l10.5 10.6"
          stroke={ink}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* rule */}
        <path d="M3 16.2h26" stroke={ink} strokeWidth="2" strokeLinecap="round" />
        {/* bowl */}
        <path
          d="M8.8 16.2a7.2 7.2 0 0 0 14.4 0"
          stroke="#ff7759"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>

      <span className="logo-wordmark" style={inverted ? { color: '#fff' } : undefined}>
        Stay<span className="logo-amp">&amp;</span>Eat
      </span>
    </span>
  );
}
