// Every list, label and option the UI used to hard-code now comes from
// GET /api/v1/config, which reads the app_configs table.
//
// There is deliberately no bundled fallback: if the API cannot be reached the
// app says so instead of quietly rendering invented data.

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { getConfig } from './api.js';

const ConfigContext = createContext(null);

export function ConfigProvider({ children }) {
  const [config, setConfig] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getConfig()
      .then((data) => {
        if (!cancelled) setConfig(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo(() => {
    const get = (key, fallback) => {
      const found = config?.[key];
      return found === undefined || found === null ? fallback : found;
    };
    return { config, loading, error, get };
  }, [config, loading, error]);

  return <ConfigContext.Provider value={value}>{children}</ConfigContext.Provider>;
}

export function useConfig() {
  const ctx = useContext(ConfigContext);
  if (!ctx) throw new Error('useConfig must be used inside <ConfigProvider>');
  return ctx;
}

/**
 * Read one config key.
 *   const currencies = useConfigValue('currencies', []);
 * The second argument is the shape to use while the request is in flight —
 * an empty list or object, never invented content.
 */
export function useConfigValue(key, emptyShape) {
  const { get } = useConfig();
  return get(key, emptyShape);
}
