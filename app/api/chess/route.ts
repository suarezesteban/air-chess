import { generateText } from 'ai';
import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
});

const ratelimit = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(40, '1 d'),
  prefix: 'air-chess',
});

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    // Rate limit by IP
    try {
      const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '127.0.0.1';
      const { success, remaining } = await ratelimit.limit(ip);
      if (!success) {
        return Response.json(
          { error: 'You used all your moves for today. Come back tomorrow!', remaining: 0 },
          { status: 429 }
        );
      }
    } catch {
      // Redis unavailable — allow request
    }

    const { fen, moveHistory } = await req.json();

    const { text } = await generateText({
      model: 'xai/grok-4.20-reasoning-beta',
      system: `You are a grandmaster-level chess engine playing as black. You receive the board position in FEN notation and the full move history in UCI format.

Think carefully but quickly — analyze the position in a few seconds, not minutes. Look for the best move considering tactics, threats, and positional advantage.

Respond with ONLY your move in UCI notation (e.g. "e7e5", "g8f6", "e8g8" for kingside castling, "e8c8" for queenside castling).
Output NOTHING else — no explanation, no analysis, just the 4-5 character move.`,
      prompt: `Position (FEN): ${fen}
Move history (UCI): ${moveHistory || 'game start'}

Best move for black:`,
      temperature: 0.2,
      maxOutputTokens: 10,
    });

    const move = text.trim().toLowerCase().replace(/[^a-h1-8]/g, '').slice(0, 4);
    return Response.json({ move });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : 'Unknown error';
    console.error('Chess API error:', message);
    return Response.json({ error: message }, { status: 500 });
  }
}
