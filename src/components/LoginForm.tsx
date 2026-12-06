'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

const MESSAGES: Record<string, string> = {
  invalid_password: '비밀번호가 올바르지 않습니다.',
  too_many_attempts: '시도 횟수가 너무 많습니다. 1분 후 다시 시도하세요.',
  admin_password_not_configured: '서버에 ADMIN_PASSWORD가 설정되지 않았습니다.'
};

export function LoginForm({ title = '관리자 로그인', hint }: { title?: string; hint?: string }) {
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
        setError(MESSAGES[body.error ?? ''] ?? '로그인에 실패했습니다.');
        return;
      }
      setPassword('');
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-sm">
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
        </CardHeader>
        <CardContent className="space-y-4">
          <Input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="비밀번호"
            aria-label="비밀번호"
            required
          />
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={pending} className="w-full">
            {pending ? '로그인 중…' : '로그인'}
          </Button>
        </CardContent>
      </Card>
    </form>
  );
}
