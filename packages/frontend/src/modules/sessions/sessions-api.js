// Calls to the sessions API (/api/sessions). Errors are thrown with the server's message (Albanian).

// Temporary dev login until the shared authentication exists (see backend common/auth).
function devHeaders() {
  const id = import.meta.env.DEV ? import.meta.env.VITE_DEV_PROFESSOR_ID : undefined;
  return id ? { 'x-dev-user-id': id, 'x-dev-role': 'PROFESSOR' } : {};
}

async function request(method, path) {
  let response;
  try {
    response = await fetch(`/api/sessions${path}`, { method, headers: devHeaders() });
  } catch {
    throw new Error('Nuk ka lidhje me serverin.');
  }
  if (response.status === 204) return null;
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(body.error ?? 'Kërkesa dështoi.');
    error.status = response.status; // e.g. 409 = the session is no longer open
    throw error;
  }
  return body;
}

/**
 * @param {string} date YYYY-MM-DD
 * @returns {Promise<Array<{id: string, startTime: string, endTime: string, room: string, status: string}>>}
 */
export function getMySessions(date) {
  return request('GET', `/mine?date=${encodeURIComponent(date)}`);
}

export function openSession(sessionId) {
  return request('POST', `/${encodeURIComponent(sessionId)}/open`);
}

export function closeSession(sessionId) {
  return request('POST', `/${encodeURIComponent(sessionId)}/close`);
}

/**
 * The current QR token of an OPEN session (the server rotates it every 30 s).
 * @returns {Promise<{value: string, expiresAt: string}>}
 */
export function getCurrentQr(sessionId) {
  return request('GET', `/${encodeURIComponent(sessionId)}/qr`);
}
