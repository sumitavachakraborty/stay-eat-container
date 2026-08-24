// API client for the traveller app.
//
// There is no bundled data of any kind: every list, label and option comes
// from the database via the API. A failed request surfaces as an ApiError so
// the UI can say what went wrong instead of showing invented content.

const BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001/api/v1';
const TOKEN_KEY = 'se_token';
const USER_KEY = 'se_user';

// ── Token storage ────────────────────────────────────────────────────────────

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || null;
  } catch {
    return null;
  }
}

export function setSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

// ── Errors ───────────────────────────────────────────────────────────────────

/**
 * Carries the API's structured error payload:
 *   message  — headline to show in a banner
 *   fields   — { email: "…", password: "…" } for inline field errors
 *   status   — HTTP status
 *   code     — machine-readable hint, e.g. "user_not_found"
 */
export class ApiError extends Error {
  constructor(message, { fields = {}, status = 0, code = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.fields = fields;
    this.status = status;
    this.code = code;
  }
}

function authHeaders(extra = {}) {
  const token = getToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}

async function apiFetch(path, options = {}) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      ...options,
      headers: { ...authHeaders(), ...(options.headers || {}) },
    });
  } catch {
    throw new ApiError("We can't reach stay and eat right now. Check your connection and try again.", {
      code: 'network',
    });
  }

  if (res.status === 204) return null;

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    // A stale token should not trap the user on a broken page.
    if (res.status === 401 && getToken() && path !== '/auth/login') clearSession();

    throw new ApiError(data?.error || `Something went wrong (HTTP ${res.status}).`, {
      fields: data?.fields || {},
      status: res.status,
      code: data?.code || null,
    });
  }

  return data;
}

function qs(params = {}) {
  const clean = Object.entries(params).filter(
    ([, v]) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0),
  );
  if (clean.length === 0) return '';
  return `?${new URLSearchParams(clean.map(([k, v]) => [k, Array.isArray(v) ? v.join(',') : v])).toString()}`;
}

// ── Configuration ────────────────────────────────────────────────────────────

/** Everything the UI used to hard-code. Fetched once at boot. */
export async function getConfig() {
  const data = await apiFetch('/config');
  return data.config || {};
}

// ── Catalog ──────────────────────────────────────────────────────────────────

export async function getProperties(params = {}) {
  const data = await apiFetch(`/properties${qs(params)}`);
  const list = Array.isArray(data) ? data : data.properties;
  return { properties: list ?? [], meta: data.meta ?? {} };
}

export async function getProperty(id) {
  const data = await apiFetch(`/properties/${id}`);
  return data.property ?? data;
}

export async function getPropertyAvailability(id, { check_in, check_out } = {}) {
  return apiFetch(`/properties/${id}/availability${qs({ check_in, check_out })}`);
}


export async function getExperiences() {
  const data = await apiFetch('/experiences');
  return (Array.isArray(data) ? data : data.experiences) ?? [];
}

export async function getAmenities() {
  const data = await apiFetch('/amenities');
  return (data.data || []).map((a) => ({ id: a.id, ...a.attributes }));
}

/**
 * Destination type-ahead. Returns two groups:
 *   stays  — destinations we have listings in (search by name)
 *   places — anywhere on earth from the gazetteer, each with coordinates
 */
export async function suggestDestinations(q) {
  try {
    const data = await apiFetch(`/search/suggest${qs({ q })}`);
    return { stays: data.stays || [], places: data.places || [] };
  } catch {
    // Type-ahead failing should not block typing — just show nothing.
    return { stays: [], places: [] };
  }
}

/** Turns a browser geolocation fix into a place name + nearby stay count. */
export async function reverseGeocode({ lat, lon, radius_km }) {
  return apiFetch(`/search/reverse${qs({ lat, lon, radius_km })}`);
}

/** Promise wrapper around navigator.geolocation with friendly error text. */
export function getCurrentPosition({ timeout = 10000 } = {}) {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("This browser can't share your location."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude, accuracy: pos.coords.accuracy }),
      (err) => {
        const messages = {
          1: 'Location access was blocked. Allow it in your browser settings, or type a destination instead.',
          2: "We couldn't get a location fix. Try again, or type a destination instead.",
          3: 'Finding your location took too long. Try again, or type a destination instead.',
        };
        reject(new Error(messages[err.code] || 'We couldn\'t get your location.'));
      },
      { enableHighAccuracy: false, timeout, maximumAge: 5 * 60 * 1000 },
    );
  });
}

// ── Auth (never falls back) ──────────────────────────────────────────────────

export async function login(email, password) {
  const data = await apiFetch('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  setSession(data.token, data.user);
  return data;
}

export async function signup({ name, email, password, role = 'traveller' }) {
  const data = await apiFetch('/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ name, email, password, role }),
  });
  setSession(data.token, data.user);
  return data;
}

export async function fetchMe() {
  const data = await apiFetch('/auth/me');
  return data.user;
}

export async function updateMe(attrs) {
  const data = await apiFetch('/auth/me', { method: 'PATCH', body: JSON.stringify(attrs) });
  return data.user;
}

// ── Image uploads ────────────────────────────────────────────────────────────

/**
 * Upload an image to R2 and return its public URL.
 *
 * Two steps on purpose: the API hands back a short-lived presigned PUT, then
 * the browser sends the bytes straight to R2. Image data never passes through
 * the Rails process, so a slow phone upload cannot occupy a web worker.
 *
 * The storage key is chosen server-side from the signed-in user, so `filename`
 * only decides the extension.
 */
export async function uploadImage(file, purpose = 'avatar') {
  if (!file) throw new ApiError('Choose an image first.');
  if (!/^image\/(jpeg|jpg|png|webp|avif)$/i.test(file.type)) {
    throw new ApiError('Images need to be JPEG, PNG, WebP or AVIF.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new ApiError('That image is over 10 MB. Try a smaller one.');
  }

  const { upload_url: uploadUrl, public_url: publicUrl } = await apiFetch('/uploads/presign', {
    method: 'POST',
    body: JSON.stringify({ filename: file.name, content_type: file.type, purpose }),
  });

  let put;
  try {
    put = await fetch(uploadUrl, {
      method: 'PUT',
      // No auth header: the signature is in the URL, and sending one would
      // break the presigned request.
      headers: { 'Content-Type': file.type },
      body: file,
    });
  } catch {
    throw new ApiError("The upload didn't reach storage. Check your connection and try again.", { code: 'network' });
  }

  if (!put.ok) {
    throw new ApiError(`Storage rejected the upload (${put.status}).`);
  }

  return publicUrl;
}

// ── Bookings ─────────────────────────────────────────────────────────────────

export async function getBookings() {
  return apiFetch('/bookings');
}

export async function createBooking(payload) {
  const data = await apiFetch('/bookings', { method: 'POST', body: JSON.stringify(payload) });
  return data.booking;
}

export async function cancelBooking(id) {
  const data = await apiFetch(`/bookings/${id}/cancel`, { method: 'PATCH' });
  return data.booking;
}

// ── Reviews ──────────────────────────────────────────────────────────────────

export async function getReviews(propertyId, params = {}) {
  const data = await apiFetch(`/properties/${propertyId}/reviews${qs(params)}`);
  return { reviews: data.reviews || [], summary: data.summary || {}, meta: data.meta || {} };
}

/** Only succeeds for a guest who has finished a stay at this property. */
export async function createReview(propertyId, review) {
  const data = await apiFetch(`/properties/${propertyId}/reviews`, {
    method: 'POST',
    body: JSON.stringify({ review }),
  });
  return data;
}

// ── Messages ─────────────────────────────────────────────────────────────────

export async function sendMessage({ property_id, recipient_id, subject, body }) {
  const data = await apiFetch('/messages', {
    method: 'POST',
    body: JSON.stringify({ property_id, recipient_id, subject, body }),
  });
  return data.message;
}

