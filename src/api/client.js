import axios from 'axios';

import { API_CONFIG } from '../config/env';

const api = axios.create({
  baseURL: API_CONFIG.baseURL,
  timeout: API_CONFIG.timeout,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    // Required on every request: selects the brand's member database.
    'X-App-Code': API_CONFIG.appCode,
  },
});

let authToken = null;
let unauthorizedHandler = null;

// The session layer owns the token; the client only attaches it.
export function setAuthToken(token) {
  authToken = token || null;
}

export function hasToken() {
  return authToken !== null;
}

// Called once per 401 response so the session layer can sign out.
export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

api.interceptors.request.use(config => {
  if (authToken && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${authToken}`;
  }
  return config;
});

api.interceptors.response.use(
  response => response,
  error => {
    if (error.response?.status === 401 && authToken && unauthorizedHandler) {
      unauthorizedHandler();
    }
    return Promise.reject(normalizeError(error));
  },
);

// Converts axios errors into one shape for screens:
// {message, status, code, fieldErrors, original}
// code is the API's machine-readable code, e.g. ADULT_ACCESS_REQUIRED.
export function normalizeError(error) {
  if (error?.isNormalized) {
    return error;
  }

  const status = error?.response?.status ?? null;
  const data = error?.response?.data;
  let message = 'Something went wrong. Please try again.';

  if (!error?.response) {
    message =
      error?.code === 'ECONNABORTED'
        ? 'The request timed out. Please try again.'
        : 'Unable to reach the server. Check your connection.';
  } else if (typeof data?.message === 'string' && data.message) {
    message = data.message;
  }

  let fieldErrors =
    data?.errors && typeof data.errors === 'object' ? data.errors : {};
  // Some errors name their one field in `field` instead of `errors`, e.g. an
  // email that is already registered.
  if (typeof data?.field === 'string' && data.field && !data.errors) {
    fieldErrors = { [data.field]: [message] };
  }

  return {
    isNormalized: true,
    message,
    status,
    code: typeof data?.code === 'string' ? data.code : null,
    fieldErrors,
    original: error,
  };
}

export default api;
