import { LimitStatus } from '@attendly/shared';
import { useEffect, useState } from 'react';
import { LIMIT_BADGE, LIMIT_TEXT, STATUS_BADGE, STATUS_TEXT, formatDate } from './labels.js';
import { getMyOverview } from './reports-api.js';
import './MyAttendancePage.css';

// Warning near or over the absence limit (FR-12).
function warningFor(course) {
  const left = course.maxAbsences - course.unexcusedAbsences;
  if (course.limitStatus === LimitStatus.OVER_LIMIT) {
    return { className: 'alert alert-error', text: 'Keni kaluar limitin e mungesave.' };
  }
  if (course.limitStatus === LimitStatus.WARNING) {
    const text = left > 0 ? `Kujdes: ju ka mbetur edhe ${left} mungesë.` : 'Keni arritur limitin e mungesave.';
    return { className: 'alert alert-warn', text };
  }
  return null;
}

/** Student's attendance history per course (FR-12, FR-13). */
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

      {courses === null && !error && <p className="muted">Duke ngarkuar…</p>}
      {error && <p className="alert alert-error">{error}</p>}
      {courses?.length === 0 && <p className="muted">Ende nuk keni seanca të mbyllura.</p>}

      {courses?.map((course) => {
        const warning = warningFor(course);
        return (
          <article key={course.courseId} className="card ma-course">
            <div className="ma-course-head">
              <h3>{course.courseName}</h3>
              <span className={LIMIT_BADGE[course.limitStatus]}>{LIMIT_TEXT[course.limitStatus]}</span>
            </div>
            <p>
              Mungesa të palejuara: <strong>{course.unexcusedAbsences}</strong> nga {course.maxAbsences}
            </p>
            {warning && <p className={warning.className}>{warning.text}</p>}

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Statusi</th>
                  </tr>
                </thead>
                <tbody>
                  {course.records.map((r) => (
                    <tr key={r.id}>
                      <td>{formatDate(r.date)}</td>
                      <td>
                        <span className={STATUS_BADGE[r.status]}>{STATUS_TEXT[r.status]}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        );
      })}
    </section>
  );
}
