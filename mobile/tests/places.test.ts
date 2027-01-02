import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterPlaces, parseRating, ratingText, type Place } from '../src/lib/places.ts';

const place = (name: string, rating: number | null, category_id = 'a', position = 0): Place =>
  ({ id: name, name, rating, category_id, position, created_at: '2027-01-01' });
const list = [place('Soto', 9, 'a', 1), place('Pak Made', null, 'a', 2), place('Mula Cafe', null, 'b', 3), place('After Meal', 6, 'c', 4), place('Bebek', 9.5, 'a', 5)];
const base = { category: null, status: 'all' as const, search: '', topRated: false };

test('filter, cari, dan urutan rating', () => {
  assert.equal(filterPlaces(list, { ...base, status: 'visited' }).length, 3);
  assert.equal(filterPlaces(list, { ...base, status: 'new' }).length, 2);
  assert.deepEqual(filterPlaces(list, { ...base, category: 'a', search: 'so' }).map((p) => p.name), ['Soto']);
  assert.deepEqual(filterPlaces(list, { ...base, topRated: true }).map((p) => p.name).slice(0, 3), ['Bebek', 'Soto', 'After Meal']);
});

test('rating diketik', () => {
  assert.equal(parseRating('8.3'), 8.3);
  assert.equal(parseRating('8,3'), 8.3);
  assert.equal(parseRating(' 10 '), 10);
  assert.equal(parseRating('8.'), 8);
  assert.equal(parseRating(''), null);
  for (const bad of ['0', '0.9', '10.1', '11', '8.35', 'abc', '.5']) assert.equal(parseRating(bad), undefined, bad);
  assert.equal(ratingText(6), '6');
  assert.equal(ratingText(8.3), '8.3');
});
