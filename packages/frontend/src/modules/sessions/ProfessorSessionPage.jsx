import { SessionStatus } from '@attendly/shared';
import { QRCodeSVG } from 'qrcode.react';
import { useCallback, useEffect, useState } from 'react';
import LiveAttendanceList from '../attendance/LiveAttendanceList.jsx';
import { closeSession, getCurrentQr, getMySessions, openSession } from './sessions-api.js';

/** How often the page asks for the current code. The server decides when it rotates (every 30 s). */
const QR_POLL_MS = 5000;

const STATUS_TEXT = {
  [SessionStatus.SCHEDULED]: 'E planifikuar',
  [SessionStatus.OPEN]: 'E hapur',
  [SessionStatus.CLOSED]: 'E mbyllur',
};

/** Today's date as YYYY-MM-DD in local time (toISOString would use UTC and can give yesterday). */
function localToday() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const formatTime = (iso) =>
  new Date(iso).toLocaleTimeString('sq-AL', { hour: '2-digit', minute: '2-digit', hour12: false });

/**
 * Shows the current QR code of an OPEN session, for the students in the room to scan.
 * Polls every 5 s; when the server says the session is no longer open (409, e.g. it was
 * closed automatically at its end time), it calls onClosed so the page reloads the list.
 */
function CurrentQr({ sessionId, onClosed }) {
  const [token, setToken] = useState(null);
  const [error, setError] = useState(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;
    async function pollToken() {
      try {
        const current = await getCurrentQr(sessionId);
        if (cancelled) return;
        setToken(current);
        setError(null);
      } catch (err) {
        if (cancelled) return;
        if (err.status === 409) onClosed();
        else setError(err.message);
      }
    }
    pollToken();
    const timer = setInterval(pollToken, QR_POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [sessionId, onClosed]);

  // Ticks once a second, only for the countdown text.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (error) return <p style={{ color: 'crimson' }}>{error}</p>;
  if (!token) return <p>Duke ngarkuar kodin QR…</p>;

  const secondsLeft = Math.max(0, Math.ceil((Date.parse(token.expiresAt) - now) / 1000));
  return (
    <div style={{ margin: '24px auto' }}>
      <QRCodeSVG
        value={token.value}
        size={320}
        marginSize={2}
        bgColor="#ffffff"
        fgColor="#000000"
        title="Kodi QR i seancës"
      />
      <p>{secondsLeft > 0 ? `Kodi ndërrohet pas ${secondsLeft} s` : 'Duke ndërruar kodin…'}</p>
      <p>
        Kodi: <code>{token.value}</code>
      </p>
    </div>
  );
}

/** The professor's page: today's sessions with Open / Close buttons, and the QR code of the open one. */
export default function ProfessorSessionPage() {
  const [today] = useState(localToday);
  const [sessions, setSessions] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    let cancelled = false;
    getMySessions(today)
      .then((list) => !cancelled && setSessions(list))
      .catch((err) => !cancelled && setMessage({ ok: false, text: err.message }));
    return () => {
      cancelled = true;
    };
  }, [today]);

  /** Reloads the list from the server (the source of truth for each session's status). */
  const reload = useCallback(async () => {
    try {
      setSessions(await getMySessions(today));
    } catch (err) {
      setMessage({ ok: false, text: err.message });
    }
  }, [today]);

  /** Runs an open/close request, then reloads the list. */
  async function run(sessionId, action, successText) {
    setBusyId(sessionId);
    setMessage(null);
    try {
      await action(sessionId);
      setMessage({ ok: true, text: successText });
    } catch (err) {
      setMessage({ ok: false, text: err.message });
    }
    await reload();
    setBusyId(null);
  }

  const openOne = sessions?.find((s) => s.status === SessionStatus.OPEN);

  function handleClose(session) {
    const confirmed = window.confirm(
      'Ta mbyllni seancën? Studentët që nuk kanë skanuar do të shënohen mungues.',
    );
    if (confirmed) run(session.id, closeSession, 'Seanca u mbyll.');
  }

  return (
    <section>
      <h2>Seancat e mia sot</h2>

      {sessions === null && !message && <p>Duke ngarkuar…</p>}
      {sessions?.length === 0 && <p>Nuk keni seanca sot.</p>}

      {sessions?.length > 0 && (
        <table style={{ margin: '0 auto', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th>Lënda</th>
              <th>Ora</th>
              <th>Salla</th>
              <th>Statusi</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {sessions.map((session) => (
              <tr key={session.id}>
                <td style={{ padding: '4px 12px', textAlign: 'left' }}>
                  <strong>{session.courseCode}</strong> {session.courseName}
                </td>
                <td style={{ padding: '4px 12px' }}>
                  {formatTime(session.startTime)} – {formatTime(session.endTime)}
                </td>
                <td style={{ padding: '4px 12px' }}>{session.room}</td>
                <td style={{ padding: '4px 12px' }}>{STATUS_TEXT[session.status]}</td>
                <td style={{ padding: '4px 12px' }}>
                  {session.status === SessionStatus.SCHEDULED && (
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => run(session.id, openSession, 'Seanca u hap.')}
                    >
                      Hap seancën
                    </button>
                  )}
                  {session.status === SessionStatus.OPEN && (
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => handleClose(session)}
                    >
                      Mbyll seancën
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {message && (
        <p role="status" style={{ color: message.ok === false ? 'crimson' : undefined }}>
          {message.text}
        </p>
      )}

      {openOne && <CurrentQr key={openOne.id} sessionId={openOne.id} onClosed={reload} />}
      {openOne && <LiveAttendanceList key={`live-${openOne.id}`} sessionId={openOne.id} />}
    </section>
  );
}
