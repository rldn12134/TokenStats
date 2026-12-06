import { getDb } from '@/server/db/client';
import { handleAdminCreateProject, handleAdminListProjects } from '@/server/http/handlers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleAdminListProjects(getDb(), request);
}

export async function POST(request: Request) {
  return handleAdminCreateProject(getDb(), request);
}
