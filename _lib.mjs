// Shared helpers for all functions.
import { getStore } from "@netlify/blobs";
import { createHash, timingSafeEqual, randomBytes } from "node:crypto";
import catalog from "../../public/catalog.json" with { type: "json" };

export const CURRENCY = catalog.currency;
export const CATALOG = Object.fromEntries(
  catalog.categories.flatMap((c) => c.items.map((i) => [i.id, { ...i, category: c.name }]))
);

// globalThis.__TEST_STORES__ is only used by the local test script.
export const store = (name) =>
  globalThis.__TEST_STORES__?.[name] ?? getStore({ name, consistency: "strong" });

export const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const clean = (v, max) => String(v ?? "").replace(/\u0000/g, "").trim().slice(0, max);

export const newId = () =>
  "NO-" + Date.now().toString(36).toUpperCase() + "-" + randomBytes(2).toString("hex").toUpperCase();

export const ID_RE = /^NO-[A-Z0-9]{6,10}-[A-F0-9]{4}$/;

export const money = (cents, cur = CURRENCY) => `${cur} ${(cents / 100).toFixed(2)}`;

function safeEqual(a, b) {
  const ha = createHash("sha256").update(String(a)).digest();
  const hb = createHash("sha256").update(String(b)).digest();
  return timingSafeEqual(ha, hb);
}

export function isAdmin(req) {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw || pw.length < 10) return false; // refuse to run with a missing or weak password
  return safeEqual(req.headers.get("x-admin-password") || "", pw);
}

// Sends an email to the owner through Resend. Returns true if accepted.
export async function notify(subject, html) {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.NOTIFY_EMAIL;
  if (!key || !to) return false;
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.NOTIFY_FROM || "Awema Studies Help Orders <onboarding@resend.dev>",
        to: [to],
        subject,
        html,
      }),
    });
    return r.ok;
  } catch {
    return false;
  }
}

export function orderEmail(o, heading) {
  const row = (k, v) => `<tr><td style="padding:4px 12px 4px 0;color:#555">${esc(k)}</td><td style="padding:4px 0"><b>${esc(v)}</b></td></tr>`;
  return `<div style="font-family:Arial,sans-serif;font-size:15px;color:#1b2430">
    <h2 style="margin:0 0 12px">${esc(heading)}</h2>
    <table>${row("Order", o.id)}${row("Client", o.name)}${row("Email", o.email)}${row("Phone", o.phone || "-")}
    ${row("Service", o.serviceTitle)}${row("Quantity", `${o.qty} ${o.unit}(s)`)}${row("Total", money(o.amountCents, o.currency))}
    ${row("Payment method", o.method)}${row("Payment status", o.payment)}${row("Deadline", o.deadline || "-")}</table>
    <p style="margin:14px 0 4px;color:#555">Specific instructions:</p>
    <div style="white-space:pre-wrap;border:1px solid #dde4ee;border-radius:8px;padding:10px">${esc(o.instructions)}</div>
    <p style="color:#555">Open the admin dashboard to manage this order.</p></div>`;
}

export async function saveOrder(o) {
  await store("orders").set(o.id, JSON.stringify(o));
}
export async function loadOrder(id) {
  return store("orders").get(id, { type: "json" });
}
