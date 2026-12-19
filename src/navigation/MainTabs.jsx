import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Activity, Heart, Search, User } from 'lucide-react-native';

import ActivitiesScreen from '../screens/activities/ActivitiesScreen';
import AccountScreen from '../screens/account/AccountScreen';
import HomeScreen from '../screens/home/HomeScreen';
import SearchScreen from '../screens/search/SearchScreen';
import { animatedTabOptions } from '../components/navigation/AnimatedTabIcon';
import { brand, colors } from '../theme';

const Tab = createBottomTabNavigator();

// Made once, so each tab keeps its own press value across renders.
const TAB_OPTIONS = {
  Discover: animatedTabOptions(Heart),
  Search: animatedTabOptions(Search),
  Activities: animatedTabOptions(Activity),
  Account: animatedTabOptions(User),
};

export default function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
        tabBarLabelStyle: { fontFamily: brand.fonts.medium, fontSize: 12 },
      }}
    >
      <Tab.Screen
        name="Discover"
        component={HomeScreen}
        options={TAB_OPTIONS.Discover}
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
  );
}
