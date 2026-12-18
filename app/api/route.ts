import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const res = await fetch('https://api.mofh.dev', {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000), // 5秒でタイムアウト
    });

    if (!res.ok) {
      return NextResponse.json({ error: '取得失敗' }, { status: res.status });
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch {
    return NextResponse.json(
      { error: 'サーバーに接続できませんでした' },
      { status: 503 }
    );
  }
}
