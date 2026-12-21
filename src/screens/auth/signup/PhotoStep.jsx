import React, { useState } from 'react';
import {
  Image,
  PermissionsAndroid,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import { Camera, ImageIcon, User } from 'lucide-react-native';

import AppButton from '../../../components/AppButton';
import {
  colors,
  ICON_ROLES,
  radius,
  spacing,
  typography,
} from '../../../theme';

const MAX_BYTES = 5 * 1024 * 1024; // server limit
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

// Shrinks large camera photos before upload; keeps them well under 5 MB.
export const PICKER_OPTIONS = {
  mediaType: 'photo',
  selectionLimit: 1,
  maxWidth: 1600,
  maxHeight: 1600,
  quality: 0.85,
  includeBase64: false,
};

// Returns an error message, or '' when the picked photo is acceptable.
export function checkPhoto(asset) {
  if (!asset?.uri) {
    return 'Could not read that photo. Please try another one.';
  }
  if (asset.type && !ALLOWED_TYPES.includes(asset.type.toLowerCase())) {
    return 'Choose a JPG, PNG or WebP photo.';
  }
  if (asset.fileSize && asset.fileSize > MAX_BYTES) {
    return 'That photo is larger than 5 MB. Choose a smaller one.';
  }
  return '';
}

export default function PhotoStep({ photo, onChange, error }) {
  const [pickError, setPickError] = useState('');

  const pick = async launcher => {
    setPickError('');
    try {
      // The manifest declares CAMERA (My Photos' crop picker needs it), and
      // then Android lets the camera open only once it is granted; this
      // picker does not ask for it itself.
      if (launcher === launchCamera && Platform.OS === 'android') {
        const result = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.CAMERA,
        );
        if (result !== PermissionsAndroid.RESULTS.GRANTED) {
          setPickError(
            'Allow camera access in your phone settings to take a photo.',
          );
          return;
        }
      }
      const result = await launcher(PICKER_OPTIONS);
      if (result.didCancel) {
        return;
      }
      if (result.errorCode) {
        setPickError(
          result.errorCode === 'camera_unavailable'
            ? 'No camera is available on this device.'
            : result.errorCode === 'permission'
            ? 'Allow access to your photos or camera in Settings.'
            : result.errorMessage || 'Could not open the photo picker.',
        );
        return;
      }
      const asset = result.assets?.[0];
      const problem = checkPhoto(asset);
      if (problem) {
        setPickError(problem);
        return;
      }
      onChange(asset);
    } catch (err) {
      setPickError('Could not open the photo picker.');
    }
  };

  const message = pickError || error;

  return (
    <>
      <View style={styles.preview}>
        {photo ? (
          <Image
            source={{ uri: photo.uri }}
            style={styles.image}
            accessibilityRole="image"
            accessibilityLabel="Selected profile photo"
          />
        ) : (
          <User color={ICON_ROLES.placeholder} size={72} />
        )}
      </View>
      <Text style={styles.hint}>
        A clear, recent photo of your face gets more responses. JPG, PNG or
        WebP, up to 5 MB.
      </Text>
      {message ? <Text style={styles.error}>{message}</Text> : null}
      <AppButton
        title={photo ? 'Choose a Different Photo' : 'Choose from Gallery'}
        icon={ImageIcon}
        variant="secondary"
        onPress={() => pick(launchImageLibrary)}
        style={styles.button}
      />
      <AppButton
        title="Take a Photo"
        icon={Camera}
        variant="secondary"
        onPress={() => pick(launchCamera)}
        style={styles.button}
      />
    </>
  );
}

const styles = StyleSheet.create({
  preview: {
    alignSelf: 'center',
    width: 180,
    height: 180,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceSoft,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: spacing.lg,
  },
  image: { width: '100%', height: '100%' },
  hint: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  error: {
    ...typography.label,
    color: colors.error,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  button: { marginBottom: spacing.md },
});
