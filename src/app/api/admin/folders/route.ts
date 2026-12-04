import { getDb } from '@/server/db/client';
import { handleAdminListFolders } from '@/server/http/handlers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleAdminListFolders(getDb(), request);
}
