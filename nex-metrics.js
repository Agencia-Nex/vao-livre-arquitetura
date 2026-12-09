/*! Nex Metrics v1.1 · rastreador padrão dos sites da Nex
 *
 * Configure ANTES de carregar este arquivo:
 *   window.NEX_METRICS = {
 *     site: 'nome-do-cliente',        // identifica o site nos relatórios
 *     gtm: '',                        // ex.: 'GTM-ABC1234' (recomendado)
 *     ga4: '',                        // ex.: 'G-ABC123XYZ' (use se não tiver GTM)
 *     metaPixel: '',                  // ex.: '123456789012345' (opcional)
 *     consent: true,                  // aviso de cookies (LGPD) antes de carregar GA/GTM/Pixel
 *     links: [                        // links que contam como conversão própria do cliente
 *       { match: 'delivery.exemplo.com.br', event: 'delivery_click' }
 *     ],
 *     conversions: [],                // eventos extras que contam como conversão
 *     sections: ''                    // seletor extra de seções, ex.: '#topo,#servicos' (se o site não usa <section id>)
 *   };
 *
 * Eventos automáticos: page_view, section_view, scroll, cta_click, whatsapp_click,
 * phone_click, email_click, map_click, social_click, outbound_click.
 * Eventos do site: NexMetrics.track('nome', {parametros}) ou data-nex-event="nome".
 * Painel ao vivo: abra a página com #metricas no fim do endereço.
 */
(function (w, d) {
  'use strict';
  if (w.NexMetrics) return;

  var cfg = w.NEX_METRICS || {};
  var site = cfg.site || location.hostname || 'site';
  var remote = !!(cfg.gtm || cfg.ga4 || cfg.metaPixel);
  var CONV = { whatsapp_click: 1, phone_click: 1, email_click: 1, generate_lead: 1, reservation_request: 1, delivery_click: 1 };
  (cfg.conversions || []).forEach(function (n) { CONV[n] = 1; });
  var IMP = { page_view: 1, section_view: 1 };
  var CLICK = { cta_click: 1, whatsapp_click: 1, phone_click: 1, email_click: 1, map_click: 1, social_click: 1, outbound_click: 1, delivery_click: 1 };

  var log = [], counts = { imp: 0, click: 0, conv: 0, eng: 0 }, seen = {}, state = { loaded: false, blocked: false, consent: 'pending' };
  w.dataLayer = w.dataLayer || [];
  function gtag() { w.dataLayer.push(arguments); }

  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }

  function category(name) { return CONV[name] ? 'conv' : CLICK[name] ? 'click' : IMP[name] ? 'imp' : 'eng'; }

  function clean(p) {
    var o = {};
    for (var k in p) if (Object.prototype.hasOwnProperty.call(p, k) && p[k] !== undefined && p[k] !== null && p[k] !== '') {
      var v = p[k]; o[k] = typeof v === 'string' ? v.slice(0, 100) : v;
    }
    return o;
  }

  function track(name, params) {
    try {
      name = String(name || '').toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 40);
      if (!name) return;
      var p = clean(params || {}); p.nex_site = site;
      var cat = category(name);
      counts[cat]++; if (cat === 'conv' && CLICK[name]) counts.click++;
      log.unshift({ t: new Date(), name: name, p: p, cat: cat });
      if (log.length > 60) log.pop();
      var dl = { event: name }; for (var k in p) dl[k] = p[k];
      if (cat === 'conv') dl.nex_conversion = true;
      w.dataLayer.push(dl);
      if (state.loaded && cfg.ga4 && !cfg.gtm && name !== 'page_view') gtag('event', name, p);
      if (state.loaded && cfg.metaPixel && w.fbq) {
        var fb = { whatsapp_click: 'Contact', phone_click: 'Contact', email_click: 'Contact', generate_lead: 'Lead', reservation_request: 'Lead', add_to_cart: 'AddToCart', delivery_click: 'InitiateCheckout' }[name];
        if (fb) w.fbq('track', fb, p); else if (cat === 'conv') w.fbq('trackCustom', name, p);
      }
      try { d.dispatchEvent(new CustomEvent('nex:track', { detail: { name: name, params: p, category: cat } })); } catch (e) {}
      render();
    } catch (e) {}
  }

  /* ---------- carregamento das ferramentas (só com consentimento) ---------- */
  function script(src, onload) {
    var s = d.createElement('script'); s.async = true; s.src = src;
    s.onload = onload || null;
    s.onerror = function () { state.blocked = true; render(); };
    (d.head || d.documentElement).appendChild(s);
  }
  /* robôs e navegadores automatizados não entram no GA/GTM/Pixel (eles costumam clicar em "Aceitar" sozinhos) */
  function isBot() {
    var n = w.navigator || {}, ua = n.userAgent || '';
    if (n.webdriver === true) return true;
    if (/bot|crawl|spider|slurp|headless|lighthouse|pagespeed|gtmetrix|pingdom|uptime|monitor|scan|preview|phantom|puppeteer|playwright|selenium|python|curl|wget|httpclient|java\/|go-http|axios|node-fetch/i.test(ua)) return true;
    if (n.languages && n.languages.length === 0) return true;
    return false;
  }
  function loadRemote() {
    if (state.loaded || !remote) return;
    if (isBot()) { state.bot = true; render(); return; }
    state.loaded = true;
    if (cfg.gtm) {
      w.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
      script('https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(cfg.gtm));
    } else if (cfg.ga4) {
      script('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(cfg.ga4));
      gtag('js', new Date()); gtag('config', cfg.ga4, { nex_site: site });
    }
    if (cfg.metaPixel) {
      var f = w.fbq = function () { f.callMethod ? f.callMethod.apply(f, arguments) : f.queue.push(arguments); };
      if (!w._fbq) w._fbq = f; f.push = f; f.loaded = true; f.version = '2.0'; f.queue = [];
      script('https://connect.facebook.net/en_US/fbevents.js');
      w.fbq('init', cfg.metaPixel); w.fbq('track', 'PageView');
    }
    render();
  }

  function consentBanner() {
    if (!remote) return;
    var saved = store('nex-consent');
    if (cfg.consent === false || saved === 'granted') { state.consent = 'granted'; loadRemote(); return; }
    if (saved === 'denied') { state.consent = 'denied'; return; }
    var b = d.createElement('div');
    b.setAttribute('role', 'region'); b.setAttribute('aria-label', 'Aviso de cookies');
    b.style.cssText = 'position:fixed;left:max(12px,env(safe-area-inset-left,0px));right:max(12px,env(safe-area-inset-right,0px));bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:2147483000;max-width:560px;margin:0 auto;background:#111318;color:#f1f2f5;border:1px solid #2a2e38;border-radius:14px;padding:14px 16px;font:14px/1.45 system-ui,-apple-system,Segoe UI,sans-serif;box-shadow:0 18px 40px -16px rgba(0,0,0,.6);display:flex;flex-wrap:wrap;gap:10px 14px;align-items:center';
    b.innerHTML = '<span style="flex:1 1 260px">Usamos cookies de medição para entender como o site é usado e melhorar o atendimento. Você pode recusar.</span>' +
      '<span style="display:flex;gap:8px"><button type="button" data-c="denied" style="all:unset;cursor:pointer;padding:8px 14px;border-radius:10px;border:1px solid #3a3f4b">Recusar</button>' +
      '<button type="button" data-c="granted" style="all:unset;cursor:pointer;padding:8px 14px;border-radius:10px;background:#f1f2f5;color:#111318;font-weight:600">Aceitar</button></span>';
    b.addEventListener('click', function (e) {
      var c = e.target.closest && e.target.closest('[data-c]'); if (!c) return;
      state.consent = c.getAttribute('data-c'); store('nex-consent', state.consent);
      b.parentNode && b.parentNode.removeChild(b);
      if (state.consent === 'granted') loadRemote(); else render();
    });
    (d.body || d.documentElement).appendChild(b);
  }

  /* ---------- captura automática ---------- */
  function where(el) {
    var s = el.closest && el.closest((cfg.sections ? cfg.sections + ',' : '') + '[data-nex-section],section,header,footer,form,aside,nav');
    if (!s) return 'pagina';
    return s.getAttribute('data-nex-section') || s.id || (s.tagName.toLowerCase() + (typeof s.className === 'string' && s.className ? '.' + s.className.split(' ')[0] : ''));
  }
  function label(el) {
    return (el.getAttribute('data-nex-label') || el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  }
  function onClick(e) {
    var el = e.target && e.target.closest && e.target.closest('a,button,[data-nex-event]');
    if (!el || (panel && panel.contains(el))) return;
    var loc = where(el), lb = label(el);
    if (el.hasAttribute('data-nex-event')) { track(el.getAttribute('data-nex-event'), { label: lb, location: loc }); return; }
    var href = el.tagName === 'A' ? (el.getAttribute('href') || '') : '';
    if (href) {
      var rules = cfg.links || [];
      for (var i = 0; i < rules.length; i++) if (rules[i].match && href.indexOf(rules[i].match) > -1) { track(rules[i].event, { label: lb, location: loc, link_url: href.split('?')[0] }); return; }
      if (/^https?:\/\/(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com)/i.test(href)) { track('whatsapp_click', { label: lb, location: loc }); return; }
      if (/^tel:/i.test(href)) { track('phone_click', { label: lb, location: loc }); return; }
      if (/^mailto:/i.test(href)) { track('email_click', { label: lb, location: loc }); return; }
      if (/google\.[a-z.]+\/maps|maps\.app\.goo\.gl|goo\.gl\/maps|waze\.com/i.test(href)) { track('map_click', { label: lb, location: loc }); return; }
      if (/instagram\.com|facebook\.com|tiktok\.com|linkedin\.com|youtube\.com|x\.com|twitter\.com/i.test(href)) { track('social_click', { label: lb, location: loc, link_url: href.split('?')[0] }); return; }
      var u = null; try { u = new URL(href, location.href); } catch (x) {}
      if (u && /^https?:$/.test(u.protocol) && u.host !== location.host) { track('outbound_click', { label: lb, location: loc, link_url: u.origin + u.pathname }); return; }
    }
    var cls = typeof el.className === 'string' ? el.className : '';
    if (/(^|\s|-)(btn|button|cta)(\s|$)/.test(cls) || el.hasAttribute('data-nex-cta') || (el.tagName === 'BUTTON' && el.type === 'submit' && el.form)) {
      track('cta_click', { label: lb, location: loc, link_url: href && href.charAt(0) === '#' ? href : undefined });
    }
  }

  function watchSections() {
    if (!('IntersectionObserver' in w)) return;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target, id = el.getAttribute('data-nex-section') || el.id || '';
        if (!id || seen['s:' + id]) return;
        seen['s:' + id] = 1; io.unobserve(el);
        track('section_view', { section: id });
      });
    }, { rootMargin: '-35% 0px -35% 0px' });
    [].forEach.call(d.querySelectorAll((cfg.sections ? cfg.sections + ',' : '') + '[data-nex-section],section[id],header[id]'), function (el) { io.observe(el); });
  }

  function watchScroll() {
    var marks = [25, 50, 75, 90], ticking = false;
    function check() {
      ticking = false;
      var h = d.documentElement.scrollHeight - w.innerHeight; if (h <= 0) return;
      var pct = (w.scrollY / h) * 100;
      marks.forEach(function (m) { if (pct >= m && !seen['p:' + m]) { seen['p:' + m] = 1; track('scroll', { percent_scrolled: m }); } });
    }
    w.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(check); } }, { passive: true });
  }

  /* ---------- painel ao vivo (#metricas) ---------- */
  var panel = null, open = false;
  var NAMES = { page_view: 'Visualização da página', section_view: 'Seção vista', scroll: 'Rolagem', cta_click: 'Clique em botão', whatsapp_click: 'Clique no WhatsApp', phone_click: 'Clique no telefone', email_click: 'Clique no e-mail', map_click: 'Abriu o mapa', social_click: 'Rede social', outbound_click: 'Link externo', generate_lead: 'Formulário enviado', reservation_request: 'Pedido de reserva', delivery_click: 'Foi para o delivery', add_to_cart: 'Adicionou à comanda',
    search: 'Fez uma busca', menu_category: 'Abriu categoria do cardápio', review_submit: 'Enviou avaliação', content_tab: 'Abriu uma aba', faq_open: 'Abriu uma pergunta',
    audience_select: 'Escolheu o perfil', project_view: 'Viu um projeto', project_visit: 'Abriu um projeto', gear_select: 'Usou o seletor de marchas',
    diagnostic_start: 'Começou o pré-diagnóstico', diagnostic_result: 'Viu o resultado do pré-diagnóstico', diagnostic_complete: 'Enviou o pré-diagnóstico' };
  var DET = ['section', 'label', 'item', 'project', 'tab', 'category', 'search_term', 'urgency', 'gear', 'audience', 'question', 'form'];
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function status() {
    if (!remote) return 'Modo demonstração: os eventos aparecem aqui e ficam prontos para o Google Analytics quando o site for publicado no domínio do cliente.';
    if (state.consent === 'pending') return 'Aguardando o visitante aceitar os cookies.';
    if (state.consent === 'denied') return 'Visitante recusou os cookies: nada é enviado.';
    if (state.bot) return 'Navegador automatizado (robô): nada é enviado ao Google.';
    if (state.blocked) return 'Este ambiente bloqueou o envio. No domínio do cliente, os dados chegam normalmente.';
    return 'Enviando para ' + (cfg.gtm ? 'Google Tag Manager ' + cfg.gtm : cfg.ga4 ? 'Google Analytics ' + cfg.ga4 : 'Pixel da Meta') + '.';
  }
  function render() {
    if (!open || !panel) return;
    var rows = log.slice(0, 14).map(function (e) {
      var color = e.cat === 'conv' ? '#3ddc97' : e.cat === 'click' ? '#7aa7ff' : e.cat === 'imp' ? '#c9a7ff' : '#9aa0ad';
      var det = ''; for (var j = 0; j < DET.length && !det; j++) det = e.p[DET[j]] || '';
      if (!det && e.p.percent_scrolled) det = e.p.percent_scrolled + '% da página';
      if (!det && e.p.rating) det = e.p.rating + ' estrelas';
      var hh = ('0' + e.t.getHours()).slice(-2) + ':' + ('0' + e.t.getMinutes()).slice(-2) + ':' + ('0' + e.t.getSeconds()).slice(-2);
      return '<li style="display:grid;grid-template-columns:10px 1fr auto;gap:8px;align-items:baseline;padding:6px 0;border-top:1px solid #23262f"><i style="width:8px;height:8px;border-radius:50%;background:' + color + ';display:block;margin-top:5px"></i><span style="min-width:0"><b style="font-weight:600">' + esc(NAMES[e.name] || e.name) + '</b>' + (det ? '<span style="display:block;color:#9aa0ad;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(det) + '</span>' : '') + '</span><time style="color:#6f7686;font:11px ui-monospace,Consolas,monospace">' + hh + '</time></li>';
    }).join('');
    panel.querySelector('[data-k]').innerHTML =
      kpi('Impressões', counts.imp, '#c9a7ff') + kpi('Cliques', counts.click, '#7aa7ff') + kpi('Conversões', counts.conv, '#3ddc97') + kpi('Interações', counts.eng, '#f1f2f5');
    panel.querySelector('[data-s]').textContent = status();
    panel.querySelector('[data-l]').innerHTML = rows || '<li style="padding:10px 0;color:#9aa0ad;border-top:1px solid #23262f">Navegue pelo site: cada visualização, clique e conversão aparece aqui.</li>';
  }
  function kpi(l, v, c) { return '<div style="background:#181b22;border-radius:10px;padding:8px 10px"><b style="display:block;font:700 20px/1.1 system-ui,sans-serif;color:' + c + ';font-variant-numeric:tabular-nums">' + v + '</b><span style="font-size:11px;color:#9aa0ad">' + l + '</span></div>'; }
  function openPanel() {
    if (!panel) {
      panel = d.createElement('aside');
      panel.setAttribute('aria-label', 'Métricas desta visita');
      panel.style.cssText = 'position:fixed;left:max(12px,env(safe-area-inset-left,0px));bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:2147482999;width:min(360px,calc(100% - 24px));max-height:min(560px,calc(100% - 24px));overflow:auto;background:#111318;color:#f1f2f5;border:1px solid #2a2e38;border-radius:16px;padding:14px;font:13px/1.45 system-ui,-apple-system,Segoe UI,sans-serif;box-shadow:0 24px 60px -20px rgba(0,0,0,.7);text-align:left;letter-spacing:0;text-transform:none';
      panel.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px"><b style="font-size:14px">Métricas · ' + esc(site) + '</b><span style="display:flex;gap:6px"><button type="button" data-x="clear" style="all:unset;cursor:pointer;font-size:12px;padding:4px 8px;border-radius:8px;border:1px solid #2a2e38">Zerar</button><button type="button" data-x="close" aria-label="Fechar painel de métricas" style="all:unset;cursor:pointer;font-size:16px;line-height:1;padding:4px 8px;border-radius:8px;border:1px solid #2a2e38">×</button></span></div>' +
        '<div data-k style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px"></div>' +
        '<p data-s style="margin:10px 0 6px;color:#9aa0ad;font-size:12px"></p>' +
        '<ul role="list" data-l style="list-style:none;margin:0;padding:0"></ul>';
      panel.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('[data-x]'); if (!b) return;
        if (b.getAttribute('data-x') === 'close') { open = false; panel.style.display = 'none'; }
        else { log.length = 0; counts = { imp: 0, click: 0, conv: 0, eng: 0 }; render(); }
      });
      (d.body || d.documentElement).appendChild(panel);
    }
    open = true; panel.style.display = 'block'; render();
  }
  function checkHash() { if (location.hash === '#metricas') openPanel(); }

  w.NexMetrics = {
    track: track,
    open: openPanel,
    get events() { return log.slice(); },
    get totals() { return { impressoes: counts.imp, cliques: counts.click, conversoes: counts.conv }; },
    version: '1.0'
  };

  function start() {
    track('page_view', { page_title: d.title, page_path: location.pathname });
    d.addEventListener('click', onClick, true);
    watchSections(); watchScroll(); consentBanner(); checkHash();
    w.addEventListener('hashchange', checkHash);
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start); else start();
})(window, document);

