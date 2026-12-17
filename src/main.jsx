import Dashboard from './Dashboard.jsx';
import ManagerReview from './ManagerReview.jsx';
import MyCases from './MyCases.jsx';
import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createClient } from '@supabase/supabase-js';
import './styles.css';

const projectUrl = import.meta.env.VITE_SUPABASE_URL;
const publishableKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = projectUrl && publishableKey ? createClient(projectUrl, publishableKey) : null;

// Public by design. Only configure a disposable account on a demo database.
const demoEmail = import.meta.env.VITE_PUBLIC_DEMO_EMAIL;
const demoPassword = import.meta.env.VITE_PUBLIC_DEMO_PASSWORD;

function Workspace({ userId }) {
  const [view, setView] = useState('mine');
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const request = new AbortController();

    async function loadProfile() {
      const { data, error: readError } = await supabase
        .from('profiles')
        .select('full_name, role')
        .eq('id', userId)
        .abortSignal(request.signal)
        .single();

      if (request.signal.aborted) return;
      if (readError) {
        setError('Couldn’t load your profile. Refresh the page to try again.');
        return;
      }
      setProfile(data);
    }

    loadProfile();
    return () => request.abort();
  }, [userId]);

  if (error) return <p role="status">{error}</p>;
  if (!profile) return <p role="status">Loading your profile…</p>;

  return (
    <>
      {profile.role === 'manager' && (
        <nav className="bar" aria-label="Workspace">
          <button aria-pressed={view === 'mine'} onClick={() => setView('mine')}>My use cases</button>
          <button aria-pressed={view === 'review'} onClick={() => setView('review')}>Review</button>
          <button aria-pressed={view === 'dashboard'} onClick={() => setView('dashboard')}>Dashboard</button>
        </nav>
      )}
      {profile.role === 'manager' && view === 'dashboard'
        ? <Dashboard client={supabase} />
        : profile.role === 'manager' && view === 'review'
        ? <ManagerReview client={supabase} />
        : <MyCases client={supabase} userId={userId} />}
      <h2>Account</h2>
      <dl>
      <dt>Full name</dt>
      <dd>{profile.full_name}</dd>
      <dt>Role</dt>
      <dd>{profile.role}</dd>
      </dl>
    </>
  );
}

function App() {
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(!supabase);
  const [signingUp, setSigningUp] = useState(false);

  useEffect(() => {
    if (!supabase) return;

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      setReady(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  async function handleSignOut() {
    setSubmitting(true);
    setMessage('');
    try {
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (!error) setSigningUp(false);
      setMessage(error ? error.message : 'You signed out.');
    } catch {
      setMessage('Sign-out couldn’t finish. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!supabase) {
      setMessage('The Supabase connection has not been configured.');
      return;
    }

    const form = event.currentTarget;
    const fields = new FormData(form);
    const fullName = fields.get('fullName')?.trim();
    if (signingUp && !fullName) {
      setMessage('Enter your full name.');
      return;
    }

    setSubmitting(true);
    setMessage('');
    try {
      const credentials = {
        email: fields.get('email').trim(),
        password: fields.get('password'),
      };
      const { data, error } = signingUp
        ? await supabase.auth.signUp({
          ...credentials,
          options: { data: { full_name: fullName } },
        })
        : await supabase.auth.signInWithPassword(credentials);

      if (error) {
        setMessage(error.message);
        return;
      }

      form.reset();
      if (signingUp) {
        setMessage(data.session ? 'Account created. You’re signed in.' : 'Check your email to finish signing up.');
      }
    } catch {
      setMessage('Check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className={session ? "workspace" : undefined}>
      <h1>AI Use-Case Tracker</h1>
      {!ready ? (
        <p role="status">Checking your session…</p>
      ) : session ? (
        <section>
          <Workspace key={session.user.id} userId={session.user.id} />
          <p>{session.user.email}</p>
          <button type="button" onClick={handleSignOut} disabled={submitting}>Sign out</button>
          <p role="status">{message}</p>
        </section>
      ) : (
        <>
          <h2>{signingUp ? 'Create an account' : 'Sign in'}</h2>
          {!signingUp && demoEmail && demoPassword && (
            <details style={{ marginBottom: '1rem', overflowWrap: 'anywhere' }}>
              <summary>Demo manager login</summary>
              <p>Email <code>{demoEmail}</code></p>
              <p>Password <code>{demoPassword}</code></p>
              <p>This demo is shared. Use fictional data only.</p>
            </details>
          )}
          <form key={signingUp ? 'sign-up' : 'sign-in'} onSubmit={handleSubmit} onInput={() => setMessage('')}>
            {signingUp && (
              <>
                <label htmlFor="full-name">Full name</label>
                <input id="full-name" name="fullName" autoComplete="name" required />
              </>
            )}

            <label htmlFor="email">Email</label>
            <input id="email" name="email" type="email" autoComplete="email" required />

            <label htmlFor="password">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete={signingUp ? 'new-password' : 'current-password'}
              minLength={signingUp ? 6 : undefined}
              aria-describedby={signingUp ? 'password-hint' : undefined}
              required
            />
            {signingUp && <small id="password-hint">Use at least 6 characters.</small>}

            <button type="submit" disabled={submitting}>
              {submitting ? 'Please wait…' : signingUp ? 'Sign up' : 'Sign in'}
            </button>
            <p role="status">{message}</p>
          </form>
          <button
            type="button"
            className="switch-form"
            disabled={submitting}
            onClick={() => {
              setSigningUp(!signingUp);
              setMessage('');
            }}
          >
            {signingUp ? 'Back to sign in' : 'Create an account'}
          </button>
        </>
      )}
      <footer style={{ marginTop: '2rem' }}>
        <a href="https://github.com/Gezim84/ai-use-case-tracker-homework"
           target="_blank" rel="noopener noreferrer">View project on GitHub</a>
      </footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
