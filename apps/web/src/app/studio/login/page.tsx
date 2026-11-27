import Link from 'next/link';
import { LoginForm } from '@/components/studio';

export default function Login() {
  return (
    <main className="studio-login">
      <div>
        <div className="studio-card login-card">
          <h1>Sign in to Studio</h1>
          <p className="studio-muted">Manage your portfolio content.</p>
          <LoginForm />
        </div>
        <Link href="/" className="login-back">
          ← Back to the site
        </Link>
      </div>
    </main>
  );
}
