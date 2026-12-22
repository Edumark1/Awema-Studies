// Password-protected data for the admin dashboard.
import { json, isAdmin, store, ID_RE, loadOrder, saveOrder } from "./_lib.mjs";

const STATUS = ["new", "in_progress", "delivered", "cancelled"];
const PAYMENT = ["unpaid", "paid", "refunded"];

export default async (req) => {
  if (!isAdmin(req)) {
    await new Promise((r) => setTimeout(r, 500)); // slows down password guessing
    return json({ ok: false, error: "Unauthorized" }, 401);
  }

  if (req.method === "GET") {
    const orders = store("orders");
    const { blobs } = await orders.list();
    const keys = blobs.map((b) => b.key).sort().slice(-300); // newest 300
    const all = (await Promise.all(keys.map((k) => orders.get(k, { type: "json" })))).filter(Boolean);
    all.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    const stats = (await store("stats").get("counts", { type: "json" })) || { totals: {}, daily: {} };
    return json({ ok: true, orders: all, stats });
  }

  if (req.method === "POST") {
    let b;
    try { b = await req.json(); } catch { return json({ ok: false }, 400); }
    if (b.action !== "update" || !ID_RE.test(String(b.id))) return json({ ok: false }, 400);
    const o = await loadOrder(b.id);
    if (!o) return json({ ok: false }, 404);
    if (b.status !== undefined) {
      if (!STATUS.includes(b.status)) return json({ ok: false }, 400);
      o.status = b.status;
    }
    if (b.payment !== undefined) {
      if (!PAYMENT.includes(b.payment)) return json({ ok: false }, 400);
      if (b.payment === "paid" && o.payment !== "paid") o.paidAt = new Date().toISOString();
      o.payment = b.payment;
    }
    o.updatedAt = new Date().toISOString();
    await saveOrder(o);
    return json({ ok: true, order: o });
  }
  return json({ ok: false }, 405);
};
