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

const ROLE_TEXT = {
  [UserRole.STUDENT]: 'Student',
  [UserRole.PROFESSOR]: 'Profesor',
};

function App() {
  const [auth, setAuth] = useState(getAuth);
  const [pageIndex, setPageIndex] = useState(0);
  const pages = PAGES[auth?.user.role] ?? [];
  const Page = pages[pageIndex]?.Page;

  return (
    <>
      <header className="app-header">
        <div className="app-header-inner">
          <div className="app-brand">
            <span className="app-brand-name">Attendly</span>
            <span className="app-brand-org">UBT · Prezenca digjitale</span>
          </div>
          {auth && (
            <div className="app-user">
              <span>
                {auth.user.firstName} {auth.user.lastName}
                <br />
                <span className="app-user-role">{ROLE_TEXT[auth.user.role] ?? auth.user.role}</span>
              </span>
              <button type="button" onClick={logout}>
                Dil
              </button>
            </div>
          )}
        </div>
      </header>

      {auth && pages.length > 1 && (
        <nav className="app-tabs" aria-label="Faqet">
          <div className="app-tabs-inner">
            {pages.map(({ label }, i) => (
              <button
                key={label}
                type="button"
                aria-current={i === pageIndex ? 'page' : undefined}
                onClick={() => setPageIndex(i)}
              >
                {label}
              </button>
            ))}
          </div>
        </nav>
      )}

      <main className="app-main">
        {!auth ? (
          <LoginPage onLogin={setAuth} />
        ) : Page ? (
          <Page />
        ) : (
          <p>Nuk ka ende faqe për këtë rol.</p>
        )}
      </main>

      <footer className="app-footer">Attendly · Kolegji UBT · Dizajni i Sistemit të Softuerit 2026</footer>
    </>
  );
}

export default App;
