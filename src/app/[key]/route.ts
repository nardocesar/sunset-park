import { NextRequest, NextResponse } from "next/server";

function getIndexNowKey(): string {
  return process.env.INDEXNOW_KEY || "7c8f9a2e4b1d3f5a6c8e9b0d2f4a6c8e";
}

/**
 * IndexNow key verification file
 * Serves the IndexNow key at /<key>.txt
 * https://www.indexnow.org/documentation
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ key: string }> }
) {
  const { key } = await params;
  const indexNowKey = getIndexNowKey();

  // Only serve the key file for the correct key
  if (key === indexNowKey) {
    return new NextResponse(indexNowKey, {
      headers: {
        "Content-Type": "text/plain",
        "Cache-Control": "public, max-age=86400", // Cache for 1 day
      },
    });
  }

  // Return 404 for any other key
  return new NextResponse("Not Found", { status: 404 });
}
