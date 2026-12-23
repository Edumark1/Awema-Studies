import assert from "node:assert/strict";
const mem = () => { const m = new Map(); return {
  async get(k){ const v=m.get(k); return v?JSON.parse(v):null; }, async set(k,v){ m.set(k,v); }, async list(){ return {blobs:[...m.keys()].map(key=>({key}))}; } }; };
globalThis.__TEST_STORES__ = { orders: mem(), stats: mem() };
process.env.ADMIN_PASSWORD = "correct-horse-battery"; process.env.PAYSTACK_SECRET_KEY="sk_test_x"; process.env.RESEND_API_KEY="re_x"; process.env.NOTIFY_EMAIL="me@example.com";
const sent = []; let paystack = null;
globalThis.fetch = async (url, opts) => {
  if (String(url).includes("resend.com")) { sent.push(JSON.parse(opts.body)); return {ok:true}; }
  if (String(url).includes("paystack.co")) return { json: async()=>paystack };
  throw new Error("unexpected fetch "+url);
};
const post = (body, headers={}) => new Request("http://x/", {method:"POST", headers:{"content-type":"application/json",...headers}, body:JSON.stringify(body)});
const get = (headers={}) => new Request("http://x/", {headers});
const create = (await import("../netlify/functions/create-order.mjs")).default;
const verify = (await import("../netlify/functions/verify-payment.mjs")).default;
const track = (await import("../netlify/functions/track.mjs")).default;
const admin = (await import("../netlify/functions/admin-data.mjs")).default;

const base = {name:"Ann",email:"ann@example.com",service:"proofread",qty:3,instructions:"Please proofread my 3 page essay <b>x</b>",method:"card",terms:true};
// validation
for (const bad of [{...base,terms:false},{...base,service:"nope"},{...base,qty:0},{...base,qty:1.5},{...base,email:"x"},{...base,instructions:"short"},{...base,method:"cash"}])
  assert.equal((await create(post(bad))).status, 400);
// price computed on the server, client "amount" ignored
let r = await (await create(post({...base, amountCents:1, price:0}))).json();
assert.equal(r.amountCents, 1500); assert.equal(sent.length, 0); // card: no email until paid
const id = r.orderId;
// verify: wrong amount rejected
paystack = {status:true,data:{status:"success",amount:100,currency:"USD",metadata:{orderId:id}}};
assert.equal((await (await verify(post({orderId:id,reference:"abc-12345"}))).json()).ok, false);
// wrong order id in metadata rejected
paystack = {status:true,data:{status:"success",amount:1500,currency:"USD",metadata:{orderId:"NO-AAAAAA-0000"}}};
assert.equal((await (await verify(post({orderId:id,reference:"abc-12345"}))).json()).ok, false);
// correct
paystack = {status:true,data:{status:"success",amount:1500,currency:"USD",metadata:{orderId:id}}};
assert.equal((await (await verify(post({orderId:id,reference:"abc-12345"}))).json()).ok, true);
assert.equal(sent.length, 1); assert.match(sent[0].html, /&lt;b&gt;x&lt;\/b&gt;/); // escaped
// non-card order sends email immediately
r = await (await create(post({...base,method:"later",service:"tutoring",qty:2}))).json();
assert.equal(r.amountCents, 1600); assert.equal(sent.length, 2);
// honeypot
assert.equal(sent.length, 2); await create(post({...base,website:"spam"})); assert.equal((await globalThis.__TEST_STORES__.orders.list()).blobs.length, 2);
// tracking
assert.equal((await track(post({event:"pageview"}))).status, 200);
assert.equal((await track(post({event:"service_order:citation"}))).status, 200);
assert.equal((await track(post({event:"<script>"}))).status, 400);
// admin auth
assert.equal((await admin(get())).status, 401);
assert.equal((await admin(get({"x-admin-password":"wrong"}))).status, 401);
const H = {"x-admin-password":"correct-horse-battery"};
let d = await (await admin(get(H))).json();
assert.equal(d.orders.length, 2); assert.equal(d.stats.totals.pageview, 1);
// update
const u = await (await admin(post({action:"update",id,payment:"refunded",status:"cancelled"},H))).json();
assert.equal(u.order.payment, "refunded");
assert.equal((await admin(post({action:"update",id,status:"bogus"},H))).status, 400);
// card charge in KES: USD price is kept on the order, Paystack must confirm the KES amount
process.env.CARD_CURRENCY = "KES"; process.env.USD_TO_KES = "130.4";
r = await (await create(post(base))).json();
assert.equal(r.currency, "KES"); assert.equal(r.amountCents, 195600);
const kes = await globalThis.__TEST_STORES__.orders.get(r.orderId);
assert.equal(kes.amountCents, 1500); assert.equal(kes.currency, "USD");
const pay = async (amount, currency) => {
  paystack = {status:true,data:{status:"success",amount,currency,metadata:{orderId:r.orderId}}};
  return (await (await verify(post({orderId:r.orderId,reference:"abc-12345"}))).json()).ok;
};
assert.equal(await pay(1500, "USD"), false);
assert.equal(await pay(1500, "KES"), false);
process.env.USD_TO_KES = "135"; // a later rate change must not affect an order already created
assert.equal(await pay(195600, "KES"), true);
// other payment methods stay in USD; an unusable rate falls back to USD
r = await (await create(post({...base,method:"transfer"}))).json(); assert.equal(r.currency, "USD"); assert.equal(r.amountCents, 1500);
process.env.USD_TO_KES = "abc"; r = await (await create(post(base))).json(); assert.equal(r.currency, "USD"); assert.equal(r.amountCents, 1500);
process.env.ADMIN_PASSWORD = "short"; assert.equal((await admin(get({"x-admin-password":"short"}))).status, 401);
console.log("ALL TESTS PASSED");
