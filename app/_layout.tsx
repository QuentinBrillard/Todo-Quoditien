import { useEffect } from 'react';
import { Platform } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SQLiteProvider } from 'expo-sqlite';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';
import { migrateDbIfNeeded } from '../src/database';
import { useSQLiteContext } from 'expo-sqlite';
import { getSetting, setSetting } from '../src/settings';

function NotificationNavigation() {
  const router = useRouter();
  const db = useSQLiteContext();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const alreadyAsked = await getSetting(db, 'notification_permission_prompted', 'false');
        if (alreadyAsked === 'true' || cancelled) return;

        if (Platform.OS === 'android') {
          await Notifications.setNotificationChannelAsync('default', {
            name: 'Notifications',
            importance: Notifications.AndroidImportance.HIGH,
          });
        }

        const current = await Notifications.getPermissionsAsync();
        if (!current.granted && !cancelled) {
          await Notifications.requestPermissionsAsync();
        }
        if (!cancelled) {
          await setSetting(db, 'notification_permission_prompted', 'true');
        }
      } catch (error) {
        console.warn('Impossible de demander l’autorisation des notifications', error);
      }
    })();
    return () => { cancelled = true; };
  }, [db]);
  useEffect(() => {
    const openResponse = (response: Notifications.NotificationResponse | null) => {
      const type = response?.notification.request.content.data?.type;
      if (type === 'bonjour') router.push('/bonjour');
      if (type === 'bonnenuit') router.push('/bonnenuit');
    };
    Notifications.getLastNotificationResponseAsync().then(response => { openResponse(response); if (response) Notifications.clearLastNotificationResponseAsync().catch(() => undefined); }).catch(() => undefined);
    const subscription = Notifications.addNotificationResponseReceivedListener(response => {
      const type = response.notification.request.content.data?.type;
      if (type === 'bonjour') router.push('/bonjour');
      if (type === 'bonnenuit') router.push('/bonnenuit');
      Notifications.clearLastNotificationResponseAsync().catch(() => undefined);
    });
    return () => subscription.remove();
  }, [router]);
  return <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SQLiteProvider databaseName="mon-quotidien.db" onInit={migrateDbIfNeeded}>
        <StatusBar style="dark" />
        <NotificationNavigation />
      </SQLiteProvider>
    </SafeAreaProvider>
  );
}
