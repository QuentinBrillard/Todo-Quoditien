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
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('task-reminders', {
      name: 'Rappels de tâches', importance: Notifications.AndroidImportance.HIGH,
    });
  }
  return Notifications.scheduleNotificationAsync({
    content: { title: 'Rappel de tâche', body: title, sound: true, data: { type: 'task-reminder' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
  });
}

export async function cancelTaskNotifications(notificationIds: Array<string | null | undefined>) {
  await Promise.all(notificationIds.filter((id): id is string => !!id).map(id =>
    Notifications.cancelScheduledNotificationAsync(id).catch(error => {
      console.warn('Impossible d’annuler une notification', error);
    })
  ));
}
