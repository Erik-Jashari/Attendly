import { apiFetch } from '../../common/auth.js';

/**
 * The records of one of the professor's sessions, in scan order.
 * @returns {Promise<Array<{id: string, status: string, scannedAt: string, student: {firstName: string, lastName: string}}>>}
 */
export async function getSessionRecords(sessionId) {
  let response;
  try {
    response = await apiFetch(`/api/attendance/sessions/${encodeURIComponent(sessionId)}`);
  } catch {
    throw new Error('Nuk ka lidhje me serverin.');
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error ?? 'Kërkesa dështoi.');
  return body;
}

/** @returns {Promise<{status: 'PRESENT' | 'LATE'}>} rejects with a message in Albanian */
export async function sendScan(token) {
  let response;
  try {
    response = await apiFetch('/api/attendance/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    });
  } catch {
    throw new Error('Nuk ka lidhje me serverin.');
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error ?? 'Skanimi dështoi.');
  return body;
}
