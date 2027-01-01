import React, { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { useAppUpdate } from '../context/AppUpdateContext';
import { useAuth } from '../context/AuthContext';
import { logScreen } from '../services/analytics';
import AboutScreen from '../screens/account/AboutScreen';
import ChangePasswordScreen from '../screens/account/ChangePasswordScreen';
import DeleteAccountScreen from '../screens/account/DeleteAccountScreen';
import HelpScreen from '../screens/account/HelpScreen';
import InformationScreen from '../screens/account/InformationScreen';
import LicencesScreen from '../screens/account/LicencesScreen';
import ProfileVerificationScreen from '../screens/account/ProfileVerificationScreen';
import ProfileVisibilityScreen from '../screens/account/ProfileVisibilityScreen';
import SettingsScreen from '../screens/account/SettingsScreen';
import ActivityProfilesScreen from '../screens/activities/ActivityProfilesScreen';
import InterestsScreen from '../screens/activities/InterestsScreen';
import ForgotPasswordScreen from '../screens/auth/ForgotPasswordScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import MemberProfileScreen from '../screens/profile/MemberProfileScreen';
import MembershipCompareScreen from '../screens/membership/MembershipCompareScreen';
import MembershipPlansScreen from '../screens/membership/MembershipPlansScreen';
import MembershipScreen from '../screens/membership/MembershipScreen';
import MyPhotosScreen from '../screens/profile/MyPhotosScreen';
import MyProfileScreen from '../screens/profile/MyProfileScreen';
import EditBasicScreen from '../screens/profile/edit/EditBasicScreen';
import EditPersonalScreen from '../screens/profile/edit/EditPersonalScreen';
import EditReligionScreen from '../screens/profile/edit/EditReligionScreen';
import EditEducationCareerScreen from '../screens/profile/edit/EditEducationCareerScreen';
import EditLocationScreen from '../screens/profile/edit/EditLocationScreen';
import EditFamilyScreen from '../screens/profile/edit/EditFamilyScreen';
import EditLifestyleScreen from '../screens/profile/edit/EditLifestyleScreen';
import EditPartnerPreferencesScreen from '../screens/profile/edit/EditPartnerPreferencesScreen';
import EditProfileScreen from '../screens/profile/edit/EditProfileScreen';
import SignUpScreen from '../screens/auth/signup/SignUpScreen';
import UpdateRequiredScreen from '../screens/update/UpdateRequiredScreen';
import WalletScreen from '../screens/wallet/WalletScreen';
import WelcomeScreen from '../screens/auth/WelcomeScreen';
import BandHeader from '../components/BandHeader';
import LoadingOverlay from '../components/LoadingOverlay';
import UpdatePopup from '../components/update/UpdatePopup';
import { brand, colors } from '../theme';
import MainTabs from './MainTabs';
import { navigationRef } from './navigationRef';
import pageTitle from './pageTitles';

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

// Header for the signed-out forms: the back arrow below the status bar (see
// BandHeader).
const renderBandHeader = props => <BandHeader {...props} />;
const plainHeader = { header: renderBandHeader };
// The same with the page's title beside the arrow.
const titledHeader = ({ route }) => ({
  ...plainHeader,
  title: pageTitle(route),
});
// The two profile screens have no header: their photo fills the screen and
// carries the back button (ProfileHero, ProfileScroll).
const noHeader = { headerShown: false };
// The member profile's Previous replaces it like going back (sliding in
// from the left); Next and every other opening like going forward.
const memberProfileOptions = ({ route }) => ({
  ...noHeader,
  animationTypeForReplace: route.params?.step === 'previous' ? 'pop' : 'push',
});

export default function AppNavigator() {
  const { user, loading } = useAuth();
  const mustUpdate = useAppUpdate().status === 'required';

  // The app renders under LoadingOverlay as soon as the session is known;
  // the overlay then fades out on top of it. A version too old to use shows
  // only the update screen.
  return (
    <View style={styles.root}>
      {loading ? null : mustUpdate ? (
        <UpdateRequiredScreen />
      ) : (
        <>
          <AppStack user={user} />
          <UpdatePopup />
        </>
      )}
      <LoadingOverlay loading={loading} toWelcome={!user} />
    </View>
  );
}

// Transitions: screens slide in from the right (and back out). Main and
// Welcome are only ever shown by swapping the whole stack on log in / log
// out, so their fade applies to exactly those two moments.
function AppStack({ user }) {
  // Analytics: each screen shown, by its route name, once per change.
  const lastRoute = useRef(null);
  const trackScreen = () => {
    const name = navigationRef.getCurrentRoute()?.name;
    if (name && name !== lastRoute.current) {
      lastRoute.current = name;
      logScreen(name);
    }
  };
  return (
    <NavigationContainer
      ref={navigationRef}
      theme={navigationTheme}
      onReady={trackScreen}
      onStateChange={trackScreen}
    >
      <Stack.Navigator
        screenOptions={{
          headerTintColor: colors.text,
          animation: 'ios_from_right',
        }}
      >
        {user ? (
          // Signed-in stack: add detail screens (Edit*, etc.) here.
          <>
            <Stack.Screen
              name="Main"
              component={MainTabs}
              options={{ headerShown: false, animation: 'fade' }}
            />
            <Stack.Screen
              name="MemberProfile"
              component={MemberProfileScreen}
              options={memberProfileOptions}
            />
            <Stack.Screen
              name="ActivityProfiles"
              component={ActivityProfilesScreen}
              options={titledHeader}
            />
            <Stack.Screen
              name="ActivityInterests"
              component={InterestsScreen}
              options={titledHeader}
            />
            <Stack.Screen
              name="Wallet"
              component={WalletScreen}
              options={titledHeader}
            />
            <Stack.Screen
              name="Membership"
              component={MembershipScreen}
              options={titledHeader}
            />
            <Stack.Screen
              name="MembershipPlans"
              component={MembershipPlansScreen}
              options={titledHeader}
            />
            <Stack.Screen
              name="MembershipCompare"
              component={MembershipCompareScreen}
              options={titledHeader}
            />
            <Stack.Screen
              name="Settings"
              component={SettingsScreen}
              options={titledHeader}
            />
            <Stack.Screen
              name="About"
              component={AboutScreen}
              options={titledHeader}
            />
            <Stack.Screen
              name="Licences"
              component={LicencesScreen}
              options={titledHeader}
            />
            <Stack.Screen
              name="ProfileVerification"
              component={ProfileVerificationScreen}
              options={titledHeader}
            />
            <Stack.Screen
              name="ChangePassword"
              component={ChangePasswordScreen}
              options={titledHeader}
            />
            <Stack.Screen
              name="ProfileVisibility"
              component={ProfileVisibilityScreen}
              options={titledHeader}
            />
            <Stack.Screen
              name="DeleteAccount"
              component={DeleteAccountScreen}
              options={titledHeader}
            />
            <Stack.Screen
              name="MyProfile"
              component={MyProfileScreen}
              options={noHeader}
            />
            <Stack.Screen
              name="MyPhotos"
              component={MyPhotosScreen}
              options={titledHeader}
            />
            <Stack.Screen
              name="Help"
              component={HelpScreen}
              options={titledHeader}
            />
            <Stack.Screen
              name="Information"
              component={InformationScreen}
              options={titledHeader}
            />
            <Stack.Screen
              name="EditProfile"
              component={EditProfileScreen}
              options={titledHeader}
            />
            <Stack.Screen
              name="EditBasic"
              component={EditBasicScreen}
              options={titledHeader}
            />
            <Stack.Screen
              name="EditPersonal"
              component={EditPersonalScreen}
              options={titledHeader}
            />
            <Stack.Screen
              name="EditReligion"
              component={EditReligionScreen}
              options={titledHeader}
            />
            <Stack.Screen
              name="EditEducationCareer"
              component={EditEducationCareerScreen}
              options={titledHeader}
            />
            <Stack.Screen
              name="EditLocation"
              component={EditLocationScreen}
              options={titledHeader}
            />
            <Stack.Screen
              name="EditFamily"
              component={EditFamilyScreen}
              options={titledHeader}
            />
            <Stack.Screen
              name="EditLifestyle"
              component={EditLifestyleScreen}
              options={titledHeader}
            />
            <Stack.Screen
              name="EditPartnerPreferences"
              component={EditPartnerPreferencesScreen}
              options={titledHeader}
            />
          </>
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
            {/* Help is open to everyone: from Login's "Need help?". */}
            <Stack.Screen
              name="Help"
              component={HelpScreen}
              options={titledHeader}
            />
            <Stack.Screen
              name="Information"
              component={InformationScreen}
              options={titledHeader}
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
