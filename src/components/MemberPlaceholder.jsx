import React from 'react';
import { Image, StyleSheet } from 'react-native';
import { User } from 'lucide-react-native';
import { memberPlaceholder } from '../config/images';
import { ICON_ROLES } from '../theme';

// Stands in for a member's missing photo: the boy or girl drawing for their
// gender, filling the photo's box (its transparent background shows the
// box's colour; resizeMode 'cover' fills a tall box like a photo), or a
// person icon when the gender is unknown.
export default function MemberPlaceholder({
  gender,
  iconSize = 32,
  resizeMode = 'contain',
  style,
}) {
  const source = memberPlaceholder(gender);
  if (!source) {
    return <User size={iconSize} color={ICON_ROLES.placeholder} />;
  }
  return (
    <Image
      source={source}
      style={[StyleSheet.absoluteFill, styles.image, style]}
      resizeMode={resizeMode}
      accessibilityLabel="No photo added"
      testID="member-placeholder"
    />
  );
}

const styles = StyleSheet.create({
  image: { width: '100%', height: '100%' },
});
