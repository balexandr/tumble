import { useState, useEffect } from 'react';
import { getTodayKey } from '../utils/game';

// Today's puzzle date (US Eastern), kept current while the tab stays open:
// re-checked every 30s and whenever the tab comes back into view.
export function useTodayKey() {
  const [dateKey, setDateKey] = useState(getTodayKey);
  useEffect(() => {
    const check = () => setDateKey(getTodayKey());
    const id = setInterval(check, 30000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
    };
  }, []);
  return dateKey;
}
