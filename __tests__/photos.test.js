import ImageCropPicker from 'react-native-image-crop-picker';

import api from '../src/api/client';
import {
  deleteGalleryPhoto,
  getGalleryPhotos,
  uploadGalleryPhoto,
  uploadMainPhoto,
} from '../src/api/photosApi';
import {
  canAddGalleryPhoto,
  galleryCount,
  photoStatus,
} from '../src/screens/profile/myPhotos';
import {
  photoFromImage,
  pickSquarePhoto,
  pickerErrorMessage,
} from '../src/services/photoPicker';

afterEach(() => jest.restoreAllMocks());

const image = {
  path: 'file:///cache/crop.jpg',
  mime: 'image/jpeg',
  size: 200000,
  width: 1080,
  height: 1080,
};

describe('photo picker', () => {
  test('a cropped image becomes the photo to upload', () => {
    expect(photoFromImage(image)).toEqual({
      uri: 'file:///cache/crop.jpg',
      type: 'image/jpeg',
      fileName: expect.stringMatching(/^photo-\d+\.jpg$/),
    });
    expect(photoFromImage({ ...image, mime: 'image/png' }).fileName).toMatch(
      /\.png$/,
    );
  });

  test('unusable images are refused with a message', () => {
    expect(() => photoFromImage(null)).toThrow('No photo was selected.');
    expect(() => photoFromImage({ ...image, size: 6 * 1024 * 1024 })).toThrow(
      'larger than 5 MB',
    );
    expect(() => photoFromImage({ ...image, mime: 'image/gif' })).toThrow(
      'JPG, PNG or WebP',
    );
  });

  test('cancelling says nothing; other errors say what to do', () => {
    expect(pickerErrorMessage({ code: 'E_PICKER_CANCELLED' })).toBeNull();
    expect(pickerErrorMessage({ code: 'E_NO_CAMERA_PERMISSION' })).toMatch(
      'camera access',
    );
    expect(pickerErrorMessage({ code: 'E_NO_LIBRARY_PERMISSION' })).toMatch(
      'photo access',
    );
    expect(pickerErrorMessage({ code: 'E_SOMETHING' })).toBe(
      'Could not open the photo picker. Please try again.',
    );
  });

  test('picks from the gallery or camera with a square crop', async () => {
    ImageCropPicker.openPicker.mockResolvedValueOnce(image);
    await expect(pickSquarePhoto('gallery')).resolves.toMatchObject({
      uri: image.path,
    });
    expect(ImageCropPicker.openPicker).toHaveBeenLastCalledWith(
      expect.objectContaining({ cropping: true, width: 1080, height: 1080 }),
    );

    ImageCropPicker.openCamera.mockResolvedValueOnce(image);
    await pickSquarePhoto('camera');
    expect(ImageCropPicker.openCamera).toHaveBeenLastCalledWith(
      expect.objectContaining({ cropping: true, useFrontCamera: true }),
    );

    // The mock cancels by default.
    await expect(pickSquarePhoto('gallery')).resolves.toBeNull();
  });
});

describe('my photos helpers', () => {
  test('photo status', () => {
    expect(photoStatus('', 'Yes')).toBeNull();
    expect(photoStatus('a.jpg', 'Yes')).toBe('approved');
    expect(photoStatus('a.jpg', ' yes ')).toBe('approved');
    expect(photoStatus('a.jpg', 'No')).toBe('pending');
    expect(photoStatus('a.jpg', '')).toBe('pending');
  });

  test('gallery count and limit', () => {
    expect(galleryCount([1, 2], 5)).toBe('2 of 5');
    expect(canAddGalleryPhoto([1, 2, 3, 4], 5)).toBe(true);
    expect(canAddGalleryPhoto([1, 2, 3, 4, 5], 5)).toBe(false);
  });
});

describe('photos API', () => {
  const photo = { uri: 'file:///a.jpg', type: 'image/jpeg', fileName: 'a.jpg' };

  test('uploads the main photo as multipart', async () => {
    const post = jest.spyOn(api, 'post').mockResolvedValue({
      data: {
        message: 'Profile photo uploaded.',
        data: { photo: 'member-1.jpg', photo_approved: 'No' },
      },
    });
    await expect(uploadMainPhoto(photo)).resolves.toEqual({
      message: 'Profile photo uploaded.',
      photo: 'member-1.jpg',
      photo_approved: 'No',
    });
    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe('profile/photos/main');
    expect(body).toBeInstanceOf(FormData);
    expect(config.headers['Content-Type']).toBe('multipart/form-data');
  });

  test('lists, uploads and deletes gallery photos', async () => {
    jest.spyOn(api, 'get').mockResolvedValue({
      data: { data: { photos: [{ id: 1 }], max_photos: 5 } },
    });
    await expect(getGalleryPhotos()).resolves.toEqual({
      photos: [{ id: 1 }],
      maxPhotos: 5,
    });

    const post = jest.spyOn(api, 'post').mockResolvedValue({
      data: { message: 'Uploaded.', data: { photo: { id: 2 } } },
    });
    await expect(uploadGalleryPhoto(photo)).resolves.toEqual({
      message: 'Uploaded.',
      photo: { id: 2 },
    });
    expect(post.mock.calls[0][0]).toBe('profile/photos/gallery');

    const del = jest
      .spyOn(api, 'delete')
      .mockResolvedValue({ data: { message: 'Photo removed successfully.' } });
    await expect(deleteGalleryPhoto(2)).resolves.toBe(
      'Photo removed successfully.',
    );
    expect(del).toHaveBeenCalledWith('profile/photos/gallery/2');
  });

  test('a missing gallery list is empty', async () => {
    jest.spyOn(api, 'get').mockResolvedValue({ data: {} });
    await expect(getGalleryPhotos()).resolves.toEqual({
      photos: [],
      maxPhotos: 5,
    });
  });
});
