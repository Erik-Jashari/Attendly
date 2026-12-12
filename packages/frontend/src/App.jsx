import { UserRole } from '@attendly/shared';
import { useState } from 'react';
import { getAuth, logout } from './common/auth.js';
import LoginPage from './common/LoginPage.jsx';
import ScanPage from './modules/attendance/ScanPage.jsx';
import ProfessorSessionPage from './modules/sessions/ProfessorSessionPage.jsx';

/** The user's role decides the page. */
const PAGES = {
  [UserRole.STUDENT]: ScanPage,
  [UserRole.PROFESSOR]: ProfessorSessionPage,
};

function App() {
  const [auth, setAuth] = useState(getAuth);
  const Page = PAGES[auth?.user.role];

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
          {Page ? <Page /> : <p>Nuk ka ende faqe për këtë rol.</p>}
        </>
      )}
    </main>
  );
}

export default App;
