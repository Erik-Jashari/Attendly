// Temporary dev login until the shared authentication exists (see backend common/auth).
function devHeaders() {
  const id = import.meta.env.DEV ? import.meta.env.VITE_DEV_STUDENT_ID : undefined;
  return id ? { 'x-dev-user-id': id, 'x-dev-role': 'STUDENT' } : {};
}

/** @returns {Promise<{status: 'PRESENT' | 'LATE'}>} rejects with a message in Albanian */
export async function sendScan(token) {
  let response;
  try {
    response = await fetch('/api/attendance/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...devHeaders() },
      body: JSON.stringify({ token }),
    });
  } catch {
    throw new Error('Nuk ka lidhje me serverin.');
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error ?? 'Skanimi dështoi.');
  return body;
}
