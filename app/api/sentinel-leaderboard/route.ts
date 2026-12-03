import { NextResponse } from "next/server";

const MAX_NAME_LENGTH = 18;
const MAX_SCORE = 1_000_000;

type ScorePayload = {
  playerName?: unknown;
  score?: unknown;
};

function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const secretKey =
    process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !secretKey) return null;
  return { url, secretKey };
}

function supabaseHeaders(secretKey: string) {
  const headers: Record<string, string> = {
    apikey: secretKey,
    Accept: "application/json",
    "Content-Type": "application/json",
  };

  // Legacy service-role keys are JWTs and can be sent as bearer tokens. New
  // sb_secret_* keys must only be passed through the apikey header.
  if (!secretKey.startsWith("sb_")) {
    headers.Authorization = `Bearer ${secretKey}`;
  }

  return headers;
}

function cleanPlayerName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const playerName = value.trim().replace(/\s+/g, " ");
  if (playerName.length < 2 || playerName.length > MAX_NAME_LENGTH) return null;
  return playerName;
}

function leaderboardUnavailable() {
  return NextResponse.json(
    { error: "Leaderboard is not configured yet." },
    { status: 503 }
  );
}

async function logSupabaseError(operation: string, response: Response) {
  const detail = await response.text();
  console.error(`Supabase ${operation} failed (${response.status}):`, detail);
}

function scoreWriteError(status: number) {
  if (status === 401 || status === 403) {
    return "Supabase rejected the score write. Check the server secret key.";
  }
  if (status === 404) {
    return "The sentinel_scores table is not available in Supabase.";
  }
  return "Could not save score.";
}

export async function GET() {
  const config = getSupabaseConfig();
  if (!config) return leaderboardUnavailable();

  const query = new URLSearchParams({
    select: "player_name,score,played_at",
    order: "score.desc,played_at.asc",
    limit: "5",
  });

  try {
    const response = await fetch(
      `${config.url}/rest/v1/sentinel_leaderboard?${query.toString()}`,
      {
        headers: supabaseHeaders(config.secretKey),
        cache: "no-store",
      }
    );

    if (!response.ok) {
      await logSupabaseError("leaderboard read", response);
      return NextResponse.json(
        { error: "Could not load leaderboard." },
        { status: response.status }
      );
    }

    return NextResponse.json(await response.json());
  } catch {
    return NextResponse.json(
      { error: "Could not load leaderboard." },
      { status: 502 }
    );
  }
}

export async function POST(request: Request) {
  const config = getSupabaseConfig();
  if (!config) return leaderboardUnavailable();

  let payload: ScorePayload;
  try {
    payload = (await request.json()) as ScorePayload;
  } catch {
    return NextResponse.json({ error: "Invalid score payload." }, { status: 400 });
  }

  const playerName = cleanPlayerName(payload.playerName);
  const score = typeof payload.score === "number" ? Math.floor(payload.score) : NaN;

  if (!playerName || !Number.isFinite(score) || score < 0 || score > MAX_SCORE) {
    return NextResponse.json({ error: "Invalid player name or score." }, { status: 400 });
  }

  try {
    const response = await fetch(`${config.url}/rest/v1/sentinel_scores`, {
      method: "POST",
      headers: {
        ...supabaseHeaders(config.secretKey),
        Prefer: "return=minimal",
      },
      body: JSON.stringify({ player_name: playerName, score }),
      cache: "no-store",
    });

    if (!response.ok) {
      await logSupabaseError("score write", response);
      return NextResponse.json(
        { error: scoreWriteError(response.status) },
        { status: response.status }
      );
    }

    return NextResponse.json({ saved: true }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Could not save score." },
      { status: 502 }
    );
  }
}
