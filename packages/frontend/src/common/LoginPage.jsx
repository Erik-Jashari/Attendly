import { useState } from 'react';
import { login } from './auth.js';

export default function LoginPage({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);
    try {
      onLogin(await login(email, password));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <h2>Kyçu</h2>
      <p>
        <input type="email" placeholder="Email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </p>
      <p>
        <input type="password" placeholder="Fjalëkalimi" required value={password} onChange={(e) => setPassword(e.target.value)} />
      </p>
      <button type="submit">Kyçu</button>
      {error && <p role="alert" style={{ color: 'crimson' }}>{error}</p>}
    </form>
  );
}
