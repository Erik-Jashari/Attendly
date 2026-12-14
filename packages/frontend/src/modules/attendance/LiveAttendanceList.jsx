import { AttendanceStatus } from '@attendly/shared';
import { useEffect, useState } from 'react';
import { getSessionRecords } from './attendance-api.js';

const POLL_MS = 2000;

const STATUS_TEXT = { [AttendanceStatus.PRESENT]: 'Prezent', [AttendanceStatus.LATE]: 'Vonë' };

/** Who has been marked so far in an open session, by QR scan or typed code. */
export default function LiveAttendanceList({ sessionId }) {
  const [records, setRecords] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    async function poll() {
      try {
        const list = await getSessionRecords(sessionId);
        if (cancelled) return;
        setRecords(list);
        setError(null);
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    }
    poll();
    const timer = setInterval(poll, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [sessionId]);

  // Absences only appear once the session closes, so they are left out of this list.
  const marked = records?.filter((r) => STATUS_TEXT[r.status]) ?? [];

  return (
    <div>
      <h3>Të shënuar: {marked.length}</h3>
      {error && <p style={{ color: 'crimson' }}>{error}</p>}
      {records && marked.length === 0 && <p>Ende nuk ka skanuar asnjë student.</p>}
      <ul style={{ listStyle: 'none', padding: 0 }}>
        {marked.map((r) => (
          <li key={r.id}>
            {r.student.firstName} {r.student.lastName} · {STATUS_TEXT[r.status]} ·{' '}
            {new Date(r.scannedAt).toLocaleTimeString('sq-AL', { hour: '2-digit', minute: '2-digit', hour12: false })}
          </li>
        ))}
      </ul>
    </div>
  );
}
