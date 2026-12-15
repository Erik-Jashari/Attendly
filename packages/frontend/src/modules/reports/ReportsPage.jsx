import { useEffect, useState } from 'react';
import { LIMIT_BADGE, LIMIT_TEXT, formatDate, formatRate, toInputDate } from './labels.js';
import { downloadReport, getCourseReport, getMyCourses } from './reports-api.js';
import './ReportsPage.css';

// Default period: the last 90 days.
function defaultPeriod() {
  const to = new Date();
  const from = new Date(to);
  from.setDate(from.getDate() - 90);
  return { from: toInputDate(from), to: toInputDate(to) };
}

/** Professor's report page (FR-10, FR-11). */
export default function ReportsPage() {
  const [courses, setCourses] = useState(null);
  const [courseId, setCourseId] = useState('');
  const [period, setPeriod] = useState(defaultPeriod);
  const [report, setReport] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  // Load the courses and show the report of the first one.
  useEffect(() => {
    let cancelled = false;
    getMyCourses()
      .then(async (list) => {
        if (cancelled) return;
        setCourses(list);
        if (list.length === 0) return;
        setCourseId(list[0].id);
        const { from, to } = defaultPeriod();
        const first = await getCourseReport(list[0].id, from, to);
        if (!cancelled) setReport(first);
      })
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, []);

  async function run(action) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  function handleShow(event) {
    event.preventDefault();
    run(async () => setReport(await getCourseReport(courseId, period.from, period.to)));
  }

  const disabled = busy || !courseId || !period.from || !period.to;

  return (
    <section>
      <h2>Raportet e prezencës</h2>

      {courses === null && !error && <p className="muted">Duke ngarkuar…</p>}
      {courses?.length === 0 && <p className="muted">Nuk jepni asnjë lëndë.</p>}

      {courses?.length > 0 && (
        <form className="card rp-filters" onSubmit={handleShow}>
          <label className="rp-field">
            Lënda
            <select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} – {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="rp-field">
            Nga
            <input type="date" value={period.from} onChange={(e) => setPeriod({ ...period, from: e.target.value })} />
          </label>
          <label className="rp-field">
            Deri
            <input type="date" value={period.to} onChange={(e) => setPeriod({ ...period, to: e.target.value })} />
          </label>
          <button type="submit" disabled={disabled}>
            Shfaq
          </button>
          <button
            type="button"
            className="btn-secondary"
            disabled={disabled}
            onClick={() => run(() => downloadReport(courseId, period.from, period.to, 'csv'))}
          >
            CSV
          </button>
          <button
            type="button"
            className="btn-secondary"
            disabled={disabled}
            onClick={() => run(() => downloadReport(courseId, period.from, period.to, 'pdf'))}
          >
            PDF
          </button>
        </form>
      )}

      {error && <p className="alert alert-error">{error}</p>}

      {report && (
        <>
          <p className="rp-summary">
            <strong>
              {report.courseCode} – {report.courseName}
            </strong>{' '}
            <span className="muted">
              ({formatDate(report.periodFrom)} – {formatDate(report.periodTo)})
            </span>
            <br />
            Prezenca: <strong>{formatRate(report.attendanceRate)}</strong> · Studentë:{' '}
            <strong>{report.students.length}</strong> · Mbi limitin: <strong>{report.studentsOverLimit}</strong>
          </p>

          {report.students.length === 0 ? (
            <p className="muted">Nuk ka studentë të regjistruar.</p>
          ) : (
            <div className="table-wrap">
              <table className="rp-table">
                <thead>
                  <tr>
                    <th>Nr.</th>
                    <th>Studenti</th>
                    <th className="rp-num">Prezent</th>
                    <th className="rp-num">Vonë</th>
                    <th className="rp-num">Mungesa</th>
                    <th className="rp-num">Arsyetuar</th>
                    <th className="rp-num">%</th>
                    <th>Gjendja</th>
                  </tr>
                </thead>
                <tbody>
                  {report.students.map((s) => (
                    <tr key={s.studentId}>
                      <td>{s.studentNumber || '–'}</td>
                      <td>{s.fullName}</td>
                      <td className="rp-num">{s.present}</td>
                      <td className="rp-num">{s.late}</td>
                      <td className="rp-num">{s.absent}</td>
                      <td className="rp-num">{s.excused}</td>
                      <td className="rp-num">{formatRate(s.attendanceRate)}</td>
                      <td>
                        <span className={LIMIT_BADGE[s.limitStatus]}>{LIMIT_TEXT[s.limitStatus]}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
