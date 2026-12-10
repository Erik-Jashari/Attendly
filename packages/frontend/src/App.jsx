import { useState } from 'react';
import ScanPage from './modules/attendance/ScanPage.jsx';
import ProfessorSessionPage from './modules/sessions/ProfessorSessionPage.jsx';

// Temporary switch until the shared login exists; then the user's role decides the page.
const VIEWS = {
  student: { label: 'Studenti', Page: ScanPage },
  professor: { label: 'Profesori', Page: ProfessorSessionPage },
};

function App() {
  const [view, setView] = useState('student');
  const { Page } = VIEWS[view];

  return (
    <main>
      <h1>Attendly</h1>
      <nav style={{ display: 'flex', gap: 8, justifyContent: 'center', marginBottom: 16 }}>
        {Object.entries(VIEWS).map(([key, { label }]) => (
          <button key={key} type="button" disabled={key === view} onClick={() => setView(key)}>
            {label}
          </button>
        ))}
      </nav>
      <Page />
    </main>
  );
}

export default App;
