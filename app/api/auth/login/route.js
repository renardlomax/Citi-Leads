export const runtime = 'nodejs';

export async function POST(req) {
  const { email, password } = await req.json();

  if (
    email === process.env.ADMIN_EMAIL &&
    password === process.env.ADMIN_PASSWORD
  ) {
    const res = new Response(JSON.stringify({ ok: true }), { status: 200 });
    // 7 days session cookie
    res.headers.append(
      'Set-Cookie',
      'session=ok; HttpOnly; Path=/; Max-Age=604800; SameSite=Lax'
    );
    return res;
  }

  return new Response(JSON.stringify({ error: 'Invalid credentials' }), {
    status: 401,
  });
}
