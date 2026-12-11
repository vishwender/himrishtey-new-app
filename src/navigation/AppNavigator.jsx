import React from 'react';
import { StyleSheet, View } from 'react-native';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { useAuth } from '../context/AuthContext';
import ForgotPasswordScreen from '../screens/auth/ForgotPasswordScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import SignUpScreen from '../screens/auth/signup/SignUpScreen';
import WelcomeScreen from '../screens/auth/WelcomeScreen';
import BandHeader from '../components/BandHeader';
import LoadingOverlay from '../components/LoadingOverlay';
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

// Header for screens opened from Welcome: the back arrow below the status
// bar (see BandHeader).
const renderBandHeader = props => <BandHeader {...props} />;
const plainHeader = { header: renderBandHeader };

export default function AppNavigator() {
  const { user, loading } = useAuth();

  // The app renders under LoadingOverlay as soon as the session is known;
  // the overlay then fades out on top of it.
  return (
    <View style={styles.root}>
      {loading ? null : <AppStack user={user} />}
      <LoadingOverlay loading={loading} toWelcome={!user} />
    </View>
  );
}

// Transitions: screens slide in from the right (and back out). Main and
// Welcome are only ever shown by swapping the whole stack on log in / log
// out, so their fade applies to exactly those two moments.
function AppStack({ user }) {
  return (
    <NavigationContainer theme={navigationTheme}>
      <Stack.Navigator
        screenOptions={{
          headerTintColor: colors.text,
          animation: 'ios_from_right',
        }}
      >
        {user ? (
          // Signed-in stack: add detail screens (MemberProfile, Edit*, etc.) here.
          <Stack.Screen
            name="Main"
            component={MainTabs}
            options={{ headerShown: false, animation: 'fade' }}
          />
        ) : (
          // Signed-out stack, starting at Welcome (Log in / Register).
          <>
            <Stack.Screen
              name="Welcome"
              component={WelcomeScreen}
              options={{ headerShown: false, animation: 'fade' }}
            />
            <Stack.Screen
              name="Login"
              component={LoginScreen}
              options={plainHeader}
            />
            <Stack.Screen
              name="ForgotPassword"
              component={ForgotPasswordScreen}
              options={plainHeader}
            />
            <Stack.Screen
              name="SignUp"
              component={SignUpScreen}
              options={plainHeader}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
