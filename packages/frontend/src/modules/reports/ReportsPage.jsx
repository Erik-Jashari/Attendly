import { useEffect, useState } from 'react';
import { LIMIT_COLOR, LIMIT_TEXT, formatDate, formatRate, toInputDate } from './labels.js';
import { downloadReport, getCourseReport, getMyCourses } from './reports-api.js';

const cell = { padding: '4px 10px', borderBottom: '1px solid var(--border)' };

/** Default period: the last 90 days up to today. */
function defaultPeriod() {
  const to = new Date();
  const from = new Date(to);
  from.setDate(from.getDate() - 90);
  return { from: toInputDate(from), to: toInputDate(to) };
}

/**
 * The professor's report page (FR-10, FR-11): choose a course and a period, see the table of
 * students with their attendance and limit status, and download the report as CSV or PDF.
 */
export default function ReportsPage() {
  const [courses, setCourses] = useState(null);
  const [courseId, setCourseId] = useState('');
  const [{ from, to }, setPeriod] = useState(defaultPeriod);
  const [report, setReport] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    getMyCourses()
      .then((list) => {
        if (cancelled) return;
        setCourses(list);
        if (list.length > 0) setCourseId(list[0].id);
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
    run(async () => setReport(await getCourseReport(courseId, from, to)));
  }

  const canRequest = Boolean(courseId) && Boolean(from) && Boolean(to) && !busy;

  return (
    <section>
      <h2>Raportet e prezencës</h2>

      {courses === null && !error && <p>Duke ngarkuar lëndët…</p>}
      {courses?.length === 0 && <p>Nuk jepni asnjë lëndë.</p>}

      {courses?.length > 0 && (
        <form onSubmit={handleShow} style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <label>
            Lënda{' '}
            <select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} – {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Nga <input type="date" value={from} onChange={(e) => setPeriod({ from: e.target.value, to })} />
          </label>
          <label>
            Deri <input type="date" value={to} onChange={(e) => setPeriod({ from, to: e.target.value })} />
          </label>
          <button type="submit" disabled={!canRequest}>
            Shfaq raportin
          </button>
          <button type="button" disabled={!canRequest} onClick={() => run(() => downloadReport(courseId, from, to, 'csv'))}>
            Shkarko CSV
          </button>
          <button type="button" disabled={!canRequest} onClick={() => run(() => downloadReport(courseId, from, to, 'pdf'))}>
            Shkarko PDF
          </button>
        </form>
      )}

      {error && (
        <p role="alert" style={{ color: 'crimson' }}>
          {error}
        </p>
      )}

      {report && (
        <>
          <p>
            <strong>
              {report.courseCode} – {report.courseName}
            </strong>
            , {formatDate(report.periodFrom)} – {formatDate(report.periodTo)}
            <br />
            Përqindja e prezencës: <strong>{formatRate(report.attendanceRate)}</strong> · Studentë mbi
            limitin: <strong>{report.studentsOverLimit}</strong>
          </p>

          {report.students.length === 0 ? (
            <p>Nuk ka studentë të regjistruar në këtë lëndë.</p>
          ) : (
            <table style={{ margin: '0 auto', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={cell}>Nr.</th>
                  <th style={cell}>Studenti</th>
                  <th style={cell}>Prezent</th>
                  <th style={cell}>Vonë</th>
                  <th style={cell}>Mungesa</th>
                  <th style={cell}>Arsyetuar</th>
                  <th style={cell}>%</th>
                  <th style={cell}>Mungesa gjithsej</th>
                  <th style={cell}>Gjendja</th>
                </tr>
              </thead>
              <tbody>
                {report.students.map((s) => (
                  <tr key={s.studentId} style={{ color: LIMIT_COLOR[s.limitStatus] }}>
                    <td style={cell}>{s.studentNumber}</td>
                    <td style={{ ...cell, textAlign: 'left' }}>{s.fullName}</td>
                    <td style={cell}>{s.present}</td>
                    <td style={cell}>{s.late}</td>
                    <td style={cell}>{s.absent}</td>
                    <td style={cell}>{s.excused}</td>
                    <td style={cell}>{formatRate(s.attendanceRate)}</td>
                    <td style={cell}>{s.unexcusedAbsences}</td>
                    <td style={cell}>{LIMIT_TEXT[s.limitStatus]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </section>
  );
}
