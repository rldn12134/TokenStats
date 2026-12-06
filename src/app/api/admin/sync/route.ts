import { getDb } from '@/server/db/client';
import { handleAdminSyncNow, handleAdminSyncStatus } from '@/server/http/handlers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleAdminSyncStatus(getDb(), request);
}

export async function POST(request: Request) {
  return handleAdminSyncNow(getDb(), request);
}
