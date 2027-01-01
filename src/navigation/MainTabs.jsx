import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Activity, Heart, Search, User } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import ActivitiesScreen from '../screens/activities/ActivitiesScreen';
import AccountScreen from '../screens/account/AccountScreen';
import HomeScreen from '../screens/home/HomeScreen';
import SearchScreen from '../screens/search/SearchScreen';
import AppMessagePopup from '../components/messages/AppMessagePopup';
import { animatedTabOptions } from '../components/navigation/AnimatedTabIcon';
import {
  TAB_BAR_HEIGHT,
  tabBarStyle,
} from '../components/navigation/tabBarStyle';
import { brand, colors } from '../theme';

const Tab = createBottomTabNavigator();

// Made once, so each tab keeps its own press value across renders.
const TAB_OPTIONS = {
  Discover: animatedTabOptions(Heart),
  Search: animatedTabOptions(Search),
  Activities: animatedTabOptions(Activity),
  Account: animatedTabOptions(User),
};

// Discover runs behind the bar, which it slides away while scrolling down, and
// leaves room for it itself (HomeScreen).
const DISCOVER_OPTIONS = {
  ...TAB_OPTIONS.Discover,
  sceneStyle: { paddingBottom: 0 },
};

export default function MainTabs() {
  const { bottom } = useSafeAreaInsets();
  return (
    <>
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textSecondary,
          tabBarStyle: tabBarStyle(bottom),
          // The bar lies over the screens: they end above it.
          sceneStyle: { paddingBottom: TAB_BAR_HEIGHT + bottom },
          tabBarLabelStyle: { fontFamily: brand.fonts.medium, fontSize: 12 },
        }}
      >
        <Tab.Screen
          name="Discover"
          component={HomeScreen}
          options={DISCOVER_OPTIONS}
        />
        <Tab.Screen
          name="Search"
          component={SearchScreen}
          options={TAB_OPTIONS.Search}
        />
        <Tab.Screen
          name="Activities"
          component={ActivitiesScreen}
          options={TAB_OPTIONS.Activities}
        />
        <Tab.Screen
          name="Account"
          component={AccountScreen}
          options={TAB_OPTIONS.Account}
        />
      </Tab.Navigator>
      {/* A message from staff, once per member. */}
      <AppMessagePopup />
    </>
  );
}
