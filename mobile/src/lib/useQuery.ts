import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useRef, useState } from 'react';
import { friendlyError } from './data';
import { useApp } from '../session';

/**
 * Memuat data saat layar difokuskan atau data berubah.
 * Jika `key` berganti (mis. pindah bulan), data lama tidak pernah ditampilkan.
 */
export function useQuery<T>(key: string, load: () => Promise<T>) {
  const { version } = useApp();
  const [state, setState] = useState<{ key: string; data?: T; error: string }>({ key, error: '' });
  const [tick, setTick] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const loader = useRef(load);
  loader.current = load;

  useFocusEffect(useCallback(() => {
    let active = true;
    loader.current().then(
      (data) => { if (active) { setState({ key, data, error: '' }); setRefreshing(false); } },
      (e) => {
        if (!active) return;
        setState((old) => ({ key, data: old.key === key ? old.data : undefined, error: friendlyError(e) }));
        setRefreshing(false);
      });
    return () => { active = false; };
  }, [key, version, tick]));

  const fresh = state.key === key;
  return {
    data: fresh ? state.data : undefined,
    error: fresh ? state.error : '',
    refreshing,
    reload: () => setTick((t) => t + 1),
    pull: () => { setRefreshing(true); setTick((t) => t + 1); },
  };
}

/** Melempar galat Supabase agar ditangani useQuery. */
export function unwrap<T>(res: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (res.error) throw res.error;
  return res.data as NonNullable<T>;
}
