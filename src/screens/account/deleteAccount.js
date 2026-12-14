// Delete Account helpers. Pure, unit-tested.
//
// The API takes a deletion *request* (POST profile/delete-request, optional
// reason up to 5,000 characters) that staff approve or reject in the admin
// panel; nothing is deleted straight away. Statuses: 0 pending, 1 approved,
// 2 rejected.
import { brand } from '../../theme';
import { formatDate } from '../wallet/walletFeed';

export const MAX_REASON_LENGTH = 5000;
export const OTHER_REASON = 'Other';

// The old app's reasons, with this brand's name.
export const DELETE_REASONS = [
  'Found a partner',
  'Not satisfied with the service',
  'Privacy concerns',
  `Not using ${brand.name} anymore`,
  OTHER_REASON,
];

const STATUS_LABELS = { 0: 'Pending', 1: 'Approved', 2: 'Rejected' };

export function requestStatus(status) {
  return STATUS_LABELS[Number(status)] || 'Unknown';
}

// The member's pending request (status 0), or null.
export function pendingRequest(requests) {
  return (
    (Array.isArray(requests) ? requests : []).find(
      item => Number(item?.status) === 0,
    ) || null
  );
}

// The reason sent to the API: the picked reason, or for Other the typed
// details (as the old app sent), falling back to 'Other'.
export function deletionReason(reason, details) {
  if (reason !== OTHER_REASON) {
    return reason;
  }
  const text = String(details ?? '').trim();
  return text || OTHER_REASON;
}

// The screen's own checks, as {field: message}; empty when it may be sent.
export function validateDeletion({ reason, details, confirmed }) {
  const errors = {};
  if (!reason) {
    errors.reason = 'Please select your reason for leaving.';
  } else if (deletionReason(reason, details).length > MAX_REASON_LENGTH) {
    errors.details = `Please keep this under ${MAX_REASON_LENGTH.toLocaleString(
      'en-IN',
    )} characters.`;
  }
  if (!confirmed) {
    errors.confirmed = 'Please confirm that you want to request deletion.';
  }
  return errors;
}

// One request as shown on the screen.
export function requestView(request) {
  const reason =
    typeof request?.reason === 'string' ? request.reason.trim() : '';
  return {
    id: request?.id,
    status: requestStatus(request?.status),
    date: formatDate(request?.date),
    reason,
  };
}
