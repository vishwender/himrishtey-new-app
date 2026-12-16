// My Photos: pure helpers (unit-tested).

// A photo's approval state for its label: 'approved', 'pending' or null
// when there is no photo. Only 'Yes' is approved (the API sends 'Yes' or
// 'No'); new photos stay pending until an admin approves them.
export function photoStatus(photo, approved) {
  if (!photo) {
    return null;
  }
  return String(approved ?? '')
    .trim()
    .toLowerCase() === 'yes'
    ? 'approved'
    : 'pending';
}

export const STATUS_LABELS = {
  approved: 'Approved',
  pending: 'Awaiting approval',
};

// "2 of 5": the gallery count line.
export function galleryCount(photos, maxPhotos) {
  return `${photos.length} of ${maxPhotos}`;
}

// Whether another gallery photo may be added.
export function canAddGalleryPhoto(photos, maxPhotos) {
  return photos.length < maxPhotos;
}
