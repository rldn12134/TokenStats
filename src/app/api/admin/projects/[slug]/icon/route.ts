import { getDb } from '@/server/db/client';
import { handleAdminDeleteProjectIcon, handleAdminPutProjectIcon } from '@/server/http/handlers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ slug: string }> };

export async function PUT(request: Request, ctx: Ctx) {
  return handleAdminPutProjectIcon(getDb(), (await ctx.params).slug, request);
}

export async function DELETE(request: Request, ctx: Ctx) {
  return handleAdminDeleteProjectIcon(getDb(), (await ctx.params).slug, request);
}
