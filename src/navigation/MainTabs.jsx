import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Activity, Heart, Search, User } from 'lucide-react-native';

import ActivitiesScreen from '../screens/activities/ActivitiesScreen';
import AccountScreen from '../screens/account/AccountScreen';
import HomeScreen from '../screens/home/HomeScreen';
import SearchScreen from '../screens/search/SearchScreen';
import { brand, colors } from '../theme';

const Tab = createBottomTabNavigator();

const tabIcon =
  Icon =>
  ({ color, size }) =>
    <Icon color={color} size={size} />;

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
        options={{ tabBarIcon: tabIcon(Heart) }}
      />
      <Tab.Screen
        name="Search"
        component={SearchScreen}
        options={{ tabBarIcon: tabIcon(Search) }}
      />
      <Tab.Screen
        name="Activities"
        component={ActivitiesScreen}
        options={{ tabBarIcon: tabIcon(Activity) }}
      />
      <Tab.Screen
        name="Account"
        component={AccountScreen}
        options={{ tabBarIcon: tabIcon(User) }}
      />
    </Tab.Navigator>
  );
}
