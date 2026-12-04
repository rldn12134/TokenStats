import { getDb } from '@/server/db/client';
import { handleGetProjectDayApi } from '@/server/http/handlers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request, ctx: { params: Promise<{ slug: string; date: string }> }) {
  const { slug, date } = await ctx.params;
  return handleGetProjectDayApi(getDb(), slug, date, request);
}
