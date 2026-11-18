// Jebel Ali Business Hub - front end
(function () {
  'use strict';

  const $ = (s, el = document) => el.querySelector(s);
  const view = $('#view');
  const AED = 3.6725; // 1 USD = 3.6725 AED (fixed rate)
  const WA_ICON = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#22A447"/><path d="M11 29l1.6-4.6A8.6 8.6 0 1 1 15.8 27.7Z" fill="none" stroke="#fff" stroke-width="2"/><path d="M16.6 15.8c.3-.6.6-.6 1-.6h.6c.2 0 .4.1.6.5l.8 1.9c.1.3 0 .5-.1.7l-.6.7c-.2.2-.2.4 0 .7.6 1 1.6 2 2.7 2.6.3.2.5.1.7 0l.7-.8c.2-.2.4-.3.7-.2l1.8.9c.3.1.4.3.4.5 0 .6-.3 1.4-.9 1.8-.6.4-1.6.6-3.1 0-1.6-.7-3.4-2.4-4.3-4-.9-1.6-.6-3.1-.2-3.7Z" fill="#fff"/></svg>';
  const ICONS = {
    origin: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18"/></svg>',
    region: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6Zm6-.3v12.6l6 2V7.7l-6-2Z"/></svg>',
    quantity: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12 2 3 7l9 5 9-5-9-5Zm-9 7v8l8 5v-8L3 9Zm10 5v8l8-5V9l-8 5Z"/></svg>',
    price: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path fill-rule="evenodd" d="M3 3h10l8.3 8.3a1.5 1.5 0 0 1 0 2.1l-7.6 7.6a1.5 1.5 0 0 1-2.1 0L3 12.7V3Zm4.5 6a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z"/></svg>',
    location: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path fill-rule="evenodd" d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"/></svg>',
    payment: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path fill-rule="evenodd" d="M4 5h14a2 2 0 0 1 2 2v1h-5a4 4 0 0 0 0 8h5v1a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm11 5h7v4h-7a2 2 0 0 1 0-4Zm0 1.2a.8.8 0 1 0 0 1.6.8.8 0 0 0 0-1.6Z"/></svg>',
    date: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  };

  let config = { plans: {}, regions: [], pay_links: {}, ad_days: 3, plan_days: 90, free_ads: 3 };
  let me = null;
  let categories = [];
  let unread = 0;
  let installPrompt = null;
  const board = { filter: 'all', cat: '', region: '', q: '', page: 0, ads: [], more: false };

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
  function fmtDate(ms, short) {
    if (!ms) return '—';
    return new Date(ms).toLocaleDateString('en-GB', short ? { day: '2-digit', month: 'short' } : { day: '2-digit', month: 'short', year: 'numeric' });
  }
  const aed = (usd) => (usd * AED).toFixed(2);
  function regionName(key) {
    const r = (config.regions || []).find((x) => x[0] === key);
    return r ? r[1] : '';
  }
  function msg(el, text, ok) {
    if (el) el.innerHTML = text ? `<div class="msg ${ok ? 'ok' : 'err'}">${esc(text)}</div>` : '';
  }
  function factList(a, onNote) {
    const isBuy = a.ad_type === 'buy';
    const f = [];
    if (a.origin) f.push(['origin', 'Origin', a.origin]);
    if (a.region && !isBuy && !onNote) f.push(['region', 'Market', regionName(a.region)]);
    f.push(['quantity', 'Quantity', a.quantity]);
    if (a.price) f.push(['price', 'Price', a.price]);
    f.push(['location', isBuy ? 'Delivery' : 'Location', a.location]);
    f.push(['payment', 'Payment', a.payment]);
    return f;
  }
  function waLink(a) {
    const wa = String(a.whatsapp || '').replace(/\D/g, '');
    const text = encodeURIComponent(`Hello, I saw your ${a.product} ${a.ad_type === 'buy' ? 'buy request' : 'offer'} on Jebel Ali Business Hub.`);
    return `https://wa.me/${wa}?text=${text}`;
  }

  // ---------- sticky note ----------
  function noteHTML(a, i) {
    const n = (a.id || i || 0) % 6;
    const isBuy = a.ad_type === 'buy';
    const facts = factList(a, true);
    return `<div class="note-wrap${a.photo ? '' : ' no-photo'}" data-id="${a.id || ''}" ${a.id ? 'role="button" tabindex="0" aria-label="Open details: ' + esc(a.product) + '"' : ''}>
      <span class="pin p${(n + 1) % 6}" aria-hidden="true"></span>
      <article class="note c${n}${a.photo ? '' : ' no-photo'}">
        <div class="note-left">
          <span class="tag ${isBuy ? 'buy' : 'sale'}">${isBuy ? 'BUY REQUEST' : 'FOR SALE'}</span>
          <h3>${esc(a.product)}</h3>
          ${a.specification ? `<div class="spec">${esc(a.specification)}</div>` : ''}
          <div class="facts">${facts.map(([ic, k, v]) => `${ICONS[ic]}<span class="k">${k}</span><span class="v">${esc(v)}</span>`).join('')}</div>
        </div>
        ${a.photo ? `<img class="note-photo" src="${esc(a.photo)}" alt="${esc(a.product)}" loading="lazy">` : ''}
        <div class="note-foot">
          <a class="wa" href="${waLink(a)}" target="_blank" rel="noopener">${WA_ICON}${esc(fmtPhone(a.whatsapp))}</a>
          ${a.approved_at ? `<span class="posted">${ICONS.date}${fmtDate(a.approved_at)}</span>` : ''}
        </div>
      </article>
      <span class="curl" aria-hidden="true"></span>
    </div>`;
  }

  // ---------- detail window ----------
  function closeModal() {
    const m = $('#modal');
    m.hidden = true;
    m.innerHTML = '';
    document.body.style.overflow = '';
    if (/^#\/ad\//.test(location.hash)) history.replaceState(null, '', '#/');
  }
  async function openAd(id) {
    let a = board.ads.find((x) => String(x.id) === String(id));
    if (!a) {
      try { a = (await api('/ads/' + id)).ad; } catch (e) { alert(e.message); return closeModal(); }
    }
    const isBuy = a.ad_type === 'buy';
    const daysLeft = Math.max(0, Math.ceil((a.expires_at - Date.now()) / 86400000));
    const shareUrl = location.origin + '/#/ad/' + a.id;
    const m = $('#modal');
    m.innerHTML = `<div class="modal-bg" data-close="1"></div>
      <section class="modal-card" role="dialog" aria-modal="true" aria-label="${esc(a.product)}">
        <button class="modal-x" data-close="1" aria-label="Close">✕</button>
        ${a.photo ? `<a class="modal-photo" href="${esc(a.photo)}" target="_blank" rel="noopener"><img src="${esc(a.photo)}" alt="${esc(a.product)}"></a>` : ''}
        <div class="modal-body">
          <span class="tag ${isBuy ? 'buy' : 'sale'}">${isBuy ? 'BUY REQUEST' : 'FOR SALE'}</span>
          <h2>${esc(a.product)}</h2>
          ${a.specification ? `<div class="spec big">${esc(a.specification)}</div>` : ''}
          <div class="facts big">${factList(a).map(([ic, k, v]) => `${ICONS[ic]}<span class="k">${k}</span><span class="v">${esc(v)}</span>`).join('')}</div>
          ${a.details ? `<h4>More details</h4><p class="details">${esc(a.details)}</p>` : ''}
          <div class="meta">
            <div><b>${isBuy ? 'Buyer' : 'Seller'}:</b> ${esc(a.seller || '—')}${a.company ? ' · ' + esc(a.company) : ''}</div>
            <div><b>Posted:</b> ${fmtDate(a.approved_at)} · <b>${daysLeft} day${daysLeft === 1 ? '' : 's'} left</b> on the board</div>
          </div>
          <div class="row">
            <a class="btn btn-green" href="${waLink(a)}" target="_blank" rel="noopener">WhatsApp ${esc(fmtPhone(a.whatsapp))}</a>
            <a class="btn btn-navy" href="tel:${esc(String(a.whatsapp).replace(/[^\d+]/g, ''))}">Call</a>
            <button class="btn btn-line" id="shareBtn">Share</button>
            ${me && me.user.id === a.user_id ? '' : `<button class="btn btn-gold" id="msgBtn">✉ Message ${isBuy ? 'buyer' : 'seller'}</button>`}
          </div>
          <div id="shareMsg"></div>
        </div>
      </section>`;
    m.hidden = false;
    document.body.style.overflow = 'hidden';
    m.onclick = (e) => { if (e.target.closest('[data-close]')) closeModal(); };
    $('#shareBtn').onclick = async () => {
      const title = `${a.product} – Jebel Ali Business Hub`;
      try {
        if (navigator.share) { await navigator.share({ title, url: shareUrl }); return; }
        await navigator.clipboard.writeText(shareUrl);
        msg($('#shareMsg'), 'Link copied — paste it in WhatsApp or email.', true);
      } catch (e) { msg($('#shareMsg'), shareUrl, true); }
    };
    const mb = $('#msgBtn');
    if (mb) mb.onclick = async () => {
      if (!me) { closeModal(); location.hash = '#/login?next=ad/' + a.id; return; }
      try { const t = await postJSON('/threads', { ad_id: a.id }); closeModal(); location.hash = '#/messages/' + t.id; }
      catch (e) { msg($('#shareMsg'), e.message); }
    };
    $('.modal-x').focus();
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); });

  // ---------- board ----------
  function setNav() {
    document.querySelectorAll('.nav-btn[data-f]').forEach((b) => b.classList.toggle('on', b.dataset.f === board.filter));
    $('#catBtn').classList.toggle('on', !!board.cat);
    $('#regBtn').classList.toggle('on', !!board.region);
    $('#catLabel').textContent = board.cat || 'Categories';
    $('#regLabel').textContent = board.region ? regionName(board.region) : 'Region';
  }
  function wireNotes() {
    view.querySelectorAll('.note-wrap[data-id]').forEach((n) => {
      const open = () => { if (n.dataset.id) location.hash = '#/ad/' + n.dataset.id; };
      n.addEventListener('click', (e) => { if (!e.target.closest('a')) open(); });
      n.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.target.closest('a')) open(); });
    });
  }
  async function loadBoard(reset) {
    if (reset) { board.page = 0; board.ads = []; }
    setNav();
    const qs = new URLSearchParams({ page: board.page });
    if (board.q) qs.set('q', board.q);
    if (board.cat) qs.set('cat', board.cat);
    if (board.region) qs.set('region', board.region);
    if (board.filter === 'recent') qs.set('recent', '1');
    if (board.filter === 'buy') qs.set('type', 'buy');
    if (board.filter === 'sale') qs.set('type', 'sale');
    try {
      const data = await api('/ads?' + qs);
      board.ads = board.ads.concat(data.ads || []);
      board.more = !!data.more;
    } catch (e) {
      view.innerHTML = `<p class="empty">${esc(e.message)}</p>`;
      return;
    }
    if (!board.ads.length) {
      const what = board.filter === 'buy' ? 'No buy requests' : board.filter === 'sale' ? 'No offers for sale' : 'No offers';
      view.innerHTML = `<p class="empty">${what} here yet. Be the first — <a href="#/post">post yours</a>.</p>`;
      return;
    }
    view.innerHTML = `<div class="board">${board.ads.map(noteHTML).join('')}</div>` +
      (board.more ? '<button class="more" id="moreBtn">Show more offers</button>' : '');
    wireNotes();
    const mb = $('#moreBtn');
    if (mb) mb.onclick = () => { board.page += 1; loadBoard(false); };
  }
  function goBoard() {
    if (location.hash !== '#/' && location.hash !== '') location.hash = '#/'; else loadBoard(true);
  }

  async function loadStats() {
    try {
      const d = await api('/stats');
      $('#stLive').textContent = d.live;
      $('#stMarkets').textContent = d.markets;
      $('#stNew').textContent = d.new_today;
    } catch (e) { /* keep dashes */ }
  }

  async function loadCategories() {
    try { categories = (await api('/categories')).categories || []; } catch (e) { categories = []; }
    const menu = $('#catMenu');
    menu.innerHTML = `<button data-c="">All categories</button>` +
      (categories.length ? categories.map((c) => `<button data-c="${esc(c.name)}">${esc(c.name)} <span class="cnt">(${c.n})</span></button>`).join('')
        : '<div class="dd-empty">No categories yet</div>');
  }

  function wireDropdown(btnId, menuId, onPick) {
    const btn = $('#' + btnId);
    const menu = $('#' + menuId);
    btn.onclick = (e) => {
      e.stopPropagation();
      const open = !menu.classList.contains('open');
      document.querySelectorAll('.dd-menu.open').forEach((m) => m.classList.remove('open'));
      menu.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', String(open));
    };
    menu.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      menu.classList.remove('open');
      onPick(b.dataset.c ?? b.dataset.r ?? '');
    };
  }

  function wireNav() {
    document.querySelectorAll('.nav-btn[data-f]').forEach((b) => {
      b.onclick = () => {
        board.filter = b.dataset.f;
        if (b.dataset.f === 'all') { board.cat = ''; board.region = ''; board.q = ''; $('#search').value = ''; }
        goBoard();
      };
    });
    $('#regMenu').innerHTML = `<button data-r="">All regions</button>` +
      (config.regions || []).map(([k, label]) => `<button data-r="${k}">${esc(label)}</button>`).join('');
    wireDropdown('regBtn', 'regMenu', (r) => { board.region = r; goBoard(); });
    wireDropdown('catBtn', 'catMenu', (c) => { board.cat = c; goBoard(); });
    document.addEventListener('click', () => document.querySelectorAll('.dd-menu.open').forEach((m) => m.classList.remove('open')));
    let t;
    $('#search').addEventListener('input', (e) => {
      clearTimeout(t);
      t = setTimeout(() => { board.q = e.target.value.trim(); goBoard(); }, 350);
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
      <h2>Create your account</h2><p class="sub">Your first ${config.free_ads} ads are free — once per WhatsApp number.</p>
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
    const regionOpts = (config.regions || []).map(([k, label], i) => `<option value="${k}" ${i === 0 ? 'selected' : ''}>${esc(label)}</option>`).join('');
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
        <div class="field" id="regField"><label for="a3r">5. Region <span class="hint">the market where you want to sell</span></label><select id="a3r" name="region" required>${regionOpts}</select></div>
        <div class="field"><label for="a4" id="l4">6. Available quantity</label><input id="a4" name="quantity" maxlength="40" required placeholder="e.g. 50,000 MT"></div>
        <div class="field"><label for="a5">7. Price</label><input id="a5" name="price" maxlength="40" required placeholder="e.g. $480 / MT"></div>
        <div class="field"><label for="a6" id="l6">8. Location</label><input id="a6" name="location" maxlength="60" required placeholder="e.g. Jebel Ali Warehouse"></div>
        <div class="field"><label for="a7">9. Payment term</label><input id="a7" name="payment" maxlength="40" required placeholder="e.g. LC / TT"></div>
        <div class="field"><label for="a8w">10. WhatsApp number</label><input id="a8w" value="${esc(fmtPhone(me.user.phone))}" readonly></div>
        <div class="field"><label for="a9">11. Photo <span class="hint">(optional)</span></label><input id="a9" name="photo" type="file" accept="image/*"></div>
        <div class="field"><label for="a10">12. More details <span class="hint">(optional — packing, delivery time, inspection, certificates…) <span id="cnt">0</span>/500</span></label>
          <textarea id="a10" name="details" maxlength="500" rows="4" placeholder="e.g. 50 kg PP bags, SGS inspection at loading, delivery within 15 days"></textarea></div>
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
      $('#l4').textContent = buy ? '6. Quantity required' : '6. Available quantity';
      $('#l6').textContent = buy ? '8. Delivery location' : '8. Location';
      $('#regField').hidden = buy;
      $('#a3r').required = !buy;
      $('#cnt').textContent = String((fd.get('details') || '').length);
      const a = {
        ad_type: fd.get('ad_type'), id: 0, product: fd.get('product') || 'Product name', specification: fd.get('specification'), origin: fd.get('origin'),
        region: buy ? '' : fd.get('region'), quantity: fd.get('quantity') || '—', price: fd.get('price'), location: fd.get('location') || '—', payment: fd.get('payment') || '—',
        whatsapp: me.user.phone, photo: photoURL || null, approved_at: Date.now(),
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
        <div class="price">$${p[key].usd} <small>(about AED ${aed(p[key].usd)})</small></div>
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
        <div class="row">${me.user.is_admin ? '<a class="btn btn-navy" href="#/admin">Admin</a>' : '<button class="btn btn-navy" id="contactAdmin">✉ Contact admin</button>'}<a class="btn btn-line" href="#/messages">Messages${unread ? ' (' + unread + ')' : ''}</a><a class="btn btn-gold" href="#/post">Post an ad</a><button class="btn btn-line" id="out">Log out</button></div>
      </div>
      <p class="sub">${esc(me.user.name)}${me.user.company ? ' · ' + esc(me.user.company) : ''} · ${esc(fmtPhone(me.user.phone))}</p>
      <div class="balance">
        <div class="stat"><b>${me.balance.left}</b><span>ads left</span></div>
        <div class="stat"><b>${me.balance.next_expiry ? fmtDate(me.balance.next_expiry) : '—'}</b><span>next plan expiry</span></div>
        <div class="stat"><b>${me.ads.filter((a) => a.status === 'approved' && a.expires_at > Date.now()).length}</b><span>ads live now</span></div>
      </div>
      <div id="m"></div>
      ${isInstalled() ? '' : '<div class="install-tip">📲 <b>Get the app</b> on your phone, tablet or computer: tap <b>Get the app</b> at the top of the page.</div>'}
      <h3>Buy more ads</h3>
      <p class="small">1. Tap the pay button and pay on Payoneer. 2. Come back and tap “I have paid” with your payment reference. 3. We activate your ads after checking the payment.</p>
      <div class="plans">${planCard('basic')}${planCard('pro')}</div>
      <h3>My plans</h3>
      <div class="tbl"><table class="list"><thead><tr><th>Plan</th><th>Ads</th><th>Used</th><th>Status</th><th>Expires</th></tr></thead><tbody>
        ${me.credits.map((c) => `<tr><td>${esc(c.plan)}</td><td>${c.ads_total}</td><td>${c.ads_used}</td><td>${statusBadge(c.status)}</td><td>${c.plan === 'free' ? 'No expiry' : fmtDate(c.expires_at)}</td></tr>`).join('') || '<tr><td colspan="5">No plans yet.</td></tr>'}
      </tbody></table></div>
      <h3>My ads</h3>
      <div class="tbl"><table class="list"><thead><tr><th>Type</th><th>Product</th><th>Market</th><th>Quantity</th><th>Price</th><th>Status</th><th>Posted</th><th>Leaves board</th></tr></thead><tbody>
        ${me.ads.map((a) => `<tr><td>${a.ad_type === 'buy' ? 'Buy request' : 'For sale'}</td><td>${esc(a.product)}</td><td>${esc(regionName(a.region)) || '—'}</td><td>${esc(a.quantity)}</td><td>${esc(a.price)}</td><td>${statusBadge(a.status, a.expires_at)}</td><td>${fmtDate(a.created_at)}</td><td>${fmtDate(a.expires_at)}</td></tr>`).join('') || '<tr><td colspan="8">No ads yet.</td></tr>'}
      </tbody></table></div>
    </section>`;
    $('#out').onclick = logout;
    const ca = $('#contactAdmin');
    if (ca) ca.onclick = async () => {
      try { const t = await postJSON('/threads', { admin: true }); location.hash = '#/messages/' + t.id; } catch (e) { msg($('#m'), e.message); }
    };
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

  // ---------- messages ----------
  let chatTimer = null;
  function timeLabel(ms) {
    const d = new Date(ms);
    const today = new Date().toDateString() === d.toDateString();
    return today ? d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : fmtDate(ms, true) + ' ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  }
  async function viewMessages() {
    if (!me) { location.hash = '#/login?next=messages'; return; }
    let d;
    try { d = await api('/threads'); } catch (e) { view.innerHTML = `<p class="empty">${esc(e.message)}</p>`; return; }
    view.innerHTML = `<section class="panel">
      <div class="row" style="justify-content:space-between"><h2>Messages</h2>
        <div class="row">${me.user.is_admin ? '' : '<button class="btn btn-navy" id="contactAdmin">✉ Contact admin</button>'}<a href="#/account">My account</a></div></div>
      <p class="sub">Your conversations with ${me.user.is_admin ? 'users' : 'sellers, buyers and the admin'}.</p>
      <div id="m"></div>
      <div class="threads">${d.threads.map((t) => `<a class="thread" href="#/messages/${t.id}">
          <div class="th-top"><b>${esc(t.with_admin ? 'Admin – Jebel Ali Business Hub' : t.other_name)}</b>${t.unread ? `<span class="dot">${t.unread}</span>` : ''}<span class="th-time">${timeLabel(t.updated_at)}</span></div>
          <div class="th-ad">${esc(t.ad_title || '')}${t.other_company && !t.with_admin ? ' · ' + esc(t.other_company) : ''}</div>
          <div class="th-last">${esc(t.last_body || 'No messages yet')}</div>
        </a>`).join('') || '<p class="small">No conversations yet. Tap a note on the board and choose “Message seller”, or contact the admin.</p>'}</div>
    </section>`;
    const ca = $('#contactAdmin');
    if (ca) ca.onclick = async () => {
      try { const t = await postJSON('/threads', { admin: true }); location.hash = '#/messages/' + t.id; } catch (e) { msg($('#m'), e.message); }
    };
  }
  async function viewChat(id) {
    if (!me) { location.hash = '#/login?next=messages/' + id; return; }
    let d;
    try { d = await api('/threads/' + id); } catch (e) { view.innerHTML = `<p class="empty">${esc(e.message)}</p>`; return; }
    let lastId = 0;
    const who = d.thread.with_admin ? (me.user.is_admin ? d.other.name : 'Admin – Jebel Ali Business Hub') : d.other.name + (d.other.company ? ' · ' + d.other.company : '');
    view.innerHTML = `<section class="panel chat">
      <div class="row" style="justify-content:space-between"><a href="#/messages">← All messages</a>${d.thread.ad_id ? `<a href="#/ad/${d.thread.ad_id}">View ad</a>` : ''}</div>
      <h2>${esc(who)}</h2>
      <p class="sub">${esc(d.thread.ad_title || '')}</p>
      <div class="msgs" id="msgs"></div>
      <form id="sf" class="send"><label class="sr" for="mt">Message</label><textarea id="mt" rows="2" maxlength="1000" placeholder="Type a message…" required></textarea><button class="btn btn-gold" type="submit">Send</button></form>
      <div id="m"></div>
    </section>`;
    const box = $('#msgs');
    const add = (list) => {
      if (!list.length) { if (!lastId) box.innerHTML = '<p class="small">No messages yet. Say hello!</p>'; return; }
      if (!lastId) box.innerHTML = '';
      box.insertAdjacentHTML('beforeend', list.map((x) => `<div class="bubble ${x.sender_id === d.me ? 'mine' : ''}"><div>${esc(x.body)}</div><span>${timeLabel(x.created_at)}</span></div>`).join(''));
      lastId = list[list.length - 1].id;
      box.scrollTop = box.scrollHeight;
    };
    add(d.messages);
    refreshUnread();
    const poll = async () => {
      if (!document.body.contains(box)) { clearInterval(chatTimer); return; }
      try { const n = await api(`/threads/${id}?after=${lastId}`); add(n.messages); } catch (e) { /* ignore */ }
    };
    clearInterval(chatTimer);
    chatTimer = setInterval(poll, 8000);
    const send = async () => {
      const t = $('#mt');
      const body = t.value.trim();
      if (!body) return;
      t.value = '';
      try { await postJSON(`/threads/${id}/messages`, { body }); await poll(); } catch (e) { msg($('#m'), e.message); t.value = body; }
    };
    $('#sf').onsubmit = (e) => { e.preventDefault(); send(); };
    $('#mt').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
    $('#mt').focus();
  }
  async function refreshUnread() {
    if (!me) { unread = 0; renderAcctBox(); return; }
    try { unread = (await api('/unread')).unread || 0; } catch (e) { /* ignore */ }
    renderAcctBox();
  }

  // ---------- admin ----------
  async function viewAdmin() {
    if (!me || !me.user.is_admin) { location.hash = '#/login?next=admin'; return; }
    let d;
    try { d = await api('/admin/summary'); } catch (e) { view.innerHTML = `<p class="empty">${esc(e.message)}</p>`; return; }
    const s = d.stats;
    view.innerHTML = `<section class="panel wide">
      <div class="row" style="justify-content:space-between"><h2>Admin</h2><div class="row"><a class="btn btn-line" href="#/messages">Messages${unread ? ' (' + unread + ')' : ''}</a><a href="#/account">My account</a></div></div>
      <div class="balance">
        <div class="stat"><b>${s.pending_ads}</b><span>ads waiting approval</span></div>
        <div class="stat"><b>${s.pending_payments}</b><span>payments to check</span></div>
        <div class="stat"><b>${s.live_ads}</b><span>ads live now</span></div>
        <div class="stat"><b>${s.users}</b><span>sellers</span></div>
        <div class="stat"><b>AED ${aed(s.income_usd_30d)}</b><span>sales last 30 days ($${s.income_usd_30d})</span></div>
        <div class="stat"><b>AED ${aed(s.income_usd)}</b><span>total sales ($${s.income_usd})</span></div>
      </div>
      <div id="m"></div>
      <h3>Payments to check</h3>
      <div class="tbl"><table class="list"><thead><tr><th>Seller</th><th>Plan</th><th>Amount</th><th>Reference</th><th>Date</th><th></th></tr></thead><tbody>
      ${d.pending_payments.map((c) => `<tr><td>${esc(c.name)}${c.company ? '<br><span class="small">' + esc(c.company) + '</span>' : ''}<br><span class="small">${esc(fmtPhone(c.phone))}</span></td>
        <td>${esc(c.plan)} (${c.ads_total} ads)</td><td>$${c.price_usd}<br><span class="small">AED ${aed(c.price_usd)}</span></td><td>${esc(c.payment_ref)}</td><td>${fmtDate(c.created_at)}</td>
        <td><div class="row"><button class="btn btn-green" data-c="${c.id}" data-a="activate">Activate</button><button class="btn btn-red" data-c="${c.id}" data-a="reject">Reject</button></div></td></tr>`).join('') || '<tr><td colspan="6">Nothing to check.</td></tr>'}
      </tbody></table></div>
      <h3>Ads waiting approval</h3>
      ${d.pending_ads.map((a) => `<div class="pending-card">${noteHTML({ ...a, approved_at: null, id: 0 })}<div>
          <p><b>Seller:</b> ${esc(a.seller)}${a.company ? ' · ' + esc(a.company) : ''}</p>
          <p class="small">Posted ${fmtDate(a.created_at)}${a.region ? ' · Market: ' + esc(regionName(a.region)) : ''}</p>
          ${a.details ? `<p><b>More details:</b><br><span class="details">${esc(a.details)}</span></p>` : ''}
          ${a.ai_note ? `<p class="msg err">${esc(a.ai_note)}</p>` : ''}
          <div class="field" style="max-width:260px"><label for="cat${a.id}">Category <span class="hint">(edit if needed)</span></label><input id="cat${a.id}" value="${esc(a.category)}" maxlength="24"></div>
          <div class="row"><button class="btn btn-green" data-ad="${a.id}" data-a="approve">Approve</button><button class="btn btn-red" data-ad="${a.id}" data-a="reject">Reject (ad returned to seller)</button></div>
        </div></div>`).join('') || '<p class="small">No ads waiting.</p>'}
    </section>`;
    view.querySelectorAll('button[data-a]').forEach((b) => {
      b.onclick = async () => {
        b.disabled = true;
        try {
          if (b.dataset.ad) {
            const catInput = $('#cat' + b.dataset.ad);
            await postJSON(`/admin/ads/${b.dataset.ad}`, { action: b.dataset.a, category: catInput ? catInput.value : '' });
          } else await postJSON(`/admin/credits/${b.dataset.c}`, { action: b.dataset.a });
          await Promise.all([loadCategories(), loadStats()]);
          viewAdmin();
        } catch (err) { msg($('#m'), err.message); b.disabled = false; }
      };
    });
  }

  // ---------- header Log in / Log out ----------
  async function refreshMe() {
    try { const d = await api('/me'); me = d.user ? d : null; } catch (e) { me = null; }
    renderAcctBox();
    refreshUnread();
  }
  function renderAcctBox() {
    const box = $('#acctBox');
    if (!box) return;
    const inst = isInstalled() ? '' : '<button type="button" id="hdrInstall">📲 <span class="long">Get the app</span><span class="short">App</span></button>';
    box.innerHTML = inst + (me
      ? `<a href="#/messages" class="${unread ? 'has-unread' : ''}">✉ Messages${unread ? ` <span class="dot">${unread}</span>` : ''}</a><button type="button" id="hdrOut">Log out</button>`
      : '<a href="#/login">Log in</a>');
    const b = $('#hdrOut');
    if (b) b.onclick = logout;
    const ib = $('#hdrInstall');
    if (ib) ib.onclick = getApp;
  }
  // ---------- install the app (all devices) ----------
  function isInstalled() {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  }
  function deviceKind() {
    const ua = navigator.userAgent;
    const iOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    const safari = /Safari/.test(ua) && !/Chrome|CriOS|Edg|FxiOS|Firefox|OPR/.test(ua);
    if (iOS) return safari ? 'ios' : 'ios-other';
    if (/Macintosh/.test(ua) && safari) return 'mac-safari';
    if (/Android/.test(ua)) return 'android';
    return 'desktop';
  }
  async function getApp() {
    if (installPrompt) {
      installPrompt.prompt();
      try { await installPrompt.userChoice; } catch (e) { /* ignore */ }
      installPrompt = null;
      renderAcctBox();
      return;
    }
    const k = deviceKind();
    const steps = {
      ios: ['Tap the <b>Share</b> button <span class="key">⬆️</span> at the bottom (iPhone) or top (iPad) of Safari.', 'Scroll down and tap <b>Add to Home Screen</b> <span class="key">➕</span>.', 'Tap <b>Add</b>. The Jebel Ali Business Hub icon appears on your home screen.'],
      'ios-other': ['Open this page in <b>Safari</b> (iPhone and iPad can only install apps from Safari).', 'Tap <b>Share</b> <span class="key">⬆️</span>, then <b>Add to Home Screen</b>.', 'Tap <b>Add</b>.'],
      'mac-safari': ['In the Safari menu bar, click <b>File</b>.', 'Click <b>Add to Dock</b>.', 'Click <b>Add</b>. The app appears in your Dock.'],
      android: ['Tap the browser menu <span class="key">⋮</span> at the top right.', 'Tap <b>Install app</b> or <b>Add to Home screen</b>.', 'Tap <b>Install</b>. The icon appears on your home screen.'],
      desktop: ['In Chrome or Edge, click the install icon <span class="key">⊕</span> at the right end of the address bar, or open the browser menu <span class="key">⋮</span>.', 'Choose <b>Install Jebel Ali Business Hub</b> (Edge: <b>Apps → Install this site as an app</b>).', 'Click <b>Install</b>. The app opens in its own window with an icon on your desktop.'],
    }[k];
    const m = $('#modal');
    m.innerHTML = `<div class="modal-bg" data-close="1"></div>
      <section class="modal-card install-card" role="dialog" aria-modal="true" aria-label="Get the app">
        <button class="modal-x" data-close="1" aria-label="Close">✕</button>
        <div class="modal-body">
          <img src="/icon-192.png" alt="" class="install-icon">
          <h2>Get the Jebel Ali Business Hub app</h2>
          <p class="sub">Free · works on phone, tablet, laptop and desktop · no app store needed</p>
          <ol class="install-steps">${steps.map((x) => `<li>${x}</li>`).join('')}</ol>
          <button class="btn btn-gold" data-close="1">OK</button>
        </div>
      </section>`;
    m.hidden = false;
    m.onclick = (e) => { if (e.target.closest('[data-close]')) closeModal(); };
  }

  async function logout() {
    try { await postJSON('/logout', {}); } catch (e) { /* ignore */ }
    me = null;
    renderAcctBox();
    goBoard();
  }

  // ---------- router ----------
  async function route() {
    const h = location.hash.replace(/^#\/?/, '');
    const [page, query] = h.split('?');
    const next = new URLSearchParams(query || '').get('next') || '';
    if (page.startsWith('ad/')) {
      if (!view.querySelector('.board')) await loadBoard(true);
      return openAd(page.slice(3));
    }
    if (!$('#modal').hidden) closeModal();
    clearInterval(chatTimer);
    window.scrollTo(0, 0);
    if (page === 'login') return viewLogin(next);
    if (page === 'signup') return viewSignup(next);
    if (page === 'post') return viewPost();
    if (page === 'account') return viewAccount();
    if (page === 'admin') return viewAdmin();
    if (page === 'messages') return viewMessages();
    if (page.startsWith('messages/')) return viewChat(page.slice(9));
    return loadBoard(true);
  }

  async function start() {
    if (window.matchMedia('(max-width: 820px)').matches) $('#search').placeholder = 'Search';
    try { config = { ...config, ...(await api('/config')) }; } catch (e) { /* board still loads */ }
    wireNav();
    await Promise.all([refreshMe(), loadCategories(), loadStats()]);
    window.addEventListener('hashchange', route);
    route();
    setInterval(() => { if (me) refreshUnread(); }, 60000);
  }
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; renderAcctBox(); });
  window.addEventListener('appinstalled', () => { installPrompt = null; renderAcctBox(); });
  if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
  start();
})();
