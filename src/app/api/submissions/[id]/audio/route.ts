import { NextRequest, NextResponse } from "next/server";
import { getSubmissionByIdAsync } from "@/lib/db-store";
import { checkRateLimit, clientIp, rateLimitMessage } from "@/lib/rate-limit";
import { redactSecrets, verifySameOrigin } from "@/lib/security";
import { buildExecutiveBriefingScript } from "@/lib/audio-briefing";

export const maxDuration = 60;

const DEFAULT_VOICE_ID = "21m00Tcm4TlvDq8ikWAM";
const DEFAULT_MODEL_ID = "eleven_multilingual_v2";

/** Synthesizes an on-demand MP3 executive audio briefing via ElevenLabs. Key stays strictly server-side. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const originErr = verifySameOrigin(req);
  if (originErr) return NextResponse.json({ error: originErr }, { status: 403 });

  const wait = checkRateLimit("audit", clientIp(req));
  if (wait) return NextResponse.json({ error: rateLimitMessage(wait) }, { status: 429, headers: { "Retry-After": String(wait) } });

  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  if (!apiKey || /^your_|placeholder/i.test(apiKey)) {
    return NextResponse.json(
      { error: "ELEVENLABS_API_KEY is not configured on this server." },
      { status: 503 }
    );
  }

  const { id } = await params;
  const sub = await getSubmissionByIdAsync(id);
  if (!sub) return NextResponse.json({ error: "Submission not found." }, { status: 404 });

  const text = buildExecutiveBriefingScript(sub);
  const voiceId = process.env.ELEVENLABS_VOICE_ID?.trim() || DEFAULT_VOICE_ID;
  const modelId = process.env.ELEVENLABS_MODEL_ID?.trim() || DEFAULT_MODEL_ID;

  try {
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`, {
      method: "POST",
      headers: {
        "xi-api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({
        text,
        model_id: modelId,
        voice_settings: { stability: 0.48, similarity_boost: 0.78, style: 0.15, use_speaker_boost: true },
      }),
    });

    if (!res.ok) {
      const body = redactSecrets((await res.text()).slice(0, 240), apiKey);
      return NextResponse.json({ error: `ElevenLabs returned HTTP ${res.status}: ${body}` }, { status: 502 });
    }

    const audio = await res.arrayBuffer();
    return new NextResponse(audio, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Content-Length": String(audio.byteLength),
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: redactSecrets(String(err?.message || err), apiKey) },
      { status: 502 }
    );
  }
}
