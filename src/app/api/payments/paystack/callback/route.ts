import { NextRequest, NextResponse } from "next/server";
import { verifyPaystackReference } from "@/lib/payments";
export const runtime = "nodejs";
export async function GET(request:NextRequest) {
  const reference=request.nextUrl.searchParams.get("reference")||request.nextUrl.searchParams.get("trxref");
  if(!reference) return NextResponse.redirect(new URL("/billing?payment_error=missing_reference",request.url));
  try {
    // Verify with Paystack's API; never trust the browser's return URL alone.
    await verifyPaystackReference(reference);
    return NextResponse.redirect(new URL("/billing?payment_success=1",request.url));
  } catch(error) {
    console.error("Paystack callback verification:",error);
    return NextResponse.redirect(new URL("/billing?payment_pending=1",request.url));
  }
}
