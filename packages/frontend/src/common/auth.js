// The logged-in user and token are kept in localStorage, so a page reload stays logged in.
const KEY = 'attendly-auth';

/** @returns {{token: string, user: {firstName: string, lastName: string, role: string}} | null} */
export function getAuth() {
  return JSON.parse(localStorage.getItem(KEY));
}

export function logout() {
  localStorage.removeItem(KEY);
  window.location.reload();
}

export async function login(email, password) {
  let response;
  try {
    response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
  } catch {
    throw new Error('Nuk ka lidhje me serverin.');
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error ?? 'Kyçja dështoi.');
  localStorage.setItem(KEY, JSON.stringify(body));
  return body;
}

/** fetch() with the login token. An expired token (401) logs the user out. */
export async function apiFetch(url, { headers, ...options } = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { ...headers, Authorization: `Bearer ${getAuth()?.token}` },
  });
  if (response.status === 401) logout();
  return response;
}
