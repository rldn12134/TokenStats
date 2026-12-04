'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

const MESSAGES: Record<string, string> = {
  invalid_password: 'Incorrect password.',
  too_many_attempts: 'Too many attempts. Try again in a minute.',
  admin_password_not_configured: 'ADMIN_PASSWORD is not set on the server.'
};

export function LoginForm({ title = 'Admin login', hint }: { title?: string; hint?: string }) {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ password })
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        setError(MESSAGES[body.error ?? ''] ?? 'Login failed.');
        return;
      }
      setPassword('');
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-sm space-y-4 rounded-lg border border-edge bg-panel p-6">
      <h1 className="text-lg font-semibold">{title}</h1>
      {hint && <p className="text-sm text-dim">{hint}</p>}
      <input
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        placeholder="Password"
        className="w-full rounded-md border border-edge bg-canvas px-3 py-2 outline-none focus:border-brand"
        required
      />
      {error && <p className="text-sm text-red-400">{error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md bg-brand px-3 py-2 font-semibold text-black disabled:opacity-60"
      >
        {pending ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  );
}
