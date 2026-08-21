// Currency + language preference behind the globe icon in the top nav.
//
// The options themselves live in the database (app_configs: "currencies",
// "languages") and arrive via ConfigContext. This file only holds the
// conversion arithmetic and the per-viewer preference.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useConfigValue } from './ConfigContext.jsx';

const STORAGE_KEY = 'se_region';
const RegionContext = createContext(null);

function readStored() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}

export function RegionProvider({ children }) {
  const currencies = useConfigValue('currencies', []);
  const languages = useConfigValue('languages', []);

  const [choice, setChoice] = useState(readStored);

  // Once config arrives, resolve the stored codes against it.
  const currency = useMemo(
    () => currencies.find((c) => c.code === choice.currency) || currencies[0] || null,
    [currencies, choice.currency],
  );
  const language = useMemo(
    () => languages.find((l) => l.code === choice.language) || languages[0] || null,
    [languages, choice.language],
  );

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ currency: choice.currency, language: choice.language }),
      );
    } catch {
      /* storage unavailable — preference just won't survive a reload */
    }
  }, [choice]);

  const setCurrency = useCallback((next) => setChoice((c) => ({ ...c, currency: next.code })), []);
  const setLanguage = useCallback((next) => setChoice((c) => ({ ...c, language: next.code })), []);

  // Converts an amount denominated in `sourceCurrency` into the display currency.
  const format = useCallback(
    (amount, sourceCurrency = 'USD') => {
      if (amount === null || amount === undefined || Number.isNaN(Number(amount))) return '—';
      if (!currency) return String(amount);

      const from = currencies.find((c) => c.code === sourceCurrency) || currencies[0];
      const usd = Number(amount) / (from?.rate || 1);
      const converted = usd * currency.rate;
      const rounded = converted >= 100 ? Math.round(converted) : Math.round(converted * 100) / 100;
      return `${currency.symbol}${rounded.toLocaleString()}`;
    },
    [currency, currencies],
  );

  const value = useMemo(
    () => ({ currency, language, currencies, languages, setCurrency, setLanguage, format }),
    [currency, language, currencies, languages, setCurrency, setLanguage, format],
  );

  return <RegionContext.Provider value={value}>{children}</RegionContext.Provider>;
}

export function useRegion() {
  const ctx = useContext(RegionContext);
  if (!ctx) throw new Error('useRegion must be used inside <RegionProvider>');
  return ctx;
}
