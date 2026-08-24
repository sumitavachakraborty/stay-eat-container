import { useCallback, useEffect, useState } from 'react';

/**
 * Saved stays.
 *
 * Stored in localStorage, not on the server: the API has no favourites
 * endpoint, so there is nothing to sync to. That makes the list per-device
 * and per-browser rather than per-account — a real limitation, not a
 * shortcut to paper over. Moving it server-side needs a `favourites` table
 * and routes in stay-eat-api.
 *
 * Every read and write is wrapped: localStorage throws outright in some
 * contexts (private windows, embedded webviews, site data blocked), and a
 * heart button is not worth taking the page down for.
 */

const KEY = 'se_wishlist';
const EVENT = 'se:wishlist';

function read() {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(Number).filter(Boolean) : [];
  } catch {
    return [];
  }
}

function write(ids) {
  try {
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    /* storage unavailable — the list just will not persist this session */
  }
  // Same-tab listeners: the native `storage` event only fires in *other*
  // tabs, so the heart on a card and the count in the nav would drift apart.
  window.dispatchEvent(new CustomEvent(EVENT, { detail: ids }));
}

export function useWishlist() {
  const [ids, setIds] = useState(read);

  useEffect(() => {
    const sync = () => setIds(read());
    window.addEventListener(EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const toggle = useCallback((id) => {
    const n = Number(id);
    const next = read().includes(n) ? read().filter((x) => x !== n) : [...read(), n];
    write(next);
    setIds(next);
    return next.includes(n);
  }, []);

  const has = useCallback((id) => ids.includes(Number(id)), [ids]);

  const clear = useCallback(() => {
    write([]);
    setIds([]);
  }, []);

  return { ids, count: ids.length, has, toggle, clear };
}

export default useWishlist;
