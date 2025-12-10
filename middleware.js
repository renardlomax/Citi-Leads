import { NextResponse } from 'next/server';

export function middleware(req) {
  const { pathname, searchParams } = req.nextUrl;

  // Allow these paths without auth
  const publicPaths = ['/login', '/favicon.ico', '/_next', '/api'];
  if (publicPaths.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  // Check cookie
  const session = req.cookies.get('session')?.value;
  if (session !== 'ok') {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('redirect', pathname + (searchParams.size ? `?${searchParams}` : ''));
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

// Run on everything except static assets/images (handled above)
export const config = {
  matcher: ['/((?!_next/image).*)'],
};
