import { SessionStatus } from '@attendly/shared';
import { useEffect, useState } from 'react';
import { closeSession, getMySessions, openSession } from './sessions-api.js';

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

/** The professor's page: today's sessions with Open / Close buttons. */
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

  /** Runs an open/close request, then reloads the list (the server is the source of truth). */
  async function run(sessionId, action, successText) {
    setBusyId(sessionId);
    setMessage(null);
    try {
      await action(sessionId);
      setMessage({ ok: true, text: successText });
    } catch (err) {
      setMessage({ ok: false, text: err.message });
    }
    try {
      setSessions(await getMySessions(today));
    } catch (err) {
      setMessage({ ok: false, text: err.message });
    }
    setBusyId(null);
  }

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
              <th>Ora</th>
              <th>Salla</th>
              <th>Statusi</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {sessions.map((session) => (
              <tr key={session.id}>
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
    </section>
  );
}
