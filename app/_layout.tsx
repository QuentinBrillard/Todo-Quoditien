import { useEffect } from 'react';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SQLiteProvider } from 'expo-sqlite';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';
import { migrateDbIfNeeded } from '../src/database';

function NotificationNavigation() {
  const router = useRouter();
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
