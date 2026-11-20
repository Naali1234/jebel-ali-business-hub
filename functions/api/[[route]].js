// Jebel Ali Business Hub - API (Cloudflare Pages Functions)
// Bindings needed: DB (D1 database). Variables: ADMIN_PHONE, PAYONEER_LINK_BASIC,
// PAYONEER_LINK_PRO, ANTHROPIC_API_KEY (secret, optional), AI_MODEL (optional).

const DAY = 86400000;
const AD_DAYS = 3;
const PLAN_DAYS = 90;
const PLANS = {
  basic: { ads: 20, usd: 10, label: 'Basic' },
  pro: { ads: 50, usd: 20, label: 'Pro' },
};
const FREE_ADS = 5;
const REGIONS = [
  ['dubai', 'Dubai / UAE'], ['gcc', 'GCC'], ['china', 'China'], ['singapore', 'Singapore'], ['india', 'India'],
  ['pakistan', 'Pakistan'], ['malaysia', 'Malaysia'], ['sea', 'Southeast Asia'], ['europe', 'Europe'],
  ['russia', 'Russia & CIS'], ['africa', 'Africa'], ['samerica', 'South America'], ['usa', 'USA'], ['australia', 'Australia'],
];
const REGION_KEYS = REGIONS.map((r) => r[0]);
const MAX_PHOTO_BYTES = 1500000;
const PAGE_SIZE = 24;

// ---------- helpers ----------
const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', ...headers } });
const fail = (msg, status = 400) => json({ error: msg }, status);

function clean(v, max = 80) {
  return String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function normPhone(p) {
  const digits = String(p || '').replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) return null;
  return '+' + digits;
}

function hex(buf) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function randomHex(n = 32) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return hex(a);
}

async function hashPassword(password, saltHex) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const salt = new Uint8Array(saltHex.match(/.{2}/g).map((h) => parseInt(h, 16)));
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 10000 }, key, 256);
  return hex(bits);
}

function toBase64(bytes) {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  return btoa(bin);
}

function fromBase64(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function titleCase(t) {
  return String(t || '').toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

// Short category name (1-2 words) used for the Categories menu
function guessCategory(product) {
  const t = String(product || '').toLowerCase();
  const map = [
    ['Cooking Oil', ['cooking oil', 'sunflower oil', 'rbd', 'vegetable oil', 'soybean oil', 'olein']],
    ['Palm Oil', ['palm']], ['Soybean', ['soy']], ['Rice', ['rice', 'basmati', 'jasmine', 'parboiled']],
    ['Sugar', ['sugar', 'icumsa']], ['Wheat', ['wheat']], ['Flour', ['flour']], ['Maize', ['maize']], ['Corn', ['corn']],
    ['Fertilizer', ['urea', 'fertili', 'dap', 'npk']], ['Cement', ['cement', 'clinker', 'opc']],
  ];
  for (const [cat, words] of map) if (words.some((w) => t.includes(w))) return cat;
  const word = t.replace(/[^a-z\s]/g, ' ').trim().split(/\s+/).filter((w) => w.length > 2)[0];
  return word ? titleCase(word) : 'Other';
}

function cleanCategory(c) {
  const v = titleCase(clean(c, 24).replace(/[^\p{L}\s&-]/gu, '').trim());
  return v || 'Other';
}

function getCookie(request, name) {
  const c = request.headers.get('cookie') || '';
  const m = c.match(new RegExp('(?:^|; )' + name + '=([^;]+)'));
  return m ? m[1] : null;
}

function sessionCookie(token, maxAgeSec) {
  return `jabh_s=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSec}`;
}

async function currentUser(request, env) {
  const token = getCookie(request, 'jabh_s');
  if (!token) return null;
  const row = await env.DB.prepare(
    'SELECT u.id, u.phone, u.name, u.company FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > ?'
  ).bind(token, Date.now()).first();
  if (!row) return null;
  row.is_admin = !!env.ADMIN_PHONE && normPhone(env.ADMIN_PHONE) === row.phone;
  return row;
}

async function adsLeft(env, userId) {
  const now = Date.now();
  const r = await env.DB.prepare(
    "SELECT COALESCE(SUM(ads_total - ads_used), 0) AS left_ads, MIN(expires_at) AS next_expiry FROM credits WHERE user_id = ? AND status = 'active' AND ads_used < ads_total AND (expires_at IS NULL OR expires_at > ?)"
  ).bind(userId, now).first();
  return { left: r ? r.left_ads : 0, next_expiry: r ? r.next_expiry : null };
}

function parseI18n(v) {
  if (!v) return null;
  try { return JSON.parse(v); } catch (e) { return null; }
}

function publicAd(a) {
  return {
    id: a.id,
    user_id: a.user_id,
    ad_type: a.ad_type === 'buy' ? 'buy' : 'sale',
    region: a.ad_type === 'buy' ? '' : (a.region || ''),
    details: a.details || '',
    i18n: parseI18n(a.i18n),
    seller: a.seller || '',
    company: a.company || '',
    product: a.product,
    specification: a.specification,
    origin: a.origin,
    quantity: a.quantity,
    price: a.price,
    location: a.location,
    payment: a.payment,
    whatsapp: a.whatsapp,
    category: a.category,
    price_term: a.price_term || '',
    photo: a.photo_id ? `/api/photo/${a.photo_id}` : null,
    photos: [a.photo_id, a.photo2_id, a.photo3_id].filter(Boolean).map((id) => `/api/photo/${id}`),
    created_at: a.created_at,
    approved_at: a.approved_at,
    expires_at: a.expires_at,
    status: a.status,
  };
}

// ---------- AI (Claude Haiku): tidy the text, pick a category, check the photo ----------
function pickTranslations(out) {
  const keys = ['product', 'specification', 'origin', 'location', 'payment', 'details', 'category'];
  const res = {};
  for (const lang of ['ar', 'zh']) {
    const src = out && typeof out[lang] === 'object' && out[lang] ? out[lang] : null;
    if (!src) continue;
    const o = {};
    for (const k of keys) {
      const v = k === 'details' ? String(src[k] || '').trim().slice(0, 700) : clean(src[k], 80);
      if (v) o[k] = v;
    }
    if (Object.keys(o).length) res[lang] = o;
  }
  return Object.keys(res).length ? JSON.stringify(res) : null;
}

async function aiTidy(env, fields, photos) {
  const photo = photos && photos.length ? photos[0] : null;
  const fallback = { ...fields, category: guessCategory(`${fields.product} ${fields.specification}`), photos_ok: (photos || []).map(() => true), reason: '', i18n: null };
  if (!env.ANTHROPIC_API_KEY) return fallback;
  const prompt = `You prepare commodity trade ads for a notice board in Jebel Ali, Dubai.
The seller may write in English, Arabic or Chinese. Write the main fields in English.
Tidy the seller's details below. Fix spelling and capitalisation, format numbers (e.g. "25000 mt" -> "25,000 MT"),
format prices like "$480 / MT" (keep the seller's currency and unit), keep each value short (max 40 characters). Never invent or change facts, prices or numbers. Keep empty values empty.
Set "category" to a short general product family name of 1-2 words in English Title Case, e.g. "Rice", "Sugar", "Cooking Oil", "Copper", "Fertilizer", "Cement" (not the grade or brand).
"details" is free text from the seller: fix spelling only, keep it under 500 characters, keep line breaks.
${photo ? `${photos.length} product photo(s) attached, in order. Set "photos_ok" to an array of ${photos.length} booleans: true only if that photo plausibly shows the product and has nothing offensive or unrelated (no people-focused, explicit, or text-only screenshots); otherwise false, with a short "reason".` : 'There are no photos: set "photos_ok" to [].'}
Also translate into Arabic ("ar") and Simplified Chinese ("zh") the fields product, specification, origin, location, payment, details and category.
In the translations keep numbers, prices, units (MT, KG, $), grades and codes (ICUMSA 45, LC, TT, SBLC, CIF, FOB, SGS) exactly as they are; translate empty values as empty.
Reply with JSON only, no other text, with keys: product, specification, origin, quantity, price, location, payment, details, category, photos_ok, reason, ar, zh
(ar and zh are objects with keys product, specification, origin, location, payment, details, category).

Seller details:
${JSON.stringify(fields)}`;
  const content = [];
  for (const ph of photos || []) content.push({ type: 'image', source: { type: 'base64', media_type: ph.mime, data: ph.b64 } });
  content.push({ type: 'text', text: prompt });
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({ model: env.AI_MODEL || 'claude-haiku-5-5', max_tokens: 1600, messages: [{ role: 'user', content }] }),
    });
    if (!res.ok) return fallback;
    const data = await res.json();
    const text = (data.content || []).map((c) => c.text || '').join('');
    const s = text.indexOf('{');
    const e = text.lastIndexOf('}');
    if (s < 0 || e < s) return fallback;
    const out = JSON.parse(text.slice(s, e + 1));
    const pick = (k, max = 60) => (clean(out[k], max) || fields[k]);
    return {
      product: pick('product'),
      specification: fields.specification ? pick('specification') : '',
      origin: fields.origin ? pick('origin') : '',
      quantity: pick('quantity'),
      price: pick('price'),
      location: pick('location'),
      payment: pick('payment'),
      details: fields.details ? (String(out.details || '').trim().slice(0, 500) || fields.details) : '',
      category: out.category ? cleanCategory(out.category) : fallback.category,
      photos_ok: (photos || []).map((_, i) => !(Array.isArray(out.photos_ok) && out.photos_ok[i] === false)),
      reason: clean(out.reason, 120),
      i18n: pickTranslations(out),
    };
  } catch (err) {
    return fallback;
  }
}

// ---------- schema upgrades (run once per server start; harmless if already done) ----------
let schemaReady = false;
async function ensureSchema(env) {
  if (schemaReady) return;
  for (const sql of ['ALTER TABLE ads ADD COLUMN price_term TEXT', 'ALTER TABLE ads ADD COLUMN photo2_id INTEGER', 'ALTER TABLE ads ADD COLUMN photo3_id INTEGER']) {
    try { await env.DB.prepare(sql).run(); } catch (e) { /* column already there */ }
  }
  schemaReady = true;
}
const PRICE_TERMS = ['CIF', 'FOB', 'EXW', 'COD'];

// ---------- routes ----------
export async function onRequest(context) {
  const { request, env, params } = context;
  await ensureSchema(env);
  const parts = Array.isArray(params.route) ? params.route : [params.route].filter(Boolean);
  const path = '/' + parts.join('/');
  const method = request.method;
  try {
    // ----- public -----
    if (method === 'GET' && path === '/config') {
      return json({
        plans: PLANS,
        ad_days: AD_DAYS,
        plan_days: PLAN_DAYS,
        regions: REGIONS,
        free_ads: FREE_ADS,
        pay_links: { basic: env.PAYONEER_LINK_BASIC || '', pro: env.PAYONEER_LINK_PRO || '' },
      });
    }

    if (method === 'GET' && path === '/ads') {
      const url = new URL(request.url);
      const page = Math.max(0, parseInt(url.searchParams.get('page') || '0', 10) || 0);
      const q = clean(url.searchParams.get('q'), 40).toLowerCase();
      const cat = clean(url.searchParams.get('cat'), 24);
      const region = clean(url.searchParams.get('region'), 20);
      const recent = url.searchParams.get('recent') === '1';
      const type = url.searchParams.get('type');
      const now = Date.now();
      let sql = "SELECT a.*, u.name AS seller, u.company FROM ads a JOIN users u ON u.id = a.user_id WHERE a.status = 'approved' AND a.expires_at > ?";
      const args = [now];
      if (cat) { sql += ' AND LOWER(a.category) = ?'; args.push(cat.toLowerCase()); }
      if (region && REGION_KEYS.includes(region)) { sql += ' AND a.region = ?'; args.push(region); }
      if (recent) { sql += ' AND a.approved_at > ?'; args.push(now - DAY); }
      if (type === 'buy' || type === 'sale') { sql += ' AND a.ad_type = ?'; args.push(type); }
      if (q) {
        sql += ' AND (LOWER(a.product) LIKE ? OR LOWER(a.specification) LIKE ? OR LOWER(a.origin) LIKE ? OR LOWER(a.location) LIKE ? OR LOWER(a.category) LIKE ? OR LOWER(COALESCE(a.i18n, \'\')) LIKE ?)';
        const like = `%${q}%`;
        args.push(like, like, like, like, like, like);
      }
      sql += ' ORDER BY a.approved_at DESC LIMIT ? OFFSET ?';
      args.push(PAGE_SIZE + 1, page * PAGE_SIZE);
      const { results } = await env.DB.prepare(sql).bind(...args).all();
      const more = results.length > PAGE_SIZE;
      return json({ ads: results.slice(0, PAGE_SIZE).map(publicAd), more });
    }

    if (method === 'GET' && parts[0] === 'ads' && parts[1]) {
      const id = parseInt(parts[1], 10);
      const a = await env.DB.prepare(
        "SELECT a.*, u.name AS seller, u.company FROM ads a JOIN users u ON u.id = a.user_id WHERE a.id = ? AND a.status = 'approved' AND a.expires_at > ?"
      ).bind(id, Date.now()).first();
      if (!a) return fail('This ad is no longer on the board.', 404);
      return json({ ad: publicAd(a) });
    }

    if (method === 'GET' && path === '/stats') {
      const now = Date.now();
      const r = await env.DB.prepare(
        "SELECT COUNT(*) AS live, COUNT(DISTINCT CASE WHEN region != '' THEN region END) AS markets, SUM(CASE WHEN approved_at > ? THEN 1 ELSE 0 END) AS new_today FROM ads WHERE status = 'approved' AND expires_at > ?"
      ).bind(now - DAY, now).first();
      return json({ live: r ? r.live : 0, markets: r ? r.markets : 0, new_today: r ? (r.new_today || 0) : 0 });
    }

    // Site visits (one count per browser session), stored per day in Qatar time
    if (method === 'POST' && path === '/visit') {
      const who = await currentUser(request, env);
      if (who && who.is_admin) return json({ ok: true, skipped: true });
      const day = new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10);
      await env.DB.batch([
        env.DB.prepare('CREATE TABLE IF NOT EXISTS visits (day TEXT PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0)'),
        env.DB.prepare('INSERT INTO visits (day, n) VALUES (?, 1) ON CONFLICT(day) DO UPDATE SET n = n + 1').bind(day),
      ]);
      return json({ ok: true });
    }

    if (method === 'GET' && path === '/categories') {
      const { results } = await env.DB.prepare(
        "SELECT category AS name, COUNT(*) AS n, MAX(i18n) AS i18n FROM ads WHERE status = 'approved' AND expires_at > ? GROUP BY LOWER(category) ORDER BY category"
      ).bind(Date.now()).all();
      return json({ categories: results.map((c) => ({ name: c.name, n: c.n, i18n: parseI18n(c.i18n) })) });
    }

    if (method === 'GET' && parts[0] === 'photo' && parts[1]) {
      const id = parseInt(parts[1], 10);
      const p = await env.DB.prepare('SELECT mime, data FROM photos WHERE id = ?').bind(id).first();
      if (!p) return new Response('Not found', { status: 404 });
      return new Response(fromBase64(p.data), {
        headers: { 'content-type': p.mime, 'cache-control': 'public, max-age=86400' },
      });
    }

    // ----- account -----
    if (method === 'POST' && path === '/signup') {
      const b = await request.json();
      const phone = normPhone(b.phone);
      const name = clean(b.name, 60);
      const company = clean(b.company, 60);
      const password = String(b.password || '');
      if (!phone) return fail('Please enter a valid WhatsApp number with country code, e.g. +971 50 123 4567.');
      if (!name) return fail('Please enter your name.');
      if (password.length < 6) return fail('Password must be at least 6 characters.');
      const exists = await env.DB.prepare('SELECT id FROM users WHERE phone = ?').bind(phone).first();
      if (exists) return fail('This WhatsApp number is already registered. Please log in.');
      const salt = randomHex(16);
      const hash = await hashPassword(password, salt);
      const now = Date.now();
      const r = await env.DB.prepare('INSERT INTO users (phone, name, company, pass_hash, pass_salt, created_at) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(phone, name, company, hash, salt, now).run();
      const userId = r.meta.last_row_id;
      // One free ad per WhatsApp number, ever
      const used = await env.DB.prepare('SELECT phone FROM free_used WHERE phone = ?').bind(phone).first();
      if (!used) {
        await env.DB.batch([
          env.DB.prepare("INSERT INTO credits (user_id, plan, ads_total, price_usd, status, created_at, activated_at, expires_at) VALUES (?, 'free', ?, 0, 'active', ?, ?, NULL)").bind(userId, FREE_ADS, now, now),
          env.DB.prepare('INSERT INTO free_used (phone, used_at) VALUES (?, ?)').bind(phone, now),
        ]);
      }
      const token = randomHex(32);
      await env.DB.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').bind(token, userId, now + 30 * DAY).run();
      return json({ ok: true, free_ad: !used }, 200, { 'set-cookie': sessionCookie(token, 30 * 86400) });
    }

    if (method === 'POST' && path === '/login') {
      const b = await request.json();
      const phone = normPhone(b.phone);
      if (!phone) return fail('Please enter your WhatsApp number with country code.');
      const u = await env.DB.prepare('SELECT id, pass_hash, pass_salt FROM users WHERE phone = ?').bind(phone).first();
      if (!u || (await hashPassword(String(b.password || ''), u.pass_salt)) !== u.pass_hash) {
        return fail('Wrong WhatsApp number or password.', 401);
      }
      const now = Date.now();
      const token = randomHex(32);
      await env.DB.batch([
        env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now),
        env.DB.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').bind(token, u.id, now + 30 * DAY),
      ]);
      return json({ ok: true }, 200, { 'set-cookie': sessionCookie(token, 30 * 86400) });
    }

    if (method === 'POST' && path === '/logout') {
      const token = getCookie(request, 'jabh_s');
      if (token) await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(token).run();
      return json({ ok: true }, 200, { 'set-cookie': sessionCookie('', 0) });
    }

    const user = await currentUser(request, env);

    if (method === 'GET' && path === '/me') {
      if (!user) return json({ user: null });
      const bal = await adsLeft(env, user.id);
      const { results: credits } = await env.DB.prepare('SELECT * FROM credits WHERE user_id = ? ORDER BY created_at DESC').bind(user.id).all();
      const { results: ads } = await env.DB.prepare('SELECT * FROM ads WHERE user_id = ? ORDER BY created_at DESC LIMIT 100').bind(user.id).all();
      return json({ user, balance: bal, credits, ads: ads.map(publicAd) });
    }

    if (!user) return fail('Please log in first.', 401);

    if (method === 'POST' && path === '/plans/request') {
      const b = await request.json();
      const plan = PLANS[b.plan];
      if (!plan) return fail('Unknown plan.');
      const ref = clean(b.reference, 120);
      if (!ref) return fail('Please enter your payment reference or the name used to pay.');
      await env.DB.prepare("INSERT INTO credits (user_id, plan, ads_total, price_usd, status, payment_ref, created_at) VALUES (?, ?, ?, ?, 'pending', ?, ?)")
        .bind(user.id, b.plan, plan.ads, plan.usd, ref, Date.now()).run();
      return json({ ok: true });
    }

    if (method === 'POST' && path === '/ads') {
      const form = await request.formData();
      const adType = form.get('ad_type') === 'buy' ? 'buy' : 'sale';
      const fields = {
        product: clean(form.get('product'), 60),
        specification: clean(form.get('specification'), 60),
        origin: clean(form.get('origin'), 40),
        quantity: clean(form.get('quantity'), 40),
        price: clean(form.get('price'), 40),
        location: clean(form.get('location'), 60),
        payment: clean(form.get('payment'), 40),
        details: String(form.get('details') || '').replace(/\r/g, '').trim().slice(0, 500),
      };
      // Region = the market where the seller wants to sell (not used for buy requests)
      const region = adType === 'buy' ? '' : String(form.get('region') || '');
      if (adType === 'sale' && !REGION_KEYS.includes(region)) return fail('Please choose the Region (market) where you want to sell.');
      if (!fields.product || !fields.quantity || !fields.price || !fields.location || !fields.payment) {
        return fail('Please fill in Product name, Available quantity, Price, Location and Payment term.');
      }
      const termSel = String(form.get('price_term') || '');
      const priceTerm = PRICE_TERMS.includes(termSel) ? termSel : termSel === 'other' ? clean(form.get('price_term_other'), 30) : '';
      if (!priceTerm) return fail('Please choose the price term (CIF, FOB, Ex Works, Cash on Delivery or Other).');
      const now = Date.now();
      const credit = await env.DB.prepare(
        "SELECT id FROM credits WHERE user_id = ? AND status = 'active' AND ads_used < ads_total AND (expires_at IS NULL OR expires_at > ?) ORDER BY (expires_at IS NULL), expires_at ASC LIMIT 1"
      ).bind(user.id, now).first();
      if (!credit) return fail('You have no ads left. Please choose a plan.', 402);

      const photos = [];
      for (const file of form.getAll('photo').slice(0, 3)) {
        if (!file || typeof file !== 'object' || !file.size) continue;
        if (file.size > MAX_PHOTO_BYTES) return fail('Photo is too large. Please use a smaller photo.');
        const mime = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ? file.type : null;
        if (!mime) return fail('Photo must be JPG, PNG or WEBP.');
        photos.push({ mime, b64: toBase64(new Uint8Array(await file.arrayBuffer())) });
      }

      const ai = await aiTidy(env, fields, photos);
      const photoIds = [];
      let removed = 0;
      for (let i = 0; i < photos.length; i++) {
        if (ai.photos_ok && ai.photos_ok[i] === false) { removed++; continue; }
        const pr = await env.DB.prepare('INSERT INTO photos (mime, data) VALUES (?, ?)').bind(photos[i].mime, photos[i].b64).run();
        photoIds.push(pr.meta.last_row_id);
      }
      const note = removed ? `${removed === 1 ? 'Photo' : removed + ' photos'} removed by AI check: ` + (ai.reason || 'did not match the product') : '';
      const photoId = photoIds[0] || null;

      // Use one ad from the balance (only if still available)
      const upd = await env.DB.prepare('UPDATE credits SET ads_used = ads_used + 1 WHERE id = ? AND ads_used < ads_total').bind(credit.id).run();
      if (!upd.meta.changes) return fail('You have no ads left. Please choose a plan.', 402);

      const r = await env.DB.prepare(
        "INSERT INTO ads (user_id, credit_id, ad_type, region, product, specification, origin, quantity, price, price_term, location, payment, details, i18n, whatsapp, category, photo_id, photo2_id, photo3_id, ai_note, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)"
      ).bind(user.id, credit.id, adType, region, ai.product, ai.specification, ai.origin, ai.quantity, ai.price, priceTerm, ai.location, ai.payment, ai.details, ai.i18n, user.phone, ai.category, photoId, photoIds[1] || null, photoIds[2] || null, note, now).run();
      return json({ ok: true, id: r.meta.last_row_id, note, translated: !!ai.i18n });
    }

    // Delete an ad: the seller (own ads) or the admin (any ad)
    if (method === 'POST' && parts[0] === 'ads' && parts[1] && parts[2] === 'delete') {
      const id = parseInt(parts[1], 10);
      const ad = await env.DB.prepare('SELECT * FROM ads WHERE id = ?').bind(id).first();
      if (!ad || ad.status === 'deleted') return fail('Ad not found.', 404);
      if (ad.user_id !== user.id && !user.is_admin) return fail('You can only delete your own ads.', 403);
      const ops = [env.DB.prepare("UPDATE ads SET status = 'deleted', photo_id = NULL, photo2_id = NULL, photo3_id = NULL, expires_at = ? WHERE id = ?").bind(Date.now(), id)];
      for (const pid of [ad.photo_id, ad.photo2_id, ad.photo3_id].filter(Boolean)) {
        ops.push(env.DB.prepare('DELETE FROM photos WHERE id = ? AND NOT EXISTS (SELECT 1 FROM ads WHERE id != ? AND (photo_id = ? OR photo2_id = ? OR photo3_id = ?))').bind(pid, id, pid, pid, pid));
      }
      // A waiting (not yet approved) ad goes back to the seller's balance
      if (ad.status === 'pending') ops.push(env.DB.prepare('UPDATE credits SET ads_used = MAX(ads_used - 1, 0) WHERE id = ?').bind(ad.credit_id));
      await env.DB.batch(ops);
      return json({ ok: true, refunded: ad.status === 'pending' });
    }

    // ----- messages -----
    const adminId = async () => {
      if (!env.ADMIN_PHONE) return null;
      const r = await env.DB.prepare('SELECT id FROM users WHERE phone = ?').bind(normPhone(env.ADMIN_PHONE)).first();
      return r ? r.id : null;
    };

    if (method === 'GET' && path === '/unread') {
      const r = await env.DB.prepare(
        'SELECT COUNT(*) AS n FROM messages m JOIN threads t ON t.id = m.thread_id WHERE (t.user_a = ? OR t.user_b = ?) AND m.sender_id != ? AND m.read_at IS NULL'
      ).bind(user.id, user.id, user.id).first();
      return json({ unread: r ? r.n : 0 });
    }

    if (method === 'GET' && path === '/threads') {
      const { results } = await env.DB.prepare(
        `SELECT t.*, u.name AS other_name, u.company AS other_company,
           (SELECT body FROM messages WHERE thread_id = t.id ORDER BY id DESC LIMIT 1) AS last_body,
           (SELECT COUNT(*) FROM messages WHERE thread_id = t.id AND sender_id != ? AND read_at IS NULL) AS unread
         FROM threads t JOIN users u ON u.id = CASE WHEN t.user_a = ? THEN t.user_b ELSE t.user_a END
         WHERE t.user_a = ? OR t.user_b = ? ORDER BY t.updated_at DESC LIMIT 100`
      ).bind(user.id, user.id, user.id, user.id).all();
      const aid = await adminId();
      return json({ threads: results.map((t) => ({ ...t, with_admin: t.ad_id === null && (t.user_a === aid || t.user_b === aid) })) });
    }

    if (method === 'POST' && path === '/threads') {
      const b = await request.json();
      const now = Date.now();
      let other, adId = null, title = 'Jebel Ali Business Hub support';
      if (b.admin) {
        other = await adminId();
        if (!other) return fail('The admin account is not set up yet.');
        if (other === user.id) return fail('You are the admin.');
      } else {
        adId = parseInt(b.ad_id, 10);
        const ad = await env.DB.prepare('SELECT id, user_id, product, ad_type FROM ads WHERE id = ?').bind(adId).first();
        if (!ad) return fail('Ad not found.', 404);
        if (ad.user_id === user.id) return fail('This is your own ad.');
        other = ad.user_id;
        title = (ad.ad_type === 'buy' ? 'Buy request: ' : 'Offer: ') + ad.product;
      }
      const existing = adId === null
        ? await env.DB.prepare('SELECT id FROM threads WHERE ad_id IS NULL AND ((user_a = ? AND user_b = ?) OR (user_a = ? AND user_b = ?))').bind(user.id, other, other, user.id).first()
        : await env.DB.prepare('SELECT id FROM threads WHERE ad_id = ? AND user_a = ? AND user_b = ?').bind(adId, user.id, other).first();
      if (existing) return json({ id: existing.id });
      const r = await env.DB.prepare('INSERT INTO threads (ad_id, ad_title, user_a, user_b, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(adId, title, user.id, other, now, now).run();
      return json({ id: r.meta.last_row_id });
    }

    if (parts[0] === 'threads' && parts[1]) {
      const id = parseInt(parts[1], 10);
      const t = await env.DB.prepare('SELECT * FROM threads WHERE id = ? AND (user_a = ? OR user_b = ?)').bind(id, user.id, user.id).first();
      if (!t) return fail('Conversation not found.', 404);
      const otherId = t.user_a === user.id ? t.user_b : t.user_a;
      if (method === 'GET' && !parts[2]) {
        const after = parseInt(new URL(request.url).searchParams.get('after') || '0', 10) || 0;
        const { results } = await env.DB.prepare('SELECT id, sender_id, body, created_at FROM messages WHERE thread_id = ? AND id > ? ORDER BY id ASC LIMIT 300').bind(id, after).all();
        await env.DB.prepare('UPDATE messages SET read_at = ? WHERE thread_id = ? AND sender_id != ? AND read_at IS NULL').bind(Date.now(), id, user.id).run();
        const other = await env.DB.prepare('SELECT name, company, phone FROM users WHERE id = ?').bind(otherId).first();
        const aid = await adminId();
        return json({
          thread: { id: t.id, ad_id: t.ad_id, ad_title: t.ad_title, with_admin: t.ad_id === null && otherId === aid },
          other: { name: other ? other.name : '', company: other ? other.company : '' },
          me: user.id,
          messages: results,
        });
      }
      if (method === 'POST' && parts[2] === 'messages') {
        const b = await request.json();
        const body = String(b.body || '').replace(/\r/g, '').trim().slice(0, 1000);
        if (!body) return fail('Please type a message.');
        const now = Date.now();
        await env.DB.batch([
          env.DB.prepare('INSERT INTO messages (thread_id, sender_id, body, created_at) VALUES (?, ?, ?, ?)').bind(id, user.id, body, now),
          env.DB.prepare('UPDATE threads SET updated_at = ? WHERE id = ?').bind(now, id),
        ]);
        return json({ ok: true });
      }
    }

    // ----- admin -----
    if (parts[0] === 'admin') {
      if (!user.is_admin) return fail('Admin only.', 403);
      const now = Date.now();

      if (method === 'GET' && path === '/admin/stats') {
        const qatar = (t) => new Date(t + 3 * 3600000).toISOString().slice(0, 10);
        const today = qatar(now);
        const weekStart = qatar(now - 6 * DAY);
        const midnight = Date.parse(today + 'T00:00:00Z') - 3 * 3600000;
        await env.DB.prepare('CREATE TABLE IF NOT EXISTS visits (day TEXT PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0)').run();
        const v = await env.DB.prepare('SELECT COALESCE(SUM(CASE WHEN day = ? THEN n END), 0) AS today, COALESCE(SUM(CASE WHEN day >= ? THEN n END), 0) AS week, COALESCE(SUM(n), 0) AS total FROM visits').bind(today, weekStart).first();
        const u = await env.DB.prepare('SELECT COUNT(*) AS total, SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS today FROM users').bind(midnight).first();
        return json({
          visits: { today: v.today || 0, week: v.week || 0, total: v.total || 0 },
          accounts: { total: u.total || 0, today: u.today || 0 },
        });
      }

      if (method === 'GET' && path === '/admin/summary') {
        // Housekeeping: delete photos of ads that expired more than a day ago
        const oldAds = "((status = 'approved' AND expires_at < ?) OR status = 'rejected')";
        for (const col of ['photo_id', 'photo2_id', 'photo3_id']) {
          await env.DB.prepare(`DELETE FROM photos WHERE id IN (SELECT ${col} FROM ads WHERE ${col} IS NOT NULL AND ${oldAds})`).bind(now - DAY).run();
          await env.DB.prepare(`UPDATE ads SET ${col} = NULL WHERE ${col} IS NOT NULL AND ${oldAds}`).bind(now - DAY).run();
        }

        const q = async (sql, ...a) => (await env.DB.prepare(sql).bind(...a).first()) || {};
        const qatarDay = (t) => new Date(t + 3 * 3600000).toISOString().slice(0, 10);
        const today = qatarDay(now);
        const midnight = Date.parse(today + 'T00:00:00Z') - 3 * 3600000;
        await env.DB.prepare('CREATE TABLE IF NOT EXISTS visits (day TEXT PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0)').run();
        const v = await env.DB.prepare('SELECT COALESCE(SUM(CASE WHEN day = ? THEN n END), 0) AS today, COALESCE(SUM(CASE WHEN day >= ? THEN n END), 0) AS week, COALESCE(SUM(n), 0) AS total FROM visits').bind(today, qatarDay(now - 6 * DAY)).first();
        const stats = {
          visits_today: v.today || 0, visits_week: v.week || 0, visits_total: v.total || 0,
          users_today: (await q('SELECT COUNT(*) AS n FROM users WHERE created_at >= ?', midnight)).n || 0,
          users: (await q('SELECT COUNT(*) AS n FROM users')).n || 0,
          live_ads: (await q("SELECT COUNT(*) AS n FROM ads WHERE status = 'approved' AND expires_at > ?", now)).n || 0,
          pending_ads: (await q("SELECT COUNT(*) AS n FROM ads WHERE status = 'pending'")).n || 0,
          pending_payments: (await q("SELECT COUNT(*) AS n FROM credits WHERE status = 'pending'")).n || 0,
          income_usd: (await q("SELECT COALESCE(SUM(price_usd), 0) AS s FROM credits WHERE status = 'active'")).s || 0,
          income_usd_30d: (await q("SELECT COALESCE(SUM(price_usd), 0) AS s FROM credits WHERE status = 'active' AND activated_at > ?", now - 30 * DAY)).s || 0,
          paid_plans: (await q("SELECT COUNT(*) AS n FROM credits WHERE status = 'active' AND plan != 'free'")).n || 0,
        };
        const { results: pendingAds } = await env.DB.prepare(
          "SELECT a.*, u.name AS seller, u.company FROM ads a JOIN users u ON u.id = a.user_id WHERE a.status = 'pending' ORDER BY a.created_at ASC LIMIT 100"
        ).all();
        const { results: pendingPay } = await env.DB.prepare(
          "SELECT c.*, u.name, u.phone, u.company FROM credits c JOIN users u ON u.id = c.user_id WHERE c.status = 'pending' ORDER BY c.created_at ASC LIMIT 100"
        ).all();
        const { results: liveAds } = await env.DB.prepare(
          "SELECT a.*, u.name AS seller, u.company FROM ads a JOIN users u ON u.id = a.user_id WHERE a.status = 'approved' AND a.expires_at > ? - 7 * 86400000 ORDER BY a.expires_at ASC LIMIT 200"
        ).bind(now).all();
        return json({
          stats,
          live_ads: liveAds.map((a) => ({ ...publicAd(a), seller: a.seller, company: a.company })),
          pending_ads: pendingAds.map((a) => ({ ...publicAd(a), seller: a.seller, company: a.company, ai_note: a.ai_note })),
          pending_payments: pendingPay,
        });
      }

      if (method === 'POST' && parts[1] === 'ads' && parts[2] && parts[3] === 'extend') {
        const id = parseInt(parts[2], 10);
        const days = Math.min(30, Math.max(1, parseInt((await request.json().catch(() => ({}))).days || '3', 10) || 3));
        const ad = await env.DB.prepare("SELECT id, expires_at FROM ads WHERE id = ? AND status = 'approved'").bind(id).first();
        if (!ad) return fail('Ad not found.', 404);
        const newEnd = Math.max(ad.expires_at || 0, now) + days * DAY;
        await env.DB.prepare('UPDATE ads SET expires_at = ? WHERE id = ?').bind(newEnd, id).run();
        return json({ ok: true, expires_at: newEnd });
      }

      if (method === 'POST' && parts[1] === 'ads' && parts[2]) {
        const id = parseInt(parts[2], 10);
        const b = await request.json();
        const ad = await env.DB.prepare("SELECT * FROM ads WHERE id = ? AND status = 'pending'").bind(id).first();
        if (!ad) return fail('Ad not found or already handled.', 404);
        if (b.action === 'approve') {
          const category = b.category ? cleanCategory(b.category) : ad.category;
          let i18n = ad.i18n;
          if (category !== ad.category && i18n) {
            const o = parseI18n(i18n) || {};
            for (const l of Object.keys(o)) delete o[l].category;
            i18n = JSON.stringify(o);
          }
          await env.DB.prepare("UPDATE ads SET status = 'approved', approved_at = ?, expires_at = ?, category = ?, i18n = ? WHERE id = ?")
            .bind(now, now + AD_DAYS * DAY, category, i18n, id).run();
        } else if (b.action === 'reject') {
          // Give the ad back to the seller's balance
          await env.DB.batch([
            env.DB.prepare("UPDATE ads SET status = 'rejected' WHERE id = ?").bind(id),
            env.DB.prepare('UPDATE credits SET ads_used = MAX(ads_used - 1, 0) WHERE id = ?').bind(ad.credit_id),
          ]);
        } else return fail('Unknown action.');
        return json({ ok: true });
      }

      if (method === 'POST' && parts[1] === 'credits' && parts[2]) {
        const id = parseInt(parts[2], 10);
        const b = await request.json();
        const c = await env.DB.prepare("SELECT * FROM credits WHERE id = ? AND status = 'pending'").bind(id).first();
        if (!c) return fail('Payment not found or already handled.', 404);
        if (b.action === 'activate') {
          await env.DB.prepare("UPDATE credits SET status = 'active', activated_at = ?, expires_at = ? WHERE id = ?")
            .bind(now, now + PLAN_DAYS * DAY, id).run();
        } else if (b.action === 'reject') {
          await env.DB.prepare("UPDATE credits SET status = 'rejected' WHERE id = ?").bind(id).run();
        } else return fail('Unknown action.');
        return json({ ok: true });
      }

    }

    return fail('Not found.', 404);
  } catch (err) {
    return fail('Something went wrong. Please try again.', 500);
  }
}
