import { NextResponse } from "next/server";
import { dodoClient } from "@/lib/billing/dodo/config";
import { processDodoEvent } from "@/lib/billing/dodo/service";

export async function POST(request: Request) {
  const body = await request.text();
  if (body.length > 1_000_000) return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  let client;
  try { client = dodoClient(); }
  catch { return NextResponse.json({ error: "Webhook not configured" }, { status: 503 }); }
  let event;
  try {
    event = client.webhooks.unwrap(body, { headers: Object.fromEntries(request.headers) });
  } catch {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }
  const eventId = request.headers.get("webhook-id");
  if (!eventId) return NextResponse.json({ error: "Missing event ID" }, { status: 400 });
  try {
    await processDodoEvent(eventId, event);
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Dodo webhook processing failed", { eventId, type: event.type, error: error instanceof Error ? error.message : "Database/provider error" });
    // Dodo retries non-2xx deliveries. Never acknowledge a failed credit grant.
    return NextResponse.json({ error: "Webhook processing failed; retry delivery" }, { status: 500 });
  }
}
