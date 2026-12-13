// Calls to the reports API (/api/reports). Errors are thrown with the server's message (Albanian).
import { apiFetch } from '../../common/auth.js';

async function send(path) {
  try {
    return await apiFetch(`/api/reports${path}`);
  } catch {
    throw new Error('Nuk ka lidhje me serverin.');
  }
}

async function getJson(path) {
  const response = await send(path);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error ?? 'Kërkesa dështoi.');
  return body;
}

const period = (from, to) => `from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;

/** @returns {Promise<Array<{id: string, code: string, name: string}>>} the professor's courses */
export function getMyCourses() {
  return getJson('/courses');
}

/**
 * The attendance report of a course (FR-10).
 * @param {string} courseId
 * @param {string} from YYYY-MM-DD
 * @param {string} to YYYY-MM-DD
 */
export function getCourseReport(courseId, from, to) {
  return getJson(`/courses/${encodeURIComponent(courseId)}?${period(from, to)}`);
}

/**
 * Downloads the report as a CSV or PDF file (FR-11). The file name comes from the server.
 * @param {'csv' | 'pdf'} format
 */
export async function downloadReport(courseId, from, to, format) {
  const response = await send(
    `/courses/${encodeURIComponent(courseId)}/export?${period(from, to)}&format=${format}`,
  );
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error ?? 'Eksporti dështoi.');
  }
  const disposition = response.headers.get('content-disposition') ?? '';
  const fileName = /filename="?([^";]+)"?/.exec(disposition)?.[1] ?? `raporti.${format}`;

  // Save the file through a temporary link, then free the memory.
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

/** The logged-in student's history and limit status per course (FR-12, FR-13). */
export function getMyOverview() {
  return getJson('/me');
}
