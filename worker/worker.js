// Kalafemehr | کلاف مهر — Cloudflare Worker backend
// Bindings: KF (KV), BOT_TOKEN (secret), ADMIN_ID, WEBAPP_URL, WEBHOOK_SECRET

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
  "Access-Control-Allow-Headers": "content-type,authorization,x-init-data",
};
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json; charset=utf-8", ...CORS } });
const err = (m, s = 400) => json({ ok: false, error: m }, s);
const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const rand = (n = 16) => hex(crypto.getRandomValues(new Uint8Array(n)));
const fa = (n) => Number(n || 0).toLocaleString("fa-IR");

const STATUS_FA = {
  awaiting_receipt: "در انتظار فیش",
  pending: "در انتظار تایید",
  approved: "تایید شد ✅",
  rejected: "رد شد ❌",
  shipped: "ارسال شد 📦",
};

async function hmac(key, data) {
  const k = await crypto.subtle.importKey("raw", typeof key === "string" ? enc.encode(key) : key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return crypto.subtle.sign("HMAC", k, enc.encode(data));
}

async function verifyInitData(initData, botToken) {
  if (!initData) return null;
  const p = new URLSearchParams(initData);
  const hash = p.get("hash");
  if (!hash) return null;
  p.delete("hash");
  const dcs = [...p.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join("\n");
  const secret = await hmac("WebAppData", botToken);
  const calc = hex(await hmac(secret, dcs));
  if (calc !== hash) return null;
  const authDate = Number(p.get("auth_date") || 0);
  if (Date.now() / 1000 - authDate > 7 * 86400) return null;
  try { return JSON.parse(p.get("user") || "null"); } catch { return null; }
}

async function hashPassword(pw, saltHex) {
  const salt = saltHex || rand(16);
  const key = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: 100000 }, key, 256);
  return { salt, hash: hex(bits) };
}

async function tg(env, method, body) {
  const isForm = body instanceof FormData;
  const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: isForm ? {} : { "content-type": "application/json" },
    body: isForm ? body : JSON.stringify(body),
  });
  return r.json().catch(() => ({ ok: false }));
}

const getJSON = async (env, k, d = null) => (await env.KF.get(k, "json")) ?? d;
const putJSON = (env, k, v, opt) => env.KF.put(k, JSON.stringify(v), opt);

async function getProducts(env) {
  let p = await getJSON(env, "products");
  if (!p) {
    const r = await fetch(env.WEBAPP_URL.replace(/\/$/, "") + "/products.json", { cf: { cacheTtl: 0 } });
    p = r.ok ? await r.json().catch(() => []) : [];
    if (p.length) await putJSON(env, "products", p);
  }
  return p;
}
async function getSettings(env) {
  return getJSON(env, "settings", { cardNumber: "", cardHolder: "", bankName: "", shippingFee: 0, freeShippingOver: 0, notice: "", about: "", contactPhone: "", telegramId: "" });
}

async function adminAuth(req, env) {
  const t = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!t) return false;
  return !!(await env.KF.get("sess:" + t));
}

function orderText(o, settings) {
  const lines = o.items.map((i) => `• ${i.name} × ${fa(i.qty)} — ${fa(i.price * i.qty)} تومان`).join("\n");
  return (
    `🧶 سفارش ${o.id}\n` +
    `وضعیت: ${STATUS_FA[o.status] || o.status}\n\n` +
    `${lines}\n` +
    (o.shipping ? `هزینه ارسال: ${fa(o.shipping)} تومان\n` : "") +
    `💰 مبلغ کل: ${fa(o.total)} تومان\n\n` +
    `👤 گیرنده: ${o.name}\n📞 ${o.phone}\n📍 ${o.address}\n📮 کد پستی: ${o.postal}` +
    (o.note ? `\n📝 ${o.note}` : "") +
    (o.tgUser ? `\n\nتلگرام: ${o.tgUser.first_name || ""} ${o.tgUser.username ? "@" + o.tgUser.username : ""} (${o.tgUser.id})` : "")
  );
}
const decisionKb = (id) => ({ inline_keyboard: [[{ text: "✅ تایید فیش", callback_data: "ok:" + id }, { text: "❌ رد فیش", callback_data: "no:" + id }]] });

async function setOrderStatus(env, id, status) {
  const o = await getJSON(env, "order:" + id);
  if (!o) return null;
  o.status = status;
  o.updatedAt = Date.now();
  await putJSON(env, "order:" + id, o);
  if (o.tgUser?.id) {
    const msg = {
      approved: `🌸 سفارش ${o.id} تایید شد!\nپرداخت شما دریافت شد و سفارش به‌زودی با عشق بسته‌بندی و ارسال می‌شود. ممنون که کلاف مهر را انتخاب کردید 🧶`,
      rejected: `متاسفانه فیش سفارش ${o.id} تایید نشد. لطفاً برای پیگیری همین‌جا پیام بدهید.`,
      shipped: `📦 سفارش ${o.id} ارسال شد. امیدواریم از آن لذت ببرید!`,
    }[status];
    if (msg) await tg(env, "sendMessage", { chat_id: o.tgUser.id, text: msg });
  }
  return o;
}

async function handleUpdate(env, u) {
  const admin = String(env.ADMIN_ID);
  const webBtn = { inline_keyboard: [[{ text: "🧶 ورود به فروشگاه کلاف مهر", web_app: { url: env.WEBAPP_URL } }]] };

  if (u.callback_query) {
    const q = u.callback_query;
    if (String(q.from.id) !== admin) return tg(env, "answerCallbackQuery", { callback_query_id: q.id, text: "فقط مدیر" });
    const [act, id] = (q.data || "").split(":");
    const status = act === "ok" ? "approved" : act === "no" ? "rejected" : act === "ship" ? "shipped" : null;
    if (!status) return;
    const o = await setOrderStatus(env, id, status);
    await tg(env, "answerCallbackQuery", { callback_query_id: q.id, text: o ? STATUS_FA[status] : "سفارش پیدا نشد" });
    if (o && q.message) {
      const kb = status === "approved" ? { inline_keyboard: [[{ text: "📦 ثبت ارسال", callback_data: "ship:" + id }]] } : { inline_keyboard: [] };
      const caption = orderText(o).slice(0, 1000);
      if (q.message.photo || q.message.document) await tg(env, "editMessageCaption", { chat_id: q.message.chat.id, message_id: q.message.message_id, caption, reply_markup: kb });
      else await tg(env, "editMessageText", { chat_id: q.message.chat.id, message_id: q.message.message_id, text: caption, reply_markup: kb });
    }
    return;
  }

  const m = u.message;
  if (!m) return;
  const from = String(m.from?.id || "");
  const text = m.text || "";

  if (text.startsWith("/start")) {
    await tg(env, "sendMessage", {
      chat_id: m.chat.id,
      text: "سلام! به کلاف مهر خوش آمدید 🌸\nKalafemehr — handmade knitwear\n\nکلاه، شال، دستکش و لباس‌های دست‌بافت برای نوزاد، کودک و بانوان.\nبرای دیدن محصولات دکمه زیر را بزنید. هر سوالی داشتید همین‌جا بنویسید." +
        (from === admin ? "\n\n(شما مدیر هستید: فیش‌ها و پیام مشتری‌ها اینجا می‌آید. برای جواب دادن، روی پیام مشتری Reply کنید.)" : ""),
      reply_markup: webBtn,
    });
    return;
  }

  if (from === admin) {
    const rep = m.reply_to_message;
    if (rep) {
      const target = await env.KF.get("fwd:" + rep.message_id);
      if (target) {
        await tg(env, "copyMessage", { chat_id: target, from_chat_id: m.chat.id, message_id: m.message_id });
        await tg(env, "sendMessage", { chat_id: m.chat.id, text: "✓ برای مشتری ارسال شد", reply_to_message_id: m.message_id });
        return;
      }
    }
    return;
  }

  // customer message -> forward to admin
  const f = await tg(env, "forwardMessage", { chat_id: admin, from_chat_id: m.chat.id, message_id: m.message_id });
  const info = await tg(env, "sendMessage", {
    chat_id: admin,
    text: `💬 پیام از ${m.from.first_name || ""} ${m.from.username ? "@" + m.from.username : ""} (${m.from.id})\nبرای پاسخ روی همین پیام یا پیام بالا Reply کنید.`,
  });
  for (const r of [f, info]) if (r?.ok) await env.KF.put("fwd:" + r.result.message_id, String(m.chat.id), { expirationTtl: 60 * 86400 });
  await tg(env, "sendMessage", { chat_id: m.chat.id, text: "پیام شما به کلاف مهر رسید 🌸 به‌زودی پاسخ می‌دهیم." });
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const path = url.pathname;
    if (req.method === "OPTIONS") return new Response(null, { headers: CORS });

    try {
      if (path === "/tg/" + env.WEBHOOK_SECRET && req.method === "POST") {
        const u = await req.json();
        ctx.waitUntil(handleUpdate(env, u).catch((e) => console.log("upd err", e)));
        return new Response("ok");
      }

      if (path.startsWith("/img/")) {
        const { value, metadata } = await env.KF.getWithMetadata("img:" + path.slice(5), "arrayBuffer");
        if (!value) return new Response("not found", { status: 404 });
        return new Response(value, { headers: { "content-type": metadata?.type || "image/jpeg", "cache-control": "public, max-age=31536000", ...CORS } });
      }

      if (path === "/" || path === "/health") return json({ ok: true, shop: "Kalafemehr" });

      // ---------- public ----------
      if (path === "/api/products" && req.method === "GET") return json({ ok: true, products: (await getProducts(env)).filter((p) => p.active !== false) });

      if (path === "/api/config" && req.method === "GET") {
        const s = await getSettings(env);
        return json({ ok: true, shippingFee: s.shippingFee || 0, freeShippingOver: s.freeShippingOver || 0, notice: s.notice || "", about: s.about || "", contactPhone: s.contactPhone || "", telegramId: s.telegramId || "", cardReady: !!s.cardNumber });
      }

      if (path === "/api/order" && req.method === "POST") {
        const user = await verifyInitData(req.headers.get("x-init-data"), env.BOT_TOKEN);
        const b = await req.json();
        const phone = String(b.phone || "").trim(), name = String(b.name || "").trim(), address = String(b.address || "").trim(), postal = String(b.postal || "").replace(/\D/g, "");
        if (!/^(\+98|0098|0)?9\d{9}$/.test(phone.replace(/[\s-]/g, "").replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)))) return err("شماره موبایل معتبر نیست");
        if (name.length < 3) return err("نام و نام خانوادگی گیرنده را کامل بنویسید");
        if (address.length < 10) return err("آدرس دقیق را کامل بنویسید");
        if (postal.length !== 10) return err("کد پستی باید ۱۰ رقم باشد");
        const products = await getProducts(env);
        const items = [];
        for (const it of b.items || []) {
          const p = products.find((x) => x.id === it.id && x.active !== false);
          const qty = Math.max(1, Math.min(20, parseInt(it.qty) || 1));
          if (!p) return err("یکی از محصولات دیگر موجود نیست");
          if (!p.price) return err(`قیمت «${p.name_fa}» هنوز ثبت نشده`);
          let variant = "";
          if (p.variants?.length) {
            const v = p.variants.find((x) => x.name === it.variant) || null;
            if (!v) return err(`رنگ «${p.name_fa}» را انتخاب کنید`);
            if (v.soldOut) return err(`رنگ ${v.name} «${p.name_fa}» تمام شده`);
            variant = v.name;
          }
          items.push({ id: p.id, name: p.name_fa + (variant ? ` (رنگ ${variant})` : ""), variant, price: p.price, qty });
        }
        if (!items.length) return err("سبد خرید خالی است");
        const s = await getSettings(env);
        if (!s.cardNumber) return err("پرداخت هنوز فعال نشده؛ لطفاً کمی بعد دوباره تلاش کنید");
        const sub = items.reduce((a, i) => a + i.price * i.qty, 0);
        const shipping = s.freeShippingOver && sub >= s.freeShippingOver ? 0 : Number(s.shippingFee || 0);
        const d = new Date();
        const id = `KM${String(d.getUTCFullYear()).slice(2)}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}-${rand(2).toUpperCase()}`;
        const o = { id, items, subtotal: sub, shipping, total: sub + shipping, phone, name, address, postal, note: String(b.note || "").slice(0, 500), tgUser: user ? { id: user.id, first_name: user.first_name, username: user.username } : null, status: "awaiting_receipt", createdAt: Date.now() };
        await putJSON(env, "order:" + id, o);
        const idx = await getJSON(env, "orders", []);
        idx.unshift(id);
        await putJSON(env, "orders", idx.slice(0, 2000));
        return json({ ok: true, order: { id, total: o.total, subtotal: sub, shipping }, card: { number: s.cardNumber, holder: s.cardHolder, bank: s.bankName } });
      }

      let mm = path.match(/^\/api\/order\/([\w-]+)\/receipt$/);
      if (mm && req.method === "POST") {
        const o = await getJSON(env, "order:" + mm[1]);
        if (!o) return err("سفارش پیدا نشد", 404);
        if (!["awaiting_receipt", "rejected"].includes(o.status)) return err("فیش این سفارش قبلاً ثبت شده");
        const fd = await req.formData();
        const file = fd.get("receipt");
        if (!file || typeof file === "string") return err("تصویر فیش را انتخاب کنید");
        if (file.size > 10 * 1024 * 1024) return err("حجم فیش زیاد است (حداکثر ۱۰ مگابایت)");
        const t = new FormData();
        t.append("chat_id", String(env.ADMIN_ID));
        o.status = "pending";
        t.append("caption", orderText(o).slice(0, 1000));
        t.append("reply_markup", JSON.stringify(decisionKb(o.id)));
        const isImg = (file.type || "").startsWith("image/");
        t.append(isImg ? "photo" : "document", file, file.name || "receipt.jpg");
        let r = await tg(env, isImg ? "sendPhoto" : "sendDocument", t);
        if (!r.ok && isImg) {
          const t2 = new FormData();
          for (const [k, v] of t.entries()) if (k !== "photo") t2.append(k, v);
          t2.append("document", file, file.name || "receipt.jpg");
          r = await tg(env, "sendDocument", t2);
        }
        if (!r.ok) return err("ارسال فیش ناموفق بود، دوباره تلاش کنید", 502);
        o.receiptMsg = r.result.message_id;
        o.receiptAt = Date.now();
        await putJSON(env, "order:" + o.id, o);
        if (o.tgUser?.id) await tg(env, "sendMessage", { chat_id: o.tgUser.id, text: `🧾 فیش سفارش ${o.id} دریافت شد.\nمبلغ: ${fa(o.total)} تومان\nپس از تایید پرداخت، خبرتان می‌کنیم 🌸` });
        return json({ ok: true, status: o.status });
      }

      if (path === "/api/my-orders" && req.method === "GET") {
        const user = await verifyInitData(req.headers.get("x-init-data"), env.BOT_TOKEN);
        if (!user) return json({ ok: true, orders: [] });
        const idx = await getJSON(env, "orders", []);
        const out = [];
        for (const id of idx.slice(0, 300)) {
          const o = await getJSON(env, "order:" + id);
          if (o?.tgUser?.id === user.id) out.push({ id: o.id, total: o.total, status: o.status, createdAt: o.createdAt, items: o.items });
          if (out.length >= 20) break;
        }
        return json({ ok: true, orders: out });
      }

      // ---------- admin ----------
      if (path === "/api/admin/status" && req.method === "GET") {
        const user = await verifyInitData(req.headers.get("x-init-data"), env.BOT_TOKEN);
        const pw = await env.KF.get("admin_pw", "json");
        return json({ ok: true, passwordSet: !!pw, isAdminUser: !!user && String(user.id) === String(env.ADMIN_ID) });
      }

      if (path === "/api/admin/login" && req.method === "POST") {
        const { password } = await req.json();
        if (!password || String(password).length < 6) return err("رمز باید حداقل ۶ کاراکتر باشد");
        const ip = req.headers.get("cf-connecting-ip") || "x";
        const fails = Number((await env.KF.get("fail:" + ip)) || 0);
        if (fails >= 8) return err("تلاش زیاد؛ ۱۵ دقیقه بعد دوباره امتحان کنید", 429);
        let pw = await env.KF.get("admin_pw", "json");
        if (!pw) {
          const user = await verifyInitData(req.headers.get("x-init-data"), env.BOT_TOKEN);
          if (!user || String(user.id) !== String(env.ADMIN_ID)) return err("تعیین رمز فقط از داخل تلگرامِ مدیر ممکن است", 403);
          pw = await hashPassword(String(password));
          await env.KF.put("admin_pw", JSON.stringify(pw));
        } else {
          const h = await hashPassword(String(password), pw.salt);
          if (h.hash !== pw.hash) {
            await env.KF.put("fail:" + ip, String(fails + 1), { expirationTtl: 900 });
            return err("رمز اشتباه است", 401);
          }
        }
        const token = rand(24);
        await env.KF.put("sess:" + token, "1", { expirationTtl: 7 * 86400 });
        return json({ ok: true, token });
      }

      if (path.startsWith("/api/admin/")) {
        if (!(await adminAuth(req, env))) return err("ابتدا وارد پنل شوید", 401);

        if (path === "/api/admin/products" && req.method === "GET") return json({ ok: true, products: await getProducts(env) });
        if (path === "/api/admin/products" && req.method === "PUT") {
          const list = await req.json();
          if (!Array.isArray(list)) return err("bad");
          await putJSON(env, "products", list);
          return json({ ok: true });
        }
        if (path === "/api/admin/product" && req.method === "POST") {
          const p = await req.json();
          const list = await getProducts(env);
          if (!p.id) p.id = Math.max(0, ...list.map((x) => x.id)) + 1;
          const clean = {
            id: Number(p.id), name_fa: String(p.name_fa || "").slice(0, 80), name_en: String(p.name_en || "").slice(0, 80),
            category: p.category || "women", type: p.type || "hat", price: Math.max(0, parseInt(p.price) || 0),
            stock: Math.max(0, parseInt(p.stock) || 0), active: p.active !== false, desc_fa: String(p.desc_fa || "").slice(0, 1500),
            desc_en: String(p.desc_en || "").slice(0, 1500),
            age: String(p.age || "").slice(0, 100), yarn: String(p.yarn || "").slice(0, 150), material: String(p.material || "").slice(0, 150),
            size: String(p.size || "").slice(0, 300), colors: String(p.colors || "").slice(0, 150), care: String(p.care || "").slice(0, 300),
            madeIn: String(p.madeIn || "").slice(0, 100),
            specs: Array.isArray(p.specs) ? p.specs.filter((x) => x && x.k).slice(0, 15).map((x) => ({ k: String(x.k).slice(0, 60), v: String(x.v || "").slice(0, 200) })) : [],
            variants: Array.isArray(p.variants) ? p.variants.filter((v) => v && v.name).slice(0, 12).map((v) => ({ name: String(v.name).slice(0, 40), hex: String(v.hex || "#cccccc").slice(0, 9), images: Array.isArray(v.images) ? v.images.slice(0, 12) : [], soldOut: !!v.soldOut })) : [],
            images: Array.isArray(p.images) ? p.images.slice(0, 12) : [],
          };
          const i = list.findIndex((x) => x.id === clean.id);
          if (i >= 0) list[i] = clean; else list.push(clean);
          await putJSON(env, "products", list);
          return json({ ok: true, product: clean });
        }
        mm = path.match(/^\/api\/admin\/product\/(\d+)$/);
        if (mm && req.method === "DELETE") {
          const list = (await getProducts(env)).filter((x) => x.id !== Number(mm[1]));
          await putJSON(env, "products", list);
          return json({ ok: true });
        }
        if (path === "/api/admin/image" && req.method === "POST") {
          const fd = await req.formData();
          const f = fd.get("image");
          if (!f || typeof f === "string") return err("no file");
          if (f.size > 8 * 1024 * 1024) return err("حداکثر ۸ مگابایت");
          const key = rand(10);
          await env.KF.put("img:" + key, await f.arrayBuffer(), { metadata: { type: f.type || "image/jpeg" } });
          return json({ ok: true, url: `${url.origin}/img/${key}` });
        }
        if (path === "/api/admin/settings" && req.method === "GET") return json({ ok: true, settings: await getSettings(env) });
        if (path === "/api/admin/settings" && req.method === "PUT") {
          const b = await req.json();
          const s = await getSettings(env);
          for (const k of ["cardNumber", "cardHolder", "bankName", "notice", "contactPhone", "telegramId"]) if (k in b) s[k] = String(b[k] || "").slice(0, 200);
          if ("about" in b) s.about = String(b.about || "").slice(0, 3000);
          if (s.telegramId) s.telegramId = s.telegramId.replace(/^https?:\/\/t\.me\//, "").replace(/^@/, "").trim();
          for (const k of ["shippingFee", "freeShippingOver"]) if (k in b) s[k] = Math.max(0, parseInt(b[k]) || 0);
          if (s.cardNumber) s.cardNumber = s.cardNumber.replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[^\d]/g, "").replace(/(\d{4})(?=\d)/g, "$1-");
          await putJSON(env, "settings", s);
          return json({ ok: true, settings: s });
        }
        if (path === "/api/admin/password" && req.method === "POST") {
          const { password } = await req.json();
          if (!password || String(password).length < 6) return err("رمز باید حداقل ۶ کاراکتر باشد");
          await env.KF.put("admin_pw", JSON.stringify(await hashPassword(String(password))));
          return json({ ok: true });
        }
        if (path === "/api/admin/orders" && req.method === "GET") {
          const idx = await getJSON(env, "orders", []);
          const out = [];
          for (const id of idx.slice(0, 100)) { const o = await getJSON(env, "order:" + id); if (o) out.push(o); }
          return json({ ok: true, orders: out });
        }
        mm = path.match(/^\/api\/admin\/order\/([\w-]+)\/status$/);
        if (mm && req.method === "POST") {
          const { status } = await req.json();
          if (!STATUS_FA[status]) return err("bad status");
          const o = await setOrderStatus(env, mm[1], status);
          return o ? json({ ok: true, order: o }) : err("not found", 404);
        }
        if (path === "/api/admin/logout" && req.method === "POST") {
          const t = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
          await env.KF.delete("sess:" + t);
          return json({ ok: true });
        }
      }
      return err("not found", 404);
    } catch (e) {
      return err("خطای سرور: " + (e?.message || e), 500);
    }
  },
};
