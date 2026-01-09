import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
    // Protect /admin routes
    if (request.nextUrl.pathname.startsWith('/admin')) {
        const basicAuth = request.headers.get('authorization');

        if (basicAuth) {
            const authValue = basicAuth.split(' ')[1];
            const [user, pwd] = atob(authValue).split(':');

            // Default password is 'admin' if env var is not set
            // In production, MUST set ADMIN_PASSWORD
            const validPassword = process.env.ADMIN_PASSWORD || 'admin';

            if (user === 'admin' && pwd === validPassword) {
                return NextResponse.next();
            }
        }

        return new NextResponse('Authentication Required', {
            status: 401,
            headers: {
                'WWW-Authenticate': 'Basic realm="Storia Admin"'
            }
        });
    }

    return NextResponse.next();
}

export const config = {
    matcher: '/admin/:path*',
};
