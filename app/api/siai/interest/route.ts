import {NextRequest, NextResponse} from 'next/server';
import {createHmac, randomUUID, timingSafeEqual} from 'node:crypto';
import {analyticsRequestSite} from '@/lib/analytics/request-site';
import {enforceAbuseGuard} from '@/lib/security/abuse-guard';
import {boundedRequestJson} from '@/lib/security/bounded-request-json';
import {createAdminClient} from '@/lib/supabase/admin';
import {getSiaiCatalog} from '@/app/siai/catalog-data';

export const runtime = 'nodejs';
const key = 'lx_siai_visitor';
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const allowed = new Set(['search','official','detail','compare']);

export async function POST(req: NextRequest) {
  const quiet = () => new NextResponse(null, {status: 204});
  if (process.env.SIAI_INTEREST_ENABLED !== '1') return quiet();
  const site = analyticsRequestSite(req.headers, req.nextUrl.hostname);
  if (!site) return new NextResponse(null, {status: 403});
  if (req.headers.get('dnt') === '1' || req.headers.get('sec-gpc') === '1' ||
      /bot|crawler|spider|headless/i.test(req.headers.get('user-agent') || '') ||
      /prefetch|prerender/i.test([req.headers.get('purpose'), req.headers.get('sec-purpose')].join(' '))) return quiet();
  const secret = process.env.LINGXIFIELD_PRIVACY_HASH_SECRET;
  if (!secret || secret.length < 32) return new NextResponse(null, {status: 503});
  let input: unknown;
  try {input = await boundedRequestJson(req, 1024);} catch {return new NextResponse(null, {status: 400});}
  if (!input || typeof input !== 'object') return new NextResponse(null, {status: 400});
  const {id, kind, product} = input as Record<string, unknown>;
  if (typeof id !== 'string' || !uuid.test(id) || typeof kind !== 'string' || !allowed.has(kind) ||
      typeof product !== 'string' || !getSiaiCatalog().rows.some(row => row.id === product)) {
    return new NextResponse(null, {status: 400});
  }
  try {
    const guard = await enforceAbuseGuard(req, {scope: 'siai-interest', ipLimit: 100, windowSeconds: 3600});
    if (!guard.ok) return new NextResponse(null, {status: guard.status});
    const hmac = (text: string) => createHmac('sha256', secret).update(text).digest('hex');
    const stored = req.cookies.get(key)?.value ?? '';
    const [token, signature, extra] = stored.split('.');
    const previous = !extra && uuid.test(token) && /^[0-9a-f]{64}$/.test(signature ?? '') &&
      timingSafeEqual(Buffer.from(signature,'hex'),Buffer.from(hmac('cookie:' + site + ':' + token),'hex'));
    const visitor = previous ? token : randomUUID();
    const {error} = await createAdminClient().from('siai_directory_interest').insert({
      id, site, kind, product, visitor: hmac('visitor:' + site + ':' + visitor),
    });
    if (error && error.code !== '23505') return new NextResponse(null, {status: 503});
    const response = quiet();
    if (!previous) response.cookies.set(key, visitor + '.' + hmac('cookie:' + site + ':' + visitor), {
      httpOnly: true, secure: true, sameSite: 'lax', path: '/api/siai/interest', maxAge: 60 * 60 * 24 * 30,
    });
    return response;
  } catch {
    return new NextResponse(null, {status: 503});
  }
}
