/**
 * @format
 */

import { AppRegistry } from 'react-native';
import { getApps } from '@react-native-firebase/app';
import {
  getMessaging,
  setBackgroundMessageHandler,
} from '@react-native-firebase/messaging';
import notifee, { EventType } from '@notifee/react-native';
import App from './App';
import { name as appName } from './app.json';
import {
  markUnreadRead,
  saveUnreadMessage,
} from './src/services/unreadNotifications';

// Push notifications in the background: Android shows them itself and a tap
// opens the app (handled in PushNotificationContext); the handler only
// keeps the push for the bell until it is read. A tap on one the app drew
// while open (Notifee, its id is the message id) marks it read. Skipped
// when Firebase is not set up (no google-services.json).
if (getApps().length) {
  setBackgroundMessageHandler(getMessaging(), message =>
    saveUnreadMessage(message).catch(() => {}),
  );
  notifee.onBackgroundEvent(async ({ type, detail }) => {
    if (type === EventType.PRESS) {
      await markUnreadRead(detail?.notification?.id).catch(() => {});
    }
  });
}

AppRegistry.registerComponent(appName, () => App);
