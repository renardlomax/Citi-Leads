export const runtime = 'nodejs';

export async function POST() {
  const res = new Response(JSON.stringify({ ok: true }), { status: 200 });
  res.headers.append(
    'Set-Cookie',
    'session=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax'
  );
  return res;
}
