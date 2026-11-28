import Link from 'next/link';
import './globals.css';
import './site.css';
import { ArrowLeft } from '@/components/site/icons';

export default function NotFound() {
  return (
    <div className="pf">
      <div className="pf-backdrop" aria-hidden="true" />
      <main className="pf-shell pf-404" id="main-content">
        <p className="pf-label pf-rise">404 · not found</p>
        <h1 className="pf-rise" style={{ '--d': 1 } as React.CSSProperties}>
          This route returned <em>nothing</em>.
        </h1>
        <p className="pf-rise" style={{ '--d': 2 } as React.CSSProperties}>
          The page may have moved, or the link may be mistyped.
        </p>
        <Link className="pf-btn pf-btn-primary pf-rise" style={{ '--d': 3 } as React.CSSProperties} href="/">
          <ArrowLeft size={16} /> Back home
        </Link>
      </main>
    </div>
  );
}
