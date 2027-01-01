import React from 'react';
import {
  Alert,
  Dimensions,
  StyleSheet,
  Switch,
  ToastAndroid,
} from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';

import createTestQueryClient from '../jest/queryClient';
import ImageCropPicker from 'react-native-image-crop-picker';

import { getCurrentMember } from '../src/api/authApi';
import {
  deleteGalleryPhoto,
  getGalleryPhotos,
  setPhotoBlur,
  uploadGalleryPhoto,
  uploadMainPhoto,
} from '../src/api/photosApi';
import MyPhotosScreen from '../src/screens/profile/MyPhotosScreen';

jest.mock('../src/api/authApi', () => ({ getCurrentMember: jest.fn() }));
jest.mock('../src/api/photosApi', () => ({
  deleteGalleryPhoto: jest.fn(),
  getGalleryPhotos: jest.fn(),
  setPhotoBlur: jest.fn(),
  uploadGalleryPhoto: jest.fn(),
  uploadMainPhoto: jest.fn(),
}));

const mockUpdateUser = jest.fn();
jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 7, photo: 'old.jpg', photo_approved: 'Yes' },
    updateUser: mockUpdateUser,
  }),
}));

jest.mock('@react-navigation/native', () => {
  const { useEffect } = require('react');
  return { useFocusEffect: effect => useEffect(effect, [effect]) };
});

const { act } = ReactTestRenderer;

const image = { path: 'file:///crop.jpg', mime: 'image/jpeg', size: 1000 };

let mounted;
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  getCurrentMember.mockResolvedValue({
    id: 7,
    photo: 'old.jpg',
    photo_approved: 'Yes',
  });
  getGalleryPhotos.mockResolvedValue({
    photos: [{ id: 1, photo: 'a.jpg', photo_approved: 'No' }],
    maxPhotos: 5,
  });
});
afterEach(() => {
  act(() => mounted?.unmount());
  mounted = null;
});

async function render() {
  let renderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      // A fresh cache per test (see ActivitiesScreens.test.jsx).
      <QueryClientProvider client={createTestQueryClient()}>
        <SafeAreaProvider>
          <MyPhotosScreen />
        </SafeAreaProvider>
      </QueryClientProvider>,
    );
  });
  mounted = renderer;
  const root = renderer.root;
  const texts = () =>
    root
      .findAll(n => n.type === 'Text')
      .map(n => [].concat(n.props.children).join(''))
      .join(' | ');
  const button = label =>
    root.find(
      n =>
        (n.props.accessibilityLabel === label || n.props.title === label) &&
        typeof n.props.onPress === 'function',
    );
  return { root, texts, button };
}

// Starts a press that opens the source alert, picks `source`, and waits.
async function pressAndPick(action, source) {
  let pending;
  await act(async () => {
    pending = action();
  });
  const options = Alert.alert.mock.calls.at(-1)[2];
  await act(async () => {
    options.find(b => b.text === source).onPress();
    await pending;
  });
}

test('the Add Photo tile is square, three to a row', async () => {
  const screen = await render();
  const { style } = screen.button('Add a photo').props;
  const { width, height } = StyleSheet.flatten(style({ pressed: false }));
  expect(height).toBe(width);
  // Three tiles, two 8 dp gaps and the page's 16 dp paddings fit the screen.
  const screenWidth = Dimensions.get('window').width;
  const row = 3 * width + 2 * 8 + 2 * 16;
  expect(row).toBeLessThanOrEqual(screenWidth);
  expect(row).toBeGreaterThan(screenWidth - 3);
});

test('shows the main photo status and the gallery', async () => {
  const screen = await render();
  const text = screen.texts();
  expect(text).toContain('Approved');
  expect(text).toContain('1 of 5');
  expect(text).toContain('Awaiting approval');
  expect(screen.button('Add a photo')).toBeTruthy();
});

test('adds a cropped gallery photo, which waits for approval', async () => {
  ImageCropPicker.openPicker.mockResolvedValueOnce(image);
  uploadGalleryPhoto.mockResolvedValue({
    message: 'Gallery photo uploaded.',
    photo: { id: 2, photo: 'b.jpg', photo_approved: 'No' },
  });
  const screen = await render();

  await pressAndPick(
    () => screen.button('Add a photo').props.onPress(),
    'Choose from Gallery',
  );

  expect(uploadGalleryPhoto).toHaveBeenCalledWith(
    expect.objectContaining({ uri: 'file:///crop.jpg', type: 'image/jpeg' }),
  );
  expect(screen.texts()).toContain('2 of 5');
  expect(Alert.alert).toHaveBeenLastCalledWith(
    'Photo uploaded',
    'Gallery photo uploaded.',
  );
});

test('cancelling the picker uploads nothing', async () => {
  const screen = await render();
  await pressAndPick(
    () => screen.button('Add a photo').props.onPress(),
    'Take Photo',
  );
  expect(uploadGalleryPhoto).not.toHaveBeenCalled();
});

test('deletes a gallery photo after asking', async () => {
  deleteGalleryPhoto.mockResolvedValue('Photo removed successfully.');
  const screen = await render();

  await act(async () => screen.button('Delete photo 1').props.onPress());
  const options = Alert.alert.mock.calls.at(-1)[2];
  await act(async () => options.find(b => b.text === 'Delete').onPress());

  expect(deleteGalleryPhoto).toHaveBeenCalledWith(1);
  expect(screen.texts()).toContain('0 of 5');
});

test('at five photos, Add is replaced by a note', async () => {
  getGalleryPhotos.mockResolvedValue({
    photos: [1, 2, 3, 4, 5].map(id => ({ id, photo: `${id}.jpg` })),
    maxPhotos: 5,
  });
  const screen = await render();
  expect(
    screen.root.findAll(n => n.props.accessibilityLabel === 'Add a photo'),
  ).toHaveLength(0);
  expect(screen.texts()).toContain('Delete one to add another');
});

test('a new main photo is uploaded and the profile re-read', async () => {
  ImageCropPicker.openCamera.mockResolvedValueOnce(image);
  uploadMainPhoto.mockResolvedValue({ message: 'Profile photo uploaded.' });
  const screen = await render();
  getCurrentMember.mockResolvedValue({
    id: 7,
    photo: 'new.jpg',
    photo_approved: 'No',
  });

  await pressAndPick(
    () => screen.button('Change Profile Photo').props.onPress(),
    'Take Photo',
  );

  expect(uploadMainPhoto).toHaveBeenCalled();
  expect(mockUpdateUser).toHaveBeenCalledWith(
    expect.objectContaining({ photo: 'new.jpg' }),
  );
  expect(screen.texts()).toContain('Awaiting approval');
  expect(Alert.alert).toHaveBeenLastCalledWith(
    'Photo uploaded',
    'Profile photo uploaded.',
  );
});

test('a failed gallery load offers Retry', async () => {
  getGalleryPhotos.mockRejectedValueOnce({ message: 'Offline' });
  const screen = await render();
  expect(screen.texts()).toContain('Offline');
  await act(async () =>
    screen.button('Retry loading your photos').props.onPress(),
  );
  expect(screen.texts()).toContain('1 of 5');
});

test('Blur My Photos saves the setting and updates the profile', async () => {
  const toast = jest.spyOn(ToastAndroid, 'show').mockImplementation(() => {});
  setPhotoBlur.mockResolvedValue({
    message: 'Your photos are now blurred for other members.',
    photoBlurred: true,
  });
  const screen = await render();
  const blurSwitch = () => screen.root.findByType(Switch);
  expect(blurSwitch().props.value).toBe(false);

  await act(async () => blurSwitch().props.onValueChange(true));
  expect(setPhotoBlur).toHaveBeenCalledWith(true);
  expect(blurSwitch().props.value).toBe(true);
  expect(mockUpdateUser).toHaveBeenCalledWith(
    expect.objectContaining({ id: 7, photo_blurred: true }),
  );
  expect(toast).toHaveBeenCalledWith(
    'Your photos are now blurred for other members.',
    ToastAndroid.SHORT,
  );
  expect(screen.texts()).toContain('Other members see your photos blurred.');
  toast.mockRestore();
});

test('a failed blur save keeps the switch and says so', async () => {
  setPhotoBlur.mockRejectedValue({ message: 'Network error' });
  const screen = await render();

  await act(async () =>
    screen.root.findByType(Switch).props.onValueChange(true),
  );
  expect(Alert.alert).toHaveBeenCalledWith(
    'Setting not saved',
    'Network error',
  );
  expect(screen.root.findByType(Switch).props.value).toBe(false);
  expect(mockUpdateUser).not.toHaveBeenCalled();
});
