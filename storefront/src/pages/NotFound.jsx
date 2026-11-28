import { Link } from 'react-router';
import { btnPrimary } from '../components/ui';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="mb-2 text-4xl font-bold">404</h1>
      <p className="mb-6 text-neutral-500">We could not find that page.</p>
      <Link to="/" className={btnPrimary}>Back to home</Link>
    </div>
  );
}
