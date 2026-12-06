import { getDb } from '@/server/db/client';
import { handleAdminDeleteProject, handleAdminGetProject, handleAdminUpdateProject } from '@/server/http/handlers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ slug: string }> };

export async function GET(request: Request, ctx: Ctx) {
  return handleAdminGetProject(getDb(), (await ctx.params).slug, request);
}

export async function PATCH(request: Request, ctx: Ctx) {
  return handleAdminUpdateProject(getDb(), (await ctx.params).slug, request);
}

export async function DELETE(request: Request, ctx: Ctx) {
  return handleAdminDeleteProject(getDb(), (await ctx.params).slug, request);
}
