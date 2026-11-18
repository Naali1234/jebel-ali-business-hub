// Jebel Ali Business Hub - front end
(function () {
  'use strict';

  const $ = (s, el = document) => el.querySelector(s);
  const view = $('#view');
  const QAR = 3.64;
  const CAT_LABELS = {
    rice: 'Rice', sugar: 'Sugar', wheat: 'Wheat', corn: 'Corn', maize: 'Maize', 'cooking-oil': 'Cooking Oil',
    soybean: 'Soybean', urea: 'Urea / Fertilizer', 'palm-oil': 'Palm Oil', cement: 'Cement', general: 'Other',
  };
  const WA_ICON = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#22A447"/><path d="M11 29l1.6-4.6A8.6 8.6 0 1 1 15.8 27.7Z" fill="none" stroke="#fff" stroke-width="2"/><path d="M16.6 15.8c.3-.6.6-.6 1-.6h.6c.2 0 .4.1.6.5l.8 1.9c.1.3 0 .5-.1.7l-.6.7c-.2.2-.2.4 0 .7.6 1 1.6 2 2.7 2.6.3.2.5.1.7 0l.7-.8c.2-.2.4-.3.7-.2l1.8.9c.3.1.4.3.4.5 0 .6-.3 1.4-.9 1.8-.6.4-1.6.6-3.1 0-1.6-.7-3.4-2.4-4.3-4-.9-1.6-.6-3.1-.2-3.7Z" fill="#fff"/></svg>';

  let config = { plans: {}, categories: [], pay_links: {}, ticker: '' };
  let me = null;
  const board = { filter: 'all', cat: '', q: '', page: 0, ads: [], more: false };

  // ---------- utils ----------
  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  async function api(path, opts = {}) {
    const res = await fetch('/api' + path, { credentials: 'same-origin', ...opts });
    let data = {};
    try { data = await res.json(); } catch (e) { /* ignore */ }
    if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
    return data;
  }
  const postJSON = (path, body) => api(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  function fmtPhone(p) {
    const d = String(p || '').replace(/\D/g, '');
    if (d.startsWith('971') && d.length === 12) return `+971 ${d.slice(3, 5)} ${d.slice(5, 8)} ${d.slice(8)}`;
    if (d.startsWith('974') && d.length === 11) return `+974 ${d.slice(3, 7)} ${d.slice(7)}`;
    return '+' + d;
  }
  function fmtDate(ms) {
    if (!ms) return '—';
    return new Date(ms).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  function msg(el, text, ok) {
    el.innerHTML = text ? `<div class="msg ${ok ? 'ok' : 'err'}">${esc(text)}</div>` : '';
  }

  // ---------- note card ----------
  const ICONS = {
    origin: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18"/></svg>',
    quantity: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12 2 3 7l9 5 9-5-9-5Zm-9 7v8l8 5v-8L3 9Zm10 5v8l8-5V9l-8 5Z"/></svg>',
    price: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path fill-rule="evenodd" d="M3 3h10l8.3 8.3a1.5 1.5 0 0 1 0 2.1l-7.6 7.6a1.5 1.5 0 0 1-2.1 0L3 12.7V3Zm4.5 6a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z"/></svg>',
    location: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path fill-rule="evenodd" d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"/></svg>',
    payment: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path fill-rule="evenodd" d="M4 5h14a2 2 0 0 1 2 2v1h-5a4 4 0 0 0 0 8h5v1a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm11 5h7v4h-7a2 2 0 0 1 0-4Zm0 1.2a.8.8 0 1 0 0 1.6.8.8 0 0 0 0-1.6Z"/></svg>',
  };
  function noteHTML(a, i) {
    const n = (a.id || i || 0) % 6;
    const isBuy = a.ad_type === 'buy';
    const wa = String(a.whatsapp || '').replace(/\D/g, '');
    const text = encodeURIComponent(`Hello, I saw your ${a.product} ${isBuy ? 'buy request' : 'offer'} on Jebel Ali Business Hub.`);
    const facts = [];
    if (a.origin) facts.push(['origin', 'Origin', a.origin]);
    facts.push(['quantity', 'Quantity', a.quantity]);
    if (a.price) facts.push(['price', 'Price', a.price]);
    facts.push(['location', isBuy ? 'Delivery' : 'Location', a.location]);
    facts.push(['payment', 'Payment', a.payment]);
    return `<div class="note-wrap">
      <span class="pin p${(n + 1) % 6}" aria-hidden="true"></span>
      <article class="note c${n}">
        <div class="note-head">
          <span class="tag ${isBuy ? 'buy' : 'sale'}">${isBuy ? 'BUY REQUEST' : 'FOR SALE'}</span>
          <h3>${esc(a.product)}</h3>
          ${a.specification ? `<div class="spec">${esc(a.specification)}</div>` : ''}
        </div>
        ${a.photo ? `<img class="note-photo" src="${esc(a.photo)}" alt="${esc(a.product)}" loading="lazy">` : ''}
        <div class="facts">${facts.map(([ic, k, v]) => `${ICONS[ic]}<span class="k">${k}</span><span class="v">${esc(v)}</span>`).join('')}</div>
        <a class="wa" href="https://wa.me/${wa}?text=${text}" target="_blank" rel="noopener">${WA_ICON}${esc(fmtPhone(a.whatsapp))}</a>
      </article>
      <span class="curl" aria-hidden="true"></span>
    </div>`;
  }

  // ---------- board ----------
  function setNav() {
    document.querySelectorAll('.nav-btn[data-f]').forEach((b) => b.classList.toggle('on', b.dataset.f === board.filter && !board.cat));
    $('#catBtn').classList.toggle('on', !!board.cat);
  }
  async function loadBoard(reset) {
    if (reset) { board.page = 0; board.ads = []; }
    setNav();
    const qs = new URLSearchParams({ page: board.page });
    if (board.q) qs.set('q', board.q);
    if (board.cat) qs.set('cat', board.cat);
    if (board.filter === 'recent') qs.set('recent', '1');
    if (board.filter === 'buy') qs.set('type', 'buy');
    if (board.filter === 'sale') qs.set('type', 'sale');
    try {
      const data = await api('/ads?' + qs);
      board.ads = board.ads.concat(data.ads);
      board.more = data.more;
    } catch (e) {
      view.innerHTML = `<p class="empty">${esc(e.message)}</p>`;
      return;
    }
    if (!board.ads.length) {
      view.innerHTML = `<p class="empty">${board.filter === 'buy' ? 'No buy requests yet.' : board.filter === 'sale' ? 'No offers for sale yet.' : 'No offers here yet.'} Be the first — <a href="#/post">post yours</a>.</p>`;
      return;
    }
    view.innerHTML = `<div class="board">${board.ads.map(noteHTML).join('')}</div>` +
      (board.more ? '<button class="more" id="moreBtn">Show more offers</button>' : '');
    const mb = $('#moreBtn');
    if (mb) mb.onclick = () => { board.page += 1; loadBoard(false); };
  }

  function wireNav() {
    document.querySelectorAll('.nav-btn[data-f]').forEach((b) => {
      b.onclick = () => {
        board.filter = b.dataset.f;
        board.cat = '';
        if (location.hash !== '#/' && location.hash !== '') { location.hash = '#/'; } else { loadBoard(true); }
      };
    });
    const menu = $('#catMenu');
    menu.innerHTML = config.categories.map((c) => `<button data-c="${c}">${esc(CAT_LABELS[c] || c)}</button>`).join('');
    $('#catBtn').onclick = (e) => {
      e.stopPropagation();
      const open = !menu.classList.contains('open');
      menu.classList.toggle('open', open);
      $('#catBtn').setAttribute('aria-expanded', String(open));
    };
    menu.onclick = (e) => {
      const c = e.target.closest('button');
      if (!c) return;
      board.cat = c.dataset.c; board.filter = 'all';
      menu.classList.remove('open');
      if (location.hash !== '#/' && location.hash !== '') { location.hash = '#/'; } else { loadBoard(true); }
    };
    document.addEventListener('click', () => menu.classList.remove('open'));
    let t;
    $('#search').addEventListener('input', (e) => {
      clearTimeout(t);
      t = setTimeout(() => {
        board.q = e.target.value.trim();
        if (location.hash !== '#/' && location.hash !== '') { location.hash = '#/'; } else { loadBoard(true); }
      }, 350);
    });
  }

  // ---------- login / signup ----------
  function viewLogin(next) {
    view.innerHTML = `<section class="panel">
      <h2>Log in</h2><p class="sub">Use your WhatsApp number and password.</p>
      <form id="f">
        <div class="field"><label for="ph">WhatsApp number <span class="hint">with country code</span></label><input id="ph" name="phone" type="tel" placeholder="+971 50 123 4567" required autocomplete="tel"></div>
        <div class="field"><label for="pw">Password</label><input id="pw" name="password" type="password" required autocomplete="current-password"></div>
        <div id="m"></div>
        <div class="row"><button class="btn btn-gold" type="submit">Log in</button><a href="#/signup?next=${esc(next || '')}">New here? Create an account</a></div>
      </form></section>`;
    $('#f').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await postJSON('/login', { phone: fd.get('phone'), password: fd.get('password') });
        await refreshMe();
        location.hash = '#/' + (next || 'account');
      } catch (err) { msg($('#m'), err.message); }
    };
  }

  function viewSignup(next) {
    view.innerHTML = `<section class="panel">
      <h2>Create your account</h2><p class="sub">Your first ad is free — one free ad per WhatsApp number.</p>
      <form id="f">
        <div class="field"><label for="nm">Your name</label><input id="nm" name="name" required autocomplete="name"></div>
        <div class="field"><label for="co">Company name <span class="hint">(optional)</span></label><input id="co" name="company" autocomplete="organization"></div>
        <div class="field"><label for="ph">WhatsApp number <span class="hint">with country code — buyers will contact you here</span></label><input id="ph" name="phone" type="tel" placeholder="+971 50 123 4567" required autocomplete="tel"></div>
        <div class="field"><label for="pw">Password <span class="hint">at least 6 characters</span></label><input id="pw" name="password" type="password" minlength="6" required autocomplete="new-password"></div>
        <div id="m"></div>
        <div class="row"><button class="btn btn-gold" type="submit">Create account</button><a href="#/login?next=${esc(next || '')}">Already registered? Log in</a></div>
      </form></section>`;
    $('#f').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await postJSON('/signup', Object.fromEntries(fd));
        await refreshMe();
        location.hash = '#/' + (next || 'post');
      } catch (err) { msg($('#m'), err.message); }
    };
  }

  // ---------- post an ad ----------
  async function resizeImage(file) {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 900 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return new Promise((res) => c.toBlob(res, 'image/jpeg', 0.82));
  }

  function viewPost() {
    if (!me) { location.hash = '#/login?next=post'; return; }
    const left = me.balance.left;
    view.innerHTML = `<section class="panel">
      <div class="row" style="justify-content:space-between"><h2>Post your offer or request</h2><a href="#/account">My account</a></div>
      <p class="sub">Ads left: <b>${left}</b>. Each ad stays on the board for ${config.ad_days} days after approval.</p>
      ${left < 1 ? `<div class="msg err">You have no ads left. <a href="#/account">Choose a plan</a> to post more.</div>` : ''}
      <form id="f" ${left < 1 ? 'hidden' : ''}>
        <fieldset class="field"><legend>1. Ad type</legend>
          <div class="choice">
            <label><input type="radio" name="ad_type" value="sale" checked> For Sale</label>
            <label><input type="radio" name="ad_type" value="buy"> Buy Request</label>
          </div>
        </fieldset>
        <div class="field"><label for="a1">2. Product name</label><input id="a1" name="product" maxlength="60" required placeholder="e.g. Sugar"></div>
        <div class="field"><label for="a2">3. Specification</label><input id="a2" name="specification" maxlength="60" placeholder="e.g. ICUMSA 45"></div>
        <div class="field"><label for="a3">4. Origin</label><input id="a3" name="origin" maxlength="40" placeholder="e.g. Brazil"></div>
        <div class="field"><label for="a4" id="l4">5. Available quantity</label><input id="a4" name="quantity" maxlength="40" required placeholder="e.g. 50,000 MT"></div>
        <div class="field"><label for="a5">6. Price</label><input id="a5" name="price" maxlength="40" required placeholder="e.g. $480 / MT"></div>
        <div class="field"><label for="a6" id="l6">7. Location</label><input id="a6" name="location" maxlength="60" required placeholder="e.g. Jebel Ali Warehouse"></div>
        <div class="field"><label for="a7">8. Payment term</label><input id="a7" name="payment" maxlength="40" required placeholder="e.g. LC / TT"></div>
        <div class="field"><label for="a8w">9. WhatsApp number</label><input id="a8w" value="${esc(fmtPhone(me.user.phone))}" readonly></div>
        <div class="field"><label for="a9">10. Photo <span class="hint">(optional)</span></label><input id="a9" name="photo" type="file" accept="image/*"></div>
        <h3>Preview</h3>
        <div class="preview" id="pv"></div>
        <div id="m"></div>
        <div class="row"><button class="btn btn-gold" type="submit" id="go">Post ad</button><a class="btn btn-line" href="#/">Cancel</a></div>
      </form></section>`;
    const f = $('#f');
    if (!f) return;
    let photoBlob = null;
    let photoURL = '';
    const preview = () => {
      const fd = new FormData(f);
      const buy = fd.get('ad_type') === 'buy';
      $('#l4').textContent = buy ? '5. Quantity required' : '5. Available quantity';
      $('#l6').textContent = buy ? '7. Delivery location' : '7. Location';
      const a = {
        ad_type: fd.get('ad_type'), id: 1, product: fd.get('product') || 'Product name', specification: fd.get('specification'), origin: fd.get('origin'),
        quantity: fd.get('quantity') || '—', price: fd.get('price'), location: fd.get('location') || '—', payment: fd.get('payment') || '—',
        whatsapp: me.user.phone, photo: photoURL || null,
      };
      $('#pv').innerHTML = noteHTML(a, 1);
    };
    f.addEventListener('input', preview);
    f.addEventListener('change', preview);
    $('#a9').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      photoBlob = null; photoURL = '';
      if (file) {
        try {
          photoBlob = await resizeImage(file);
          photoURL = URL.createObjectURL(photoBlob);
        } catch (err) { msg($('#m'), 'This photo could not be read. Please choose a JPG or PNG photo.'); }
      }
      preview();
    });
    preview();
    f.onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(f);
      fd.delete('photo');
      if (photoBlob) fd.append('photo', photoBlob, 'photo.jpg');
      $('#go').disabled = true;
      $('#go').textContent = 'Posting…';
      try {
        const r = await api('/ads', { method: 'POST', body: fd });
        await refreshMe();
        view.innerHTML = `<section class="panel"><h2>Thank you!</h2>
          <div class="msg ok">Your ad was sent for approval. It will appear on the board once approved, and stays for ${config.ad_days} days.</div>
          ${r.note ? `<div class="msg err">${esc(r.note)} — your ad will show without a photo.</div>` : ''}
          <div class="row"><a class="btn btn-gold" href="#/post">Post another ad</a><a class="btn btn-line" href="#/account">My account</a></div></section>`;
      } catch (err) {
        msg($('#m'), err.message);
        $('#go').disabled = false;
        $('#go').textContent = 'Post ad';
      }
    };
  }

  // ---------- account ----------
  function statusBadge(s, exp) {
    const st = s === 'approved' && exp && exp < Date.now() ? 'expired' : s;
    return `<span class="badge b-${st}">${st}</span>`;
  }
  function viewAccount() {
    if (!me) { location.hash = '#/login?next=account'; return; }
    const p = config.plans;
    const planCard = (key) => `<div class="plan">
        <h4>${esc(p[key].label)}</h4>
        <div class="price">$${p[key].usd} <small>(about QAR ${(p[key].usd * QAR).toFixed(2)})</small></div>
        <div>${p[key].ads} ads · valid ${config.plan_days} days · each ad shows ${config.ad_days} days</div>
        ${config.pay_links[key] ? `<a class="btn btn-gold" href="${esc(config.pay_links[key])}" target="_blank" rel="noopener">Pay $${p[key].usd} with Payoneer</a>` : '<div class="small">Payment link coming soon.</div>'}
        <form class="payf" data-plan="${key}">
          <div class="field"><label>After paying: payment reference or payer name</label><input name="reference" required maxlength="120"></div>
          <button class="btn btn-navy" type="submit">I have paid</button>
        </form>
      </div>`;
    view.innerHTML = `<section class="panel wide">
      <div class="row" style="justify-content:space-between">
        <h2>My account</h2>
        <div class="row">${me.user.is_admin ? '<a class="btn btn-navy" href="#/admin">Admin</a>' : ''}<a class="btn btn-gold" href="#/post">Post an ad</a><button class="btn btn-line" id="out">Log out</button></div>
      </div>
      <p class="sub">${esc(me.user.name)}${me.user.company ? ' · ' + esc(me.user.company) : ''} · ${esc(fmtPhone(me.user.phone))}</p>
      <div class="balance">
        <div class="stat"><b>${me.balance.left}</b><span>ads left</span></div>
        <div class="stat"><b>${me.balance.next_expiry ? fmtDate(me.balance.next_expiry) : '—'}</b><span>next plan expiry</span></div>
        <div class="stat"><b>${me.ads.filter((a) => a.status === 'approved' && a.expires_at > Date.now()).length}</b><span>ads live now</span></div>
      </div>
      <div id="m"></div>
      <h3>Buy more ads</h3>
      <p class="small">1. Tap the pay button and pay on Payoneer. 2. Come back and tap “I have paid” with your payment reference. 3. We activate your ads after checking the payment.</p>
      <div class="plans">${planCard('basic')}${planCard('pro')}</div>
      <h3>My plans</h3>
      <div class="tbl"><table class="list"><thead><tr><th>Plan</th><th>Ads</th><th>Used</th><th>Status</th><th>Expires</th></tr></thead><tbody>
        ${me.credits.map((c) => `<tr><td>${esc(c.plan)}</td><td>${c.ads_total}</td><td>${c.ads_used}</td><td>${statusBadge(c.status)}</td><td>${c.plan === 'free' ? 'No expiry' : fmtDate(c.expires_at)}</td></tr>`).join('') || '<tr><td colspan="5">No plans yet.</td></tr>'}
      </tbody></table></div>
      <h3>My ads</h3>
      <div class="tbl"><table class="list"><thead><tr><th>Type</th><th>Product</th><th>Quantity</th><th>Price</th><th>Status</th><th>Posted</th><th>Leaves board</th></tr></thead><tbody>
        ${me.ads.map((a) => `<tr><td>${a.ad_type === 'buy' ? 'Buy request' : 'For sale'}</td><td>${esc(a.product)}</td><td>${esc(a.quantity)}</td><td>${esc(a.price)}</td><td>${statusBadge(a.status, a.expires_at)}</td><td>${fmtDate(a.created_at)}</td><td>${fmtDate(a.expires_at)}</td></tr>`).join('') || '<tr><td colspan="7">No ads yet.</td></tr>'}
      </tbody></table></div>
    </section>`;
    $('#out').onclick = logout;
    view.querySelectorAll('.payf').forEach((f) => {
      f.onsubmit = async (e) => {
        e.preventDefault();
        try {
          await postJSON('/plans/request', { plan: f.dataset.plan, reference: new FormData(f).get('reference') });
          await refreshMe();
          viewAccount();
          msg($('#m'), 'Thank you! We will check your payment and activate your ads soon.', true);
        } catch (err) { msg($('#m'), err.message); }
      };
    });
  }

  // ---------- admin ----------
  async function viewAdmin() {
    if (!me || !me.user.is_admin) { location.hash = '#/login?next=admin'; return; }
    let d;
    try { d = await api('/admin/summary'); } catch (e) { view.innerHTML = `<p class="empty">${esc(e.message)}</p>`; return; }
    const s = d.stats;
    view.innerHTML = `<section class="panel wide">
      <div class="row" style="justify-content:space-between"><h2>Admin</h2><a href="#/account">My account</a></div>
      <div class="balance">
        <div class="stat"><b>${s.pending_ads}</b><span>ads waiting approval</span></div>
        <div class="stat"><b>${s.pending_payments}</b><span>payments to check</span></div>
        <div class="stat"><b>${s.live_ads}</b><span>ads live now</span></div>
        <div class="stat"><b>${s.users}</b><span>sellers</span></div>
        <div class="stat"><b>$${s.income_usd_30d}</b><span>sales last 30 days (QAR ${(s.income_usd_30d * QAR).toFixed(2)})</span></div>
        <div class="stat"><b>$${s.income_usd}</b><span>total sales (QAR ${(s.income_usd * QAR).toFixed(2)})</span></div>
      </div>
      <div id="m"></div>
      <h3>Payments to check</h3>
      <div class="tbl"><table class="list"><thead><tr><th>Seller</th><th>Plan</th><th>Amount</th><th>Reference</th><th>Date</th><th></th></tr></thead><tbody>
      ${d.pending_payments.map((c) => `<tr><td>${esc(c.name)}${c.company ? '<br><span class="small">' + esc(c.company) + '</span>' : ''}<br><span class="small">${esc(fmtPhone(c.phone))}</span></td>
        <td>${esc(c.plan)} (${c.ads_total} ads)</td><td>$${c.price_usd}</td><td>${esc(c.payment_ref)}</td><td>${fmtDate(c.created_at)}</td>
        <td><div class="row"><button class="btn btn-green" data-c="${c.id}" data-a="activate">Activate</button><button class="btn btn-red" data-c="${c.id}" data-a="reject">Reject</button></div></td></tr>`).join('') || '<tr><td colspan="6">Nothing to check.</td></tr>'}
      </tbody></table></div>
      <h3>Ads waiting approval</h3>
      ${d.pending_ads.map((a) => `<div class="pending-card">${noteHTML(a)}<div>
          <p><b>Seller:</b> ${esc(a.seller)}${a.company ? ' · ' + esc(a.company) : ''}</p>
          <p class="small">Posted ${fmtDate(a.created_at)}</p>
          ${a.ai_note ? `<p class="msg err">${esc(a.ai_note)}</p>` : ''}
          <div class="row"><button class="btn btn-green" data-ad="${a.id}" data-a="approve">Approve</button><button class="btn btn-red" data-ad="${a.id}" data-a="reject">Reject (ad returned to seller)</button></div>
        </div></div>`).join('') || '<p class="small">No ads waiting.</p>'}
    </section>`;
    view.querySelectorAll('button[data-a]').forEach((b) => {
      b.onclick = async () => {
        b.disabled = true;
        try {
          if (b.dataset.ad) await postJSON(`/admin/ads/${b.dataset.ad}`, { action: b.dataset.a });
          else await postJSON(`/admin/credits/${b.dataset.c}`, { action: b.dataset.a });
          viewAdmin();
        } catch (err) { msg($('#m'), err.message); b.disabled = false; }
      };
    });
  }

  // ---------- router ----------
  async function refreshMe() {
    try { const d = await api('/me'); me = d.user ? d : null; } catch (e) { me = null; }
    renderAcctBox();
  }
  function renderAcctBox() {
    const box = $('#acctBox');
    if (!box) return;
    box.innerHTML = me ? '<button type="button" id="hdrOut">Log out</button>' : '<a href="#/login">Log in</a>';
    const b = $('#hdrOut');
    if (b) b.onclick = logout;
  }
  async function logout() {
    try { await postJSON('/logout', {}); } catch (e) { /* ignore */ }
    me = null;
    renderAcctBox();
    if (location.hash === '#/' || location.hash === '') loadBoard(true); else location.hash = '#/';
  }
  function route() {
    const h = location.hash.replace(/^#\/?/, '');
    const [page, query] = h.split('?');
    const next = new URLSearchParams(query || '').get('next') || '';
    window.scrollTo(0, 0);
    if (page === 'login') return viewLogin(next);
    if (page === 'signup') return viewSignup(next);
    if (page === 'post') return viewPost();
    if (page === 'account') return viewAccount();
    if (page === 'admin') return viewAdmin();
    return loadBoard(true);
  }

  async function start() {
    try { config = await api('/config'); } catch (e) { /* board still loads */ }
    wireNav();
    await refreshMe();
    window.addEventListener('hashchange', route);
    route();
  }
  start();
})();
