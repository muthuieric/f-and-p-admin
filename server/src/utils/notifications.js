import { Expo } from 'expo-server-sdk';
import { logger } from '../lib/logger.js';

const expo = new Expo();

/** Not wired up yet: the app registers for push but the API does not store tokens. */
export const sendPushNotification = async (pushToken, title, body, data = {}) => {
  if (!Expo.isExpoPushToken(pushToken)) return logger.warn('push skipped: invalid token');
  try {
    for (const chunk of expo.chunkPushNotifications([{ to: pushToken, sound: 'default', title, body, data }])) {
      await expo.sendPushNotificationsAsync(chunk);
    }
  } catch (error) {
    logger.error('push failed', { error });
  }
};
