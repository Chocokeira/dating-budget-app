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
import { SnackbarProvider } from './src/components/snackbar';
import { applyTheme } from './src/components/ui';
import { AccountScreen } from './src/screens/Account';
import { AppearanceScreen } from './src/screens/Appearance';
import { NotificationSettingsScreen } from './src/screens/NotificationSettings';
import { NotificationsScreen } from './src/screens/Notifications';
import { InviteScreen, PartnerScreen } from './src/screens/Partner';
import { ProfileScreen } from './src/screens/Profile';
import { ChatScreen } from './src/screens/Chat';
import { GoalsScreen } from './src/screens/Goals';
import { PlanDetailScreen } from './src/screens/PlanDetail';
import { PlanFormScreen } from './src/screens/PlanForm';
import { ReportsScreen } from './src/screens/Reports';
import { TransactionsScreen } from './src/screens/Transactions';
import { WalletScreen } from './src/screens/Wallet';
import { SessionProvider, useApp } from './src/session';
import { C, themeFor } from './src/theme';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const TABS = [
  ['Home', 'calendar', HomeScreen],
  ['Reports', 'pie-chart', ReportsScreen],
  ['Chat', 'chatbubble-ellipses', ChatScreen],
  ['Wallet', 'wallet', WalletScreen],
  ['Profile', 'person', ProfileScreen],
] as const;

function Tabs() {
  return (
    <Tab.Navigator screenOptions={{ tabBarActiveTintColor: C.text, tabBarInactiveTintColor: C.muted, tabBarHideOnKeyboard: true }}>
      {TABS.map(([name, icon, component]) => (
        <Tab.Screen key={name} name={name} component={component}
          options={{
            headerShown: name !== 'Home',
            // Ikon sama besar; tab aktif terisi dengan pil lembut di belakangnya.
            tabBarIcon: ({ focused, color }) => (
              <View style={{ width: 56, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: focused ? C.primarySoft : 'transparent' }}>
                <Ionicons name={focused ? icon : `${icon}-outline`} color={color} size={22} />
              </View>
            ),
          }} />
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
  const { session, loading, members } = useApp();
  const [invite, clearInvite] = useInviteCode();
  const navState = useRef<any>(undefined); // posisi layar dipertahankan saat tema berganti
  const themeName = themeFor(session?.user.user_metadata);
  applyTheme(themeName);
  const theme = { ...DefaultTheme, dark: C.dark, colors: { ...DefaultTheme.colors, background: C.bg, card: C.card, text: C.text, primary: C.primary, border: C.border } };
  const [seen, setSeen] = useState<boolean | null>(null);
  useEffect(() => { AsyncStorage.getItem('onboarded').then((v) => setSeen(v === '1'), () => setSeen(false)); }, []);

  if (loading || seen === null) return <View style={{ flex: 1, justifyContent: 'center', backgroundColor: C.bg }}><ActivityIndicator color={C.primary} size="large" /></View>;
  if (!session) {
    navState.current = undefined;
    return seen ? <AuthScreen /> : <Onboarding onDone={() => { AsyncStorage.setItem('onboarded', '1').catch(() => {}); setSeen(true); }} />;
  }
  if (invite && members.length < 2) {
    return <InviteScreen code={invite} onClose={clearInvite} />;
  }
  return (
    <NavigationContainer key={themeName} theme={theme} initialState={navState.current} onStateChange={(state) => { navState.current = state; }}>
      <StatusBar style={C.dark ? 'light' : 'dark'} />
      <Stack.Navigator>
        <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
        <Stack.Screen name="ExpenseForm" component={ExpenseFormScreen} options={{ title: 'Add expense' }} />
        <Stack.Screen name="Transactions" component={TransactionsScreen} options={{ title: 'Transactions' }} />
        <Stack.Screen name="Goals" component={GoalsScreen} options={{ title: 'Targets' }} />
        <Stack.Screen name="PlanForm" component={PlanFormScreen} options={{ title: 'Date Plan' }} />
        <Stack.Screen name="PlanDetail" component={PlanDetailScreen} options={{ title: 'Date Details' }} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
        <Stack.Screen name="Account" component={AccountScreen} />
        <Stack.Screen name="Partner" component={PartnerScreen} />
        <Stack.Screen name="Appearance" component={AppearanceScreen} />
        <Stack.Screen name="NotificationSettings" component={NotificationSettingsScreen} options={{ title: 'Notification settings' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <SnackbarProvider>
          <StatusBar style="auto" />
          <Root />
        </SnackbarProvider>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
