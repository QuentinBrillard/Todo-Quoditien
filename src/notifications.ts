import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export async function scheduleTaskNotification(title: string, date: Date): Promise<string | null> {
  if (date.getTime() <= Date.now()) return null;
  const current = await Notifications.getPermissionsAsync();
  const permission = current.granted ? current : await Notifications.requestPermissionsAsync();
  if (!permission.granted) return null;

  const channelId = 'task-reminders';
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(channelId, {
      name: 'Rappels de tâches',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
    });
  }

  return Notifications.scheduleNotificationAsync({
    content: {
      title: 'Rappel de tâche',
      body: title,
      sound: true,
      data: { type: 'task-reminder' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date,
      channelId,
    },
  });
}

export async function cancelTaskNotifications(notificationIds: Array<string | null | undefined>) {
  await Promise.all(notificationIds.filter((id): id is string => !!id).map(id =>
    Notifications.cancelScheduledNotificationAsync(id).catch(error => {
      console.warn('Impossible d’annuler une notification', error);
    })
  ));
}

export async function scheduleDailyRoutineNotification(kind: 'bonjour' | 'bonnenuit', hour: number, minute: number): Promise<string | null> {
  const permission = await Notifications.getPermissionsAsync();
  const granted = permission.granted || (await Notifications.requestPermissionsAsync()).granted;
  if (!granted) return null;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('daily-routine', {
      name: 'Rituels quotidiens', importance: Notifications.AndroidImportance.HIGH,
    });
  }
  return Notifications.scheduleNotificationAsync({
    content: {
      title: kind === 'bonjour' ? 'Bonjour ☀️' : 'Bonne nuit 🌙',
      body: kind === 'bonjour' ? 'Découvre ta journée et tes tâches.' : 'Fais le bilan de ta journée.',
      sound: true,
      data: { type: kind },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId: 'daily-routine' },
  });
}

export async function cancelNotification(id: string | null) {
  if (id) await Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined);
}

export async function sendTestNotification(): Promise<void> {
  const current = await Notifications.getPermissionsAsync();
  const permission = current.granted ? current : await Notifications.requestPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Les notifications ne sont pas autorisées sur cet appareil.');
  }
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('test-notifications', {
      name: 'Notifications de test',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Test de notification 🔔',
      body: 'Tout fonctionne ! Les notifications de Todo Quotidien sont bien activées.',
      sound: true,
      data: { type: 'test' },
    },
    trigger: null,
  });
}
