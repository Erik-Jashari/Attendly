import { UserRole } from '@attendly/shared';
import { useState } from 'react';
import { getAuth, logout } from './common/auth.js';
import LoginPage from './common/LoginPage.jsx';
import ScanPage from './modules/attendance/ScanPage.jsx';
import MyAttendancePage from './modules/reports/MyAttendancePage.jsx';
import ReportsPage from './modules/reports/ReportsPage.jsx';
import ProfessorSessionPage from './modules/sessions/ProfessorSessionPage.jsx';

/** The user's role decides the pages; the first one opens after login. */
const PAGES = {
  [UserRole.STUDENT]: [
    { label: 'Skano', Page: ScanPage },
    { label: 'Prezenca ime', Page: MyAttendancePage },
  ],
  [UserRole.PROFESSOR]: [
    { label: 'Seancat', Page: ProfessorSessionPage },
    { label: 'Raportet', Page: ReportsPage },
  ],
};

function App() {
  const [auth, setAuth] = useState(getAuth);
  const [pageIndex, setPageIndex] = useState(0);
  const pages = PAGES[auth?.user.role] ?? [];
  const Page = pages[pageIndex]?.Page;

  return (
    <main>
      <h1>Attendly</h1>
      {!auth ? (
        <LoginPage onLogin={setAuth} />
      ) : (
        <>
          <p>
            {auth.user.firstName} {auth.user.lastName}{' '}
            <button type="button" onClick={logout}>
              Dil
            </button>
          </p>
          {pages.length > 1 && (
            <nav style={{ display: 'flex', gap: 8, justifyContent: 'center', marginBottom: 16 }}>
              {pages.map(({ label }, i) => (
                <button key={label} type="button" disabled={i === pageIndex} onClick={() => setPageIndex(i)}>
                  {label}
                </button>
              ))}
            </nav>
          )}
          {Page ? <Page /> : <p>Nuk ka ende faqe për këtë rol.</p>}
        </>
      )}
    </main>
  );
}

export default App;
