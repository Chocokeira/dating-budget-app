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
import { NewPasswordScreen } from './src/screens/Reset';
import { parseEmailLink, parseResetLink } from './src/lib/reset';
import { GenderScreen } from './src/screens/Gender';
import { PlacesScreen } from './src/screens/Places';
import { supabase } from './src/lib/supabase';
import { ExpenseFormScreen } from './src/screens/ExpenseForm';
import { HomeScreen } from './src/screens/Home';
import { SnackbarProvider, useToast } from './src/components/snackbar';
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
  ['Places', 'restaurant', PlacesScreen],
  ['Chat', 'chatbubble-ellipses', ChatScreen],
  ['Wallet', 'wallet', WalletScreen],
  ['Reports', 'pie-chart', ReportsScreen],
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

/** Menangkap link reset password dari email. */
function useRecovery() {
  const [recovery, setRecovery] = useState(false);
  const toast = useToast();
  useEffect(() => {
    const read = async (url: string | null | undefined) => {
      const email = url ? parseEmailLink(url) : null;
      if (email) {
        // Token di link tidak dipakai; status dibaca ulang dari sesi yang sedang masuk.
        const { data } = await supabase.auth.refreshSession();
        if (!data.session) return toast(email.text || 'Sign in to check your email.');
        return toast(email.text || (data.user && !data.user.new_email ? 'Email changed' : 'Open the link sent to your other email too.'));
      }
      const link = url ? parseResetLink(url) : null;
      if (!link) return;
      // Tolak link yang tidak diminta dari HP ini (kurang dari 1 jam) atau saat sudah masuk,
      // supaya link buatan orang lain tidak bisa memasukkan pengguna ke akun asing.
      const asked = JSON.parse((await AsyncStorage.getItem('reset')) ?? 'null') as { email: string; at: number } | null;
      const { data } = await supabase.auth.getSession();
      if (data.session || !asked || Date.now() - asked.at > 3600000) return;
      if ('error' in link) return toast(link.error);
      setRecovery(true);
      const result = await supabase.auth.setSession({ access_token: link.access, refresh_token: link.refresh });
      if (result.error || result.data.user?.email?.toLowerCase() !== asked.email) {
        setRecovery(false);
        if (!result.error) await supabase.auth.signOut();
        return toast('That reset link is not valid.');
      }
      await AsyncStorage.removeItem('reset');
    };
    Linking.getInitialURL().then(read).catch(() => {});
    const sub = Linking.addEventListener('url', (e) => { read(e.url).catch(() => {}); });
    return () => sub.remove();
  }, []);
  return [recovery, () => setRecovery(false)] as const;
}

function Root() {
  const { session, loading, members, userId } = useApp();
  const [invite, clearInvite] = useInviteCode();
  const [recovery, endRecovery] = useRecovery();
  const navState = useRef<any>(undefined); // posisi layar dipertahankan saat tema berganti
  const themeName = themeFor(session?.user.user_metadata);
  // Sebelum masuk (dan saat mengganti password) dipakai warna netral.
  applyTheme(!session || recovery ? 'brand' : themeName);
  const theme = { ...DefaultTheme, dark: C.dark, colors: { ...DefaultTheme.colors, background: C.bg, card: C.card, text: C.text, primary: C.primary, border: C.border } };
  const [seen, setSeen] = useState<boolean | null>(null);
  useEffect(() => { AsyncStorage.getItem('onboarded').then((v) => setSeen(v === '1'), () => setSeen(false)); }, []);

  if (recovery && session) return <NewPasswordScreen onDone={endRecovery} />;
  if (loading || seen === null) return <View style={{ flex: 1, justifyContent: 'center', backgroundColor: C.bg }}><ActivityIndicator color={C.primary} size="large" /></View>;
  if (!session) {
    navState.current = undefined;
    return seen ? <AuthScreen /> : <Onboarding onDone={() => { AsyncStorage.setItem('onboarded', '1').catch(() => {}); setSeen(true); }} />;
  }
  if (members.find((m) => m.user_id === userId)?.gender === null) return <GenderScreen />;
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
        <Stack.Screen name="Profile" component={ProfileScreen} />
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
