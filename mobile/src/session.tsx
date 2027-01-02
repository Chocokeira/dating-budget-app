import type { Session } from '@supabase/supabase-js';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from './lib/supabase';
import { friendlyError, type Member } from './lib/data';
import { hasPush, scheduleDateReminders, setupNotifications, showNow } from './lib/notify';

type State = {
  session: Session | null;
  loading: boolean;
  userId: string;
  coupleId: string | null;
  coupleCode: string | null;
  members: Member[];
  goals: { savings: number; datingLimit: number };
  error: string | null;
  version: number;          // naik setiap data berubah, layar memuat ulang
  refresh: () => Promise<void>;
  bump: () => void;          // minta layar memuat ulang setelah perubahan di tempat
};

const Ctx = createContext<State>(null as unknown as State);
export const useApp = () => useContext(Ctx);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadedFor, setLoadedFor] = useState('');
  const [couple, setCouple] = useState<{ id: string | null; code: string | null; members: Member[]; savings?: number; datingLimit?: number }>({ id: null, code: null, members: [] });
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const userId = session?.user.id ?? '';
  // Nama panggilan diikat ke orangnya (id), jadi tidak menempel ke pasangan baru. Hanya terlihat oleh pemiliknya.
  const nicknames = session?.user.user_metadata?.partner_nicknames as Record<string, string> | undefined;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setAuthReady(true); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const refresh = useCallback(async () => {
    if (!userId) { setCouple({ id: null, code: null, members: [] }); return; }
    const [m, c, p] = await Promise.all([
      supabase.from('couple_members').select('user_id, couple_id, monthly_target'),
      supabase.from('couples').select('*'),
      supabase.from('profiles').select('*'),
    ]);
    const failed = m.error ?? c.error ?? p.error;
    if (failed) {
      setError(friendlyError(failed));
    } else {
      setError(null);
      const names = new Map(p.data!.map((x) => [x.id, x.display_name as string]));
      const genders = new Map(p.data!.map((x) => [x.id, x.gender as Member['gender']]));
      // Pengguna tanpa pasangan tetap perlu namanya sendiri.
      const members: Member[] = m.data!.length
        ? m.data!.map((x) => ({ user_id: x.user_id, name: names.get(x.user_id) ?? 'Partner', monthly_target: x.monthly_target, gender: genders.get(x.user_id) }))
        : [{ user_id: userId, name: names.get(userId) ?? 'You', monthly_target: 0, gender: genders.get(userId) }];
      setCouple({ id: c.data![0]?.id ?? null, code: c.data![0]?.code ?? null, members, savings: c.data![0]?.savings_goal, datingLimit: c.data![0]?.dating_limit });
    }
    setLoadedFor(userId);
    setVersion((v) => v + 1);
  }, [userId]);

  useEffect(() => { refresh(); }, [refresh]);

  const bump = useCallback(() => setVersion((v) => v + 1), []);

  // Sinkronisasi real-time: muat ulang saat pasangan mengubah data.
  useEffect(() => {
    if (!userId) return;
    const channel = supabase.channel(`sync-${userId}`);
    for (const table of ['expenses', 'wallet_contributions', 'couple_members', 'couples', 'profiles', 'date_plans', 'date_activities', 'place_categories', 'places']) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => {
        if (table === 'couple_members' || table === 'couples' || table === 'profiles') refresh();
        else setVersion((v) => v + 1);
      });
    }
    // Tanpa push server, notifikasi baru ditampilkan langsung selama aplikasi aktif.
    channel.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications' }, (payload) => {
      if (!hasPush()) showNow(payload.new.title, payload.new.body).catch(() => {});
      setVersion((v) => v + 1);
    });
    channel.subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userId, refresh]);

  useEffect(() => {
    if (userId) setupNotifications().then((ok) => (ok ? scheduleDateReminders() : undefined)).catch(() => {});
  }, [userId]);

  // Jadwalkan ulang pengingat saat data berubah.
  useEffect(() => {
    if (userId && version > 1) scheduleDateReminders().catch(() => {});
  }, [userId, version]);

  const members = couple.members.map((m) => (m.user_id !== userId && nicknames?.[m.user_id] ? { ...m, name: nicknames[m.user_id] } : m));

  const loading = !authReady || (!!userId && loadedFor !== userId);
  return (
    <Ctx.Provider value={{ session, loading, userId, coupleId: couple.id, coupleCode: couple.code, members, goals: { savings: couple.savings ?? 0, datingLimit: couple.datingLimit ?? 0 }, error, version, refresh, bump }}>
      {children}
    </Ctx.Provider>
  );
}
