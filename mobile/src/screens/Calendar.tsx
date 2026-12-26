import { useFocusEffect, useNavigation } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Button, Card, ErrorText, s } from '../components/ui';
import { dateLabel, friendlyError, monthLabel, monthRange, timeLabel } from '../lib/data';
import { formatRupiah } from '../lib/money';
import { fetchPlans, type Plan } from '../lib/plans';
import { useApp } from '../session';
import { C } from '../theme';

export function CalendarScreen() {
  const nav = useNavigation<any>();
  const { coupleId, version } = useApp();
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState(new Date());
  const [plans, setPlans] = useState<Plan[]>([]);
  const [error, setError] = useState('');
  const { start, end } = monthRange(offset);

  useFocusEffect(useCallback(() => {
    let active = true;
    const r = monthRange(offset);
    fetchPlans(r.start, r.end).then(
      (p) => { if (active) { setPlans(p); setError(''); } },
      (e) => { if (active) setError(friendlyError(e)); });
    return () => { active = false; };
  }, [offset, version]));

  if (!coupleId) {
    return <View style={s.screen}><Card><Text style={s.h2}>Kalender dating butuh pasangan 💞</Text>
      <Button title="Hubungkan pasangan" onPress={() => nav.navigate('Profile')} /></Card></View>;
  }

  const lead = (start.getDay() + 6) % 7;
  const days = new Date(end.getTime() - 1).getDate();
  const cells = [...Array(lead).fill(0), ...Array.from({ length: days }, (_, i) => i + 1)];
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  const move = (n: number) => { setOffset(offset + n); setSelected(monthRange(offset + n).start); };
  const onDay = plans.filter((p) => same(new Date(p.starts_at), selected));

  return (
    <ScrollView contentContainerStyle={s.screen}>
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Button kind="ghost" title="  ‹  " onPress={() => move(-1)} />
          <Text style={s.h2}>{monthLabel(start)}</Text>
          <Button kind="ghost" title="  ›  " onPress={() => move(1)} />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((d) => <Text key={d} style={[s.muted, { width: '14.28%', textAlign: 'center' }]}>{d}</Text>)}
          {cells.map((n, i) => {
            if (!n) return <View key={i} style={{ width: '14.28%' }} />;
            const date = new Date(start.getFullYear(), start.getMonth(), n);
            const active = same(date, selected);
            const has = plans.some((p) => same(new Date(p.starts_at), date));
            return (
              <Pressable key={i} onPress={() => setSelected(date)} style={{ width: '14.28%', alignItems: 'center', paddingVertical: 3 }}>
                <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: active ? C.pink : same(date, new Date()) ? C.pinkSoft : 'transparent' }}>
                  <Text style={{ color: active ? '#fff' : C.text }}>{n}</Text>
                </View>
                <Text style={{ fontSize: 9, height: 12 }}>{has ? '💕' : ''}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>
      <ErrorText>{error}</ErrorText>
      <Text style={s.h2}>{dateLabel(selected)}</Text>
      {onDay.map((p) => (
        <Pressable key={p.id} onPress={() => nav.navigate('PlanDetail', { id: p.id })}>
          <Card>
            <Text style={s.h2}>{p.title}{p.completed_at ? ' ✅' : ''}</Text>
            <Text style={s.muted}>{timeLabel(new Date(p.starts_at))}{p.location ? ` · ${p.location}` : ''}</Text>
            <Text style={{ color: C.text }}>Terpakai {formatRupiah(p.actual)} dari {formatRupiah(p.planned)}</Text>
          </Card>
        </Pressable>
      ))}
      <Button title="＋ Rencanakan dating" onPress={() => nav.navigate('PlanForm', { date: selected.toISOString() })} />
    </ScrollView>
  );
}
