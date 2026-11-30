import { NextResponse } from 'next/server';

export function GET() {
  return NextResponse.json({
    status: 'healthy',
    app: 'UrbanMind AI frontend',
    apiUrlConfigured: Boolean(process.env.NEXT_PUBLIC_API_URL),
  });
}
