import React from 'react';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { useAuth } from '../context/AuthContext';
import ForgotPasswordScreen from '../screens/auth/ForgotPasswordScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import SignUpScreen from '../screens/auth/signup/SignUpScreen';
import LoadingScreen from '../screens/LoadingScreen';
import { brand, colors } from '../theme';
import MainTabs from './MainTabs';

const Stack = createNativeStackNavigator();

const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.primary,
    background: colors.background,
    card: colors.surface,
    text: colors.text,
    border: colors.border,
  },
  fonts: {
    regular: { fontFamily: brand.fonts.regular, fontWeight: 'normal' },
    medium: { fontFamily: brand.fonts.medium, fontWeight: 'normal' },
    bold: { fontFamily: brand.fonts.semibold, fontWeight: 'normal' },
    heavy: { fontFamily: brand.fonts.bold, fontWeight: 'normal' },
  },
};

export default function AppNavigator() {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingScreen />;
  }

  return (
    <NavigationContainer theme={navigationTheme}>
      <Stack.Navigator screenOptions={{ headerTintColor: colors.text }}>
        {user ? (
          // Signed-in stack: add detail screens (MemberProfile, Edit*, etc.) here.
          <Stack.Screen
            name="Main"
            component={MainTabs}
            options={{ headerShown: false }}
          />
        ) : (
          // Signed-out stack.
          <>
            <Stack.Screen
              name="Login"
              component={LoginScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="ForgotPassword"
              component={ForgotPasswordScreen}
              options={{
                title: '',
                headerShadowVisible: false,
                headerStyle: { backgroundColor: colors.background },
              }}
            />
            <Stack.Screen
              name="SignUp"
              component={SignUpScreen}
              options={{
                title: '',
                headerShadowVisible: false,
                headerStyle: { backgroundColor: colors.background },
              }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
