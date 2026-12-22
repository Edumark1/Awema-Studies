// Confirms a Paystack card payment against the stored order before marking it paid.
import { json, ID_RE, loadOrder, saveOrder, notify, orderEmail } from "./_lib.mjs";

export default async (req) => {
  if (req.method !== "POST") return json({ ok: false }, 405);
  let b;
  try { b = await req.json(); } catch { return json({ ok: false }, 400); }

  const { orderId, reference } = b;
  if (!ID_RE.test(String(orderId)) || !/^[A-Za-z0-9_.=-]{5,100}$/.test(String(reference))) return json({ ok: false }, 400);

  const order = await loadOrder(orderId);
  if (!order) return json({ ok: false }, 404);
  if (order.payment === "paid") return json({ ok: true }); // already confirmed

  try {
    const res = await fetch("https://api.paystack.co/transaction/verify/" + encodeURIComponent(reference), {
      headers: { Authorization: "Bearer " + process.env.PAYSTACK_SECRET_KEY },
    });
    const body = await res.json();
    const t = body && body.data;
    const valid =
      body.status === true && t &&
      t.status === "success" &&
      Number(t.amount) === (order.chargeAmountCents ?? order.amountCents) &&
      String(t.currency).toUpperCase() === (order.chargeCurrency ?? order.currency) &&
      t.metadata && t.metadata.orderId === order.id;

    if (!valid) return json({ ok: false });

    order.payment = "paid";
    order.paidAt = new Date().toISOString();
    order.paystackRef = reference;
    await saveOrder(order);
    await notify(`Paid order ${order.id}: ${order.serviceTitle}`, orderEmail(order, "New paid order (card)"));
    return json({ ok: true });
  } catch {
    return json({ ok: false }, 502);
  }
};
