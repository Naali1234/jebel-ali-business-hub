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

  let config = { plans: {}, regions: [], pay_links: {}, ad_days: 3, plan_days: 90, free_ads: 5 };
  // ---------- language (English / Arabic / Chinese) ----------
  const I18N = window.JABH_I18N || { en: {} };
  const LANGS = ['en', 'ar', 'zh'];
  let lang = (() => {
    try { const s = localStorage.getItem('jabh_lang'); if (LANGS.includes(s)) return s; } catch (e) { /* ignore */ }
    const n = (navigator.language || 'en').toLowerCase();
    return n.startsWith('ar') ? 'ar' : n.startsWith('zh') ? 'zh' : 'en';
  })();
  function t(key, vars) {
    let v = (I18N[lang] && I18N[lang][key] !== undefined) ? I18N[lang][key] : (I18N.en[key] !== undefined ? I18N.en[key] : key);
    if (vars && typeof v === 'string') Object.keys(vars).forEach((k) => { v = v.split('{' + k + '}').join(vars[k]); });
    return v;
  }
  const DATE_LOCALE = () => (lang === 'ar' ? 'ar-AE-u-nu-latn' : lang === 'zh' ? 'zh-CN' : 'en-GB');
  // ad text in the reader's language (falls back to what the seller typed)
  function L(a, field) {
    const tr = a && a.i18n && a.i18n[lang];
    return (tr && tr[field]) || a[field] || '';
  }
  function catName(name, i18n) {
    if (!name) return '';
    if (lang === 'en') return name;
    const fromAd = i18n && i18n[lang] && i18n[lang].category;
    return fromAd || (I18N[lang].cats && I18N[lang].cats[name]) || name;
  }
  function errText(m) { return (I18N[lang].errors && I18N[lang].errors[m]) || m; }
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
    if (!res.ok) throw new Error(errText(data.error || 'Something went wrong. Please try again.'));
    return data;
  }
  const postJSON = (path, body) => api(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  // country calling codes (longest match wins); everything else falls back to a 1-3 digit guess
  const CC = ['1', '7', '20', '27', '30', '31', '32', '33', '34', '36', '39', '40', '41', '43', '44', '45', '46', '47', '48', '49', '51', '52', '54', '55', '56', '57', '60', '61', '62', '63', '64', '65', '66', '81', '82', '84', '86', '90', '91', '92', '93', '94', '95', '98',
    '211', '212', '213', '216', '218', '220', '221', '223', '225', '227', '228', '229', '230', '233', '234', '237', '243', '244', '249', '250', '251', '252', '254', '255', '256', '260', '263', '351', '352', '353', '354', '356', '357', '358', '359', '370', '371', '372', '380', '381', '385', '386', '420', '421',
    '852', '853', '855', '856', '880', '886', '960', '961', '962', '963', '964', '965', '966', '967', '968', '970', '971', '972', '973', '974', '975', '976', '977', '992', '993', '994', '995', '996', '998'];
  const GROUP = { 971: [2, 3, 4], 974: [4, 4], 973: [4, 4], 965: [4, 4], 968: [4, 4], 966: [2, 3, 4], 86: [3, 4, 4], 91: [5, 5], 92: [3, 7], 1: [3, 3, 4], 44: [4, 6], 7: [3, 3, 2, 2], 65: [4, 4], 60: [2, 4, 4], 94: [2, 3, 4], 880: [4, 6], 20: [2, 4, 4], 90: [3, 3, 4] };
  function fmtPhone(p) {
    const d = String(p || '').replace(/\D/g, '');
    if (!d) return '';
    let cc = '';
    for (const c of CC) if (d.startsWith(c) && c.length > cc.length && d.length - c.length >= 6) cc = c;
    if (!cc) cc = d.slice(0, d.length > 11 ? 3 : d.length > 10 ? 2 : 1);
    const rest = d.slice(cc.length);
    let g = GROUP[cc];
    if (!g || g.reduce((x, y) => x + y, 0) !== rest.length) {
      const n = rest.length;
      g = n <= 7 ? [3, n - 3] : n === 8 ? [4, 4] : n === 9 ? [3, 3, 3] : n === 10 ? [3, 3, 4] : n === 11 ? [3, 4, 4] : [4, 4, n - 8];
    }
    const parts = []; let i = 0;
    for (const k of g) { if (k > 0) { parts.push(rest.slice(i, i + k)); i += k; } }
    if (i < rest.length) parts.push(rest.slice(i));
    return '+' + cc + ' ' + parts.filter(Boolean).join(' ');
  }
  function fmtDate(ms, short) {
    if (!ms) return '—';
    return new Date(ms).toLocaleDateString(DATE_LOCALE(), short ? { day: '2-digit', month: 'short' } : { day: '2-digit', month: 'short', year: 'numeric' });
  }
  const aed = (usd) => (usd * AED).toFixed(2);
  function regionName(key) {
    if (!key) return '';
    const tr = I18N[lang].regions && I18N[lang].regions[key];
    if (tr) return tr;
    const r = (config.regions || []).find((x) => x[0] === key);
    return r ? r[1] : '';
  }
  function msg(el, text, ok) {
    if (el) el.innerHTML = text ? `<div class="msg ${ok ? 'ok' : 'err'}">${esc(text)}</div>` : '';
  }
  function factList(a, onNote) {
    const isBuy = a.ad_type === 'buy';
    const f = [];
    if (onNote) {
      if (a.price) f.push(['price', t('f_price'), priceText(a)]);
      f.push(['quantity', t('f_quantity'), a.quantity]);
      f.push(['location', isBuy ? t('f_delivery') : t('f_location'), L(a, 'location')]);
      return f;
    }
    if (a.origin) f.push(['origin', t('f_origin'), L(a, 'origin')]);
    if (a.region && !isBuy && !onNote) f.push(['region', t('f_market'), regionName(a.region)]);
    f.push(['quantity', t('f_quantity'), a.quantity]);
    if (a.price) f.push(['price', t('f_price'), priceText(a)]);
    f.push(['location', isBuy ? t('f_delivery') : t('f_location'), L(a, 'location')]);
    f.push(['payment', t('f_payment'), L(a, 'payment')]);
    return f;
  }
  function termName(v) {
    if (!v) return '';
    if (v === 'EXW') return t('pt_exw');
    if (v === 'COD') return t('pt_cod');
    return v;
  }
  const priceText = (a) => (a.price || '') + (a.price_term ? ' · ' + termName(a.price_term) : '');
  const firstPhoto = (a) => (a.photos && a.photos.length ? a.photos[0] : a.photo) || null;
  function waLink(a) {
    const wa = String(a.whatsapp || '').replace(/\D/g, '');
    const text = encodeURIComponent(t(a.ad_type === 'buy' ? 'wa_buy' : 'wa_offer', { p: L(a, 'product') }));
    return `https://wa.me/${wa}?text=${text}`;
  }

  // ---------- sticky note ----------
  function noteHTML(a, i) {
    const n = (a.id || i || 0) % 6;
    const isBuy = a.ad_type === 'buy';
    const facts = factList(a, true);
    const ph = firstPhoto(a);
    return `<div class="note-wrap${ph ? '' : ' no-photo'}" data-id="${a.id || ''}" ${a.id ? 'role="button" tabindex="0" aria-label="' + esc(t('open_details') + ': ' + L(a, 'product')) + '"' : ''}>
      <article class="note c${n}${ph ? '' : ' no-photo'}">
        ${ph ? `<div class="note-photo" role="img" aria-label="${esc(L(a, 'product'))}" style="background-image:url('${esc(ph)}')"></div>` : ''}
        <div class="note-body">
          <div class="note-left">
            <div class="note-top"><span class="tag ${isBuy ? 'buy' : 'sale'}">${isBuy ? t('tag_buy') : t('tag_sale')}</span>${a.approved_at ? `<span class="posted">${ICONS.date}${fmtDate(a.approved_at)}</span>` : ''}</div>
            <h3>${esc(L(a, 'product'))}</h3>
            <div class="facts">${facts.map(([ic, k, v]) => `${ICONS[ic]}<span class="k">${k}</span><span class="v">${esc(v)}</span>`).join('')}</div>
          </div>
          <div class="note-foot">
            <a class="wa" href="${waLink(a)}" target="_blank" rel="noopener">${WA_ICON}${esc(fmtPhone(a.whatsapp))}</a>
          </div>
        </div>
      </article>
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
      <section class="modal-card" role="dialog" aria-modal="true" aria-label="${esc(L(a, 'product'))}">
        <button class="modal-x" data-close="1" aria-label="${esc(t('close'))}">✕</button>
        ${firstPhoto(a) ? `<div class="modal-gallery"><a class="modal-photo" id="bigPhoto" href="${esc(firstPhoto(a))}" target="_blank" rel="noopener"><img src="${esc(firstPhoto(a))}" alt="${esc(L(a, 'product'))}"></a>
          ${(a.photos || []).length > 1 ? `<div class="thumbs">${a.photos.map((u, k) => `<button type="button" class="thumb${k === 0 ? ' on' : ''}" data-src="${esc(u)}" aria-label="${esc(L(a, 'product'))} ${k + 1}"><img src="${esc(u)}" alt=""></button>`).join('')}</div>` : ''}</div>` : ''}
        <div class="modal-body">
          <span class="tag ${isBuy ? 'buy' : 'sale'}">${isBuy ? t('tag_buy') : t('tag_sale')}</span>
          <h2>${esc(L(a, 'product'))}</h2>
          ${a.specification ? `<div class="spec big">${esc(L(a, 'specification'))}</div>` : ''}
          <div class="facts big">${factList(a).map(([ic, k, v]) => `${ICONS[ic]}<span class="k">${k}</span><span class="v">${esc(v)}</span>`).join('')}</div>
          ${a.details ? `<h4>${t('more_details')}</h4><p class="details">${esc(L(a, 'details'))}</p>` : ''}
          <div class="meta">
            <div><b>${isBuy ? t('buyer') : t('seller')}:</b> ${esc(a.seller || '—')}${a.company ? ' · ' + esc(a.company) : ''}</div>
            <div><b>${t('posted')}:</b> ${fmtDate(a.approved_at)} · <b>${daysLeft === 1 ? t('day_left') : t('days_left', { n: daysLeft })}</b></div>
          </div>
          <div class="row">
            <a class="btn btn-green" href="${waLink(a)}" target="_blank" rel="noopener">WhatsApp ${esc(fmtPhone(a.whatsapp))}</a>
            <a class="btn btn-navy" href="tel:${esc(String(a.whatsapp).replace(/[^\d+]/g, ''))}">${t('call')}</a>
            <button class="btn btn-line" id="shareBtn">${t('share')}</button>
            ${me && me.user.id === a.user_id ? '' : `<button class="btn btn-gold" id="msgBtn">${isBuy ? t('msg_buyer') : t('msg_seller')}</button>`}
            ${me && me.user.is_admin && a.id ? `<button class="btn btn-navy" id="extBtn">Extend +3 days</button>` : ''}
            ${me && (me.user.id === a.user_id || me.user.is_admin) ? `<button class="btn btn-red" id="delBtn">${t('delete_ad')}</button>` : ''}
          </div>
          <div id="shareMsg"></div>
        </div>
      </section>`;
    m.hidden = false;
    document.body.style.overflow = 'hidden';
    m.onclick = (e) => { if (e.target.closest('[data-close]')) closeModal(); };
    $('#shareBtn').onclick = async () => {
      const title = `${L(a, 'product')} – Jebel Ali Business Hub`;
      try {
        if (navigator.share) { await navigator.share({ title, url: shareUrl }); return; }
        await navigator.clipboard.writeText(shareUrl);
        msg($('#shareMsg'), t('link_copied'), true);
      } catch (e) { msg($('#shareMsg'), shareUrl, true); }
    };
    const mb = $('#msgBtn');
    if (mb) mb.onclick = async () => {
      if (!me) { closeModal(); location.hash = '#/login?next=ad/' + a.id; return; }
      try { const th = await postJSON('/threads', { ad_id: a.id }); closeModal(); location.hash = '#/messages/' + th.id; }
      catch (e) { msg($('#shareMsg'), e.message); }
    };
    m.querySelectorAll('.thumb').forEach((b) => {
      b.onclick = () => {
        const big = $('#bigPhoto');
        big.href = b.dataset.src; big.querySelector('img').src = b.dataset.src;
        m.querySelectorAll('.thumb').forEach((x) => x.classList.toggle('on', x === b));
      };
    });
    const eb = $('#extBtn');
    if (eb) eb.onclick = async () => {
      try {
        const r = await postJSON('/admin/ads/' + a.id + '/extend', { days: 3 });
        a.expires_at = r.expires_at;
        msg($('#shareMsg'), 'Extended. New closing date: ' + fmtDate(r.expires_at), true);
      } catch (e) { msg($('#shareMsg'), e.message); }
    };
    const db = $('#delBtn');
    if (db) db.onclick = async () => {
      if (!confirm(t('delete_confirm'))) return;
      try { await deleteAd(a.id); closeModal(); goBoard(); loadStats(); loadCategories(); }
      catch (e) { msg($('#shareMsg'), e.message); }
    };
    $('.modal-x').focus();
  }
  async function deleteAd(id) {
    const r = await postJSON('/ads/' + id + '/delete', {});
    board.ads = board.ads.filter((x) => String(x.id) !== String(id));
    await refreshMe();
    return r;
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); });

  // ---------- board ----------
  function setNav() {
    document.querySelectorAll('.nav-btn[data-f]').forEach((b) => b.classList.toggle('on', b.dataset.f === board.filter));
    $('#catBtn').classList.toggle('on', !!board.cat);
    $('#regBtn').classList.toggle('on', !!board.region);
    const cur = categories.find((c) => c.name.toLowerCase() === (board.cat || '').toLowerCase());
    $('#catLabel').textContent = board.cat ? catName(board.cat, cur && cur.i18n) : t('nav_cats');
    $('#regLabel').textContent = board.region ? regionName(board.region) : t('nav_region');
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
      const what = board.filter === 'buy' ? t('empty_buy') : board.filter === 'sale' ? t('empty_sale') : t('empty_all');
      view.innerHTML = `<p class="empty">${what} ${t('be_first')} <a href="#/post">${t('post_yours')}</a>.</p>`;
      return;
    }
    view.innerHTML = `<div class="board">${board.ads.map(noteHTML).join('')}</div>` +
      (board.more ? `<button class="more" id="moreBtn">${t('show_more')}</button>` : '');
    wireNotes();
    if (reset) window.scrollTo(0, 0);
    const mb = $('#moreBtn');
    if (mb) mb.onclick = () => { board.page += 1; loadBoard(false); };
  }
  function countVisit() {
    try { if (me && me.user.is_admin) localStorage.setItem('jabh_admin', '1'); if (localStorage.getItem('jabh_admin')) return; } catch (e) { /* ignore */ }
    try { if (sessionStorage.getItem('jabh_v')) return; sessionStorage.setItem('jabh_v', '1'); } catch (e) { /* ignore */ }
    fetch('/api/visit', { method: 'POST' }).catch(() => {});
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
    menu.innerHTML = `<button data-c="">${t('all_categories')}</button>` +
      (categories.length ? categories.map((c) => `<button data-c="${esc(c.name)}">${esc(catName(c.name, c.i18n))} <span class="cnt">(${c.n})</span></button>`).join('')
        : `<div class="dd-empty">${t('no_categories')}</div>`);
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

  function renderRegionMenu() {
    $('#regMenu').innerHTML = `<button data-r="">${t('all_regions')}</button>` +
      (config.regions || []).map(([k]) => `<button data-r="${k}">${esc(regionName(k))}</button>`).join('');
  }
  function wireNav() {
    document.querySelectorAll('.nav-btn[data-f]').forEach((b) => {
      b.onclick = () => {
        board.filter = b.dataset.f;
        if (b.dataset.f === 'all') { board.cat = ''; board.region = ''; board.q = ''; $('#search').value = ''; }
        goBoard();
      };
    });
    renderRegionMenu();
    wireDropdown('regBtn', 'regMenu', (r) => { board.region = r; goBoard(); });
    wireDropdown('catBtn', 'catMenu', (c) => { board.cat = c; goBoard(); });
    document.addEventListener('click', () => document.querySelectorAll('.dd-menu.open').forEach((m) => m.classList.remove('open')));
    let timer;
    $('#search').addEventListener('input', (e) => {
      clearTimeout(timer);
      timer = setTimeout(() => { board.q = e.target.value.trim(); goBoard(); }, 350);
    });
  }

  // ---------- login / signup ----------
  function viewLogin(next) {
    view.innerHTML = `<section class="panel">
      <h2>${t('login')}</h2><p class="sub">${t('login_sub')}</p>
      <form id="f">
        <div class="field"><label for="ph">${t('wa_number')} <span class="hint">${t('with_cc')}</span></label><input id="ph" name="phone" type="tel" dir="ltr" placeholder="+971 50 123 4567" required autocomplete="tel"></div>
        <div class="field"><label for="pw">${t('password')}</label><input id="pw" name="password" type="password" required autocomplete="current-password"></div>
        <div id="m"></div>
        <div class="row"><button class="btn btn-gold" type="submit">${t('login')}</button><a href="#/signup?next=${esc(next || '')}">${t('new_here')}</a></div>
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
      <h2>${t('signup_title')}</h2><p class="sub">${t('signup_sub', { n: config.free_ads })}</p>
      <form id="f">
        <div class="field"><label for="nm">${t('your_name')}</label><input id="nm" name="name" required autocomplete="name"></div>
        <div class="field"><label for="co">${t('company')} <span class="hint">${t('optional')}</span></label><input id="co" name="company" autocomplete="organization"></div>
        <div class="field"><label for="ph">${t('wa_number')} <span class="hint">${t('wa_hint')}</span></label><input id="ph" name="phone" type="tel" dir="ltr" placeholder="+971 50 123 4567" required autocomplete="tel"></div>
        <div class="field"><label for="pw">${t('password')} <span class="hint">${t('pw_hint')}</span></label><input id="pw" name="password" type="password" minlength="6" required autocomplete="new-password"></div>
        <div id="m"></div>
        <div class="row"><button class="btn btn-gold" type="submit">${t('create_account')}</button><a href="#/login?next=${esc(next || '')}">${t('already')}</a></div>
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
    const regionOpts = (config.regions || []).map(([k], i) => `<option value="${k}" ${i === 0 ? 'selected' : ''}>${esc(regionName(k))}</option>`).join('');
    view.innerHTML = `<section class="panel">
      <div class="row" style="justify-content:space-between"><h2>${t('post_title')}</h2><a href="#/account">${t('my_account')}</a></div>
      <p class="sub">${t('ads_left_line', { n: left, d: config.ad_days })}</p>
      ${left < 1 ? `<div class="msg err">${t('no_ads_left')} <a href="#/account">${t('choose_plan')}</a> ${t('to_post_more')}</div>` : ''}
      <form id="f" ${left < 1 ? 'hidden' : ''}>
        <fieldset class="field"><legend>1. ${t('q_type')}</legend>
          <div class="choice">
            <label><input type="radio" name="ad_type" value="sale" checked> ${t('opt_sale')}</label>
            <label><input type="radio" name="ad_type" value="buy"> ${t('opt_buy')}</label>
          </div>
        </fieldset>
        <div class="field"><label for="a1">2. ${t('q_product')}</label><input id="a1" name="product" maxlength="60" required placeholder="${esc(t('eg_product'))}"></div>
        <div class="field"><label for="a2">3. ${t('q_spec')}</label><input id="a2" name="specification" maxlength="60" placeholder="${esc(t('eg_spec'))}"></div>
        <div class="field"><label for="a3">4. ${t('q_origin')}</label><input id="a3" name="origin" maxlength="40" placeholder="${esc(t('eg_origin'))}"></div>
        <div class="field" id="regField"><label for="a3r">5. ${t('q_region')} <span class="hint">${t('q_region_hint')}</span></label><select id="a3r" name="region" required>${regionOpts}</select></div>
        <div class="field"><label for="a4" id="l4">6. ${t('q_qty_sale')}</label><input id="a4" name="quantity" maxlength="40" required placeholder="${esc(t('eg_qty'))}"></div>
        <div class="field"><label for="a5">7. ${t('q_price')}</label>
          <div class="price-row"><input id="a5" name="price" maxlength="40" required placeholder="${esc(t('eg_price'))}">
          <select id="a5t" name="price_term" required aria-label="${esc(t('pt_choose'))}"><option value="">${t('pt_choose')}…</option><option value="CIF">CIF</option><option value="FOB">FOB</option><option value="EXW">${t('pt_exw')}</option><option value="COD">${t('pt_cod')}</option><option value="other">${t('pt_other')}</option></select></div>
          <input id="a5o" name="price_term_other" maxlength="30" placeholder="${esc(t('pt_other_ph'))}" hidden></div>
        <div class="field"><label for="a6" id="l6">8. ${t('q_loc_sale')}</label><input id="a6" name="location" maxlength="60" required placeholder="${esc(t('eg_loc'))}"></div>
        <div class="field"><label for="a7">9. ${t('q_payment')}</label><input id="a7" name="payment" maxlength="40" required placeholder="${esc(t('eg_pay'))}"></div>
        <div class="field"><label for="a8w">10. ${t('q_wa')}</label><input id="a8w" dir="ltr" value="${esc(fmtPhone(me.user.phone))}" readonly></div>
        <div class="field"><label for="a9">11. ${t('q_photo')} <span class="hint">${t('optional')}</span></label><input id="a9" name="photo" type="file" accept="image/*" multiple><div class="thumbs post-thumbs" id="pthumbs"></div></div>
        <div class="field"><label for="a10">12. ${t('q_details')} <span class="hint">${t('q_details_hint')} <span id="cnt">0</span>/500</span></label>
          <textarea id="a10" name="details" maxlength="500" rows="4" placeholder="${esc(t('eg_details'))}"></textarea></div>
        <h3>${t('preview')}</h3>
        <div class="preview" id="pv"></div>
        <div id="m"></div>
        <div class="row"><button class="btn btn-gold" type="submit" id="go">${t('post_ad')}</button><a class="btn btn-line" href="#/">${t('cancel')}</a></div>
      </form></section>`;
    const f = $('#f');
    if (!f) return;
    let photoBlobs = [];
    let photoURLs = [];
    const preview = () => {
      const fd = new FormData(f);
      const buy = fd.get('ad_type') === 'buy';
      $('#l4').textContent = '6. ' + (buy ? t('q_qty_buy') : t('q_qty_sale'));
      $('#l6').textContent = '8. ' + (buy ? t('q_loc_buy') : t('q_loc_sale'));
      $('#regField').hidden = buy;
      $('#a3r').required = !buy;
      $('#cnt').textContent = String((fd.get('details') || '').length);
      const other = fd.get('price_term') === 'other';
      $('#a5o').hidden = !other;
      $('#a5o').required = other;
      const term = other ? (fd.get('price_term_other') || '') : (fd.get('price_term') || '');
      const a = {
        ad_type: fd.get('ad_type'), id: 0, product: fd.get('product') || t('product_name'), specification: fd.get('specification'), origin: fd.get('origin'),
        region: buy ? '' : fd.get('region'), quantity: fd.get('quantity') || '—', price: fd.get('price'), price_term: term, location: fd.get('location') || '—', payment: fd.get('payment') || '—',
        whatsapp: me.user.phone, photos: photoURLs, approved_at: Date.now(),
      };
      $('#pv').innerHTML = noteHTML(a, 1);
    };
    f.addEventListener('input', preview);
    f.addEventListener('change', preview);
    $('#a9').addEventListener('change', async (e) => {
      const files = [...e.target.files];
      photoBlobs = []; photoURLs = [];
      msg($('#m'), files.length > 3 ? t('photos_max') : '', true);
      for (const file of files.slice(0, 3)) {
        try {
          const b = await resizeImage(file);
          photoBlobs.push(b); photoURLs.push(URL.createObjectURL(b));
        } catch (err) { msg($('#m'), t('photo_bad')); }
      }
      $('#pthumbs').innerHTML = photoURLs.map((u) => `<span class="thumb"><img src="${u}" alt=""></span>`).join('');
      preview();
    });
    preview();
    f.onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(f);
      fd.delete('photo');
      photoBlobs.forEach((b, k) => fd.append('photo', b, 'photo' + (k + 1) + '.jpg'));
      $('#go').disabled = true;
      $('#go').textContent = t('posting');
      try {
        const r = await api('/ads', { method: 'POST', body: fd });
        await refreshMe();
        view.innerHTML = `<section class="panel"><h2>${t('thanks')}</h2>
          <div class="msg ok">${t('sent_approval', { d: config.ad_days })}${r.translated ? '<br>' + t('translated_note') : ''}</div>
          ${r.note ? `<div class="msg err">${esc(r.note)} ${t('no_photo_note')}</div>` : ''}
          <div class="row"><a class="btn btn-gold" href="#/post">${t('post_another')}</a><a class="btn btn-line" href="#/account">${t('my_account')}</a></div></section>`;
      } catch (err) {
        msg($('#m'), err.message);
        $('#go').disabled = false;
        $('#go').textContent = t('post_ad');
      }
    };
  }

  // ---------- account ----------
  function statusBadge(s, exp) {
    const st = s === 'approved' && exp && exp < Date.now() ? 'expired' : s;
    return `<span class="badge b-${st}">${t('st_' + st)}</span>`;
  }
  function viewAccount() {
    if (!me) { location.hash = '#/login?next=account'; return; }
    const p = config.plans;
    const planCard = (key) => `<div class="plan">
        <h4>${t('plan_' + key)}</h4>
        <div class="price">$${p[key].usd} <small>${t('about_aed', { x: aed(p[key].usd) })}</small></div>
        <div>${t('plan_line', { a: p[key].ads, p: config.plan_days, d: config.ad_days })}</div>
        ${config.pay_links[key] ? `<a class="btn btn-gold" href="${esc(config.pay_links[key])}" target="_blank" rel="noopener">${t('pay_with', { u: p[key].usd })}</a>` : `<div class="small">${t('pay_soon')}</div>`}
        <form class="payf" data-plan="${key}">
          <div class="field"><label>${t('after_paying')}</label><input name="reference" required maxlength="120"></div>
          <button class="btn btn-navy" type="submit">${t('i_paid')}</button>
        </form>
      </div>`;
    view.innerHTML = `<section class="panel wide">
      <div class="row" style="justify-content:space-between">
        <h2>${t('my_account')}</h2>
        <div class="row">${me.user.is_admin ? `<a class="btn btn-navy" href="#/admin">${t('admin')}</a>` : `<button class="btn btn-navy" id="contactAdmin">${t('contact_admin')}</button>`}<a class="btn btn-line" href="#/messages">${t('messages')}${unread ? ' (' + unread + ')' : ''}</a><a class="btn btn-gold" href="#/post">${t('post_an_ad')}</a><button class="btn btn-line" id="out">${t('logout')}</button></div>
      </div>
      <p class="sub">${esc(me.user.name)}${me.user.company ? ' · ' + esc(me.user.company) : ''} · <span dir="ltr">${esc(fmtPhone(me.user.phone))}</span></p>
      <div class="balance">
        <div class="stat"><b>${me.balance.left}</b><span>${t('ads_left')}</span></div>
        <div class="stat"><b>${me.balance.next_expiry ? fmtDate(me.balance.next_expiry) : '—'}</b><span>${t('next_expiry')}</span></div>
        <div class="stat"><b>${me.ads.filter((a) => a.status === 'approved' && a.expires_at > Date.now()).length}</b><span>${t('live_now')}</span></div>
      </div>
      <div id="m"></div>
      ${isInstalled() ? '' : `<div class="install-tip">${t('install_tip')}</div>`}
      <h3>${t('buy_more')}</h3>
      <p class="small">${t('pay_steps')}</p>
      <div class="plans">${planCard('basic')}${planCard('pro')}</div>
      <h3>${t('my_plans')}</h3>
      <div class="tbl"><table class="list"><thead><tr><th>${t('th_plan')}</th><th>${t('th_ads')}</th><th>${t('th_used')}</th><th>${t('th_status')}</th><th>${t('th_expires')}</th></tr></thead><tbody>
        ${me.credits.map((c) => `<tr><td>${t('plan_' + c.plan)}</td><td>${c.ads_total}</td><td>${c.ads_used}</td><td>${statusBadge(c.status)}</td><td>${c.plan === 'free' ? t('no_expiry') : fmtDate(c.expires_at)}</td></tr>`).join('') || `<tr><td colspan="5">${t('no_plans')}</td></tr>`}
      </tbody></table></div>
      <h3>${t('my_ads')}</h3>
      <div class="tbl"><table class="list"><thead><tr><th>${t('th_type')}</th><th>${t('th_product')}</th><th>${t('th_market')}</th><th>${t('th_qty')}</th><th>${t('th_price')}</th><th>${t('th_status')}</th><th>${t('th_posted')}</th><th>${t('th_leaves')}</th><th></th></tr></thead><tbody>
        ${me.ads.filter((a) => a.status !== 'deleted').map((a) => `<tr><td>${a.ad_type === 'buy' ? t('type_buy') : t('type_sale')}</td><td>${esc(L(a, 'product'))}</td><td>${esc(regionName(a.region)) || '—'}</td><td>${esc(a.quantity)}</td><td>${esc(a.price)}</td><td>${statusBadge(a.status, a.expires_at)}</td><td>${fmtDate(a.created_at)}</td><td>${fmtDate(a.expires_at)}</td><td>${a.status === 'pending' || (a.status === 'approved' && a.expires_at > Date.now()) ? `<button class="btn btn-red btn-sm" data-del="${a.id}">${t('delete_ad')}</button>` : ''}</td></tr>`).join('') || `<tr><td colspan="9">${t('no_ads_yet')}</td></tr>`}
      </tbody></table></div>
    </section>`;
    $('#out').onclick = logout;
    const ca = $('#contactAdmin');
    if (ca) ca.onclick = async () => {
      try { const th = await postJSON('/threads', { admin: true }); location.hash = '#/messages/' + th.id; } catch (e) { msg($('#m'), e.message); }
    };
    view.querySelectorAll('[data-del]').forEach((b) => {
      b.onclick = async () => {
        if (!confirm(t('delete_confirm'))) return;
        try { const r = await deleteAd(b.dataset.del); viewAccount(); msg($('#m'), r.refunded ? t('deleted_refund') : t('deleted_ok'), true); loadStats(); loadCategories(); }
        catch (err) { msg($('#m'), err.message); }
      };
    });
    view.querySelectorAll('.payf').forEach((f) => {
      f.onsubmit = async (e) => {
        e.preventDefault();
        try {
          await postJSON('/plans/request', { plan: f.dataset.plan, reference: new FormData(f).get('reference') });
          await refreshMe();
          viewAccount();
          msg($('#m'), t('pay_thanks'), true);
        } catch (err) { msg($('#m'), err.message); }
      };
    });
  }

  // ---------- messages ----------
  let chatTimer = null;
  function timeLabel(ms) {
    const d = new Date(ms);
    const today = new Date().toDateString() === d.toDateString();
    const tm = d.toLocaleTimeString(DATE_LOCALE(), { hour: '2-digit', minute: '2-digit' });
    return today ? tm : fmtDate(ms, true) + ' ' + tm;
  }
  function threadTitle(s) {
    if (!s) return '';
    if (s === 'Jebel Ali Business Hub support') return t('th_support');
    if (s.startsWith('Offer: ')) return t('th_offer') + ': ' + s.slice(7);
    if (s.startsWith('Buy request: ')) return t('th_buyreq') + ': ' + s.slice(13);
    return s;
  }
  async function viewMessages() {
    if (!me) { location.hash = '#/login?next=messages'; return; }
    let d;
    try { d = await api('/threads'); } catch (e) { view.innerHTML = `<p class="empty">${esc(e.message)}</p>`; return; }
    view.innerHTML = `<section class="panel">
      <div class="row" style="justify-content:space-between"><h2>${t('messages')}</h2>
        <div class="row">${me.user.is_admin ? '' : `<button class="btn btn-navy" id="contactAdmin">${t('contact_admin')}</button>`}<a href="#/account">${t('my_account')}</a></div></div>
      <p class="sub">${me.user.is_admin ? t('msgs_sub_admin') : t('msgs_sub_user')}</p>
      <div id="m"></div>
      <div class="threads">${d.threads.map((th) => `<a class="thread" href="#/messages/${th.id}">
          <div class="th-top"><b>${esc(th.with_admin && !me.user.is_admin ? t('admin_name') : th.other_name)}</b>${th.unread ? `<span class="dot">${th.unread}</span>` : ''}<span class="th-time">${timeLabel(th.updated_at)}</span></div>
          <div class="th-ad">${esc(threadTitle(th.ad_title))}${th.other_company && !th.with_admin ? ' · ' + esc(th.other_company) : ''}</div>
          <div class="th-last">${esc(th.last_body || t('no_msgs_yet'))}</div>
        </a>`).join('') || `<p class="small">${t('no_convs')}</p>`}</div>
    </section>`;
    const ca = $('#contactAdmin');
    if (ca) ca.onclick = async () => {
      try { const th = await postJSON('/threads', { admin: true }); location.hash = '#/messages/' + th.id; } catch (e) { msg($('#m'), e.message); }
    };
  }
  async function viewChat(id) {
    if (!me) { location.hash = '#/login?next=messages/' + id; return; }
    let d;
    try { d = await api('/threads/' + id); } catch (e) { view.innerHTML = `<p class="empty">${esc(e.message)}</p>`; return; }
    let lastId = 0;
    const who = d.thread.with_admin ? (me.user.is_admin ? d.other.name : t('admin_name')) : d.other.name + (d.other.company ? ' · ' + d.other.company : '');
    view.innerHTML = `<section class="panel chat">
      <div class="row" style="justify-content:space-between"><a href="#/messages">${t('all_msgs')}</a>${d.thread.ad_id ? `<a href="#/ad/${d.thread.ad_id}">${t('view_ad')}</a>` : ''}</div>
      <h2>${esc(who)}</h2>
      <p class="sub">${esc(threadTitle(d.thread.ad_title))}</p>
      <div class="msgs" id="msgs"></div>
      <form id="sf" class="send"><label class="sr" for="mt">${t('messages')}</label><textarea id="mt" rows="2" maxlength="1000" placeholder="${esc(t('type_msg'))}" required></textarea><button class="btn btn-gold" type="submit">${t('send')}</button></form>
      <div id="m"></div>
    </section>`;
    const box = $('#msgs');
    const add = (list) => {
      if (!list.length) { if (!lastId) box.innerHTML = `<p class="small">${t('say_hello')}</p>`; return; }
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
      const ta = $('#mt');
      const body = ta.value.trim();
      if (!body) return;
      ta.value = '';
      try { await postJSON(`/threads/${id}/messages`, { body }); await poll(); } catch (e) { msg($('#m'), e.message); ta.value = body; }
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
        <div class="stat"><b>${s.visits_today}</b><span>site visits today</span></div>
        <div class="stat"><b>${s.visits_week}</b><span>site visits this week</span></div>
        <div class="stat"><b>${s.visits_total}</b><span>site visits total</span></div>
        <div class="stat"><b>${s.users}</b><span>accounts total</span></div>
        <div class="stat"><b>${s.users_today}</b><span>new accounts today</span></div>
      </div>
      <div class="balance">
        <div class="stat"><b>${s.pending_ads}</b><span>ads waiting approval</span></div>
        <div class="stat"><b>${s.pending_payments}</b><span>payments to check</span></div>
        <div class="stat"><b>${s.live_ads}</b><span>ads live now</span></div>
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
      <h3>Ads on the board</h3>
      <div class="tbl"><table class="list"><thead><tr><th>Product</th><th>Seller</th><th>Posted</th><th>Closes</th><th></th></tr></thead><tbody>
      ${(d.live_ads || []).map((a) => `<tr><td><a href="#/ad/${a.id}">${esc(a.product)}</a>${a.expires_at < Date.now() ? ' <span class="badge b-expired">expired</span>' : ''}</td><td>${esc(a.seller)}<br><span class="small">${esc(fmtPhone(a.whatsapp))}</span></td><td>${fmtDate(a.approved_at)}</td><td>${fmtDate(a.expires_at)}</td>
        <td><div class="row"><button class="btn btn-navy btn-sm" data-ext="${a.id}">Extend +3 days</button><button class="btn btn-red btn-sm" data-delad="${a.id}">Delete</button></div></td></tr>`).join('') || '<tr><td colspan="5">No ads on the board.</td></tr>'}
      </tbody></table></div>
      <h3>Ads waiting approval</h3>
      ${d.pending_ads.map((a) => `<div class="pending-card">${noteHTML({ ...a, approved_at: null, id: 0 })}<div>
          <p><b>Seller:</b> ${esc(a.seller)}${a.company ? ' · ' + esc(a.company) : ''}</p>
          ${a.specification ? `<p><b>Specification:</b> ${esc(a.specification)}</p>` : ''}
          ${(a.photos || []).length > 1 ? `<p class="small">${a.photos.length} photos (tap the note on the board to see all)</p>` : ''}
          <p class="small">Posted ${fmtDate(a.created_at)}${a.region ? ' · Market: ' + esc(regionName(a.region)) : ''}</p>
          ${a.details ? `<p><b>More details:</b><br><span class="details">${esc(a.details)}</span></p>` : ''}
          ${a.ai_note ? `<p class="msg err">${esc(a.ai_note)}</p>` : ''}
          <div class="field" style="max-width:260px"><label for="cat${a.id}">Category <span class="hint">(edit if needed)</span></label><input id="cat${a.id}" value="${esc(a.category)}" maxlength="24"></div>
          <div class="row"><button class="btn btn-green" data-ad="${a.id}" data-a="approve">Approve</button><button class="btn btn-red" data-ad="${a.id}" data-a="reject">Reject (ad returned to seller)</button></div>
        </div></div>`).join('') || '<p class="small">No ads waiting.</p>'}
    </section>`;
    view.querySelectorAll('[data-ext]').forEach((b) => {
      b.onclick = async () => {
        b.disabled = true;
        try { await postJSON('/admin/ads/' + b.dataset.ext + '/extend', { days: 3 }); await viewAdmin(); msg($('#m'), 'Ad extended by 3 days.', true); }
        catch (err) { msg($('#m'), err.message); b.disabled = false; }
      };
    });
    view.querySelectorAll('[data-delad]').forEach((b) => {
      b.onclick = async () => {
        if (!confirm(t('delete_confirm'))) return;
        try { await postJSON('/ads/' + b.dataset.delad + '/delete', {}); await Promise.all([loadCategories(), loadStats()]); await viewAdmin(); msg($('#m'), 'Ad deleted.', true); }
        catch (err) { msg($('#m'), err.message); }
      };
    });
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
    const small = window.matchMedia('(max-width: 820px)').matches;
    const inst = isInstalled() ? '' : `<button type="button" id="hdrInstall">📲 <span class="long">${t('get_app')}</span><span class="short">${t('app_short')}</span></button>`;
    const langSel = `<label class="sr" for="langSel">Language</label><select id="langSel" class="lang-sel" aria-label="Language">
        <option value="en" ${lang === 'en' ? 'selected' : ''}>EN</option><option value="ar" ${lang === 'ar' ? 'selected' : ''}>${small ? 'ع' : 'عربي'}</option><option value="zh" ${lang === 'zh' ? 'selected' : ''}>${small ? '中' : '中文'}</option></select>`;
    box.innerHTML = langSel + inst + (me
      ? `<a href="#/messages" class="${unread ? 'has-unread' : ''}">✉ <span class="long">${t('messages')}</span>${unread ? ` <span class="dot">${unread}</span>` : ''}</a><button type="button" id="hdrOut" aria-label="${esc(t('logout'))}"><span class="long">${t('logout')}</span><span class="short">⏻</span></button>`
      : `<a href="#/login">${t('login')}</a>`);
    $('#langSel').onchange = (e) => setLang(e.target.value);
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
    const steps = t({ ios: 'steps_ios', 'ios-other': 'steps_ios_other', 'mac-safari': 'steps_mac', android: 'steps_android', desktop: 'steps_desktop' }[k]);
    const m = $('#modal');
    m.innerHTML = `<div class="modal-bg" data-close="1"></div>
      <section class="modal-card install-card" role="dialog" aria-modal="true" aria-label="${esc(t('get_app'))}">
        <button class="modal-x" data-close="1" aria-label="${esc(t('close'))}">✕</button>
        <div class="modal-body">
          <img src="/icon-192.png" alt="" class="install-icon">
          <h2>${t('app_title')}</h2>
          <p class="sub">${t('app_sub')}</p>
          <ol class="install-steps">${steps.map((x) => `<li>${x}</li>`).join('')}</ol>
          <button class="btn btn-gold" data-close="1">${t('ok')}</button>
        </div>
      </section>`;
    m.hidden = false;
    m.onclick = (e) => { if (e.target.closest('[data-close]')) closeModal(); };
  }

  function applyStaticText() {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : lang;
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.innerHTML = t(el.dataset.i18n); });
    const small = window.matchMedia('(max-width: 820px)').matches;
    $('#search').placeholder = small ? t('search_short') : t('search');
    setNav();
  }
  function setLang(l) {
    if (!LANGS.includes(l)) return;
    lang = l;
    try { localStorage.setItem('jabh_lang', l); } catch (e) { /* ignore */ }
    applyStaticText();
    renderRegionMenu();
    loadCategories().then(setNav);
    renderAcctBox();
    if (!$('#modal').hidden) closeModal();
    route();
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

  try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch (e) { /* ignore */ }
  async function start() {
    applyStaticText();
    try { config = { ...config, ...(await api('/config')) }; } catch (e) { /* board still loads */ }
    wireNav();
    await Promise.all([refreshMe(), loadCategories(), loadStats()]);
    window.addEventListener('hashchange', route);
    countVisit();
    route();
    setInterval(() => { if (me) refreshUnread(); }, 60000);
  }
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; renderAcctBox(); });
  window.addEventListener('appinstalled', () => { installPrompt = null; renderAcctBox(); });
  if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
  start();
})();
