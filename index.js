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

// Push notifications in the background: Android shows them itself and a tap
// opens the app (handled in PushNotificationContext), so these only need to
// exist. Skipped when Firebase is not set up (no google-services.json).
if (getApps().length) {
  setBackgroundMessageHandler(getMessaging(), async () => {});
  notifee.onBackgroundEvent(async () => {});
}

AppRegistry.registerComponent(appName, () => App);
