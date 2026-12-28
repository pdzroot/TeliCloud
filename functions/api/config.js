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
      },
    }
  );
}
