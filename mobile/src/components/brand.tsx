import React from 'react';
import { Text } from 'react-native';
import { BrandArt } from './art';
import { Hero, s } from './ui';

/** Kepala layar sebelum masuk: ilustrasi, nama aplikasi, dan judul. */
export function BrandHeader({ subtitle }: { subtitle: string }) {
  return (
    <Hero style={{ alignItems: 'center' }}>
      <BrandArt size={190} />
      <Text style={[s.hero, s.onHero, { fontSize: 28 }]}>Dating Budget</Text>
      <Text style={[s.body, s.onHero]}>{subtitle}</Text>
    </Hero>
  );
}
