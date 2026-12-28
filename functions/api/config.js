const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestGet(context) {
  const { TG_API_ID, TG_API_HASH } = context.env;
  return new Response(
    JSON.stringify({
      configured: Boolean(TG_API_ID && TG_API_HASH),
      apiId: TG_API_ID ? Number(TG_API_ID) : null,
      apiHash: TG_API_HASH || '',
    }),
    {
      headers: {
        'content-type': 'application/json; charset=UTF-8',
        'cache-control': 'no-store',
        ...CORS_HEADERS,
      },
    }
  );
}
