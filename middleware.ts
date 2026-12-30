const SUPABASE_URL = 'https://rbkmrrljmhpbtzinwjyo.supabase.co';

export const config = {
  matcher: ['/rest/v1/:path*', '/auth/v1/:path*', '/storage/v1/:path*'],
};

export default async function middleware(request: Request) {
  const url = new URL(request.url);
  const origin = request.headers.get('origin') || '*';

  const corsHeaders = {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'apikey, authorization, content-type, x-client-info, x-supabase-api-version, prefer, range, accept-profile, content-profile',
    'Access-Control-Expose-Headers': 'content-range, x-total-count',
    'Access-Control-Max-Age': '86400',
  };

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  const targetUrl = new URL(SUPABASE_URL);
  targetUrl.pathname = url.pathname;
  targetUrl.search = url.search;

  const headers = new Headers();
  const allowedHeaders = [
    'accept',
    'accept-language',
    'accept-profile',
    'apikey',
    'authorization',
    'content-profile',
    'content-type',
    'prefer',
    'range',
    'x-client-info',
    'x-supabase-api-version',
  ];

  for (const key of allowedHeaders) {
    const val = request.headers.get(key);
    if (val) headers.set(key, val);
  }

  try {
    const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
    const body = hasBody ? await request.arrayBuffer() : undefined;

    const response = await fetch(targetUrl.toString(), {
      method: request.method,
      headers,
      body,
      redirect: 'follow',
    });

    const responseHeaders = new Headers(response.headers);
    Object.entries(corsHeaders).forEach(([key, value]) => {
      responseHeaders.set(key, value);
    });

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: 'Upstream Supabase request failed',
        details: err instanceof Error ? err.message : String(err),
      }),
      {
        status: 502,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders,
        },
      }
    );
  }
}
