import { AttendanceStatus, LimitStatus } from '@attendly/shared';
import { useEffect, useState } from 'react';
import { LIMIT_BADGE, LIMIT_TEXT, STATUS_BADGE, STATUS_TEXT, formatDate } from './labels.js';
import { getMyOverview } from './reports-api.js';
import './MyAttendancePage.css';

const COURSE_CLASS = {
  [LimitStatus.OK]: 'ma-course',
  [LimitStatus.WARNING]: 'ma-course ma-course-warn',
  [LimitStatus.OVER_LIMIT]: 'ma-course ma-course-danger',
};

const COUNTS = [
  { status: AttendanceStatus.PRESENT, label: 'Prezent' },
  { status: AttendanceStatus.LATE, label: 'Vonë' },
  { status: AttendanceStatus.ABSENT, label: 'Mungesa' },
  { status: AttendanceStatus.EXCUSED, label: 'Arsyetuar' },
];

const formatTime = (iso) =>
  new Date(iso).toLocaleTimeString('sq-AL', { hour: '2-digit', minute: '2-digit', hour12: false });

/** The warning a student sees for one course (FR-12), or null when everything is fine. */
function warningFor(course) {
  const left = course.maxAbsences - course.unexcusedAbsences;
  if (course.limitStatus === LimitStatus.OVER_LIMIT) {
    return {
      className: 'alert alert-error',
      text: `Keni kaluar limitin e mungesave (${course.unexcusedAbsences} nga ${course.maxAbsences} të lejuara).`,
    };
  }
  if (course.limitStatus === LimitStatus.WARNING) {
    return {
      className: 'alert alert-warn',
      text:
        left === 0
          ? 'Keni arritur limitin. Një mungesë tjetër e kalon limitin.'
          : `Kujdes: ju ka mbetur edhe ${left} mungesë e lejuar.`,
    };
  }
  return null;
}

/** One course: absences against the limit, counts per status, warning and the history. */
function CourseCard({ course }) {
  const warning = warningFor(course);
  const used = Math.min(100, (course.unexcusedAbsences / course.maxAbsences) * 100);
  const count = (status) => course.records.filter((r) => r.status === status).length;

  return (
    <article className={`card ${COURSE_CLASS[course.limitStatus]}`}>
      <div className="ma-course-head">
        <h3>{course.courseName}</h3>
        <span className={LIMIT_BADGE[course.limitStatus]}>{LIMIT_TEXT[course.limitStatus]}</span>
      </div>

      <div className="ma-meter-text">
        <span>Mungesa të palejuara</span>
        <span>
          <strong>{course.unexcusedAbsences}</strong> / {course.maxAbsences}
        </span>
      </div>
      <div
        className="ma-meter"
        role="meter"
        aria-label="Mungesa të palejuara"
        aria-valuemin={0}
        aria-valuemax={course.maxAbsences}
        aria-valuenow={course.unexcusedAbsences}
      >
        <div className="ma-meter-fill" style={{ width: `${used}%` }} />
      </div>

      {warning && (
        <p role="alert" className={warning.className}>
          {warning.text}
        </p>
      )}

      <div className="ma-counts">
        {COUNTS.map(({ status, label }) => (
          <div key={status} className="ma-count">
            <span className="ma-count-value">{count(status)}</span>
            <span className="ma-count-label">{label}</span>
          </div>
        ))}
      </div>

      <details className="ma-history">
        <summary>Historiku ({course.records.length} seanca)</summary>
        <ul className="ma-records">
          {course.records.map((r) => (
            <li key={r.id}>
              <span>
                {formatDate(r.date)}
                <small>
                  Ora {formatTime(r.startTime)}
                  {r.scannedAt && ` · skanuar ${formatTime(r.scannedAt)}`}
                </small>
              </span>
              <span className={STATUS_BADGE[r.status]}>{STATUS_TEXT[r.status]}</span>
            </li>
          ))}
        </ul>
      </details>
    </article>
  );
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
      <header className="ma-header">
        <h2>Prezenca ime</h2>
        <span className="muted">Vetëm seancat e mbyllura.</span>
      </header>

      {courses === null && !error && <p className="muted ma-empty">Duke ngarkuar…</p>}
      {error && (
        <p role="alert" className="alert alert-error">
          {error}
        </p>
      )}
      {courses?.length === 0 && <p className="card muted ma-empty">Ende nuk keni seanca të mbyllura.</p>}

      {courses?.length > 0 && (
        <div className="ma-list">
          {courses.map((course) => (
            <CourseCard key={course.courseId} course={course} />
          ))}
        </div>
      )}
    </section>
  );
}
