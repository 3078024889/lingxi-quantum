// Fast rejection only: requests carrying credentials still go through server auth.
// This avoids starting Next/Supabase for visitors who have no session at all.
export function anonymousPrivateResponse(request) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return null;
  const errors = {
    '/api/money/summary': 'UNAUTHORIZED',
    '/api/sasi/marketplace/seller': 'LOGIN_REQUIRED',
    '/api/sasi/marketplace/my-orders': 'LOGIN_REQUIRED',
    '/api/sasi/account': 'AUTH_REQUIRED',
  };
  const error = errors[new URL(request.url).pathname];
  if (!Object.hasOwn(errors, new URL(request.url).pathname)) return null;
  if (request.headers.get('authorization')?.trim()) return null;
  const hasSession = (request.headers.get('cookie') || '').split(';').some(pair => {
    const separator = pair.indexOf('=');
    if (separator < 0) return false;
    return /^sb-.+-auth-token(?:\.\d+)?$/.test(pair.slice(0, separator).trim()) &&
      pair.slice(separator + 1).trim().length > 0;
  });
  if (hasSession) return null;
  return new Response(request.method === 'HEAD' ? null : JSON.stringify({error}), {
    status: 401,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}
