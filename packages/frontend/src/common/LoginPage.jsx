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
    <section className="card login">
      <h2>Kyçu</h2>
      <p className="muted">Hyni me llogarinë tuaj të UBT-së.</p>
      <form onSubmit={handleSubmit}>
        <label className="login-field">
          Email
          <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="login-field">
          Fjalëkalimi
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error && (
          <p role="alert" className="alert alert-error">
            {error}
          </p>
        )}
        <button type="submit">Kyçu</button>
      </form>
    </section>
  );
}
