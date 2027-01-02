import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, FlatList, RefreshControl, Text, View } from 'react-native';
import { dur, haptic } from '../components/motion';
import { BottomSheet, ConfirmSheet, OptionSheet } from '../components/sheet';
import { useToast } from '../components/snackbar';
import { Button, EmptyState, ErrorState, ErrorText, Fab, IconButton, PressableScale, SegmentedControl, Skeleton, TextField, s, type InputRef } from '../components/ui';
import { friendlyError } from '../lib/data';
import { filterPlaces, parseRating, ratingText, type Place, type PlaceCategory, type Status } from '../lib/places';
import { supabase } from '../lib/supabase';
import { unwrap, useQuery } from '../lib/useQuery';
import { useApp } from '../session';
import { C } from '../theme';

type Draft = { id?: string; name: string; category: string; rating: string; note: string };
type Sheet = null | 'edit' | 'rate' | 'delete' | 'categories' | 'move';

/** Kotak pilihan sama besar dan sejajar; maksimal 4 per baris. */
function Boxes({ options, value, onChange }: { options: { value: string; label: string; count?: number }[]; value: string; onChange: (v: string) => void }) {
  const size = options.length <= 4 ? options.length : 3;
  const rows = Array.from({ length: Math.ceil(options.length / size) }, (_, i) => options.slice(i * size, i * size + size));
  return (
    <View style={{ gap: 8 }}>
      {rows.map((row, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
          {row.map((o) => {
            const active = o.value === value;
            return (
              <PressableScale key={o.value} onPress={() => onChange(o.value)} accessibilityRole="tab" accessibilityState={{ selected: active }} accessibilityLabel={o.label}
                style={{ flex: 1, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderWidth: 1,
                  borderColor: active ? C.primary : C.border, backgroundColor: active ? C.primary : C.card }}>
                <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ color: active ? C.onPrimary : C.text, fontWeight: '700', fontSize: 13 }}>{o.label}</Text>
                {o.count !== undefined && <Text maxFontSizeMultiplier={1.1} style={[s.number, { color: active ? C.onPrimary : C.muted, fontSize: 11 }]}>{o.count}</Text>}
              </PressableScale>
            );
          })}
          {Array.from({ length: size - row.length }, (_, k) => <View key={`f${k}`} style={{ flex: 1 }} />)}
        </View>
      ))}
    </View>
  );
}

/** Rating diketik langsung dengan keyboard angka. */
function RatingField({ value, onChange, onSubmit, autoFocus }: { value: string; onChange: (v: string) => void; onSubmit: () => void; autoFocus?: boolean }) {
  const input = useRef<InputRef>(null);
  useEffect(() => {
    if (!autoFocus) return;
    const timer = setTimeout(() => input.current?.focus(), 350); // tunggu panel selesai naik supaya keyboard muncul
    return () => clearTimeout(timer);
  }, [autoFocus]);
  return (
    <TextField ref={input} label="Rating (1 to 10)" icon="star-outline" value={value} onChangeText={onChange} keyboardType="decimal-pad"
      maxLength={4} placeholder="e.g. 8.3" returnKeyType="done" selectTextOnFocus onSubmitEditing={onSubmit} />
  );
}

function Row({ place, category, onPress, onRate }: { place: Place; category?: string; onPress: () => void; onRate: () => void }) {
  const fade = useRef(new Animated.Value(0)).current;
  React.useEffect(() => { Animated.timing(fade, { toValue: 1, duration: dur(200), useNativeDriver: true }).start(); }, [fade]);
  const visited = place.rating !== null;
  return (
    <Animated.View style={{ opacity: fade }}>
      <PressableScale onPress={onPress} accessibilityLabel={`${place.name}, ${visited ? `rated ${ratingText(place.rating!)}` : 'not visited'}`}
        style={[s.card, { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 12 }]}>
        <Ionicons name={visited ? 'checkmark-circle' : 'ellipse-outline'} size={26} color={visited ? C.success : C.border} />
        <View style={{ flex: 1 }}>
          <Text numberOfLines={2} style={[s.body, { fontWeight: '600' }]}>{place.name}</Text>
          {!!place.note && <Text numberOfLines={3} style={[s.muted, { color: C.text }]}>{place.note}</Text>}
          {!!category && <Text style={s.muted}>{category}</Text>}
        </View>
        <PressableScale onPress={onRate} accessibilityLabel={`Rate ${place.name}`}
          style={{ width: 64, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 4, backgroundColor: visited ? C.primarySoft : C.accentSoft }}>
          {visited ? (
            <>
              <Ionicons name="star" size={14} color={C.warning} />
              <Text maxFontSizeMultiplier={1.1} style={[s.number, { color: C.text, fontWeight: '800', fontSize: 15 }]}>{ratingText(place.rating!)}</Text>
            </>
          ) : <Text maxFontSizeMultiplier={1.1} style={{ color: C.accentText, fontWeight: '700', fontSize: 13 }}>Rate</Text>}
        </PressableScale>
      </PressableScale>
    </Animated.View>
  );
}

export function PlacesScreen() {
  const nav = useNavigation<any>();
  const { coupleId, bump } = useApp();
  const toast = useToast();
  const [category, setCategory] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>('all');
  const [search, setSearch] = useState('');
  const [topRated, setTopRated] = useState(false);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [draft, setDraft] = useState<Draft>({ name: '', category: '', rating: '', note: '' });
  const [target, setTarget] = useState<PlaceCategory | null>(null); // kategori yang diubah/dihapus
  const [categoryName, setCategoryName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const q = useQuery(`places:${coupleId}`, async () => {
    if (!coupleId) return { places: [] as Place[], categories: [] as PlaceCategory[] };
    const init = await supabase.rpc('init_places');
    if (init.error) throw init.error;
    const [p, c] = await Promise.all([
      supabase.from('places').select('*'),
      supabase.from('place_categories').select('*').order('position').order('created_at'),
    ]);
    return { places: (unwrap(p) as Place[]).map((x) => ({ ...x, rating: x.rating === null ? null : Number(x.rating) })), categories: unwrap(c) as PlaceCategory[] };
  });
  const reload = useRef(q.reload);
  reload.current = q.reload;
  useFocusEffect(useCallback(() => { reload.current(); }, []));

  useLayoutEffect(() => {
    nav.setOptions({ headerRight: coupleId ? () => <IconButton icon="options-outline" label="Manage categories" onPress={() => { setError(''); setTarget(null); setCategoryName(''); setSheet('categories'); }} /> : undefined });
  }, [nav, coupleId]);

  if (!coupleId) {
    return <View style={s.screen}><EmptyState icon="restaurant-outline" text="Places are shared. Connect your partner to use them." action="Connect partner" onAction={() => nav.navigate('Partner')} /></View>;
  }

  const places = q.data?.places ?? [];
  const categories = q.data?.categories ?? [];
  const selected = categories.some((c) => c.id === category) ? category : null;
  const shown = filterPlaces(places, { category: selected, status, search, topRated });
  const nameOf = (id: string) => categories.find((c) => c.id === id)?.name ?? '';
  const countIn = (id: string) => places.filter((p) => p.category_id === id).length;

  /** Jalankan perubahan; true jika berhasil. */
  async function run(action: PromiseLike<{ error: { message: string } | null }>, message?: string) {
    setBusy(true); setError('');
    const { error: e } = await action;
    setBusy(false);
    if (e) { const text = friendlyError(e); setError(text); toast(text); return false; }
    if (message) toast(message);
    bump();
    return true;
  }

  function openPlace(kind: 'edit' | 'rate', place?: Place) {
    setError('');
    setDraft(place ? { id: place.id, name: place.name, category: place.category_id, rating: place.rating === null ? '' : ratingText(place.rating), note: place.note ?? '' }
      : { name: '', category: selected ?? categories[0]?.id ?? '', rating: '', note: '' });
    setSheet(kind);
  }

  async function savePlace() {
    if (!draft.name.trim()) return setError('Enter a name.');
    if (!draft.category) return setError('Add a category first.');
    const rating = parseRating(draft.rating);
    if (rating === undefined) return setError('Rating must be a number from 1 to 10, like 8.3.');
    // Kolom note baru ada setelah file 0010 dijalankan; jangan dikirim kalau kosong dan belum ada.
    const note = draft.note.trim();
    const hasNote = places.some((p) => p.note !== undefined);
    const row = { name: draft.name.trim(), category_id: draft.category, rating, ...(note || hasNote ? { note: note || null } : {}) };
    const ok = await run(draft.id
      ? supabase.from('places').update(row).eq('id', draft.id)
      : supabase.from('places').insert({ ...row, couple_id: coupleId, position: Math.max(0, ...places.map((p) => p.position)) + 1 }), 'Saved');
    if (ok) { haptic.success(); setSheet(null); }
  }

  async function saveRating() {
    const rating = parseRating(draft.rating);
    if (rating === undefined || rating === null) return setError('Enter a number from 1 to 10, like 8.3.');
    if (await run(supabase.from('places').update({ rating }).eq('id', draft.id!), 'Saved')) { haptic.success(); setSheet(null); }
  }

  async function saveCategory() {
    const name = categoryName.trim();
    if (!name) return setError('Enter a category name.');
    const ok = await run(target
      ? supabase.from('place_categories').update({ name }).eq('id', target.id)
      : supabase.from('place_categories').insert({ couple_id: coupleId, name, position: Math.max(0, ...categories.map((c) => c.position)) + 1 }), 'Saved');
    if (ok) { setTarget(null); setCategoryName(''); }
  }

  async function removeCategory(from: PlaceCategory, moveTo?: string) {
    if (moveTo && !(await run(supabase.from('places').update({ category_id: moveTo }).eq('category_id', from.id)))) return;
    await run(supabase.from('place_categories').delete().eq('id', from.id), 'Category deleted');
    setTarget(null);
  }

  function askDelete(c: PlaceCategory) {
    setTarget(c); setError('');
    if (countIn(c.id) === 0) return void removeCategory(c);
    if (categories.length < 2) return setError('Add another category first, so the places can be moved there.');
    setSheet(null);
    setTimeout(() => setSheet('move'), 250); // tunggu sheet sebelumnya tertutup
  }

  const visited = places.filter((p) => p.rating !== null).length;
  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={shown}
        keyExtractor={(p) => p.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, gap: 8 }}
        refreshControl={<RefreshControl refreshing={q.refreshing} onRefresh={q.pull} colors={[C.primary]} />}
        ListHeaderComponent={
          <View style={{ gap: 12, marginBottom: 4 }}>
            <ErrorState message={q.error} onRetry={q.reload} />
            <Boxes value={selected ?? 'all'} onChange={(v) => setCategory(v === 'all' ? null : v)}
              options={[{ value: 'all', label: 'All', count: places.length }, ...categories.map((c) => ({ value: c.id, label: c.name, count: countIn(c.id) }))]} />
            <SegmentedControl value={status} onChange={setStatus} options={[{ value: 'all', label: 'All' }, { value: 'visited', label: 'Visited' }, { value: 'new', label: 'Not yet' }]} />
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <View style={{ flex: 1 }}><TextField icon="search" value={search} onChangeText={setSearch} onClear={() => setSearch('')} placeholder="Search a place" /></View>
              <PressableScale onPress={() => setTopRated(!topRated)} accessibilityLabel="Sort by highest rating" accessibilityState={{ selected: topRated }}
                style={{ flexDirection: 'row', gap: 4, alignItems: 'center', height: 48, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1, borderColor: topRated ? C.primary : C.border, backgroundColor: topRated ? C.primarySoft : C.card }}>
                <Ionicons name="trophy-outline" size={18} color={C.text} />
                <Text maxFontSizeMultiplier={1.1} style={{ color: C.text, fontWeight: '700', fontSize: 13 }}>Top</Text>
              </PressableScale>
            </View>
            {!!q.data && <Text style={[s.muted, s.number]}>{visited} visited · {places.length - visited} to go</Text>}
          </View>
        }
        renderItem={({ item }) => <Row place={item} category={selected ? undefined : nameOf(item.category_id)} onPress={() => openPlace('edit', item)} onRate={() => openPlace('rate', item)} />}
        ListEmptyComponent={q.data ? <EmptyState icon="restaurant-outline" text={places.length ? 'Nothing matches.' : 'No places yet.'} />
          : q.error ? undefined : <Skeleton rows={6} />}
      />
      <Fab label="Add place" onPress={() => openPlace('edit')} />

      <BottomSheet visible={sheet === 'rate'} onClose={() => setSheet(null)} title={draft.name}>
        <RatingField autoFocus value={draft.rating} onChange={(rating) => { setError(''); setDraft((d) => ({ ...d, rating })); }} onSubmit={saveRating} />
        <ErrorText>{error}</ErrorText>
        <Button title="Save" onPress={saveRating} busy={busy} disabled={!draft.rating.trim()} />
        <Button kind="text" title="Mark as not visited" onPress={async () => { if (await run(supabase.from('places').update({ rating: null }).eq('id', draft.id!), 'Saved')) setSheet(null); }} />
      </BottomSheet>

      <BottomSheet visible={sheet === 'edit'} onClose={() => setSheet(null)} title={draft.id ? 'Edit place' : 'Add place'}>
        <TextField label="Name" value={draft.name} onChangeText={(name) => setDraft((d) => ({ ...d, name }))} maxLength={100} placeholder="e.g. Soto Medan" />
        <Text style={s.label}>Category</Text>
        <Boxes value={draft.category} onChange={(c) => setDraft((d) => ({ ...d, category: c }))} options={categories.map((c) => ({ value: c.id, label: c.name }))} />
        <RatingField value={draft.rating} onChange={(rating) => { setError(''); setDraft((d) => ({ ...d, rating })); }} onSubmit={savePlace} />
        <Text style={s.muted}>Leave the rating empty if you have not been there.</Text>
        <TextField label="Note (you both can see it)" icon="chatbubble-outline" value={draft.note} onChangeText={(note) => setDraft((d) => ({ ...d, note }))}
          maxLength={120} placeholder="e.g. Try the cheesecake" />
        <ErrorText>{error}</ErrorText>
        <Button title="Save" onPress={savePlace} busy={busy} />
        {!!draft.id && <Button kind="danger" icon="trash-outline" title="Delete place" onPress={() => { setSheet(null); setTimeout(() => setSheet('delete'), 250); }} />}
      </BottomSheet>
      <ConfirmSheet visible={sheet === 'delete'} onClose={() => setSheet(null)} title="Delete this place?" danger confirm="Delete" message={draft.name}
        onConfirm={() => { run(supabase.from('places').delete().eq('id', draft.id!), 'Deleted'); }} />

      <BottomSheet visible={sheet === 'categories'} onClose={() => setSheet(null)} title="Categories">
        {categories.map((c) => (
          <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text numberOfLines={1} style={[s.body, { flex: 1 }]}>{c.name} <Text style={s.muted}>({countIn(c.id)})</Text></Text>
            <IconButton icon="create-outline" size={20} label={`Rename ${c.name}`} onPress={() => { setError(''); setTarget(c); setCategoryName(c.name); }} />
            <IconButton icon="trash-outline" size={20} label={`Delete ${c.name}`} color={C.danger} onPress={() => askDelete(c)} />
          </View>
        ))}
        <TextField label={target ? `Rename "${target.name}"` : 'New category'} value={categoryName} onChangeText={setCategoryName} maxLength={30} placeholder="e.g. Dessert" />
        <ErrorText>{error}</ErrorText>
        <Button title={target ? 'Save name' : 'Add category'} onPress={saveCategory} busy={busy} />
        {!!target && <Button kind="text" title="Cancel rename" onPress={() => { setTarget(null); setCategoryName(''); }} />}
      </BottomSheet>
      <OptionSheet visible={sheet === 'move'} onClose={() => setSheet((v) => (v === 'move' ? null : v))}
        title={target ? `Move ${countIn(target.id)} places to…` : ''}
        options={categories.filter((c) => c.id !== target?.id).map((c) => ({ value: c.id, label: c.name }))}
        onSelect={(id) => { if (target) removeCategory(target, id); }} />
    </View>
  );
}
