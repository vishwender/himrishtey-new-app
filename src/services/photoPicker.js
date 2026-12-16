import ImageCropPicker from 'react-native-image-crop-picker';

import { colors } from '../theme';

// Profile photos: picked from the gallery or taken with the camera, then
// cropped to a square (react-native-image-crop-picker) so faces sit well in
// cards and round avatars. The backend accepts JPG, PNG or WebP up to 5 MB;
// the crop is saved as a 1080 px JPEG, far below that.
export const PHOTO_SIZE = 1080;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

const OPTIONS = {
  mediaType: 'photo',
  cropping: true,
  width: PHOTO_SIZE,
  height: PHOTO_SIZE,
  forceJpg: true,
  compressImageQuality: 0.85,
  cropperToolbarTitle: 'Crop Photo',
  cropperToolbarColor: colors.surface,
  cropperToolbarWidgetColor: colors.heading,
  cropperActiveWidgetColor: colors.primary,
  cropperStatusBarLight: true,
  cropperNavigationBarLight: true,
  showCropGuidelines: true,
};

// The picker's result as the photo to upload ({uri, type, fileName}).
// Throws an Error with a message for the member when it cannot be used.
export function photoFromImage(image) {
  if (!image?.path) {
    throw new Error('No photo was selected.');
  }
  if (image.size && image.size > MAX_PHOTO_BYTES) {
    throw new Error('This photo is larger than 5 MB. Please choose another.');
  }
  const type = image.mime || 'image/jpeg';
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(type)) {
    throw new Error('Please choose a JPG, PNG or WebP photo.');
  }
  const extension =
    type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
  return {
    uri: image.path,
    type,
    fileName: `photo-${Date.now()}.${extension}`,
  };
}

// null when the member cancelled (nothing to say); otherwise a message.
export function pickerErrorMessage(error) {
  const code = error?.code;
  if (code === 'E_PICKER_CANCELLED') {
    return null;
  }
  if (code === 'E_NO_CAMERA_PERMISSION') {
    return 'Allow camera access in your phone settings to take a photo.';
  }
  if (code === 'E_NO_LIBRARY_PERMISSION') {
    return 'Allow photo access in your phone settings to choose a photo.';
  }
  if (code === 'E_CAMERA_IS_NOT_AVAILABLE') {
    return 'No camera is available on this phone.';
  }
  return error?.message && !code
    ? error.message
    : 'Could not open the photo picker. Please try again.';
}

// Opens the gallery or camera, then the square crop. Resolves to the photo
// to upload, or null when the member cancelled; rejects with a message.
export async function pickSquarePhoto(source) {
  try {
    const image =
      source === 'camera'
        ? await ImageCropPicker.openCamera({ ...OPTIONS, useFrontCamera: true })
        : await ImageCropPicker.openPicker(OPTIONS);
    return photoFromImage(image);
  } catch (error) {
    const message = pickerErrorMessage(error);
    if (message === null) {
      return null;
    }
    throw new Error(message);
  }
}
