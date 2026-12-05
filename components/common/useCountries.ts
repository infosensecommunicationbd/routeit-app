import { useCallback, useEffect, useState } from 'react';
import { fetchCountries, type WorldCountry } from '../../services/world';

export type CountriesStatus = 'loading' | 'ready' | 'error';

/**
 * The country list for a picker, with the state the picker needs to be honest
 * about it. While the list was on its way both pickers said "No countries
 * found", and a failed load looked the same — with no way to ask again.
 */
export function useCountries(): { countries: WorldCountry[]; status: CountriesStatus; retry: () => void } {
  const [countries, setCountries] = useState<WorldCountry[]>([]);
  const [status, setStatus] = useState<CountriesStatus>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    fetchCountries()
      .then((list) => {
        if (cancelled) return;
        setCountries(list);
        setStatus('ready');
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('useCountries: failed to load countries', err);
        setCountries([]);
        setStatus('error');
      });
    return () => { cancelled = true; };
  }, [attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  return { countries, status, retry };
}
