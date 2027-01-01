import React, { useEffect } from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';
import { LucideProvider } from 'lucide-react-native';

import { AppUpdateProvider } from './src/context/AppUpdateContext';
import { AuthProvider } from './src/context/AuthContext';
import { NotificationProvider } from './src/context/NotificationContext';
import { PushNotificationProvider } from './src/context/PushNotificationContext';
import AppNavigator from './src/navigation/AppNavigator';
import MemberCacheReset from './src/query/MemberCacheReset';
import { queryClient } from './src/query/queryClient';
import { startAnalytics } from './src/services/analytics';
import { colors, ICON_STROKE } from './src/theme';

export default function App() {
  // Firebase Analytics, release builds only (see src/services/analytics.js).
  useEffect(() => {
    startAnalytics();
  }, []);
  return (
    <QueryClientProvider client={queryClient}>
      <SafeAreaProvider>
        <StatusBar
          barStyle="dark-content"
          backgroundColor={colors.background}
        />
        <LucideProvider strokeWidth={ICON_STROKE.regular}>
          <AuthProvider>
            {/* Before the screens, so its cleanup runs before they load. */}
            <MemberCacheReset />
            <NotificationProvider>
              <PushNotificationProvider>
                <AppUpdateProvider>
                  <AppNavigator />
                </AppUpdateProvider>
              </PushNotificationProvider>
            </NotificationProvider>
          </AuthProvider>
        </LucideProvider>
      </SafeAreaProvider>
    </QueryClientProvider>
  );
}
