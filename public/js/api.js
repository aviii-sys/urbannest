/**
 * Thin wrapper around fetch() for the UrbanNest REST API.
 * The JWT lives in an httpOnly cookie, so it is sent automatically
 * (same-origin) and is never readable from JavaScript.
 */
export class ApiError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

async function request(method, path, { body, form } = {}) {
  const opts = { method, credentials: 'same-origin', headers: { Accept: 'application/json' } };
  if (form) {
    opts.body = form; // FormData: browser sets the multipart boundary
  } else if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(path, opts);
  } catch {
    throw new ApiError(0, 'Unable to reach the server. Check your connection and try again.');
  }

  let json = null;
  try { json = await res.json(); } catch { /* empty or non-JSON body */ }

  if (!res.ok || !json || json.success === false) {
    throw new ApiError(res.status, (json && json.message) || `Request failed (${res.status}).`, json && json.errors);
  }
  return json;
}

/** Build a query string, skipping empty values. */
export function toQuery(params = {}) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') sp.set(k, v);
  });
  const s = sp.toString();
  return s ? `?${s}` : '';
}

export const api = {
  get: (path, params) => request('GET', path + toQuery(params)),
  post: (path, body) => request('POST', path, { body }),
  patch: (path, body) => request('PATCH', path, { body }),
  del: (path) => request('DELETE', path),
  postForm: (path, form) => request('POST', path, { form }),
  patchForm: (path, form) => request('PATCH', path, { form })
};
