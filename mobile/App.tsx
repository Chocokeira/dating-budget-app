import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Card, s } from './src/components/ui';
import { AuthScreen, Onboarding } from './src/screens/Auth';
import { ExpenseFormScreen } from './src/screens/ExpenseForm';
import { HomeScreen } from './src/screens/Home';
import { ProfileScreen } from './src/screens/Profile';
import { TransactionsScreen } from './src/screens/Transactions';
import { WalletScreen } from './src/screens/Wallet';
import { SessionProvider, useApp } from './src/session';
import { C } from './src/theme';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: C.bg, card: '#fff', text: C.text, primary: C.pink } };

const Soon = ({ text }: { text: string }) => (
  <View style={s.screen}><Card><Text style={s.h2}>Segera hadir 🌷</Text><Text style={s.muted}>{text}</Text></Card></View>
);
const CalendarScreen = () => <Soon text="Kalender dan budget planner dikerjakan di tahap berikutnya." />;
const ReportsScreen = () => <Soon text="Grafik dan laporan PDF dikerjakan di tahap berikutnya." />;

const TABS = [
  ['Home', 'Home', 'heart', HomeScreen],
  ['Transactions', 'Transaksi', 'receipt', TransactionsScreen],
  ['Calendar', 'Kalender', 'calendar', CalendarScreen],
  ['Wallet', 'Dating Wallet', 'wallet', WalletScreen],
  ['Reports', 'Laporan', 'pie-chart', ReportsScreen],
] as const;

function Tabs() {
  return (
    <Tab.Navigator screenOptions={{ tabBarActiveTintColor: C.pink, tabBarInactiveTintColor: C.muted }}>
      {TABS.map(([name, title, icon, component]) => (
        <Tab.Screen key={name} name={name} component={component}
          options={{ title, tabBarIcon: ({ color, size }) => <Ionicons name={icon} color={color} size={size} /> }} />
      ))}
    </Tab.Navigator>
  );
}

function Root() {
  const { session, loading } = useApp();
  const [seen, setSeen] = useState<boolean | null>(null);
  useEffect(() => { AsyncStorage.getItem('onboarded').then((v) => setSeen(v === '1'), () => setSeen(false)); }, []);

  if (loading || seen === null) return <View style={{ flex: 1, justifyContent: 'center', backgroundColor: C.bg }}><ActivityIndicator color={C.pink} size="large" /></View>;
  if (!session) {
    return seen ? <AuthScreen /> : <Onboarding onDone={() => { AsyncStorage.setItem('onboarded', '1').catch(() => {}); setSeen(true); }} />;
  }
  return (
    <NavigationContainer theme={theme}>
      <Stack.Navigator>
        <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
        <Stack.Screen name="ExpenseForm" component={ExpenseFormScreen} options={{ title: 'Pengeluaran' }} />
        <Stack.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profil & Pengaturan' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <StatusBar style="dark" />
        <Root />
      </SessionProvider>
    </SafeAreaProvider>
  );
}
