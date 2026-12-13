import { LimitStatus } from '@attendly/shared';
import { useEffect, useState } from 'react';
import { LIMIT_COLOR, STATUS_TEXT, formatDate } from './labels.js';
import { getMyOverview } from './reports-api.js';

const cell = { padding: '4px 10px', borderBottom: '1px solid var(--border)' };

/** The warning a student sees for one course (FR-12), or null when everything is fine. */
function warningText(course) {
  const left = course.maxAbsences - course.unexcusedAbsences;
  if (course.limitStatus === LimitStatus.OVER_LIMIT) {
    return `Keni kaluar limitin e mungesave (${course.unexcusedAbsences} nga ${course.maxAbsences} të lejuara).`;
  }
  if (course.limitStatus === LimitStatus.WARNING) {
    return left === 0
      ? 'Keni arritur limitin e mungesave. Një mungesë tjetër e kalon limitin.'
      : `Kujdes: ju ka mbetur edhe ${left} mungesë e lejuar.`;
  }
  return null;
}

/** The student's page (FR-12, FR-13): history per course and a warning near the absence limit. */
export default function MyAttendancePage() {
  const [courses, setCourses] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    getMyOverview()
      .then((list) => !cancelled && setCourses(list))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section>
      <h2>Prezenca ime</h2>

      {courses === null && !error && <p>Duke ngarkuar…</p>}
      {error && (
        <p role="alert" style={{ color: 'crimson' }}>
          {error}
        </p>
      )}
      {courses?.length === 0 && <p>Ende nuk keni seanca të mbyllura.</p>}

      {courses?.map((course) => {
        const warning = warningText(course);
        return (
          <article key={course.courseId} style={{ margin: '24px auto', maxWidth: 560 }}>
            <h3 style={{ marginBottom: 4 }}>{course.courseName}</h3>
            <p style={{ margin: 0 }}>
              Mungesa të palejuara: <strong>{course.unexcusedAbsences}</strong> nga {course.maxAbsences} të
              lejuara
            </p>
            {warning && (
              <p role="alert" style={{ color: LIMIT_COLOR[course.limitStatus], fontWeight: 600 }}>
                {warning}
              </p>
            )}
            <table style={{ margin: '8px auto', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={cell}>Data</th>
                  <th style={cell}>Statusi</th>
                </tr>
              </thead>
              <tbody>
                {course.records.map((r) => (
                  <tr key={r.id}>
                    <td style={cell}>{formatDate(r.date)}</td>
                    <td style={cell}>{STATUS_TEXT[r.status]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </article>
        );
      })}
    </section>
  );
}
