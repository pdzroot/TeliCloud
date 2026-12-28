export async function onRequestGet(context) {
  const { TG_API_ID, TG_API_HASH } = context.env;
  return new Response(
    JSON.stringify({
      configured: Boolean(TG_API_ID && TG_API_HASH),
      hasApiId: Boolean(TG_API_ID),
      hasApiHash: Boolean(TG_API_HASH),
    }),
    {
      headers: {
        'content-type': 'application/json; charset=UTF-8',
        'cache-control': 'no-store',
      },
    }
  );
}
