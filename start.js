/* Chuan Thai- und Gesundheitsmassagen, Fassung 4: Bewegung der Startseite.
   Kein Scroll-Hijacking: gescrollt wird immer normal, das Skript setzt nur transform/opacity/stroke-dashoffset.
   Alles ohne Bibliothek. prefers-reduced-motion: Endzustand, keine Dauerbewegung. */
(function(){
  var d = document, w = window;
  var reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  var root = d.documentElement;

  /* Start erst, wenn Schrift und Porträt da sind (kein Flackern); spätestens nach 1,2 s */
  var gestartet = false;
  function los(){ if(gestartet) return; gestartet = true; root.classList.add('go'); }
  var bild = d.querySelector('.bogen img');
  var warten = [];
  if(d.fonts && d.fonts.ready) warten.push(d.fonts.ready);
  if(bild && bild.decode) warten.push(bild.decode().catch(function(){}));
  if(warten.length) Promise.all(warten).then(los); else los();
  setTimeout(los, 1200);

  /* Menü */
  var btn = d.querySelector('.menu'), ul = d.getElementById('nav-liste');
  function zu(){ ul.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); btn.textContent = 'Menü'; }
  btn.addEventListener('click', function(){ var o = ul.classList.toggle('open'); btn.setAttribute('aria-expanded', o); btn.textContent = o ? 'Schließen' : 'Menü'; });
  ul.addEventListener('click', function(e){ if(e.target.closest('a')) zu(); });
  d.addEventListener('keydown', function(e){ if(e.key === 'Escape' && ul.classList.contains('open')){ zu(); btn.focus(); } });

  /* Überschriften: Wort für Wort aufsteigen */
  d.querySelectorAll('h2[data-r]').forEach(function(h){
    var t = h.textContent.trim().split(/\s+/);
    while(h.firstChild) h.removeChild(h.firstChild);
    t.forEach(function(wd, i){
      if(i) h.appendChild(d.createTextNode(' '));
      var o = d.createElement('span'), n = d.createElement('span');
      o.className = 'wz'; n.style.setProperty('--i', i); n.textContent = wd; o.appendChild(n); h.appendChild(o);
    });
    h.classList.add('wortweise');
  });
  d.querySelectorAll('.grp ul').forEach(function(l){ l.querySelectorAll('li').forEach(function(li, i){ li.style.setProperty('--d', (i * 90) + 'ms'); }); });

  /* Einblenden; die Zeichnungen der Behandlungen zeichnen sich beim Hereinscrollen */
  var els = d.querySelectorAll('[data-r], .zeichnung, #gross');
  function ein(e){ e.classList.add('in'); if(e.classList.contains('zeichnung')) e.classList.add('an'); }
  if('IntersectionObserver' in w && !reduce){
    var io = new IntersectionObserver(function(es){ es.forEach(function(e){ if(e.isIntersecting){ ein(e.target); io.unobserve(e.target); } }); }, {threshold:.15, rootMargin:'0px 0px -6% 0px'});
    els.forEach(function(e){ io.observe(e); });
  } else els.forEach(ein);

  /* Preiszeilen: beim Antippen deutlich reagieren (Handy), am PC per Hover (CSS) */
  d.querySelectorAll('.grp li').forEach(function(li){
    var t;
    function an(){ li.classList.add('an'); clearTimeout(t); t = setTimeout(function(){ li.classList.remove('an'); }, 900); }
    li.addEventListener('pointerdown', function(e){ if(e.pointerType !== 'mouse') an(); });
  });

  /* ===== Staub: feine goldene Partikel (Canvas, sparsam, pausiert außerhalb des Sichtfelds) ===== */
  function staub(cv, anzahl){
    if(!cv || reduce || !("IntersectionObserver" in w)) return;
    var cx = cv.getContext && cv.getContext('2d'); if(!cx) return;
    var _cx, dpr = Math.min(w.devicePixelRatio || 1, 1.5), W = 0, H = 0, sichtbar = false, lauf = false, pt = [], last = 0;
    var spr = d.createElement('canvas'); spr.width = spr.height = 32;
    var g = spr.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,230,170,1)'); gr.addColorStop(.35, 'rgba(240,190,100,.55)'); gr.addColorStop(1, 'rgba(240,190,100,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
    function groesse(){ var r = cv.getBoundingClientRect(); W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    function neu(p, anfang){
      p.x = Math.random() * W; p.y = anfang ? Math.random() * H : H + 10;
      p.r = 2.5 + Math.random() * 5.5; p.v = 5 + Math.random() * 11; p.dx = (Math.random() - .5) * 6;
      p.ph = Math.random() * 6.28; p.sp = .5 + Math.random() * 1.2; p.a = .25 + Math.random() * .55;
    }
    groesse();
    for(var i = 0; i < anzahl; i++){ var p = {}; neu(p, true); pt.push(p); }
    function bild(t){
      if(!sichtbar || d.hidden){ lauf = false; return; }
      var dt = Math.min(.05, (t - last) / 1000 || .016); last = t;
      cx.clearRect(0, 0, W, H);
      for(var i = 0; i < pt.length; i++){
        var p = pt[i];
        p.y -= p.v * dt; p.x += (p.dx + Math.sin(p.ph + t / 1000 * p.sp) * 6) * dt;
        if(p.y < -12) neu(p, false);
        var tw = .5 + .5 * Math.sin(p.ph + t / 1000 * p.sp * 2);
        cx.globalAlpha = p.a * (.35 + .65 * tw);
        cx.drawImage(spr, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      }
      requestAnimationFrame(bild);
    }
    function an(){ if(!lauf && sichtbar && !d.hidden){ lauf = true; last = performance.now(); requestAnimationFrame(bild); } }
    new IntersectionObserver(function(es){ sichtbar = es[0].isIntersecting; an(); }).observe(cv);
    d.addEventListener('visibilitychange', an);
    w.addEventListener('resize', function(){ groesse(); });
  }
  var klein = w.innerWidth < 700;
  staub(d.getElementById('staub-h'), klein ? 16 : 30);
  staub(d.getElementById('staub-k'), klein ? 10 : 18);

  /* ===== Goldener Faden =====
     Start: genau die Mitte des Lotus (Kreis #herz). Der Faden läuft im Rand abwärts und quert an jedem Abschnittsanfang
     die Rautenborte; in der Mitte der Borte verknotet er sich zu einem Rauten-Ornament. Er endet am Termin-Knopf. */
  var main = d.getElementById('inhalt'), svg = d.getElementById('faden-svg'), mess = d.getElementById('mess'), knotenG = d.getElementById('knoten'), kopf = d.getElementById('kopf');
  var fp = [d.getElementById('f1'), d.getElementById('f2'), d.getElementById('f3')];
  var anker = [], knoten = [], total = 1, cur = 0, startL = 0, mainTop = 0, hx = 0, hy = 0, gebaut = false, started = false, endeKnopf = null, zielGezeigt = false;
  var VN = 'http://www.w3.org/2000/svg';
  function lenOf(dstr){ mess.setAttribute('d', dstr); return mess.getTotalLength(); }
  function rautePfad(r){ return 'M0 ' + (-r) + 'L' + r + ' 0L0 ' + r + 'L' + (-r) + ' 0Z'; }
  function el(n, a){ var e = d.createElementNS(VN, n); for(var k in a) e.setAttribute(k, a[k]); return e; }

  function bauen(){
    var mr = main.getBoundingClientRect(), top = mr.top + w.scrollY, left = mr.left, W = main.clientWidth, H = main.scrollHeight, vh = w.innerHeight;
    mainTop = top;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('width', W); svg.setAttribute('height', H);
    /* Lotusmitte aus der festen SVG-Koordinate (200|110), unabhängig von der Öffnungs-Animation */
    var ls = d.querySelector('.lotus'), pt = ls.createSVGPoint(); pt.x = 200; pt.y = 110;
    var sp = pt.matrixTransform(ls.getScreenCTM());
    hx = sp.x - left; hy = sp.y + w.scrollY - top;
    var wrap = d.querySelector('.preise .wrap'), wr = wrap.getBoundingClientRect(), pad = parseFloat(getComputedStyle(wrap).paddingLeft) || 22;
    var cl = wr.left - left + pad, off = Math.min(46, cl * .56);
    var xL = Math.max(9, cl - off), xR = W - xL, cxm = W / 2, amp = Math.min(13, off * .35);
    var secs = [].slice.call(d.querySelectorAll('section[data-knoten]'));
    var dstr = 'M' + hx + ' ' + hy, cp = [], kn = [];
    function cur_(x, y){ return {x: x, y: y}; }
    function marke(x, y, typ, idx){ cp.push({y: y, l: lenOf(dstr), typ: typ, idx: idx}); }
    marke(hx, hy, 'start');
    /* Haarfaden aus der Mitte des Lotus: erst gerade nach unten durch die Blüte, dann zum rechten Rand */
    var y1 = hy + 40;
    dstr += ' L' + hx + ' ' + y1 + ' C' + hx + ' ' + (y1 + 34) + ' ' + xR + ' ' + (y1 + 4) + ' ' + xR + ' ' + (y1 + 76);
    var px = xR, py = y1 + 76, rich = -1, seite = 1; /* seite 1 = rechts */
    marke(px, py, 'wisp');
    startL = cp[cp.length - 1].l;
    secs.forEach(function(s, i){
      var b = s.querySelector('.borte').getBoundingClientRect(), ky = b.top + b.height / 2 + w.scrollY - top;
      /* im Rand abwärts mit sanfter Welle bis kurz vor die Borte */
      var ende = ky - 76;
      while(py < ende - 40){
        var yn = Math.min(ende, py + 300), x1 = px + rich * amp;
        dstr += ' C' + px + ' ' + (py + 110) + ' ' + x1 + ' ' + (yn - 110) + ' ' + x1 + ' ' + yn;
        py = yn; px = x1; rich = -rich;
      }
      /* Kurve auf die Borte, quer durch die Mitte (Knoten), Kurve in den anderen Rand */
      var s_ = seite === 1 ? -1 : 1, xo = seite === 1 ? xL : xR;
      dstr += ' C' + px + ' ' + (ky - 34) + ' ' + (px + s_ * 30) + ' ' + ky + ' ' + (px + s_ * 64) + ' ' + ky;
      marke(px + s_ * 64, ky, 'a', i);
      dstr += ' L' + cxm + ' ' + ky; marke(cxm, ky, 'k', i);
      dstr += ' L' + (xo - s_ * 64) + ' ' + ky;
      dstr += ' C' + (xo - s_ * 30) + ' ' + ky + ' ' + xo + ' ' + (ky + 34) + ' ' + xo + ' ' + (ky + 76);
      marke(xo, ky + 76, 'c', i);
      kn.push({x: cxm, y: ky, l: cp[cp.length - 2].l});
      px = xo; py = ky + 76; seite = -seite; rich = seite === 1 ? -1 : 1;
    });
    /* letzte Strecke: im Rand hinab zum Termin-Knopf und hinein */
    var z = d.getElementById('ziel').getBoundingClientRect(), zy = z.top + z.height / 2 + w.scrollY - top, zx = z.left - left;
    var zend = zy - 70;
    while(py < zend - 40){
      var yn2 = Math.min(zend, py + 300), x2 = px + rich * amp;
      dstr += ' C' + px + ' ' + (py + 110) + ' ' + x2 + ' ' + (yn2 - 110) + ' ' + x2 + ' ' + yn2;
      py = yn2; px = x2; rich = -rich;
    }
    dstr += ' C' + px + ' ' + (zy - 30) + ' ' + (zx - 36) + ' ' + zy + ' ' + (zx - 2) + ' ' + zy;
    marke(zx - 2, zy, 'ziel');
    fp.forEach(function(p){ p.setAttribute('d', dstr); });
    total = lenOf(dstr);

    /* Scroll-Anker: Anteil der Pfadlänge je Scrollstand (Spitze etwa bei 78 % der Bildschirmhöhe) */
    anker = [{s: 0, l: startL}];
    var maxS = Math.max(1, H + top - vh + 1);
    cp.forEach(function(c){
      if(c.typ === 'start') return;
      if(c.typ === 'wisp') return;
      /* c.y ist relativ zu main; Scrollstand = Seitenhöhe des Punktes minus Anteil der Bildschirmhöhe */
      var s = c.y + top - vh * (c.typ === 'a' ? .84 : c.typ === 'k' ? .72 : c.typ === 'c' ? .6 : .78);
      var vor = anker[anker.length - 1];
      s = Math.min(maxS, Math.max(vor.s + 1, s));
      anker.push({s: s, l: c.l});
    });
    anker.push({s: Math.max(anker[anker.length - 1].s + 1, maxS), l: total});

    /* Knoten-Ornamente */
    while(knotenG.firstChild) knotenG.removeChild(knotenG.firstChild);
    knoten = kn.map(function(k){
      var g = el('g', {transform: 'translate(' + k.x.toFixed(1) + ' ' + k.y.toFixed(1) + ')'});
      var inner = el('g', {'class': 'kn'}); /* CSS-transform nur am inneren g, sonst überschreibt es das translate */
      inner.appendChild(el('path', {'class': 'w', d: rautePfad(26)}));
      inner.appendChild(el('path', {'class': 'a', d: rautePfad(27)}));
      inner.appendChild(el('path', {'class': 'b', d: rautePfad(17)}));
      inner.appendChild(el('path', {'class': 'a', d: rautePfad(9)}));
      inner.appendChild(el('circle', {'class': 'c', r: 3.4}));
      [-44, 44].forEach(function(dx){ inner.appendChild(el('path', {'class': 'a', transform: 'translate(' + dx + ' 0)', d: rautePfad(6.5)})); });
      g.appendChild(inner); knotenG.appendChild(g);
      return {el: inner, l: k.l};
    });
    gebaut = true;
    zeichnen(true);
  }
  function zielLaenge(){
    var s = w.scrollY;
    if(!started) return 0;
    if(s <= anker[0].s) return anker[0].l;
    for(var i = 1; i < anker.length; i++){
      if(s <= anker[i].s){ var a = anker[i - 1], b = anker[i]; if(b.s <= a.s) return b.l; return a.l + (b.l - a.l) * (s - a.s) / (b.s - a.s); }
    }
    return total;
  }
  function zeichnen(hart){
    if(!gebaut) return 0;
    var t = reduce ? total : zielLaenge();
    if(hart && reduce) cur = total;
    else cur += (t - cur) * (hart ? 1 : .16);
    if(Math.abs(t - cur) < .4) cur = t;
    var off = 1 - cur / total;
    for(var i = 0; i < 3; i++) fp[i].style.strokeDashoffset = off;
    if(cur > 2){
      var pf = fp[1].getPointAtLength(cur);
      kopf.setAttribute('transform', 'translate(' + pf.x.toFixed(1) + ' ' + pf.y.toFixed(1) + ') scale(' + (w.innerWidth < 600 ? .75 : 1) + ')');
      kopf.style.display = reduce ? 'none' : '';
    } else kopf.style.display = 'none';
    knoten.forEach(function(k){ k.el.classList.toggle('an', cur >= k.l - 1 || reduce); });
    if(!zielGezeigt && cur >= total - 2 && !reduce){ zielGezeigt = true; var zb = d.getElementById('ziel'); zb.classList.add('ziel'); }
    return t - cur;
  }

  /* gemeinsamer Scroll-Takt */
  var bands = [].slice.call(d.querySelectorAll('.band')), karten = [].slice.call(d.querySelectorAll('.bildkarte')), bortes = [].slice.call(d.querySelectorAll('.borte-i'));
  var geist = d.getElementById('geist'), thai = d.getElementById('thai'), heroBild = d.querySelector('.heroBild img'), vh0 = w.innerHeight;
  function parallax(){
    var vh = w.innerHeight, sy = w.scrollY;
    bands.forEach(function(b){ var r = b.getBoundingClientRect(); if(r.bottom < -50 || r.top > vh + 50) return; var f = (r.top + r.height / 2 - vh / 2) / (vh / 2 + r.height / 2); b.firstElementChild.style.setProperty('--py', (-f * 8).toFixed(2) + '%'); });
    karten.forEach(function(b){ var r = b.getBoundingClientRect(); if(r.bottom < -50 || r.top > vh + 50) return; var f = (r.top + r.height / 2 - vh / 2) / (vh / 2 + r.height / 2); b.firstElementChild.style.setProperty('--py', (-f * 6).toFixed(2) + '%'); });
    bortes.forEach(function(b){ var r = b.parentNode.getBoundingClientRect(); if(r.bottom < -10 || r.top > vh + 10) return; b.style.setProperty('--bx', (-((sy * .22) % 136)).toFixed(1) + 'px'); });
    if(geist){ var r = geist.parentNode.getBoundingClientRect(); if(r.bottom > 0 && r.top < vh) geist.style.setProperty('--gx', ((r.top / vh) * -120 - 40).toFixed(0) + 'px'); }
    if(heroBild && sy < vh * 1.2) heroBild.style.setProperty('--hy', (sy * .22).toFixed(0) + 'px');
  }
  var tick = false, lauf2 = false;
  function takt(){
    tick = false;
    if(!reduce) parallax();
    var rest = zeichnen(false);
    if(!reduce && Math.abs(rest) > .4 && !lauf2){ lauf2 = true; requestAnimationFrame(folge); }
  }
  function folge(){ lauf2 = false; var rest = zeichnen(false); if(Math.abs(rest) > .4){ lauf2 = true; requestAnimationFrame(folge); } }
  w.addEventListener('scroll', function(){ if(!started && w.scrollY > 40) started = true; if(!tick){ tick = true; requestAnimationFrame(takt); } }, {passive:true});
  var rt;
  function neu(){ clearTimeout(rt); rt = setTimeout(function(){ bauen(); if(!reduce) parallax(); }, 120); }
  d.addEventListener('toggle', function(){ neu(); setTimeout(neu, 520); }, true); /* geöffnete Fragen verschieben den Rest der Seite (Animation 450 ms) */
  w.addEventListener('resize', neu);
  w.addEventListener('load', neu);
  if('ResizeObserver' in w) new ResizeObserver(neu).observe(d.body);
  if(d.fonts && d.fonts.ready) d.fonts.ready.then(neu);
  bauen(); if(!reduce) parallax();
  if(w.scrollY > 40) started = true; /* Neuladen mitten auf der Seite */
  /* der Faden wächst erst, wenn der Lotus aufgegangen ist (Herz nach etwa 3 s) */
  if(reduce){ started = true; zeichnen(true); }
  else setTimeout(function(){ started = true; if(!lauf2){ lauf2 = true; requestAnimationFrame(folge); } }, 3400);

  /* Licht folgt dem Mauszeiger im Einstieg (nur mit Maus) */
  var le = d.getElementById('leuchte'), heroEl = d.querySelector('.hero');
  if(le && heroEl && !reduce && matchMedia('(pointer:fine)').matches){
    var tx = 0, ty = 0, lx = 0, ly = 0, lr = false;
    function lf(){ lx += (tx - lx) * .12; ly += (ty - ly) * .12; le.style.transform = 'translate3d(' + lx.toFixed(1) + 'px,' + ly.toFixed(1) + 'px,0)'; if(Math.abs(tx - lx) + Math.abs(ty - ly) > .5) requestAnimationFrame(lf); else lr = false; }
    heroEl.addEventListener('pointermove', function(e){ if(e.pointerType !== 'mouse') return; var r = heroEl.getBoundingClientRect(); tx = e.clientX - r.left; ty = e.clientY - r.top; le.classList.add('an'); if(!lr){ lr = true; requestAnimationFrame(lf); } });
    heroEl.addEventListener('pointerleave', function(){ le.classList.remove('an'); });
  }

  /* Klebende Leiste (Handy) */
  var bar = d.getElementById('bar'), cta = d.querySelector('.hero .cta'), kon = d.getElementById('kontakt');
  if(bar && cta && kon && 'IntersectionObserver' in w){
    var imHero = true, imKon = false;
    function leiste(){ bar.classList.toggle('off', imHero || imKon); }
    new IntersectionObserver(function(es){ es.forEach(function(e){ imHero = e.isIntersecting || e.boundingClientRect.top > 0; leiste(); }); }).observe(cta);
    new IntersectionObserver(function(es){ es.forEach(function(e){ imKon = e.isIntersecting; leiste(); }); }, {threshold:.25}).observe(kon);
  } else if(bar){ bar.classList.remove('off'); }

  /* Gutschein: Neigung und Glanz folgen Maus oder Finger; ohne Berührung schwebt er leicht */
  var v3 = d.getElementById('v3d');
  if(v3 && !reduce){
    var vc = v3.querySelector('.voucher'), folie = v3.querySelector('.v-folie');
    function neig(e){
      var r = v3.getBoundingClientRect(), x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
      vc.style.setProperty('--ry', ((x - .5) * 22).toFixed(1) + 'deg');
      vc.style.setProperty('--rx', ((.5 - y) * 16).toFixed(1) + 'deg');
      vc.style.setProperty('--gx', (x * 100).toFixed(0) + '%'); vc.style.setProperty('--gy', (y * 100).toFixed(0) + '%');
      vc.style.setProperty('--go', '1'); folie.style.setProperty('--fx', ((x - .5) * 260) + '%');
    }
    var rt2;
    function ruhe(){ clearTimeout(rt2); v3.classList.remove('aktiv'); ['--ry', '--rx', '--gx', '--gy', '--go'].forEach(function(p){ vc.style.removeProperty(p); }); folie.style.removeProperty('--fx'); }
    v3.addEventListener('pointerenter', function(){ v3.classList.add('aktiv'); });
    v3.addEventListener('pointermove', function(e){ clearTimeout(rt2); v3.classList.add('aktiv'); neig(e); });
    v3.addEventListener('pointerleave', ruhe);
    v3.addEventListener('pointercancel', ruhe);
    v3.addEventListener('pointerup', function(e){ if(e.pointerType !== 'mouse'){ clearTimeout(rt2); rt2 = setTimeout(ruhe, 900); } });
  }

  /* Skript ist bis hierher fehlerfrei durchgelaufen: der Notausstieg im Kopf der Seite greift nicht */
  d.documentElement.classList.add('ok');

  /* Öffnungszeiten: die Zeile von heute hervorheben (Berliner Zeit) */
  try{
    var wd = {Sun:0,Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6}[new Intl.DateTimeFormat('en-US',{weekday:'short',timeZone:'Europe/Berlin'}).format(new Date())];
    d.querySelectorAll('.hours tr[data-wt]').forEach(function(tr){
      if(tr.dataset.wt.split(',').indexOf(String(wd)) > -1){
        tr.classList.add('heute');
        var s = d.createElement('span'); s.className = 'tag'; s.textContent = 'heute';
        tr.querySelector('th').appendChild(s);
      }
    });
  }catch(e){}
})();
