import { LimitStatus } from '@attendly/shared';
import { useEffect, useMemo, useState } from 'react';
import { LIMIT_BADGE, LIMIT_TEXT, formatDate, formatRate, toInputDate } from './labels.js';
import { downloadReport, getCourseReport, getMyCourses } from './reports-api.js';
import './ReportsPage.css';

/** Quick periods, so the professor does not have to pick both dates by hand. */
const PRESETS = [
  { key: '7', label: '7 ditët e fundit', from: (today) => daysAgo(today, 7) },
  { key: '30', label: '30 ditët e fundit', from: (today) => daysAgo(today, 30) },
  { key: 'month', label: 'Ky muaj', from: (today) => new Date(today.getFullYear(), today.getMonth(), 1) },
  { key: '90', label: '90 ditët e fundit', from: (today) => daysAgo(today, 90) },
];
const DEFAULT_PRESET = '90';

/** Table filter by limit status. */
const FILTERS = [
  { key: 'all', label: 'Të gjithë', matches: () => true },
  { key: 'warn', label: 'Afër limitit', matches: (s) => s.limitStatus === LimitStatus.WARNING },
  { key: 'over', label: 'Mbi limitin', matches: (s) => s.limitStatus === LimitStatus.OVER_LIMIT },
];

const ROW_CLASS = {
  [LimitStatus.WARNING]: 'rp-row-warn',
  [LimitStatus.OVER_LIMIT]: 'rp-row-danger',
};

function daysAgo(today, days) {
  const d = new Date(today);
  d.setDate(d.getDate() - days);
  return d;
}

function presetPeriod(key) {
  const today = new Date();
  const preset = PRESETS.find((p) => p.key === key);
  return { from: toInputDate(preset.from(today)), to: toInputDate(today) };
}

/** Lower case without accents, so "e" also finds "ë" and "c" finds "ç". */
const normalize = (text) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** The four summary cards above the table. */
function ReportStats({ report }) {
  const warning = report.students.filter((s) => s.limitStatus === LimitStatus.WARNING).length;
  const rate = report.attendanceRate;
  return (
    <div className="rp-stats">
      <div className="card rp-stat rp-stat-ok">
        <div className="rp-stat-label">Përqindja e prezencës</div>
        <div className="rp-stat-value">{formatRate(rate)}</div>
        <div className="rp-bar" aria-hidden="true">
          <div className="rp-bar-fill" style={{ width: `${rate ?? 0}%` }} />
        </div>
      </div>
      <div className="card rp-stat">
        <div className="rp-stat-label">Studentë të regjistruar</div>
        <div className="rp-stat-value">{report.students.length}</div>
      </div>
      <div className="card rp-stat rp-stat-warn">
        <div className="rp-stat-label">Afër limitit</div>
        <div className="rp-stat-value">{warning}</div>
      </div>
      <div className="card rp-stat rp-stat-danger">
        <div className="rp-stat-label">Mbi limitin</div>
        <div className="rp-stat-value">{report.studentsOverLimit}</div>
      </div>
    </div>
  );
}

/** The students table with a filter by limit status and a search by name or number. */
function StudentsTable({ students }) {
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');

  const visible = useMemo(() => {
    const { matches } = FILTERS.find((f) => f.key === filter);
    const query = normalize(search.trim());
    return students.filter(
      (s) => matches(s) && (!query || normalize(`${s.fullName} ${s.studentNumber}`).includes(query)),
    );
  }, [students, filter, search]);

  return (
    <>
      <div className="rp-toolbar">
        <div className="rp-segments" role="group" aria-label="Filtro sipas gjendjes">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={filter === f.key}
              onClick={() => setFilter(f.key)}
            >
              {f.label} ({students.filter(f.matches).length})
            </button>
          ))}
        </div>
        <input
          type="search"
          className="rp-search"
          placeholder="Kërko studentin…"
          aria-label="Kërko studentin sipas emrit ose numrit"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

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
              <th className="rp-num" title="Mungesat e palejuara në tërë lëndën deri në datën 'Deri'">
                Mungesa gjithsej
              </th>
              <th>Gjendja</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((s) => (
              <tr key={s.studentId} className={ROW_CLASS[s.limitStatus]}>
                <td>{s.studentNumber || '–'}</td>
                <td>{s.fullName}</td>
                <td className="rp-num">{s.present}</td>
                <td className="rp-num">{s.late}</td>
                <td className="rp-num">{s.absent}</td>
                <td className="rp-num">{s.excused}</td>
                <td className="rp-num">{formatRate(s.attendanceRate)}</td>
                <td className="rp-num">{s.unexcusedAbsences}</td>
                <td>
                  <span className={LIMIT_BADGE[s.limitStatus]}>{LIMIT_TEXT[s.limitStatus]}</span>
                </td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan={9} className="muted rp-empty">
                  Asnjë student nuk përputhet me filtrin.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

/**
 * The professor's report page (FR-10, FR-11): choose a course and a period, see the summary and
 * the table of students with their limit status, and download the report as CSV or PDF.
 */
export default function ReportsPage() {
  const [courses, setCourses] = useState(null);
  const [courseId, setCourseId] = useState('');
  const [preset, setPreset] = useState(DEFAULT_PRESET);
  const [{ from, to }, setPeriod] = useState(() => presetPeriod(DEFAULT_PRESET));
  const [report, setReport] = useState(null);
  const [busy, setBusy] = useState(null); // null, 'show', 'csv' or 'pdf'
  const [error, setError] = useState(null);

  // Load the professor's courses, then show the report of the first one right away.
  useEffect(() => {
    let cancelled = false;
    getMyCourses()
      .then(async (list) => {
        if (cancelled) return;
        setCourses(list);
        if (list.length === 0) return;
        setCourseId(list[0].id);
        const initial = presetPeriod(DEFAULT_PRESET);
        const first = await getCourseReport(list[0].id, initial.from, initial.to);
        if (!cancelled) setReport(first);
      })
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, []);

  async function run(kind, action) {
    setBusy(kind);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err.message);
    }
    setBusy(null);
  }

  function handleShow(event) {
    event.preventDefault();
    run('show', async () => setReport(await getCourseReport(courseId, from, to)));
  }

  function choosePreset(key) {
    setPreset(key);
    setPeriod(presetPeriod(key));
  }

  function changeDate(field, value) {
    setPreset(null); // a hand-picked date is no longer one of the presets
    setPeriod((p) => ({ ...p, [field]: value }));
  }

  const canRequest = Boolean(courseId && from && to) && busy === null;

  return (
    <section>
      <header className="rp-header">
        <h2>Raportet e prezencës</h2>
        <span className="muted">Vetëm seancat e mbyllura llogariten në raport.</span>
      </header>

      {courses === null && !error && <p className="muted rp-empty">Duke ngarkuar lëndët…</p>}
      {courses?.length === 0 && <p className="muted rp-empty">Nuk jepni asnjë lëndë.</p>}

      {courses?.length > 0 && (
        <form className="card rp-filters" onSubmit={handleShow}>
          <div className="rp-fields">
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
              <input type="date" value={from} max={to} onChange={(e) => changeDate('from', e.target.value)} />
            </label>
            <label className="rp-field">
              Deri
              <input type="date" value={to} min={from} onChange={(e) => changeDate('to', e.target.value)} />
            </label>
          </div>

          <div className="rp-presets" role="group" aria-label="Periudha të gatshme">
            {PRESETS.map((p) => (
              <button
                key={p.key}
                type="button"
                className="btn-secondary"
                aria-pressed={preset === p.key}
                onClick={() => choosePreset(p.key)}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="rp-actions">
            <button
              type="button"
              className="btn-secondary"
              disabled={!canRequest}
              onClick={() => run('csv', () => downloadReport(courseId, from, to, 'csv'))}
            >
              {busy === 'csv' ? 'Duke shkarkuar…' : 'Shkarko CSV'}
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={!canRequest}
              onClick={() => run('pdf', () => downloadReport(courseId, from, to, 'pdf'))}
            >
              {busy === 'pdf' ? 'Duke shkarkuar…' : 'Shkarko PDF'}
            </button>
            <button type="submit" disabled={!canRequest}>
              {busy === 'show' ? 'Duke ngarkuar…' : 'Shfaq raportin'}
            </button>
          </div>
        </form>
      )}

      {error && (
        <p role="alert" className="alert alert-error">
          {error}
        </p>
      )}

      {report && (
        <>
          <div className="rp-title">
            <h3>
              <strong>{report.courseCode}</strong>
              {report.courseName}
            </h3>
            <span className="muted">
              {formatDate(report.periodFrom)} – {formatDate(report.periodTo)}
            </span>
          </div>

          <ReportStats report={report} />

          {report.students.length === 0 ? (
            <p className="card muted rp-empty">Nuk ka studentë të regjistruar në këtë lëndë.</p>
          ) : (
            <StudentsTable key={report.courseId + report.periodFrom + report.periodTo} students={report.students} />
          )}
        </>
      )}
    </section>
  );
}
