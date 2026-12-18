/**
 * @format
 */

import { AppRegistry } from 'react-native';
import { getApps } from '@react-native-firebase/app';
import {
  getMessaging,
  setBackgroundMessageHandler,
} from '@react-native-firebase/messaging';
import notifee from '@notifee/react-native';
import App from './App';
import { name as appName } from './app.json';
import {
  handleBackgroundEvent,
  handleBackgroundMessage,
} from './src/services/pushNotifications';

// Push notifications in the background: pushes are data-only, so the app
// keeps each for the bell and draws it with Notifee (Android does not). A
// tap on one marks it read and is handed to PushNotificationContext, which
// opens its screen. Skipped when Firebase is not set up (no
// google-services.json).
if (getApps().length) {
  setBackgroundMessageHandler(getMessaging(), handleBackgroundMessage);
  notifee.onBackgroundEvent(handleBackgroundEvent);
}

AppRegistry.registerComponent(appName, () => App);
