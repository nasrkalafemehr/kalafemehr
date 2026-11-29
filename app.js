/* Kalafemehr | کلاف مهر — Telegram Mini App */
const API = "https://kalafemehr.kalafemehr.workers.dev";
const ADMIN_TG_ID = 5621819825;
const TG = window.Telegram?.WebApp;
const initData = TG?.initData || "";
try { TG?.ready(); TG?.expand(); TG?.setHeaderColor?.("#FBF5EE"); TG?.setBackgroundColor?.("#FBF5EE"); } catch (e) {}

const CATS = [
  { k: "all", fa: "همه", en: "All", em: "🧶" },
  { k: "baby", fa: "نوزاد", en: "Baby", em: "🍼" },
  { k: "kids", fa: "کودک", en: "Kids", em: "🧸" },
  { k: "women", fa: "بانوان", en: "Women", em: "🌸" },
  { k: "men", fa: "آقایان", en: "Men", em: "🧢" },
];
const TYPES = [
  { k: "all", fa: "همه", en: "All" },
  { k: "hat", fa: "کلاه و برت", en: "Hats" },
  { k: "shawl", fa: "شال", en: "Shawls" },
  { k: "scarf", fa: "شال‌گردن", en: "Scarves" },
  { k: "gloves", fa: "دستکش", en: "Gloves" },
  { k: "clothing", fa: "لباس", en: "Clothing" },
  { k: "set", fa: "ست", en: "Sets" },
];
const STATUS = { awaiting_receipt: "در انتظار فیش", pending: "در انتظار تایید", approved: "تایید شد", rejected: "رد شد", shipped: "ارسال شد" };

const S = { products: [], cat: "all", type: "all", cart: JSON.parse(localStorage.getItem("km_cart") || "[]"), config: {}, adminToken: sessionStorage.getItem("km_admin") || "" };

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fa = (n) => Number(n || 0).toLocaleString("fa-IR");
const toman = (n) => `${fa(n)} تومان`;
const toEn = (s) => String(s || "").replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
const imgUrl = (u) => (!u ? "" : /^https?:/.test(u) ? u : u);
const haptic = (t = "light") => { try { TG?.HapticFeedback?.impactOccurred(t); } catch (e) {} };

function toast(m, ms = 2400) { const t = $("#toast"); t.textContent = m; t.classList.remove("hidden"); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.add("hidden"), ms); }

async function api(path, { method = "GET", body, form, admin } = {}) {
  const h = { "x-init-data": initData };
  if (admin) h.authorization = "Bearer " + S.adminToken;
  if (body) h["content-type"] = "application/json";
  const r = await fetch(API + path, { method, headers: h, body: form || (body ? JSON.stringify(body) : undefined) });
  const j = await r.json().catch(() => ({ ok: false, error: "خطای ارتباط" }));
  if (r.status === 401 && admin) { S.adminToken = ""; sessionStorage.removeItem("km_admin"); }
  if (!j.ok) throw new Error(j.error || "خطا");
  return j;
}

/* ---------- data ---------- */
async function loadProducts() {
  try { const j = await api("/api/products"); S.products = j.products; }
  catch (e) { try { S.products = (await (await fetch("products.json?" + Date.now())).json()).filter((p) => p.active !== false); } catch (e2) { S.products = []; } }
  try { S.config = await api("/api/config"); } catch (e) {}
}
const saveCart = () => { localStorage.setItem("km_cart", JSON.stringify(S.cart)); updateCartBadge(); };
function updateCartBadge() { const n = S.cart.reduce((a, i) => a + i.qty, 0); const b = $("#cartCount"); b.textContent = fa(n); b.classList.toggle("hidden", !n); }
const prod = (id) => S.products.find((p) => p.id === id);
const cover = (p) => imgUrl(p.images?.[0] || p.variants?.[0]?.images?.[0]);

/* ---------- home ---------- */
function renderHome() {
  const heroP = prod(8) || S.products[0];
  const heroImg = heroP ? imgUrl(heroP.images[2] || heroP.images[0]) : "";
  const list = S.products.filter((p) => (S.cat === "all" || p.category === S.cat) && (S.type === "all" || p.type === S.type));
  const counts = (k, f) => S.products.filter((p) => k === "all" || p[f] === k).length;
  $("#view").innerHTML = `
    <section class="hero">${heroImg ? `<img src="${esc(heroImg)}" alt="">` : ""}
      <div class="txt"><div class="en">Handmade knitwear · since love</div><h1>بافته با دست،<br>پیچیده در مهر</h1><p>کلاه، شال، دستکش و لباس برای نوزاد، کودک و بانوان</p></div>
    </section>
    <svg class="loopdeco" viewBox="0 0 400 34" preserveAspectRatio="none"><path d="M0 17 C 30 -4, 40 38, 70 17 S 110 -4, 140 17 S 180 38, 210 17 S 250 -4, 280 17 S 320 38, 350 17 S 390 -4, 400 17" fill="none" stroke="#B9D3E6" stroke-width="2.5" stroke-linecap="round"/></svg>
    ${S.config.notice ? `<div class="note" style="margin:0 16px">${esc(S.config.notice)}</div>` : ""}
    <div class="section-title"><h2>برای چه کسی؟</h2><span>Shop by</span></div>
    <div class="cats">${CATS.filter((c) => c.k !== "all" && counts(c.k, "category")).map((c) => `<button class="cat ${S.cat === c.k ? "on" : ""}" data-cat="${c.k}"><div class="em">${c.em}</div><b>${c.fa}</b><small>${c.en}</small></button>`).join("")}</div>
    <div class="section-title"><h2>${S.cat === "all" ? "همه بافتنی‌ها" : CATS.find((c) => c.k === S.cat).fa}</h2><span>${fa(list.length)} محصول</span></div>
    <div class="chips">${TYPES.filter((t) => t.k === "all" || S.products.some((p) => p.type === t.k && (S.cat === "all" || p.category === S.cat))).map((t) => `<button class="chip ${S.type === t.k ? "on" : ""}" data-type="${t.k}">${t.fa}<small>${t.en}</small></button>`).join("")}</div>
    <div class="grid">${list.map((p, i) => card(p, i)).join("") || `<div class="empty" style="grid-column:1/-1">فعلاً محصولی در این دسته نیست</div>`}</div>`;
  $("#view").querySelectorAll("[data-cat]").forEach((b) => (b.onclick = () => { haptic(); S.cat = S.cat === b.dataset.cat ? "all" : b.dataset.cat; S.type = "all"; renderHome(); }));
  $("#view").querySelectorAll("[data-type]").forEach((b) => (b.onclick = () => { haptic(); S.type = b.dataset.type; renderHome(); }));
  $("#view").querySelectorAll("[data-pid]").forEach((b) => (b.onclick = () => openProduct(+b.dataset.pid)));
}
function card(p, i) {
  const n = (p.images?.length || 0);
  return `<button class="card" data-pid="${p.id}" style="animation-delay:${Math.min(i, 12) * 40}ms">
    <div class="ph"><img loading="lazy" src="${esc(cover(p))}" alt="${esc(p.name_fa)}">
      ${p.variants?.length ? `<div class="dots">${p.variants.slice(0, 5).map((v) => `<i style="background:${esc(v.hex)}"></i>`).join("")}</div>` : ""}
      ${n > 1 ? `<span class="badge">${fa(n)} عکس</span>` : ""}</div>
    <div class="info"><h3>${esc(p.name_fa)}</h3><div class="en">${esc(p.name_en)}</div>
      <div class="price ${p.price ? "" : "soon"}">${p.price ? toman(p.price) : "قیمت به‌زودی"}</div></div></button>`;
}

/* ---------- sheet ---------- */
function openSheet(html, { full = false } = {}) {
  const sh = $("#sheet"), body = $("#sheetBody");
  body.className = "sheet-body" + (full ? " full" : "");
  body.innerHTML = `<button class="close" id="shClose">✕</button>` + html;
  sh.classList.remove("hidden");
  document.body.style.overflow = "hidden";
  body.scrollTop = 0;
  $("#shClose").onclick = closeSheet;
  $(".sheet-bg").onclick = closeSheet;
  try { TG?.BackButton.show(); } catch (e) {}
  return body;
}
function closeSheet() { $("#sheet").classList.add("hidden"); document.body.style.overflow = ""; try { TG?.BackButton.hide(); } catch (e) {} }
try { TG?.BackButton.onClick(closeSheet); } catch (e) {}

/* ---------- product ---------- */
function openProduct(id) {
  const p = prod(id); if (!p) return;
  haptic();
  let vi = p.variants?.length ? p.variants.findIndex((v) => !v.soldOut) : -1;
  const specs = [["سن مناسب", p.age], ["سایز و اندازه", p.size], ["نوع کاموا", p.yarn], ["جنس", p.material], ["رنگ", p.colors], ["شستشو و نگهداری", p.care], ...(p.specs || []).map((s) => [s.k, s.v])].filter(([, v]) => v);
  const draw = () => {
    const imgs = (vi >= 0 && p.variants[vi].images?.length ? p.variants[vi].images : p.images) || [];
    const b = openSheet(`
      <div class="gallery" id="gal">${imgs.map((u) => `<img src="${esc(imgUrl(u))}" alt="">`).join("")}</div>
      ${imgs.length > 1 ? `<div class="gdots" id="gd">${imgs.map((_, i) => `<i class="${i ? "" : "on"}"></i>`).join("")}</div>` : ""}
      <div class="pd">
        <h2>${esc(p.name_fa)}</h2><div class="en">${esc(p.name_en)}</div>
        <div class="price">${p.price ? toman(p.price) : `<span style="color:var(--muted);font-size:15px">قیمت به‌زودی اعلام می‌شود</span>`}</div>
        ${p.variants?.length ? `<div class="lbl">انتخاب رنگ · Color${vi >= 0 ? `: <span style="font-weight:500">${esc(p.variants[vi].name)}</span>` : ""}</div>
          <div class="swatches">${p.variants.map((v, i) => `<button class="sw ${i === vi ? "on" : ""} ${v.soldOut ? "out" : ""}" data-v="${i}"><i style="background:${esc(v.hex)}"></i>${esc(v.name)}</button>`).join("")}</div>` : ""}
        ${p.desc_fa ? `<p class="desc">${esc(p.desc_fa)}</p>` : ""}
        ${specs.length ? `<dl class="specs">${specs.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : ""}
        ${p.desc_en ? `<p class="desc ltr" style="font-size:13px;color:var(--muted)">${esc(p.desc_en)}</p>` : ""}
      </div>
      <div class="sticky-cta"><button class="btn rose" id="addBtn" ${p.price && (vi >= 0 || !p.variants?.length) ? "" : "disabled"}>${!p.price ? "قیمت هنوز ثبت نشده" : vi < 0 && p.variants?.length ? "این محصول فعلاً تمام شده" : "🧺 افزودن به سبد · Add to cart"}</button></div>`);
    const gal = $("#gal", b), gd = $("#gd", b);
    if (gal && gd) gal.onscroll = () => { const i = Math.round(Math.abs(gal.scrollLeft) / gal.clientWidth); gd.querySelectorAll("i").forEach((d, j) => d.classList.toggle("on", i === j)); };
    b.querySelectorAll("[data-v]").forEach((s) => (s.onclick = () => { const i = +s.dataset.v; if (p.variants[i].soldOut) return toast("این رنگ فعلاً تمام شده"); vi = i; haptic(); draw(); }));
    $("#addBtn", b).onclick = () => {
      const variant = vi >= 0 ? p.variants[vi].name : "";
      const ex = S.cart.find((c) => c.id === p.id && (c.variant || "") === variant);
      if (ex) ex.qty++; else S.cart.push({ id: p.id, variant, qty: 1 });
      saveCart(); haptic("medium"); toast("به سبد اضافه شد 🌸"); closeSheet();
    };
  };
  draw();
}

/* ---------- cart & checkout ---------- */
function cartLines() {
  return S.cart.map((c) => { const p = prod(c.id); if (!p) return null; const v = p.variants?.find((x) => x.name === c.variant); return { ...c, p, img: imgUrl(v?.images?.[0] || cover(p)), price: p.price || 0 }; }).filter(Boolean);
}
function totals() {
  const sub = cartLines().reduce((a, l) => a + l.price * l.qty, 0);
  const fee = S.config.freeShippingOver && sub >= S.config.freeShippingOver ? 0 : Number(S.config.shippingFee || 0);
  return { sub, fee, total: sub + fee };
}
function openCart() {
  const lines = cartLines();
  if (!lines.length) return openSheet(`<div class="wrap"><div class="grab"></div><div class="ok-ill">🧺</div><p class="empty">سبد خرید خالی است<br><small>Your basket is empty</small></p><button class="btn ghost" onclick="closeSheet()">دیدن محصولات</button></div>`);
  const t = totals();
  const b = openSheet(`<div class="wrap"><div class="grab"></div><h2>سبد خرید <small style="font-family:var(--body);font-size:13px;color:var(--muted)">Basket</small></h2>
    ${lines.map((l, i) => `<div class="ci"><img src="${esc(l.img)}" alt=""><div class="t"><b>${esc(l.p.name_fa)}</b><small>${l.variant ? "رنگ " + esc(l.variant) + " · " : ""}${toman(l.price)}</small></div>
      <div class="qty"><button data-q="${i}" data-d="1">+</button><span>${fa(l.qty)}</span><button data-q="${i}" data-d="-1">${l.qty > 1 ? "−" : "🗑"}</button></div></div>`).join("")}
    <div class="sum"><div><span>جمع کالاها</span><span>${toman(t.sub)}</span></div><div><span>هزینه ارسال</span><span>${t.fee ? toman(t.fee) : "رایگان"}</span></div><div class="tot"><span>مبلغ کل</span><span>${toman(t.total)}</span></div></div>
    <button class="btn" id="goCheckout">ادامه و ثبت اطلاعات ارسال ←</button></div>`);
  b.querySelectorAll("[data-q]").forEach((x) => (x.onclick = () => { const l = S.cart[+x.dataset.q]; l.qty += +x.dataset.d; if (l.qty < 1) S.cart.splice(+x.dataset.q, 1); saveCart(); haptic(); openCart(); }));
  $("#goCheckout", b).onclick = openCheckout;
}
function openCheckout() {
  const saved = JSON.parse(localStorage.getItem("km_addr") || "{}");
  const t = totals();
  const b = openSheet(`<div class="wrap"><div class="grab"></div><div class="steps"><i class="on"></i><i></i><i></i></div>
    <h2>اطلاعات ارسال</h2>
    <div class="field"><label>نام و نام خانوادگی گیرنده <small>Recipient name</small></label><input class="in" id="f_name" value="${esc(saved.name || "")}" autocomplete="name"></div>
    <div class="field"><label>شماره موبایل <small>Phone</small></label><input class="in ltr" id="f_phone" inputmode="tel" placeholder="09xxxxxxxxx" value="${esc(saved.phone || "")}"></div>
    <div class="field"><label>آدرس دقیق پستی <small>استان، شهر، خیابان، کوچه، پلاک، واحد</small></label><textarea class="in" id="f_addr">${esc(saved.address || "")}</textarea></div>
    <div class="field"><label>کد پستی ۱۰ رقمی <small>Postal code</small></label><input class="in ltr" id="f_postal" inputmode="numeric" maxlength="12" value="${esc(saved.postal || "")}"></div>
    <div class="field"><label>توضیحات <small>(اختیاری)</small></label><input class="in" id="f_note" placeholder="مثلاً سایز یا زمان تحویل"></div>
    <div class="sum"><div class="tot" style="border:0;margin:0;padding:0"><span>مبلغ قابل پرداخت</span><span>${toman(t.total)}</span></div></div>
    <button class="btn rose" id="placeBtn">ثبت سفارش و دریافت شماره کارت</button></div>`);
  $("#placeBtn", b).onclick = async (e) => {
    const d = { name: $("#f_name").value.trim(), phone: toEn($("#f_phone").value).replace(/\s|-/g, ""), address: $("#f_addr").value.trim(), postal: toEn($("#f_postal").value).replace(/\D/g, ""), note: $("#f_note").value.trim() };
    if (d.name.length < 3) return toast("نام گیرنده را کامل بنویسید");
    if (!/^(\+98|0098|0)?9\d{9}$/.test(d.phone)) return toast("شماره موبایل معتبر نیست");
    if (d.address.length < 10) return toast("آدرس را دقیق و کامل بنویسید");
    if (d.postal.length !== 10) return toast("کد پستی باید ۱۰ رقم باشد");
    localStorage.setItem("km_addr", JSON.stringify({ name: d.name, phone: d.phone, address: d.address, postal: d.postal }));
    e.target.disabled = true; e.target.textContent = "در حال ثبت…";
    try {
      const j = await api("/api/order", { method: "POST", body: { ...d, items: S.cart.map((c) => ({ id: c.id, variant: c.variant, qty: c.qty })) } });
      openPayment(j.order, j.card);
    } catch (er) { toast(er.message, 3500); e.target.disabled = false; e.target.textContent = "ثبت سفارش و دریافت شماره کارت"; }
  };
}
function openPayment(order, card) {
  let file = null;
  const b = openSheet(`<div class="wrap"><div class="grab"></div><div class="steps"><i class="on"></i><i class="on"></i><i></i></div>
    <h2>پرداخت کارت به کارت</h2>
    <p style="margin:0;color:var(--muted)">سفارش <b class="ltr" style="display:inline-block">${esc(order.id)}</b> ثبت شد. مبلغ را به کارت زیر واریز کنید و تصویر فیش را همین‌جا بفرستید.</p>
    <div class="cardbox"><div class="amt">مبلغ: <b>${toman(order.total)}</b></div>
      <div class="num" id="cnum">${esc(card.number)}</div>
      <div style="display:flex;justify-content:space-between;align-items:center;font-size:13px"><span>${esc(card.holder || "")}${card.bank ? " · " + esc(card.bank) : ""}</span><button class="btn sm ghost" id="copyC">کپی شماره</button></div></div>
    <label class="upload" id="up"><input type="file" accept="image/*,application/pdf" id="rfile" hidden><div id="upTxt">📎 انتخاب تصویر فیش واریزی<br><small style="color:var(--muted)">Upload payment receipt</small></div><img id="prev" class="hidden" alt=""></label>
    <div class="note">پس از بررسی فیش و تایید دریافت مبلغ، سفارش شما نهایی و ارسال می‌شود و از طریق همین بات خبرتان می‌کنیم.</div>
    <button class="btn rose" id="sendR" disabled>ارسال فیش</button></div>`);
  $("#copyC", b).onclick = () => { navigator.clipboard?.writeText(toEn(card.number).replace(/\D/g, "")); toast("شماره کارت کپی شد"); };
  $("#rfile", b).onchange = (e) => {
    file = e.target.files[0]; if (!file) return;
    $("#sendR").disabled = false; $("#upTxt").innerHTML = "✓ " + esc(file.name);
    if (file.type.startsWith("image/")) { const pr = $("#prev"); pr.src = URL.createObjectURL(file); pr.classList.remove("hidden"); }
  };
  $("#sendR", b).onclick = async (e) => {
    if (!file) return;
    e.target.disabled = true; e.target.textContent = "در حال ارسال…";
    try {
      const fd = new FormData(); fd.append("receipt", await shrink(file), file.name || "receipt.jpg");
      await api(`/api/order/${order.id}/receipt`, { method: "POST", form: fd });
      S.cart = []; saveCart(); haptic("heavy");
      openSheet(`<div class="wrap" style="text-align:center"><div class="grab"></div><div class="steps"><i class="on"></i><i class="on"></i><i class="on"></i></div><div class="ok-ill">🌸</div>
        <h2>فیش شما رسید!</h2><p>سفارش <b class="ltr" style="display:inline-block">${esc(order.id)}</b> در انتظار تایید پرداخت است.<br>به‌محض تایید، از طریق بات خبرتان می‌کنیم.</p>
        <p style="color:var(--muted);font-size:13px">Your receipt was received. We'll confirm soon.</p><button class="btn" onclick="closeSheet()">بازگشت به فروشگاه</button></div>`);
    } catch (er) { toast(er.message, 3500); e.target.disabled = false; e.target.textContent = "ارسال فیش"; }
  };
}
async function shrink(file) {
  if (!file.type.startsWith("image/") || file.size < 1.5e6) return file;
  try {
    const bmp = await createImageBitmap(file); const k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas"); c.width = bmp.width * k; c.height = bmp.height * k; c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((r) => c.toBlob((b) => r(b || file), "image/jpeg", 0.85));
  } catch (e) { return file; }
}

/* ---------- my orders ---------- */
async function openOrders() {
  const b = openSheet(`<div class="wrap"><div class="grab"></div><h2>سفارش‌های من</h2><div id="ol"><div class="spin"></div></div>
    <p style="font-size:13px;color:var(--muted)">سوالی دارید؟ کافیست در چت بات پیام بدهید 💬</p></div>`);
  try {
    const j = await api("/api/my-orders");
    $("#ol", b).innerHTML = j.orders.length ? j.orders.map((o) => `<div class="order"><div class="h"><b class="ltr">${esc(o.id)}</b><span class="status ${o.status}">${STATUS[o.status] || o.status}</span></div>
      <small style="color:var(--muted)">${new Date(o.createdAt).toLocaleDateString("fa-IR")} · ${toman(o.total)}</small><div style="font-size:13px">${o.items.map((i) => esc(i.name) + " × " + fa(i.qty)).join("، ")}</div></div>`).join("") : `<p class="empty">هنوز سفارشی ثبت نکرده‌اید</p>`;
  } catch (e) { $("#ol", b).innerHTML = `<p class="empty">${esc(e.message)}</p>`; }
}

/* ================= ADMIN ================= */
async function openAdmin() {
  if (S.adminToken) return adminHome("products");
  let st = { passwordSet: true, isAdminUser: false };
  try { st = await api("/api/admin/status"); } catch (e) {}
  const first = !st.passwordSet;
  const b = openSheet(`<div class="wrap"><div class="grab"></div><div class="ok-ill">🔐</div><h2 style="text-align:center">پنل مدیریت کلاف مهر</h2>
    ${first ? (st.isAdminUser ? `<div class="note">اولین ورود: یک رمز دلخواه (حداقل ۶ کاراکتر) تعریف کنید. از این به بعد با همین رمز وارد پنل می‌شوید.</div>` : `<div class="note">رمز پنل هنوز تعریف نشده. فقط مدیر از داخل تلگرام خودش می‌تواند رمز را تعریف کند.</div>`) : ""}
    <div class="field"><label>${first ? "رمز جدید" : "رمز عبور"}</label><input class="in ltr" type="password" id="apw" autocomplete="${first ? "new-password" : "current-password"}"></div>
    ${first ? `<div class="field"><label>تکرار رمز</label><input class="in ltr" type="password" id="apw2" autocomplete="new-password"></div>` : ""}
    <button class="btn" id="alog" ${first && !st.isAdminUser ? "disabled" : ""}>${first ? "تعریف رمز و ورود" : "ورود"}</button></div>`);
  $("#alog", b).onclick = async (e) => {
    const pw = $("#apw").value;
    if (pw.length < 6) return toast("رمز حداقل ۶ کاراکتر");
    if (first && pw !== $("#apw2").value) return toast("تکرار رمز یکسان نیست");
    e.target.disabled = true;
    try { const j = await api("/api/admin/login", { method: "POST", body: { password: pw } }); S.adminToken = j.token; sessionStorage.setItem("km_admin", j.token); toast(first ? "رمز تعریف شد ✓" : "خوش آمدید"); adminHome("products"); }
    catch (er) { toast(er.message); e.target.disabled = false; }
  };
}
async function adminHome(tab) {
  const b = openSheet(`<div class="wrap"><div class="grab"></div><h2>پنل مدیریت</h2>
    <div class="tabs">${[["products", "محصولات"], ["orders", "سفارش‌ها"], ["settings", "تنظیمات"]].map(([k, t]) => `<button data-tab="${k}" class="${tab === k ? "on" : ""}">${t}</button>`).join("")}</div>
    <div id="ab"><div class="spin"></div></div></div>`, { full: true });
  b.querySelectorAll("[data-tab]").forEach((x) => (x.onclick = () => adminHome(x.dataset.tab)));
  const box = $("#ab", b);
  try {
    if (tab === "products") await adminProducts(box);
    if (tab === "orders") await adminOrders(box);
    if (tab === "settings") await adminSettings(box);
  } catch (e) { if (!S.adminToken) return openAdmin(); box.innerHTML = `<p class="empty">${esc(e.message)}</p>`; }
}
async function adminProducts(box) {
  const j = await api("/api/admin/products", { admin: true });
  S.adminProducts = j.products;
  const draw = (q = "") => {
    const list = S.adminProducts.filter((p) => !q || (p.name_fa + p.name_en + p.id).toLowerCase().includes(q.toLowerCase()));
    $("#plist").innerHTML = list.map((p) => `<button class="arow ${p.active === false ? "off" : ""}" data-e="${p.id}" style="width:100%;text-align:right"><img src="${esc(cover(p))}" alt=""><div class="t"><b>${esc(p.name_fa)}</b><small>#${p.id} · ${p.price ? toman(p.price) : "⚠️ بدون قیمت"}${p.variants?.length ? " · " + fa(p.variants.length) + " رنگ" : ""}${p.active === false ? " · مخفی" : ""}</small></div><span>✎</span></button>`).join("");
    $("#plist").querySelectorAll("[data-e]").forEach((x) => (x.onclick = () => editProduct(S.adminProducts.find((p) => p.id === +x.dataset.e))));
  };
  const noPrice = S.adminProducts.filter((p) => !p.price).length;
  box.innerHTML = `${noPrice ? `<div class="note">${fa(noPrice)} محصول هنوز قیمت ندارد و قابل خرید نیست.</div>` : ""}
    <input class="in search" id="psearch" placeholder="جستجو نام یا شماره…"><button class="btn ghost" id="newP" style="margin-bottom:10px">＋ محصول جدید</button><div id="plist"></div>`;
  $("#psearch").oninput = (e) => draw(e.target.value);
  $("#newP").onclick = () => editProduct({ id: 0, name_fa: "", name_en: "", category: "women", type: "hat", price: 0, stock: 1, active: true, desc_fa: "", desc_en: "", images: [], variants: [], specs: [] });
  draw();
}
function editProduct(p0) {
  const p = JSON.parse(JSON.stringify(p0));
  p.variants ||= []; p.specs ||= []; p.images ||= [];
  const opt = (arr, v) => arr.filter((x) => x.k !== "all").map((x) => `<option value="${x.k}" ${x.k === v ? "selected" : ""}>${x.fa}</option>`).join("");
  const imgsHtml = (arr, key) => `<div class="imgs">${arr.map((u, i) => `<div class="im"><img src="${esc(imgUrl(u))}"><button data-rm="${key}:${i}">✕</button>${i ? `<button class="mv" data-mv="${key}:${i}" title="اول">★</button>` : ""}</div>`).join("")}<label class="add">＋<input type="file" accept="image/*" multiple hidden data-up="${key}"></label></div>`;
  const draw = () => {
    const b = openSheet(`<div class="wrap"><div class="grab"></div><h2>${p.id ? "ویرایش" : "محصول جدید"} <small style="font-size:13px;color:var(--muted)">${p.id ? "#" + p.id : ""}</small></h2>
      <label class="switch"><input type="checkbox" id="e_active" ${p.active !== false ? "checked" : ""}> نمایش در فروشگاه</label>
      <div class="field"><label>نام فارسی</label><input class="in" id="e_name_fa" value="${esc(p.name_fa)}"></div>
      <div class="field"><label>نام انگلیسی</label><input class="in ltr" id="e_name_en" value="${esc(p.name_en)}"></div>
      <div class="row2"><div class="field"><label>قیمت (تومان)</label><input class="in ltr" id="e_price" inputmode="numeric" value="${p.price || ""}" placeholder="مثلاً 450000"></div>
        <div class="field"><label>موجودی</label><input class="in ltr" id="e_stock" inputmode="numeric" value="${p.stock ?? 1}"></div></div>
      <div class="row2"><div class="field"><label>برای</label><select class="in" id="e_category">${opt(CATS, p.category)}</select></div>
        <div class="field"><label>نوع</label><select class="in" id="e_type">${opt(TYPES, p.type)}</select></div></div>
      <div class="lbl">مشخصات</div>
      <div class="field"><label>سن مناسب <small>مثلاً ۶ تا ۱۲ ماه / ۳ تا ۵ سال</small></label><input class="in" id="e_age" value="${esc(p.age)}"></div>
      <div class="field"><label>سایز و اندازه <small>مثلاً دور شانه ۷۰ سانت، قد ۴۵ سانت</small></label><input class="in" id="e_size" value="${esc(p.size)}"></div>
      <div class="field"><label>نوع کاموا</label><input class="in" id="e_yarn" value="${esc(p.yarn)}" placeholder="مثلاً کاموای بیبی کاتن"></div>
      <div class="field"><label>جنس</label><input class="in" id="e_material" value="${esc(p.material)}" placeholder="مثلاً ۶۰٪ نخ پنبه، ۴۰٪ اکریلیک"></div>
      <div class="field"><label>توضیح رنگ</label><input class="in" id="e_colors" value="${esc(p.colors)}"></div>
      <div class="field"><label>شستشو و نگهداری</label><input class="in" id="e_care" value="${esc(p.care)}" placeholder="مثلاً شستشو با دست در آب ولرم"></div>
      <div class="lbl">ویژگی‌های دلخواه <small style="font-weight:400;color:var(--muted)">عنوان و مقدار</small></div>
      <div id="specs">${p.specs.map((s, i) => `<div class="kv"><input class="in" data-sk="${i}" value="${esc(s.k)}" placeholder="عنوان"><input class="in" data-sv="${i}" value="${esc(s.v)}" placeholder="مقدار"><button class="btn sm ghost" data-sd="${i}">✕</button></div>`).join("")}</div>
      <button class="btn sm ghost" id="addSpec">＋ ویژگی</button>
      <div class="field"><label>توضیحات فارسی</label><textarea class="in" id="e_desc_fa">${esc(p.desc_fa)}</textarea></div>
      <div class="field"><label>توضیحات انگلیسی <small>(اختیاری)</small></label><textarea class="in ltr" id="e_desc_en">${esc(p.desc_en || "")}</textarea></div>
      <div class="lbl">عکس‌ها <small style="font-weight:400;color:var(--muted)">★ = عکس اصلی</small></div>${imgsHtml(p.images, "main")}
      <div class="lbl" style="margin-top:16px">رنگ‌بندی <small style="font-weight:400;color:var(--muted)">اگر محصول چند رنگ دارد</small></div>
      <div id="vars">${p.variants.map((v, i) => `<div class="vbox"><div class="vh"><input type="color" data-vh="${i}" value="${esc(v.hex || "#cccccc")}"><input class="in" data-vn="${i}" value="${esc(v.name)}" placeholder="نام رنگ"><button class="btn sm ghost" data-vd="${i}">✕</button></div>
        <label class="switch" style="margin:6px 0"><input type="checkbox" data-vs="${i}" ${v.soldOut ? "checked" : ""}> این رنگ تمام شده</label>${imgsHtml(v.images || [], "v" + i)}</div>`).join("")}</div>
      <button class="btn sm ghost" id="addVar">＋ رنگ</button>
      <div class="sticky-cta" style="display:flex;gap:8px;padding-inline:0">${p.id ? `<button class="btn ghost" id="delP" style="width:auto">🗑</button>` : ""}<button class="btn rose" id="saveP">ذخیره تغییرات</button></div></div>`, { full: true });
    const sync = () => {
      for (const k of ["name_fa", "name_en", "category", "type", "age", "size", "yarn", "material", "colors", "care", "desc_fa", "desc_en"]) p[k] = $("#e_" + k, b).value.trim();
      p.price = parseInt(toEn($("#e_price", b).value).replace(/\D/g, "")) || 0;
      p.stock = parseInt(toEn($("#e_stock", b).value).replace(/\D/g, "")) || 0;
      p.active = $("#e_active", b).checked;
      b.querySelectorAll("[data-sk]").forEach((x) => (p.specs[+x.dataset.sk].k = x.value.trim()));
      b.querySelectorAll("[data-sv]").forEach((x) => (p.specs[+x.dataset.sv].v = x.value.trim()));
      b.querySelectorAll("[data-vn]").forEach((x) => (p.variants[+x.dataset.vn].name = x.value.trim()));
      b.querySelectorAll("[data-vh]").forEach((x) => (p.variants[+x.dataset.vh].hex = x.value));
      b.querySelectorAll("[data-vs]").forEach((x) => (p.variants[+x.dataset.vs].soldOut = x.checked));
    };
    const arrOf = (key) => (key === "main" ? p.images : p.variants[+key.slice(1)].images);
    $("#addSpec", b).onclick = () => { sync(); p.specs.push({ k: "", v: "" }); draw(); };
    $("#addVar", b).onclick = () => { sync(); p.variants.push({ name: "", hex: "#e9a8a0", images: [], soldOut: false }); draw(); };
    b.querySelectorAll("[data-sd]").forEach((x) => (x.onclick = () => { sync(); p.specs.splice(+x.dataset.sd, 1); draw(); }));
    b.querySelectorAll("[data-vd]").forEach((x) => (x.onclick = () => { sync(); p.variants.splice(+x.dataset.vd, 1); draw(); }));
    b.querySelectorAll("[data-rm]").forEach((x) => (x.onclick = (e) => { e.preventDefault(); sync(); const [k, i] = x.dataset.rm.split(":"); arrOf(k).splice(+i, 1); draw(); }));
    b.querySelectorAll("[data-mv]").forEach((x) => (x.onclick = (e) => { e.preventDefault(); sync(); const [k, i] = x.dataset.mv.split(":"); const a = arrOf(k); a.unshift(a.splice(+i, 1)[0]); draw(); }));
    b.querySelectorAll("[data-up]").forEach((x) => (x.onchange = async () => {
      sync(); toast("در حال آپلود…", 10000);
      try { for (const f of x.files) { const fd = new FormData(); fd.append("image", await shrink(f), f.name); const j = await api("/api/admin/image", { method: "POST", form: fd, admin: true }); arrOf(x.dataset.up).push(j.url); } toast("آپلود شد ✓"); }
      catch (e) { toast(e.message); }
      draw();
    }));
    $("#saveP", b).onclick = async (e) => {
      sync();
      if (!p.name_fa) return toast("نام فارسی لازم است");
      if (p.variants.some((v) => !v.name)) return toast("نام همه رنگ‌ها را بنویسید");
      e.target.disabled = true;
      try { await api("/api/admin/product", { method: "POST", body: p, admin: true }); toast("ذخیره شد ✓"); await loadProducts(); renderHome(); adminHome("products"); }
      catch (er) { toast(er.message); e.target.disabled = false; }
    };
    const del = $("#delP", b);
    if (del) del.onclick = async () => {
      const go = () => api("/api/admin/product/" + p.id, { method: "DELETE", admin: true }).then(async () => { toast("حذف شد"); await loadProducts(); renderHome(); adminHome("products"); }).catch((e) => toast(e.message));
      if (TG?.showConfirm) TG.showConfirm("این محصول حذف شود؟ (برای پنهان کردن موقت، تیک نمایش را بردارید)", (ok) => ok && go());
      else if (confirm("این محصول حذف شود؟")) go();
    };
  };
  draw();
}
async function adminOrders(box) {
  const j = await api("/api/admin/orders", { admin: true });
  const draw = (f) => {
    const list = j.orders.filter((o) => f === "all" || o.status === f);
    box.innerHTML = `<div class="chips" style="padding:0 0 10px">${[["all", "همه"], ["pending", "منتظر تایید"], ["approved", "تایید شده"], ["shipped", "ارسال شده"], ["awaiting_receipt", "بدون فیش"], ["rejected", "رد شده"]].map(([k, t]) => `<button class="chip ${f === k ? "on" : ""}" data-f="${k}">${t} <small>${fa(k === "all" ? j.orders.length : j.orders.filter((o) => o.status === k).length)}</small></button>`).join("")}</div>
      ${list.map((o) => `<div class="order"><div class="h"><b class="ltr">${esc(o.id)}</b><span class="status ${o.status}">${STATUS[o.status]}</span></div>
        <div style="font-size:13px;margin:4px 0">${o.items.map((i) => esc(i.name) + " × " + fa(i.qty)).join("، ")}</div>
        <div style="font-weight:800">${toman(o.total)}</div>
        <div style="font-size:13px;color:#5a4a45">👤 ${esc(o.name)} · <span class="ltr" style="display:inline-block">${esc(o.phone)}</span><br>📍 ${esc(o.address)} · 📮 ${esc(o.postal)}${o.note ? "<br>📝 " + esc(o.note) : ""}</div>
        <small style="color:var(--muted)">${new Date(o.createdAt).toLocaleString("fa-IR")}</small>
        <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap">${o.status === "pending" ? `<button class="btn sm rose" data-s="approved" data-o="${o.id}">✅ تایید</button><button class="btn sm ghost" data-s="rejected" data-o="${o.id}">❌ رد</button>` : ""}${o.status === "approved" ? `<button class="btn sm" data-s="shipped" data-o="${o.id}">📦 ثبت ارسال</button>` : ""}</div></div>`).join("") || `<p class="empty">سفارشی نیست</p>`}
      <p style="font-size:12px;color:var(--muted)">تصویر فیش‌ها در چت تلگرام شما با بات ارسال می‌شود.</p>`;
    box.querySelectorAll("[data-f]").forEach((x) => (x.onclick = () => draw(x.dataset.f)));
    box.querySelectorAll("[data-s]").forEach((x) => (x.onclick = async () => { x.disabled = true; try { const r = await api(`/api/admin/order/${x.dataset.o}/status`, { method: "POST", body: { status: x.dataset.s }, admin: true }); Object.assign(j.orders.find((o) => o.id === x.dataset.o), r.order); toast("ثبت شد ✓ — به مشتری خبر داده شد"); draw(f); } catch (e) { toast(e.message); x.disabled = false; } }));
  };
  draw("pending");
}
async function adminSettings(box) {
  const j = await api("/api/admin/settings", { admin: true });
  const s = j.settings;
  box.innerHTML = `<div class="lbl">اطلاعات کارت برای کارت به کارت</div>
    <div class="field"><label>شماره کارت</label><input class="in ltr" id="s_cardNumber" inputmode="numeric" value="${esc(s.cardNumber)}" placeholder="---- ---- ---- ----"></div>
    <div class="row2"><div class="field"><label>نام صاحب کارت</label><input class="in" id="s_cardHolder" value="${esc(s.cardHolder)}"></div><div class="field"><label>نام بانک</label><input class="in" id="s_bankName" value="${esc(s.bankName)}"></div></div>
    <div class="lbl">ارسال</div>
    <div class="row2"><div class="field"><label>هزینه ارسال (تومان)</label><input class="in ltr" id="s_shippingFee" inputmode="numeric" value="${s.shippingFee || ""}"></div><div class="field"><label>ارسال رایگان از مبلغ</label><input class="in ltr" id="s_freeShippingOver" inputmode="numeric" value="${s.freeShippingOver || ""}" placeholder="خالی = ندارد"></div></div>
    <div class="field"><label>اطلاعیه بالای فروشگاه <small>(اختیاری)</small></label><input class="in" id="s_notice" value="${esc(s.notice)}" placeholder="مثلاً زمان آماده‌سازی سفارش‌ها ۳ تا ۵ روز است"></div>
    <div class="lbl">درباره ما و راه‌های ارتباط</div>
    <div class="field"><label>متن درباره ما</label><textarea class="in" id="s_about" style="min-height:120px">${esc(s.about || "")}</textarea></div>
    <div class="row2"><div class="field"><label>شماره تماس</label><input class="in ltr" id="s_contactPhone" inputmode="tel" value="${esc(s.contactPhone || "")}" placeholder="09xxxxxxxxx"></div><div class="field"><label>آیدی تلگرام</label><input class="in ltr" id="s_telegramId" value="${esc(s.telegramId || "")}" placeholder="@username"></div></div>
    <button class="btn rose" id="saveS">ذخیره تنظیمات</button>
    <div class="lbl" style="margin-top:22px">تغییر رمز پنل</div>
    <div class="field"><input class="in ltr" type="password" id="npw" placeholder="رمز جدید" autocomplete="new-password"></div>
    <button class="btn ghost" id="savePw">تغییر رمز</button>
    <button class="btn ghost" id="logout" style="margin-top:10px">خروج از پنل</button>`;
  $("#saveS").onclick = async (e) => {
    const body = {}; for (const k of ["cardNumber", "cardHolder", "bankName", "notice", "about", "contactPhone", "telegramId"]) body[k] = $("#s_" + k).value.trim();
    for (const k of ["shippingFee", "freeShippingOver"]) body[k] = parseInt(toEn($("#s_" + k).value).replace(/\D/g, "")) || 0;
    if (body.cardNumber && toEn(body.cardNumber).replace(/\D/g, "").length !== 16) return toast("شماره کارت باید ۱۶ رقم باشد");
    e.target.disabled = true;
    try { const r = await api("/api/admin/settings", { method: "PUT", body, admin: true }); $("#s_cardNumber").value = r.settings.cardNumber; S.config = await api("/api/config"); renderAbout(); toast("ذخیره شد ✓"); } catch (er) { toast(er.message); }
    e.target.disabled = false;
  };
  $("#savePw").onclick = async () => { const pw = $("#npw").value; if (pw.length < 6) return toast("حداقل ۶ کاراکتر"); try { await api("/api/admin/password", { method: "POST", body: { password: pw }, admin: true }); $("#npw").value = ""; toast("رمز تغییر کرد ✓"); } catch (e) { toast(e.message); } };
  $("#logout").onclick = async () => { try { await api("/api/admin/logout", { method: "POST", admin: true }); } catch (e) {} S.adminToken = ""; sessionStorage.removeItem("km_admin"); closeSheet(); toast("خارج شدید"); };
}

/* ---------- about ---------- */
function renderAbout() {
  const c = S.config || {}, el = $("#about");
  const tgId = (c.telegramId || "").replace(/^@/, "");
  el.innerHTML = `<h2>درباره ما <small>About us</small></h2>
    <p>${c.about ? esc(c.about) : "کلاف مهر؛ بافتنی‌های دست‌بافت برای نوزاد، کودک و بانوان. هر گره را با حوصله و مهر می‌بافیم."}</p>
    <div class="contact">${c.contactPhone ? `<a class="cbtn" href="tel:${esc(toEn(c.contactPhone).replace(/[^\d+]/g, ""))}" aria-label="تماس"><svg viewBox="0 0 24 24"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg><span>تماس<small class="ltr">${esc(c.contactPhone)}</small></span></a>` : ""}
      ${tgId ? `<a class="cbtn tg" href="https://t.me/${esc(tgId)}" data-tg="${esc(tgId)}" aria-label="Telegram"><svg viewBox="0 0 24 24"><path d="M21.9 4.3 18.7 19.4c-.2 1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.3-5 9.2-8.3c.4-.4-.1-.6-.6-.2L6.2 13 1.3 11.5c-1-.3-1.1-1 .2-1.5L20.6 2.6c.9-.3 1.6.2 1.3 1.7z"/></svg><span>تلگرام<small class="ltr">@${esc(tgId)}</small></span></a>` : ""}</div>`;
  const t = el.querySelector("[data-tg]");
  if (t && TG?.openTelegramLink) t.onclick = (e) => { e.preventDefault(); TG.openTelegramLink("https://t.me/" + t.dataset.tg); };
}

/* ---------- boot ---------- */
(async function boot() {
  $("#view").innerHTML = `<div class="spin"></div>`;
  updateCartBadge();
  if (TG?.initDataUnsafe?.user?.id === ADMIN_TG_ID) $("#adminBtn").classList.remove("hidden");
  $("#cartBtn").onclick = openCart;
  $("#ordersBtn").onclick = openOrders;
  $("#adminBtn").onclick = openAdmin;
  $("#footAdmin").onclick = openAdmin;
  let taps = 0; $("#logoBtn").onclick = () => { window.scrollTo({ top: 0, behavior: "smooth" }); if (++taps >= 5) { taps = 0; openAdmin(); } setTimeout(() => (taps = 0), 2000); };
  addEventListener("scroll", () => $(".top").classList.toggle("scrolled", scrollY > 8), { passive: true });
  await loadProducts();
  S.cart = S.cart.filter((c) => prod(c.id)); saveCart();
  renderHome(); renderAbout();
  if (location.hash === "#admin") openAdmin();
})();
