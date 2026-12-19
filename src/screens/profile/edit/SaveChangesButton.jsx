import React from 'react';
import { Save } from 'lucide-react-native';

import AppButton from '../../../components/AppButton';

// The Edit Profile forms' Save Changes button: a save icon that presses
// down like a stamp and bounces back on tap (tapMotion's `save`); while
// `loading`, the spinner shows once that has played.
export default function SaveChangesButton({ onPress, loading, style }) {
  return (
    <AppButton
      title="Save Changes"
      icon={Save}
      iconAnimation="save"
      onPress={onPress}
      loading={loading}
      style={style}
    />
  );
}
