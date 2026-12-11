export default function SetupPage() {
  return (
    <main className="app-main">
      <div className="container" style={{ maxWidth: 720 }}>
        <div className="card">
          <h1>Firebase configuration required</h1>
          <p>PeerApirEval needs your Firebase project credentials before it can connect to Authentication and Firestore.</p>
          <ol style={{ display: 'grid', gap: '0.5rem', paddingLeft: '1.25rem' }}>
            <li>
              Copy <code>.env.example</code> to <code>.env</code> .
            </li>
            <li>
              In the Firebase Console, open <strong>Project settings → Your apps → Web app</strong> and copy the{' '}
              <code>VITE_FIREBASE_*</code> values into <code>.env</code>.
            </li>
            <li>
              Under <strong>Authentication → Sign-in method</strong>, enable <strong>Email/Password</strong> (and{' '}
              <strong>Google</strong> if desired).
            </li>
            <li>Restart the development server and reload this page.</li>
          </ol>
          <p className="muted small" style={{ marginBottom: 0 }}>
            On Vercel, add the same <code>VITE_FIREBASE_*</code> variables under Project Settings → Environment
            Variables and redeploy.
          </p>
        </div>
      </div>
    </main>
  );
}
