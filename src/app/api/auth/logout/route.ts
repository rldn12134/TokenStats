import { handleLogout } from '@/server/http/handlers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST() {
  return handleLogout();
}
