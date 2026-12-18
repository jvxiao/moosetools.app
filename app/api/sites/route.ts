/**
 * Pro 站点管理：列出、添加、删除被监控的站点。
 * 免费层不开放站点监控；这里的闸和 /api/crawls 一致：未登录 401，非 Pro 402。
 */
import { NextResponse } from 'next/server';
import { getSession, type Session } from '@/lib/session';
import { isPro, limitsFor } from '@/lib/limits';
import { addSite, listSites, removeSite, type SiteRow } from '@/lib/sites';
import { normalizeUrl } from '@/lib/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function requirePro(): Promise<{ session: Session } | { error: NextResponse }> {
  const session = await getSession();
  if (!session) {
    return {
      error: NextResponse.json({ ok: false, code: 'unauthorized', error: 'Sign in first.' }, { status: 401 }),
    };
  }
  if (!isPro(session.user.plan)) {
    return {
      error: NextResponse.json(
        {
          ok: false,
          code: 'pro-required',
          error: 'Site monitoring and scheduled crawls are part of a paid plan.',
        },
        { status: 402 }
      ),
    };
  }
  return { session };
}

export async function GET() {
  const guard = await requirePro();
  if ('error' in guard) return guard.error;
  const { session } = guard;

  const result = await listSites(session.email);
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, code: result.code, error: 'Could not load your sites.' },
      { status: result.code === 'not-configured' ? 503 : 502 }
    );
  }
  return NextResponse.json({ ok: true, sites: result.data }, { headers: { 'cache-control': 'no-store' } });
}

export async function POST(req: Request) {
  const guard = await requirePro();
  if ('error' in guard) return guard.error;
  const { session } = guard;

  let rawUrl: string | null = null;
  try {
    const body = (await req.json()) as { url?: string };
    rawUrl = body?.url ?? null;
  } catch {
    rawUrl = null;
  }

  let parsed: URL;
  try {
    parsed = normalizeUrl(rawUrl ?? '');
  } catch (error) {
    return NextResponse.json({ ok: false, code: 'invalid-url', error: (error as Error).message }, { status: 400 });
  }

  const limits = limitsFor(session.user.plan);
  const existing = await listSites(session.email);
  const current: SiteRow[] = existing.ok ? existing.data : [];
  if (current.length >= limits.maxSites) {
    return NextResponse.json(
      {
        ok: false,
        code: 'limit-reached',
        error: `Your plan covers ${limits.maxSites} monitored sites. Upgrade to add more.`,
      },
      { status: 402 }
    );
  }

  const host = parsed.host;
  const result = await addSite(session.email, {
    url: parsed.toString(),
    host,
    plan: session.user.plan,
    schedule: limits.schedule,
  });

  if (!result.ok) {
    if (result.code === 'duplicate') {
      return NextResponse.json(
        { ok: false, code: 'duplicate', error: 'That site is already on your list.' },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { ok: false, code: result.code, error: 'Could not add the site.' },
      { status: result.code === 'not-configured' ? 503 : 502 }
    );
  }

  return NextResponse.json({ ok: true, site: result.data }, { headers: { 'cache-control': 'no-store' } });
}

export async function DELETE(req: Request) {
  const guard = await requirePro();
  if ('error' in guard) return guard.error;
  const { session } = guard;

  let host: string | null = null;
  try {
    const body = (await req.json()) as { host?: string };
    host = body?.host ?? null;
  } catch {
    host = null;
  }
  if (!host) {
    return NextResponse.json({ ok: false, code: 'missing-host', error: 'Pass the site host.' }, { status: 400 });
  }

  const result = await removeSite(session.email, host);
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, code: result.code, error: 'Could not remove the site.' },
      { status: result.code === 'not-configured' ? 503 : 502 }
    );
  }
  return NextResponse.json({ ok: true }, { headers: { 'cache-control': 'no-store' } });
}
