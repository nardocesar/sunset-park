import { NextResponse } from "next/server";
import { isProviderEnabled } from "@/lib/payments";

export async function GET() {
  return NextResponse.json({
    abacatepay: isProviderEnabled("abacatepay"),
    stripe: isProviderEnabled("stripe"),
  });
}
