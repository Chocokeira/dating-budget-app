import Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthScreen, Onboarding } from './src/screens/Auth';
import { ExpenseFormScreen } from './src/screens/ExpenseForm';
import { HomeScreen } from './src/screens/Home';
import { applyTheme } from './src/components/ui';
import { ProfileScreen } from './src/screens/Profile';
import { CalendarScreen } from './src/screens/Calendar';
import { PlanDetailScreen } from './src/screens/PlanDetail';
import { PlanFormScreen } from './src/screens/PlanForm';
import { ReportsScreen } from './src/screens/Reports';
import { NotificationList } from './src/screens/Settings';
import { TransactionsScreen } from './src/screens/Transactions';
import { WalletScreen } from './src/screens/Wallet';
import { SessionProvider, useApp } from './src/session';
import { C, themeFor } from './src/theme';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const TABS = [
  ['Home', 'Home', 'heart', HomeScreen],
  ['Transactions', 'Transactions', 'receipt', TransactionsScreen],
  ['Calendar', 'Calendar', 'calendar', CalendarScreen],
  ['Wallet', 'Dating Wallet', 'wallet', WalletScreen],
  ['Reports', 'Reports', 'pie-chart', ReportsScreen],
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

/** Menangkap link undangan datingbudget://join?code=XXXX */
function useInviteCode() {
  const [code, setCode] = useState('');
  useEffect(() => {
    const read = (url: string | null | undefined) => {
      const found = url?.match(/^datingbudget:\/\/join\?code=([A-Za-z0-9]{8})$/);
      if (found) setCode(found[1].toUpperCase());
    };
    Linking.getInitialURL().then(read, () => {});
    const sub = Linking.addEventListener('url', (e) => read(e.url));
    return () => sub.remove();
  }, []);
  return [code, () => setCode('')] as const;
}

function Root() {
  const { session, loading, coupleId } = useApp();
  const [invite, clearInvite] = useInviteCode();
  const navState = useRef<any>(undefined); // posisi layar dipertahankan saat tema berganti
  const themeName = themeFor(session?.user.user_metadata);
  applyTheme(themeName);
  const theme = { ...DefaultTheme, dark: C.dark, colors: { ...DefaultTheme.colors, background: C.bg, card: C.card, text: C.text, primary: C.pink, border: C.pinkSoft } };
  const [seen, setSeen] = useState<boolean | null>(null);
  useEffect(() => { AsyncStorage.getItem('onboarded').then((v) => setSeen(v === '1'), () => setSeen(false)); }, []);

  if (loading || seen === null) return <View style={{ flex: 1, justifyContent: 'center', backgroundColor: C.bg }}><ActivityIndicator color={C.pink} size="large" /></View>;
  if (!session) {
    navState.current = undefined;
    return seen ? <AuthScreen /> : <Onboarding onDone={() => { AsyncStorage.setItem('onboarded', '1').catch(() => {}); setSeen(true); }} />;
  }
  if (invite && !coupleId) {
    return <ProfileScreen inviteCode={invite} onClose={clearInvite} />;
  }
  return (
    <NavigationContainer key={themeName} theme={theme} initialState={navState.current} onStateChange={(state) => { navState.current = state; }}>
      <StatusBar style={C.dark ? 'light' : 'dark'} />
      <Stack.Navigator>
        <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
        <Stack.Screen name="ExpenseForm" component={ExpenseFormScreen} options={{ title: 'Expense' }} />
        <Stack.Screen name="Profile" options={{ title: 'Profile & Settings' }}>{() => <ProfileScreen />}</Stack.Screen>
        <Stack.Screen name="PlanForm" component={PlanFormScreen} options={{ title: 'Date Plan' }} />
        <Stack.Screen name="PlanDetail" component={PlanDetailScreen} options={{ title: 'Date Details' }} />
        <Stack.Screen name="Notifications" component={NotificationList} options={{ title: 'Notifications' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <StatusBar style="auto" />
        <Root />
      </SessionProvider>
    </SafeAreaProvider>
  );
}
