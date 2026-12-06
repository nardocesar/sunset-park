import { NextRequest, NextResponse } from "next/server";
import { cleanMetadata, trackEvent } from "@/lib/analytics";
import { ipLimiter } from "@/lib/requestGuard";

/**
 * Só o que o navegador pode relatar. room_created, room_joined, checkout_started e
 * pass_paid são registrados pelo servidor; aceitá-los daqui deixaria forjar o funil.
 */
const ALLOWED_EVENTS = ["pass_clicked", "level_started", "level_cleared"];
const MAX_BODY = 2048;
/** Endpoint público que grava no banco: sem teto, um script enche a tabela. */
const perIp = ipLimiter(60_000, 30);

export async function POST(request: NextRequest) {
  if (!perIp(request.headers)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  try {
    const text = await request.text();
    if (text.length > MAX_BODY) {
      return NextResponse.json({ error: "Payload too large" }, { status: 413 });
    }
    const body = JSON.parse(text);
    const event = body?.event;

    if (!event || typeof event !== "string") {
      return NextResponse.json({ error: "Missing or invalid event name" }, { status: 400 });
    }

    if (!ALLOWED_EVENTS.includes(event)) {
      return NextResponse.json({ error: "Invalid event name" }, { status: 400 });
    }

    // Track the event
    await trackEvent(event, request, cleanMetadata(body.metadata));

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }
    console.error("Analytics track error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
