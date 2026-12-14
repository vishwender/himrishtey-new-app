import { createNavigationContainerRef } from '@react-navigation/native';

// The app's navigation container, for code outside screens (a tapped push
// notification opens its screen through it). Passed as `ref` to
// NavigationContainer in AppNavigator.
export const navigationRef = createNavigationContainerRef();
