import { NextRequest, NextResponse } from "next/server";
import { trackPageview } from "@/lib/analytics-track";

export async function POST(request: NextRequest) {
  try {
    const userAgent = request.headers.get("user-agent");
    const body = await request.json();
    const { path, referrer, utmSource, utmMedium, utmCampaign } = body;

    const country = request.headers.get("cf-ipcountry") || request.headers.get("x-vercel-ip-country") || null;
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || request.headers.get("x-real-ip");

    await trackPageview({
      path,
      referrer,
      utmSource,
      utmMedium,
      utmCampaign,
      userAgent,
      ip,
      country,
    });

    return NextResponse.json({ tracked: true }, { status: 200 });
  } catch (error) {
    console.error("Analytics pageview insert error:", error);
    if (error instanceof Error) {
      console.error("Error cause:", error.cause);
      console.error("Error stack:", error.stack);
    }
    return NextResponse.json({ error: "Failed to track" }, { status: 500 });
  }
}
