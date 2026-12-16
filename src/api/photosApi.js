import api from './client';

// The signed-in member's photos. New photos (main or gallery) wait for an
// admin's approval: photo_approved is 'No' until then, and other members do
// not see them. Gallery photos: at most max_photos (5); a sixth upload is a
// 422 with code GALLERY_LIMIT_REACHED.

function photoBody(photo) {
  const body = new FormData();
  body.append('photo', {
    uri: photo.uri,
    type: photo.type || 'image/jpeg',
    name: photo.fileName || `photo-${Date.now()}.jpg`,
  });
  return body;
}

const multipart = { headers: { 'Content-Type': 'multipart/form-data' } };

// POST profile/photos/main → {message, photo, photo_approved, ...}
export async function uploadMainPhoto(photo) {
  const response = await api.post(
    'profile/photos/main',
    photoBody(photo),
    multipart,
  );
  return { message: response.data.message, ...response.data.data };
}

// GET profile/photos/gallery → {photos: [{id, photo, url, photo_approved}], maxPhotos}
export async function getGalleryPhotos() {
  const response = await api.get('profile/photos/gallery');
  const data = response.data.data || {};
  return {
    photos: Array.isArray(data.photos) ? data.photos : [],
    maxPhotos: Number(data.max_photos) || 5,
  };
}

// POST profile/photos/gallery → {message, photo}
export async function uploadGalleryPhoto(photo) {
  const response = await api.post(
    'profile/photos/gallery',
    photoBody(photo),
    multipart,
  );
  return { message: response.data.message, photo: response.data.data?.photo };
}

// DELETE profile/photos/gallery/{id} → the API's message
export async function deleteGalleryPhoto(id) {
  const response = await api.delete(
    `profile/photos/gallery/${encodeURIComponent(id)}`,
  );
  return response.data.message;
}

// PUT profile/photos/blur {blurred} → {message, photoBlurred}. While on,
// other members see the member's photos blurred (photo_blurred).
export async function setPhotoBlur(blurred) {
  const response = await api.put('profile/photos/blur', {
    blurred: Boolean(blurred),
  });
  return {
    message: response.data.message,
    photoBlurred: response.data.data?.photo_blurred === true,
  };
}
