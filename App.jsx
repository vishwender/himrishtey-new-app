import React from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider } from './src/context/AuthContext';
import { NotificationProvider } from './src/context/NotificationContext';
import { PushNotificationProvider } from './src/context/PushNotificationContext';
import AppNavigator from './src/navigation/AppNavigator';
import { colors } from './src/theme';

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
      <AuthProvider>
        <NotificationProvider>
          <PushNotificationProvider>
            <AppNavigator />
          </PushNotificationProvider>
        </NotificationProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
