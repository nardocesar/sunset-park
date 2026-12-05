import { NextRequest, NextResponse } from "next/server";
import { trackEvent } from "@/lib/analytics";

const ALLOWED_EVENTS = [
  "room_created",
  "room_joined",
  "level_started",
  "level_cleared",
  "pass_clicked",
  "checkout_started",
];

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { event, metadata } = body;

    if (!event || typeof event !== "string") {
      return NextResponse.json({ error: "Missing or invalid event name" }, { status: 400 });
    }

    if (!ALLOWED_EVENTS.includes(event)) {
      return NextResponse.json({ error: "Invalid event name" }, { status: 400 });
    }

    // Track the event
    await trackEvent(event, request, metadata);

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error("Analytics track error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
