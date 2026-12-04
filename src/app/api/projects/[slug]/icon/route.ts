import { getDb } from '@/server/db/client';
import { handleGetProjectIcon } from '@/server/http/handlers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  return handleGetProjectIcon(getDb(), slug, request);
}
