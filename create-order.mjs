// Creates an order record. The price is always calculated here, never taken from the browser.
import { CATALOG, CURRENCY, json, clean, newId, saveOrder, notify, orderEmail } from "./_lib.mjs";

export default async (req) => {
  if (req.method !== "POST") return json({ ok: false, error: "Method not allowed." }, 405);

  let b;
  try { b = await req.json(); } catch { return json({ ok: false, error: "Invalid request." }, 400); }

  if (b.website) return json({ ok: true, orderId: "NO-IGNORED", amountCents: 0, currency: CURRENCY }); // honeypot

  const name = clean(b.name, 100);
  const email = clean(b.email, 200);
  const phone = clean(b.phone, 30);
  const deadline = clean(b.deadline, 30);
  const instructions = clean(b.instructions, 3000);
  const method = b.method;
  const item = CATALOG[b.service];
  const qty = Number(b.qty);

  if (!name) return json({ ok: false, error: "Please enter a full name." }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ ok: false, error: "Please enter a valid email address." }, 400);
  if (!item) return json({ ok: false, error: "Please select a service." }, 400);
  if (!Number.isInteger(qty) || qty < 1 || qty > 200) return json({ ok: false, error: "Quantity must be a whole number from 1 to 200." }, 400);
  if (instructions.length < 10) return json({ ok: false, error: "Please provide specific instructions (at least 10 characters)." }, 400);
  if (!["card", "transfer", "later"].includes(method)) return json({ ok: false, error: "Please select a payment method." }, 400);
  if (b.terms !== true) return json({ ok: false, error: "The Terms & Conditions must be accepted." }, 400);

  const order = {
    id: newId(),
    createdAt: new Date().toISOString(),
    name, email, phone,
    service: b.service,
    serviceTitle: item.title,
    qty,
    unit: item.unit,
    amountCents: Math.round(item.price * 100) * qty,
    currency: CURRENCY,
    deadline,
    instructions,
    method,
    status: "new",        // new | in_progress | delivered | cancelled
    payment: "unpaid",    // unpaid | paid | refunded
    termsAccepted: true,
  };
  await saveOrder(order);

  // Card orders are announced after payment is verified. Other methods are announced now.
  if (method !== "card") {
    await notify(`New order ${order.id}: ${order.serviceTitle}`, orderEmail(order, "New order received"));
  }
  return json({ ok: true, orderId: order.id, amountCents: order.amountCents, currency: order.currency });
};
