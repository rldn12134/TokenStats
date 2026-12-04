import { getDb } from '@/server/db/client';
import { handleGetProjectDetailApi } from '@/server/http/handlers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  return handleGetProjectDetailApi(getDb(), slug, request);
}
