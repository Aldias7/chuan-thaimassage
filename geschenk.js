/* Digitale Geschenkkarte (geschenk.html)

   Aufruf: https://chuan-thaimassage.de/geschenk.html#<Daten>

   Die Daten stehen NUR im URL-Fragment (nach dem #). Der Browser sendet das Fragment nie an einen Server;
   es gibt kein Tracking, keine externen Ressourcen. Alles wird per textContent eingesetzt (nie innerHTML).

   Format von <Daten>: base64url (RFC 4648 §5: - und _ statt + und /, ohne Auffüllzeichen =)
   eines kompakten UTF-8-JSON-Objekts, zum Beispiel:
     {"c":"CHUAN-AB12-CD34","w":"Traditionelle Thai-Massage, 1 Std.","f":"Anna","v":"Max","g":"31.12.2029","t":"Alles Gute!"}
   Felder (alle Texte, leere Felder dürfen fehlen):
     c  Code, Pflicht. CHUAN-XXXX-XXXX mit Prüfzeichen (gleiches Verfahren wie kern.py, siehe pruefzeichen())
     w  was verschenkt wird: Behandlung oder Betrag, z. B. "50,00 €"   (höchstens 80 Zeichen)
     f  für wen                                                         (höchstens 60 Zeichen)
     v  von wem                                                         (höchstens 60 Zeichen)
     g  gültig bis, TT.MM.JJJJ
     t  kurzer Gruß, optional                                           (höchstens 200 Zeichen)
   Erzeugt wird der Link vom Gutschein-Programm (geschenklink.py).

   Ob ein Gutschein wirklich gilt, steht nur im Register des Salons. Die Prüfung hier fängt Tippfehler und
   abgeschnittene Links ab, mehr nicht. */
(function () {
  'use strict';

  var ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // 31 Zeichen, kein 0 O 1 I L
  var GRENZEN = { w: 80, f: 60, v: 60, t: 200, g: 10 };
  var MAX_FRAGMENT = 2000;
  var TELEFON_WA = '491749082582';

  /* Prüfzeichen wie kern.pruefzeichen: gewichtete Summe (Gewicht = Stelle ab 1) mod 31, negiert */
  function pruefzeichen(koerper) {
    var n = ALPHABET.length, summe = 0;
    for (var i = 0; i < koerper.length; i++) {
      var p = ALPHABET.indexOf(koerper.charAt(i));
      if (p < 0) { return null; }
      summe += (i + 1) * p;
    }
    return ALPHABET.charAt(((-summe % n) + n) % n);
  }

  /* true, wenn Format CHUAN-XXXX-XXXX stimmt und das Prüfzeichen passt */
  function codeGueltig(code) {
    if (typeof code !== 'string' || !/^CHUAN-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) { return false; }
    var z = code.slice(6).replace('-', '');
    return pruefzeichen(z.slice(0, 7)) === z.charAt(7);
  }

  function base64urlZuText(s) {
    if (!/^[A-Za-z0-9_-]+$/.test(s)) { throw new Error('zeichen'); }
    var b = s.replace(/-/g, '+').replace(/_/g, '/');
    while (b.length % 4) { b += '='; }
    var bin = atob(b), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) { bytes[i] = bin.charCodeAt(i); }
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  }

  /* Steuerzeichen raus, Leerraum glätten, nach Zeichen (nicht UTF-16-Hälften) kürzen, damit kein Emoji zerreißt */
  function sauber(wert, grenze) {
    if (typeof wert !== 'string') { return ''; }
    var t = wert.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]+/g, ' ').replace(/\s+/g, ' ').trim();
    var z = Array.from(t);
    return z.length > grenze ? z.slice(0, grenze).join('').trim() : t;
  }

  /* Liefert { daten } oder { fehler: 'kurztext' } */
  function lese(fragment) {
    var f = (fragment || '').replace(/^#/, '');
    if (!f) { return { fehler: 'leer' }; }
    if (f.length > MAX_FRAGMENT) { return { fehler: 'zulang' }; }
    var o;
    try { o = JSON.parse(base64urlZuText(f)); } catch (e) { return { fehler: 'unlesbar' }; }
    if (!o || typeof o !== 'object' || Array.isArray(o)) { return { fehler: 'unlesbar' }; }
    var code = typeof o.c === 'string' ? o.c.trim().toUpperCase() : '';
    if (!codeGueltig(code)) { return { fehler: 'code' }; }
    var g = sauber(o.g, GRENZEN.g);
    return { daten: {
      c: code,
      w: sauber(o.w, GRENZEN.w),
      f: sauber(o.f, GRENZEN.f),
      v: sauber(o.v, GRENZEN.v),
      g: /^\d{2}\.\d{2}\.\d{4}$/.test(g) ? g : '',
      t: sauber(o.t, GRENZEN.t)
    } };
  }

  /* Nur für Tests unter Node (kein Browser): Funktionen herausgeben und aufhören */
  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined') { module.exports = { pruefzeichen: pruefzeichen, codeGueltig: codeGueltig, lese: lese, sauber: sauber }; }
    return;
  }

  var $ = function (id) { return document.getElementById(id); };

  function langKlasse(el, text) {
    var n = Array.from(text).length;
    el.classList.toggle('lang', n > 22);
    el.classList.toggle('sehrlang', n > 40);
  }

  function zeigeFehler(art) {
    $('karteBereich').hidden = true;
    $('fehler').hidden = false;
    $('fehlertext').textContent = art === 'code'
      ? 'Der Gutschein-Code in diesem Link ist nicht in Ordnung (vermutlich ein Tippfehler oder ein verändertes Zeichen).'
      : 'Beim Öffnen der Geschenkkarte ist etwas schiefgelaufen. Der Link wurde vermutlich beim Kopieren abgeschnitten.';
    document.title = 'Link unvollständig – Chuan Thai- und Gesundheitsmassagen';
  }

  function zeige(d) {
    $('fehler').hidden = true;
    $('karteBereich').hidden = false;
    $('fuer').textContent = d.f || 'Sie';
    langKlasse($('fuer'), d.f || 'Sie');
    $('vonZeile').hidden = !d.v;
    $('von').textContent = d.v;
    $('was').textContent = d.w || 'Ein Gutschein für eine Wohlfühlzeit';
    langKlasse($('was'), d.w);
    $('grussBox').hidden = !d.t;
    $('gruss').textContent = d.t;
    $('code').textContent = d.c;
    $('gueltigZeile').hidden = !d.g;
    $('gueltig').textContent = d.g;
    document.title = 'Geschenkkarte' + (d.f ? ' für ' + d.f : '') + ' – Chuan Thai- und Gesundheitsmassagen';

    var wa = 'Guten Tag, ich habe einen Chuan-Gutschein (Code ' + d.c + ') und möchte einen Termin vereinbaren.';
    $('waTermin').href = 'https://wa.me/' + TELEFON_WA + '?text=' + encodeURIComponent(wa);

    var url = location.href;
    var text = (d.v ? d.v + ' schenkt' : 'Ein Geschenk') + (d.f ? ' ' + d.f : '') + ': ein Gutschein von Chuan Thai- und Gesundheitsmassagen in Eisenhüttenstadt.';
    $('waTeilen').href = 'https://wa.me/?text=' + encodeURIComponent(text + ' ' + url);
    $('teilen').onclick = function () { teile(text, url); };
    $('kopieren').onclick = function () { kopiere(url); };
  }

  function rueck(t) { $('rueck').textContent = t; }

  function teile(text, url) {
    if (navigator.share) {
      navigator.share({ title: 'Geschenkkarte von Chuan', text: text, url: url }).catch(function (e) {
        if (!e || e.name !== 'AbortError') { $('teilenFallback').hidden = false; }
      });
    } else {
      $('teilenFallback').hidden = false;
      $('waTeilen').focus();
    }
  }

  function kopiere(url) {
    function altweg() {
      var ta = document.createElement('textarea');
      ta.value = url; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      rueck(ok ? 'Link kopiert.' : 'Kopieren hat nicht geklappt. Bitte den Link oben aus der Adresszeile kopieren.');
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { rueck('Link kopiert.'); }, altweg);
    } else { altweg(); }
  }

  function start() {
    var r = lese(location.hash);
    if (r.daten) { zeige(r.daten); } else { zeigeFehler(r.fehler); }
  }

  $('drucken').onclick = function () { window.print(); };
  window.addEventListener('hashchange', start);
  start();
})();
