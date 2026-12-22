// Counts page views and clicks. Stores totals and per-day counts (East Africa Time).
import { json, store } from "./_lib.mjs";

const EVENT_RE = /^[a-z0-9_]{1,30}(:[a-z0-9_-]{1,30})?$/;
const MAX_KEYS = 150;

export default async (req) => {
  if (req.method !== "POST") return json({ ok: false }, 405);
  let b;
  try { b = await req.json(); } catch { return json({ ok: false }, 400); }
  const ev = String(b.event || "");
  if (!EVENT_RE.test(ev)) return json({ ok: false }, 400);

  const s = store("stats");
  const data = (await s.get("counts", { type: "json" })) || { totals: {}, daily: {} };
  if (!(ev in data.totals) && Object.keys(data.totals).length >= MAX_KEYS) return json({ ok: false }, 429);

  const day = new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 10);
  data.totals[ev] = (data.totals[ev] || 0) + 1;
  data.daily[day] = data.daily[day] || {};
  data.daily[day][ev] = (data.daily[day][ev] || 0) + 1;

  const days = Object.keys(data.daily).sort();
  for (const d of days.slice(0, Math.max(0, days.length - 35))) delete data.daily[d]; // keep ~5 weeks

  await s.set("counts", JSON.stringify(data));
  return json({ ok: true });
};
