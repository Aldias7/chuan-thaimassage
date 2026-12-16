/* Chuan Gutscheine – klickbare DEMO
   Nur zum Ausprobieren: Alle Daten liegen im Browser dieses Geräts (localStorage). Kein Server, keine echten Kundendaten.
   Die Logik (Codes, Prüfzeichen, Preisliste, Gültigkeit, Einlösen) ist aus dem Programm chuan-gutscheine/kern.py nachgebaut.
   Alles Geld wird in ganzen Cent gerechnet. Texte kommen nur per textContent in die Seite (nie innerHTML). */
(function () {
  'use strict';

  /* =================================================================== Logik (auch unter Node testbar) */

  var ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // 31 Zeichen: kein 0, O, 1, I, L
  var PRAEFIX = 'CHUAN';
  var MAX_CENT = 200000; // 2000 EUR: Schutz vor Tippfehlern
  var SCHLUESSEL = 'chuan-demo-gutscheine-v1';
  var BASIS_URL = 'https://chuan-thaimassage.de/geschenk.html';

  var PREISLISTE = [
    ['Traditionelle Thaimassage, 60 Min.', 5500],
    ['Aroma-Öl-Massage, 60 Min.', 5500],
    ['Thaimassage inkl. Aroma-Öl, 60 Min.', 6000],
    ['Thaimassage inkl. Aroma-Öl, 90 Min.', 8000],
    ['Kopf-Hals-Schulter-Massage, 30 Min.', 3500],
    ['Rückenmassage, 30 Min.', 3500],
    ['Fußmassage, 30 Min.', 3500]
  ];

  function GutscheinFehler(meldung) { this.name = 'GutscheinFehler'; this.message = meldung; }
  GutscheinFehler.prototype = Object.create(Error.prototype);

  /* Gewichtete Summe mod 31 (wie kern.pruefzeichen); null bei unbekanntem Zeichen */
  function pruefzeichen(koerper) {
    var n = ALPHABET.length, summe = 0;
    for (var i = 0; i < koerper.length; i++) {
      var p = ALPHABET.indexOf(koerper.charAt(i));
      if (p < 0) { return null; }
      summe += (i + 1) * p;
    }
    return ALPHABET.charAt(((-summe % n) + n) % n);
  }

  function zufallsbytes(n) {
    var b = new Uint8Array(n);
    var c = (typeof crypto !== 'undefined' && crypto.getRandomValues) ? crypto
      : (typeof globalThis !== 'undefined' && globalThis.crypto) ? globalThis.crypto : null;
    if (c) { c.getRandomValues(b); } else { for (var i = 0; i < n; i++) { b[i] = Math.floor(Math.random() * 256); } }
    return b;
  }

  /* CHUAN-XXXX-XXXX: 7 Zufallszeichen plus 1 Prüfzeichen (ohne Verzerrung: Bytes >= 248 werden verworfen) */
  function neuerCode() {
    var koerper = '';
    while (koerper.length < 7) {
      var b = zufallsbytes(16);
      for (var i = 0; i < b.length && koerper.length < 7; i++) {
        if (b[i] < 248) { koerper += ALPHABET.charAt(b[i] % 31); }
      }
    }
    return codeAusKoerper(koerper);
  }

  function codeAusKoerper(koerper) {
    var z = koerper + pruefzeichen(koerper);
    return PRAEFIX + '-' + z.slice(0, 4) + '-' + z.slice(4);
  }

  /* Groß/Klein, Leerzeichen und Striche egal. Wirft GutscheinFehler mit freundlicher Meldung. */
  function normalisiere(text) {
    var roh = String(text || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    if (roh.indexOf(PRAEFIX) === 0) { roh = roh.slice(PRAEFIX.length); }
    if (!roh) { throw new GutscheinFehler('Bitte tippen Sie den Code ein.'); }
    if (roh.length !== 8) {
      throw new GutscheinFehler('Nach „CHUAN“ gehören genau 8 Zeichen in den Code. Sie haben ' + roh.length + ' eingegeben. Bitte sehen Sie noch einmal auf die Karte.');
    }
    var falsch = [];
    for (var i = 0; i < roh.length; i++) { if (ALPHABET.indexOf(roh.charAt(i)) < 0 && falsch.indexOf(roh.charAt(i)) < 0) { falsch.push(roh.charAt(i)); } }
    if (falsch.length) {
      throw new GutscheinFehler('Im Code gibt es nie die Zeichen 0, O, 1, I und L. Bitte sehen Sie noch einmal auf die Karte. Verdächtig: ' + falsch.sort().join(' '));
    }
    if (pruefzeichen(roh.slice(0, 7)) !== roh.charAt(7)) {
      throw new GutscheinFehler('Da ist ein Tippfehler im Code. Bitte vergleichen Sie Zeichen für Zeichen mit der Karte.');
    }
    return PRAEFIX + '-' + roh.slice(0, 4) + '-' + roh.slice(4);
  }

  function codeGueltig(text) { try { normalisiere(text); return true; } catch (e) { return false; } }

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function heuteIso(d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  /* 31.12. des dritten Jahres nach dem Ausstellungsjahr (2026 -> 31.12.2029) */
  function gueltigBis(ausgestelltIso) { return (parseInt(ausgestelltIso.slice(0, 4), 10) + 3) + '-12-31'; }
  function datumDe(iso) { return iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4); }
  function tageZurueck(iso, tage) {
    var d = new Date(parseInt(iso.slice(0, 4), 10), parseInt(iso.slice(5, 7), 10) - 1, parseInt(iso.slice(8, 10), 10) - tage);
    return heuteIso(d);
  }

  function euro(cent) {
    var neg = cent < 0, a = Math.abs(cent);
    var ganz = String(Math.floor(a / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (neg ? '-' : '') + ganz + ',' + pad(a % 100) + ' €';
  }

  /* „50“, „37,50“, „1.250,5“ -> Cent; wirft GutscheinFehler */
  function centAusText(text) {
    var t = String(text || '').trim().replace(/€/g, '').replace(/\s/g, '');
    if (!t) { throw new GutscheinFehler('Bitte geben Sie einen Betrag ein.'); }
    if (t.indexOf(',') >= 0) { t = t.replace(/\./g, '').replace(',', '.'); }
    if (!/^\d+(\.\d+)?$/.test(t)) { throw new GutscheinFehler('Das ist kein Betrag. Beispiel: 50 oder 37,50'); }
    var teile = t.split('.');
    var dez = teile[1] || '';
    if (dez.length > 2 && /[1-9]/.test(dez.slice(2))) { throw new GutscheinFehler('Mehr als zwei Stellen nach dem Komma gehen nicht.'); }
    var cent = parseInt(teile[0], 10) * 100 + parseInt((dez + '00').slice(0, 2), 10);
    if (!(cent > 0)) { throw new GutscheinFehler('Der Betrag muss größer als 0 sein.'); }
    if (cent > MAX_CENT) { throw new GutscheinFehler('Mehr als ' + euro(MAX_CENT) + ' geht nicht. Bitte prüfen Sie den Betrag (Tippfehler?).'); }
    return cent;
  }

  function sauber(text, grenze) {
    var t = String(text || '').replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ').replace(/\s+/g, ' ').trim();
    var z = Array.from(t);
    return z.length > grenze ? z.slice(0, grenze).join('').trim() : t;
  }

  /* ---- Register (db = { gutscheine: [...] }, neueste zuerst) ---- */

  function auswerten(g, heute) {
    var summe = 0;
    for (var i = 0; i < g.einl.length; i++) { summe += g.einl[i].betrag_cent; }
    var rest = g.wert_cent - summe;
    var status;
    if (rest <= 0) { status = 'eingeloest'; }
    else if (heute > g.gueltig_bis) { status = 'abgelaufen'; }
    else if (!g.bezahlt) { status = 'unbezahlt'; }
    else if (summe > 0) { status = 'teilweise'; }
    else { status = 'gueltig'; }
    var kopie = {};
    for (var k in g) { if (Object.prototype.hasOwnProperty.call(g, k)) { kopie[k] = g[k]; } }
    kopie.eingeloest_cent = summe; kopie.rest_cent = Math.max(rest, 0); kopie.status = status;
    return kopie;
  }

  var STATUS_WORT = {
    gueltig: 'GÜLTIG', teilweise: 'TEILWEISE EINGELÖST', eingeloest: 'EINGELÖST',
    abgelaufen: 'ABGELAUFEN', unbezahlt: 'NICHT BEZAHLT'
  };

  function finde(db, code) {
    for (var i = 0; i < db.gutscheine.length; i++) { if (db.gutscheine[i].code === code) { return db.gutscheine[i]; } }
    return null;
  }

  function hole(db, text, heute) {
    var code = normalisiere(text);
    var g = finde(db, code);
    if (!g) { throw new GutscheinFehler('Diesen Code gibt es in dieser Demo nicht. Bitte vergleichen Sie ihn noch einmal mit der Karte.'); }
    return auswerten(g, heute);
  }

  function ausstellen(db, d, heute, codeErzeuger) {
    var wert = d.wert_cent;
    if (typeof wert !== 'number' || wert % 1 !== 0 || wert <= 0 || wert > MAX_CENT) { throw new GutscheinFehler('Der Wert des Gutscheins stimmt nicht.'); }
    var erzeuger = codeErzeuger || neuerCode;
    var code = null;
    for (var v = 0; v < 50; v++) { var c = erzeuger(); if (!finde(db, c)) { code = c; break; } }
    if (!code) { throw new GutscheinFehler('Es konnte kein freier Code gefunden werden. Bitte versuchen Sie es noch einmal.'); }
    var g = {
      code: code, ausgestellt: heute, gueltig_bis: gueltigBis(heute), wert_cent: wert,
      behandlung: sauber(d.behandlung, 80), fuer: sauber(d.fuer, 60), von: sauber(d.von, 60),
      bezahlt: !!d.bezahlt, zahlart: d.bezahlt ? sauber(d.zahlart, 20) : '', einl: []
    };
    db.gutscheine.unshift(g);
    return auswerten(g, heute);
  }

  /* betragCent = null löst den ganzen Restwert ein. Wirft GutscheinFehler, ändert dann nichts. */
  function einloesen(db, text, betragCent, heute) {
    var code = normalisiere(text);
    var g = finde(db, code);
    if (!g) { throw new GutscheinFehler('Diesen Code gibt es in dieser Demo nicht.'); }
    var a = auswerten(g, heute);
    if (a.status === 'eingeloest') { throw new GutscheinFehler('Dieser Gutschein ist schon ganz eingelöst. Es wurde nichts abgebucht.'); }
    if (a.status === 'abgelaufen') { throw new GutscheinFehler('Dieser Gutschein ist seit dem ' + datumDe(g.gueltig_bis) + ' abgelaufen. Es wurde nichts abgebucht.'); }
    if (a.status === 'unbezahlt') { throw new GutscheinFehler('Dieser Gutschein ist noch nicht bezahlt. Es wurde nichts abgebucht.'); }
    var betrag = betragCent === null || betragCent === undefined ? a.rest_cent : betragCent;
    if (typeof betrag !== 'number' || betrag % 1 !== 0 || betrag <= 0) { throw new GutscheinFehler('Der Betrag muss größer als 0 sein.'); }
    if (betrag > a.rest_cent) {
      throw new GutscheinFehler(euro(betrag) + ' ist mehr als der Restwert (' + euro(a.rest_cent) + '). Es wurde nichts abgebucht.');
    }
    g.einl.push({ am: heute, betrag_cent: betrag });
    return { gutschein: auswerten(g, heute), betrag_cent: betrag };
  }

  function bezahltSetzen(db, text, zahlart, heute) {
    var code = normalisiere(text);
    var g = finde(db, code);
    if (!g) { throw new GutscheinFehler('Diesen Code gibt es in dieser Demo nicht.'); }
    if (['bar','Überweisung','PayPal','Karte'].indexOf(zahlart) < 0) { throw new GutscheinFehler('Bitte wählen Sie, wie bezahlt wurde.'); }
    g.bezahlt = true; g.zahlart = zahlart;
    return auswerten(g, heute);
  }

  function liste(db, suche, heute) {
    var alle = db.gutscheine.map(function (g) { return auswerten(g, heute); });
    var s = String(suche || '').trim().toLowerCase();
    if (!s) { return alle; }
    var sCode = s.replace(/[^a-z0-9]/g, '');
    return alle.filter(function (g) {
      if (sCode && g.code.replace(/-/g, '').toLowerCase().indexOf(sCode) >= 0) { return true; }
      return ['fuer', 'von', 'behandlung'].some(function (k) { return g[k].toLowerCase().indexOf(s) >= 0; });
    });
  }

  function summeOffen(db, heute) {
    var cent = 0, anzahl = 0;
    liste(db, '', heute).forEach(function (g) {
      if (g.status === 'gueltig' || g.status === 'teilweise' || g.status === 'unbezahlt') { cent += g.rest_cent; anzahl++; }
    });
    return { anzahl: anzahl, cent: cent };
  }

  /* ---- Link zur digitalen Geschenkkarte (Format wie geschenklink.py / geschenk.js) ---- */

  function textZuBase64url(text) {
    var bytes = new TextEncoder().encode(text), bin = '';
    for (var i = 0; i < bytes.length; i++) { bin += String.fromCharCode(bytes[i]); }
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function geschenkNutzdaten(g) {
    var d = { c: g.code, w: g.behandlung || euro(g.wert_cent), f: g.fuer, v: g.von, g: datumDe(g.gueltig_bis) };
    var grenzen = { w: 80, f: 60, v: 60 }, aus = {};
    ['c', 'w', 'f', 'v', 'g'].forEach(function (k) { if (d[k]) { aus[k] = grenzen[k] ? Array.from(d[k]).slice(0, grenzen[k]).join('') : d[k]; } });
    return aus;
  }

  function geschenkLink(g) { return BASIS_URL + '#' + textZuBase64url(JSON.stringify(geschenkNutzdaten(g))); }

  function sendeText(g) {
    var wer = g.fuer ? 'Für ' + g.fuer + ': ' : '';
    return wer + 'Ein Gutschein von Chuan Thai- und Gesundheitsmassagen (' + (g.behandlung || euro(g.wert_cent)) + '). Code: ' + g.code +
      ', gültig bis ' + datumDe(g.gueltig_bis) + '. Ihre Geschenkkarte: ' + geschenkLink(g);
  }

  /* ---- Demo-Daten ---- */

  function beispielDaten(heute) {
    function einl(tageVor, cent) { return { am: tageZurueck(heute, tageVor), betrag_cent: cent }; }
    return { gutscheine: [
      { code: codeAusKoerper('WQ8AC5J'), ausgestellt: heute, gueltig_bis: gueltigBis(heute), wert_cent: 6000,
        behandlung: 'Thaimassage inkl. Aroma-Öl, 60 Min.', fuer: 'Lena', von: 'Tom', bezahlt: false, zahlart: '', einl: [] },
      { code: codeAusKoerper('KX4M7QD'), ausgestellt: tageZurueck(heute, 2), gueltig_bis: gueltigBis(tageZurueck(heute, 2)), wert_cent: 5000,
        behandlung: 'Traditionelle Thaimassage, 60 Min.', fuer: 'Anna Becker', von: 'Max', bezahlt: true, zahlart: 'bar', einl: [] },
      { code: codeAusKoerper('RT9HN2W'), ausgestellt: tageZurueck(heute, 40), gueltig_bis: gueltigBis(tageZurueck(heute, 40)), wert_cent: 10000,
        behandlung: '', fuer: 'Herr Schmidt', von: 'Familie Schmidt', bezahlt: true, zahlart: 'Überweisung', einl: [einl(12, 4000)] },
      { code: codeAusKoerper('DM6PV3E'), ausgestellt: tageZurueck(heute, 90), gueltig_bis: gueltigBis(tageZurueck(heute, 90)), wert_cent: 3500,
        behandlung: 'Rückenmassage, 30 Min.', fuer: 'Petra', von: 'Karin', bezahlt: true, zahlart: 'bar', einl: [einl(30, 3500)] }
    ] };
  }

  var API = {
    ALPHABET: ALPHABET, PREISLISTE: PREISLISTE, GutscheinFehler: GutscheinFehler,
    pruefzeichen: pruefzeichen, neuerCode: neuerCode, codeAusKoerper: codeAusKoerper, normalisiere: normalisiere, codeGueltig: codeGueltig,
    heuteIso: heuteIso, gueltigBis: gueltigBis, datumDe: datumDe, tageZurueck: tageZurueck, euro: euro, centAusText: centAusText,
    auswerten: auswerten, hole: hole, ausstellen: ausstellen, einloesen: einloesen, bezahltSetzen: bezahltSetzen,
    liste: liste, summeOffen: summeOffen, geschenkLink: geschenkLink, geschenkNutzdaten: geschenkNutzdaten, sendeText: sendeText,
    beispielDaten: beispielDaten, STATUS_WORT: STATUS_WORT
  };

  /* Nur für Tests unter Node (kein Browser): Funktionen herausgeben und aufhören */
  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined') { module.exports = API; }
    return;
  }

  /* =================================================================== Oberfläche */

  var $wurzel = document.getElementById('inhalt');
  var $zurueck = document.getElementById('zurueck');
  var $titel = document.getElementById('apptitel');

  /* Datum: für Tests per ?heute=JJJJ-MM-TT überschreibbar */
  var HEUTE_TEST = (/[?&]heute=(\d{4}-\d{2}-\d{2})/.exec(location.search) || [])[1] || '';
  function heute() { return HEUTE_TEST || heuteIso(); }

  /* ---- Speicher: localStorage, mit Notlösung im Arbeitsspeicher (z. B. privater Modus) ---- */
  var imSpeicher = null, speicherGeht = true;
  function ladeDb() {
    var db = null;
    try {
      var roh = window.localStorage.getItem(SCHLUESSEL);
      if (roh) { db = JSON.parse(roh); }
    } catch (e) { speicherGeht = false; db = imSpeicher; }
    if (!db || !Array.isArray(db.gutscheine)) { db = beispielDaten(heute()); sichereDb(db); }
    return db;
  }
  function sichereDb(db) {
    imSpeicher = db;
    try { window.localStorage.setItem(SCHLUESSEL, JSON.stringify(db)); } catch (e) { speicherGeht = false; }
  }
  var DB = ladeDb();

  /* ---- Kleine Bauhelfer ---- */
  function h(tag, attr, kinder) {
    var e = document.createElement(tag);
    Object.keys(attr || {}).forEach(function (k) {
      var v = attr[k];
      if (v === null || v === undefined || v === false) { return; }
      if (k === 'class') { e.className = v; }
      else if (k === 'text') { e.textContent = v; }
      else if (k.slice(0, 2) === 'on') { e.addEventListener(k.slice(2), v); }
      else { e.setAttribute(k, v === true ? '' : v); }
    });
    (kinder || []).forEach(function (c) {
      if (c === null || c === undefined || c === false) { return; }
      e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return e;
  }
  function p(text, klasse) { return h('p', { class: klasse || '', text: text }); }
  function knopf(text, art, beiKlick, extra) {
    var a = { type: 'button', class: 'knopf ' + (art || 'zweit'), onclick: beiKlick };
    Object.keys(extra || {}).forEach(function (k) { a[k] = extra[k]; });
    return h('button', a, [text]);
  }
  function meldung(art, text) { return h('div', { class: 'meldung ' + art, role: art === 'fehler' ? 'alert' : 'status' }, [text]); }
  function gespeichert(text) { return h('div', { class: 'meldung gut gross', role: 'status' }, [text]); }
  function zeile(name, wert) { return h('div', { class: 'zeile' }, [h('span', { class: 'zname', text: name }), h('span', { class: 'zwert', text: wert })]); }

  /* ---- Bildschirme ---- */
  var Z = { schirm: 'start', zurueck: null, entwurf: null, eingabe: '', code: '', zahlart: '', herkunft: 'start', suche: '', ergebnis: null, erstellt: null };
  var SCHIRME = {};

  function gehe(name, daten, ohneNachlauf) {
    if (daten) { Object.keys(daten).forEach(function (k) { Z[k] = daten[k]; }); }
    Z.schirm = name;
    var s = SCHIRME[name]();
    $wurzel.textContent = '';
    s.inhalt.forEach(function (k) { if (k) { $wurzel.appendChild(k); } });
    Z.zurueck = s.zurueck || null;
    $zurueck.hidden = !Z.zurueck;
    $titel.hidden = !!Z.zurueck;
    window.scrollTo(0, 0);
    var h1 = $wurzel.querySelector('h1');
    if (h1) { h1.setAttribute('tabindex', '-1'); try { h1.focus({ preventScroll: true }); } catch (e) { /* egal */ } }
    if (!ohneNachlauf) { try { window.history.pushState({ s: name }, ''); } catch (e) { /* egal */ } }
  }

  $zurueck.addEventListener('click', function () { if (Z.zurueck) { gehe(Z.zurueck); } });
  /* Zurück-Taste des Geräts = Zurück-Knopf der App */
  try {
    window.history.replaceState({ s: 'basis' }, '');
    window.history.pushState({ s: 'start' }, '');
    window.addEventListener('popstate', function () {
      if (Z.zurueck) { gehe(Z.zurueck); }
      else { try { window.history.pushState({ s: Z.schirm }, ''); } catch (e) { /* egal */ } }
    });
  } catch (e) { /* ohne Verlauf geht die App trotzdem */ }

  function titel(text) { return h('h1', { text: text }); }
  function sehr(text) { return p(text, 'hilfe'); }

  /* Startseite */
  SCHIRME.start = function () {
    var so = summeOffen(DB, heute());
    return { zurueck: null, inhalt: [
      h('div', { class: 'kacheln' }, [
        h('button', { type: 'button', class: 'kachel k1', onclick: function () { Z.entwurf = { behandlung: '', wert_cent: 0, fuer: '', von: '', bezahlt: false, zahlart: '' }; Z.erstellt = null; gehe('neuWas'); } },
          [h('span', { class: 'kt', text: 'Neuer Gutschein' }), h('span', { class: 'ku', text: 'Einen Gutschein verkaufen' })]),
        h('button', { type: 'button', class: 'kachel k2', onclick: function () { Z.eingabe = ''; gehe('einlCode', { herkunft: 'einlCode' }); } },
          [h('span', { class: 'kt', text: 'Gutschein einlösen' }), h('span', { class: 'ku', text: 'Ein Kunde bringt einen Gutschein mit' })]),
        h('button', { type: 'button', class: 'kachel k3', onclick: function () { Z.suche = ''; gehe('liste'); } },
          [h('span', { class: 'kt', text: 'Alle Gutscheine' }), h('span', { class: 'ku', text: 'Ansehen und suchen' })])
      ]),
      h('p', { class: 'summe' }, ['Offene Gutscheine: ', h('strong', { text: so.anzahl + ' (zusammen ' + euro(so.cent) + ')' })]),
      h('div', { class: 'unten' }, [
        knopf('Demo zurücksetzen', 'leise', function () { gehe('resetFrage'); }),
        p('Das ist nur eine Demo. Ihre Eingaben bleiben auf diesem Gerät und gehen nirgendwohin.', 'klein')
      ])
    ] };
  };

  SCHIRME.resetFrage = function () {
    return { zurueck: 'start', inhalt: [
      titel('Demo wirklich zurücksetzen?'),
      sehr('Alle Gutscheine, die Sie hier ausprobiert haben, werden gelöscht. Danach sehen Sie wieder die vier Beispiele vom Anfang.'),
      knopf('Ja, zurücksetzen', 'haupt', function () { DB = beispielDaten(heute()); sichereDb(DB); gehe('resetFertig'); }),
      knopf('Nein, zurück', 'zweit', function () { gehe('start'); })
    ] };
  };
  SCHIRME.resetFertig = function () {
    return { zurueck: 'start', inhalt: [gespeichert('Zurückgesetzt ✓'), sehr('Die vier Beispiele sind wieder da.'), knopf('Zur Startseite', 'haupt', function () { gehe('start'); })] };
  };

  /* ---- Neuer Gutschein ---- */
  SCHIRME.neuWas = function () {
    var liste_ = PREISLISTE.map(function (pz) {
      return h('button', { type: 'button', class: 'wahl', onclick: function () { Z.entwurf.behandlung = pz[0]; Z.entwurf.wert_cent = pz[1]; gehe('neuFuer'); } },
        [h('span', { class: 'wname', text: pz[0] }), h('span', { class: 'wpreis', text: euro(pz[1]) })]);
    });
    liste_.push(h('button', { type: 'button', class: 'wahl andere', onclick: function () { Z.eingabe = ''; Z.entwurf.behandlung = ''; gehe('neuBetrag'); } },
      [h('span', { class: 'wname', text: 'Anderer Betrag' }), h('span', { class: 'wpreis', text: 'selbst eintippen' })]));
    return { zurueck: 'start', inhalt: [titel('Was wird verschenkt?'), sehr('Bitte tippen Sie auf eine Behandlung.'), h('div', { class: 'wahlliste' }, liste_)] };
  };

  /* Ziffernfeld: Anzeige + Tasten; liefert Knoten, aktualisiert Z.eingabe */
  function ziffernfeld(beiWeiter, hinweisText) {
    var anzeige = h('div', { class: 'betrag', 'aria-live': 'polite', 'aria-label': 'Eingegebener Betrag' });
    var fehlerBox = h('div', { class: 'fehlerplatz' });
    function zeichne() { anzeige.textContent = (Z.eingabe || '0') + ' €'; }
    function tippe(z) {
      var e = Z.eingabe;
      if (z === 'loesch') { Z.eingabe = e.slice(0, -1); }
      else if (z === ',') { if (e.indexOf(',') < 0) { Z.eingabe = (e || '0') + ','; } }
      else {
        if (e === '0') { e = ''; }
        var teile = e.split(',');
        if (teile[1] !== undefined && teile[1].length >= 2) { return; }
        if (teile[0].length >= 4 && teile[1] === undefined) { return; }
        Z.eingabe = e + z;
      }
      fehlerBox.textContent = '';
      zeichne();
    }
    var tasten = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'loesch'].map(function (z) {
      return h('button', { type: 'button', class: 'taste' + (z === 'loesch' ? ' loesch' : ''), 'aria-label': z === ',' ? 'Komma' : z === 'loesch' ? 'Letzte Ziffer löschen' : z, onclick: function () { tippe(z); } },
        [z === 'loesch' ? 'Löschen' : z]);
    });
    zeichne();
    return h('div', {}, [
      hinweisText ? sehr(hinweisText) : null,
      anzeige, fehlerBox,
      h('div', { class: 'ziffern' }, tasten),
      knopf('Weiter', 'haupt', function () {
        fehlerBox.textContent = '';
        try { beiWeiter(centAusText(Z.eingabe)); } catch (e) {
          if (e instanceof GutscheinFehler) { fehlerBox.appendChild(meldung('fehler', e.message)); } else { throw e; }
        }
      })
    ]);
  }

  SCHIRME.neuBetrag = function () {
    return { zurueck: 'neuWas', inhalt: [titel('Welcher Betrag?'),
      ziffernfeld(function (cent) { Z.entwurf.wert_cent = cent; gehe('neuFuer'); }, 'Bitte tippen Sie den Betrag in Euro. Zum Beispiel 50')] };
  };

  function textSchritt(frage, hilfe, feld, zurueckName, weiterName) {
    var eingabe = h('input', { type: 'text', class: 'feld', id: 'textfeld', autocomplete: 'off', maxlength: '60', enterkeyhint: 'next', 'aria-label': frage });
    eingabe.value = Z.entwurf[feld] || '';
    function weiter() { Z.entwurf[feld] = sauber(eingabe.value, 60); gehe(weiterName); }
    eingabe.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); weiter(); } });
    return { zurueck: zurueckName, inhalt: [titel(frage), sehr(hilfe), eingabe,
      knopf('Weiter', 'haupt', weiter),
      knopf('Überspringen', 'zweit', function () { Z.entwurf[feld] = ''; gehe(weiterName); })] };
  }
  SCHIRME.neuFuer = function () { return textSchritt('Für wen ist der Gutschein?', 'Zum Beispiel: Anna. Das darf auch leer bleiben.', 'fuer', Z.entwurf.behandlung ? 'neuWas' : 'neuBetrag', 'neuVon'); };
  SCHIRME.neuVon = function () { return textSchritt('Von wem ist der Gutschein?', 'Zum Beispiel: Max. Das darf auch leer bleiben.', 'von', 'neuFuer', 'neuBezahlt'); };

  SCHIRME.neuBezahlt = function () {
    function wahl(bezahlt, art) { Z.entwurf.bezahlt = bezahlt; Z.entwurf.zahlart = art; gehe('neuPruefen'); }
    return { zurueck: 'neuVon', inhalt: [titel('Schon bezahlt?'), sehr('Hat der Kunde den Gutschein schon bezahlt?'),
      knopf('Ja, bar', 'haupt', function () { wahl(true, 'bar'); }),
      knopf('Ja, per Überweisung', 'haupt', function () { wahl(true, 'Überweisung'); }),
      knopf('Ja, mit PayPal', 'haupt', function () { wahl(true, 'PayPal'); }),
      knopf('Ja, mit Karte', 'haupt', function () { wahl(true, 'Karte'); }),
      knopf('Noch nicht bezahlt', 'zweit', function () { wahl(false, ''); })] };
  };

  SCHIRME.neuPruefen = function () {
    var e = Z.entwurf;
    return { zurueck: 'neuBezahlt', inhalt: [titel('Stimmt alles?'),
      h('div', { class: 'karte' }, [
        zeile('Geschenk', e.behandlung || 'Gutschein über einen Betrag'),
        zeile('Wert', euro(e.wert_cent)),
        zeile('Für', e.fuer || '–'),
        zeile('Von', e.von || '–'),
        zeile('Bezahlt', e.bezahlt ? 'Ja, ' + e.zahlart : 'Noch nicht'),
        zeile('Gültig bis', datumDe(gueltigBis(heute())))
      ]),
      knopf('Ja, Gutschein erstellen', 'haupt', function () {
        if (!Z.erstellt) { Z.erstellt = ausstellen(DB, e, heute()); sichereDb(DB); }
        gehe('neuFertig');
      }),
      knopf('Zurück', 'zweit', function () { gehe('neuBezahlt'); })] };
  };

  SCHIRME.neuFertig = function () {
    var g = auswerten(finde(DB, Z.erstellt.code), heute());
    return { zurueck: 'start', inhalt: [
      gespeichert('Gespeichert ✓'),
      titel('Der Gutschein ist fertig'),
      p('Der Code:', 'hilfe'),
      h('div', { class: 'code' }, [g.code]),
      h('p', { class: 'gueltig' }, ['Gültig bis ', h('strong', { text: datumDe(g.gueltig_bis) })]),
      g.bezahlt ? null : meldung('warn', 'Achtung: Noch nicht bezahlt. Einlösen geht erst, wenn das Geld da ist.'),
      knopf('Auf die gedruckte Karte schreiben', 'haupt', function () { gehe('neuKarte'); }),
      knopf('Per WhatsApp oder E-Mail schicken', 'haupt', function () { schicke(g); }),
      knopf('Fertig', 'zweit', function () { gehe('start'); })
    ] };
  };

  SCHIRME.neuKarte = function () {
    var g = auswerten(finde(DB, Z.erstellt.code), heute());
    var teile = g.code.split('-');
    return { zurueck: 'neuFertig', inhalt: [titel('Auf die Karte schreiben'),
      sehr('Bitte schreiben Sie genau das hier auf die gedruckte Karte:'),
      h('div', { class: 'abschreiben' }, [
        h('div', { class: 'ab-zeile', text: teile[0] }), h('div', { class: 'ab-strich', text: '–' }),
        h('div', { class: 'ab-zeile', text: teile[1] }), h('div', { class: 'ab-strich', text: '–' }),
        h('div', { class: 'ab-zeile', text: teile[2] })
      ]),
      h('p', { class: 'gueltig' }, ['Gültig bis ', h('strong', { text: datumDe(g.gueltig_bis) })]),
      sehr('Im Code gibt es nie eine Null, ein O, eine Eins, ein I oder ein L.'),
      knopf('Erledigt', 'haupt', function () { gehe('neuFertig'); })] };
  };

  function schicke(g) {
    var text = sendeText(g);
    if (navigator.share) {
      navigator.share({ title: 'Gutschein von Chuan', text: text }).catch(function (e) {
        if (e && e.name === 'AbortError') { return; }
        gehe('neuSenden');
      });
    } else { gehe('neuSenden'); }
  }

  SCHIRME.neuSenden = function () {
    var g = auswerten(finde(DB, Z.erstellt.code), heute());
    var text = sendeText(g);
    return { zurueck: 'neuFertig', inhalt: [titel('Wie möchten Sie es schicken?'),
      sehr('Es öffnet sich Ihr Programm mit dem fertigen Text. Sie müssen dort nur noch auf „Senden“ tippen.'),
      h('a', { class: 'knopf haupt', href: 'https://wa.me/?text=' + encodeURIComponent(text), target: '_blank', rel: 'noopener noreferrer', text: 'Mit WhatsApp schicken' }),
      h('a', { class: 'knopf haupt', href: 'mailto:?subject=' + encodeURIComponent('Ihr Gutschein von Chuan Thai- und Gesundheitsmassagen') + '&body=' + encodeURIComponent(text), text: 'Per E-Mail schicken' }),
      knopf('Zurück', 'zweit', function () { gehe('neuFertig'); })] };
  };

  /* ---- Einlösen ---- */
  SCHIRME.einlCode = function () {
    var fehlerBox = h('div', { class: 'fehlerplatz' });
    var eingabe = h('input', { type: 'text', class: 'feld code-feld', id: 'codefeld', autocomplete: 'off', autocapitalize: 'characters', autocorrect: 'off', spellcheck: 'false', maxlength: '30', enterkeyhint: 'go', 'aria-label': 'Code des Gutscheins', placeholder: 'CHUAN-' });
    eingabe.value = Z.eingabe || '';
    function weiter() {
      fehlerBox.textContent = '';
      Z.eingabe = eingabe.value;
      try { var g = hole(DB, eingabe.value, heute()); Z.code = g.code; gehe('karte', { herkunft: 'einlCode' }); }
      catch (e) { if (e instanceof GutscheinFehler) { fehlerBox.appendChild(meldung('fehler', e.message)); } else { throw e; } }
    }
    eingabe.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); weiter(); } });
    var beispiel = '';
    liste(DB, '', heute()).some(function (g) { if (g.status === 'gueltig') { beispiel = g.code; return true; } return false; });
    return { zurueck: 'start', inhalt: [titel('Welcher Gutschein?'),
      sehr('Bitte tippen Sie den Code von der Karte ein. Große oder kleine Buchstaben und Striche sind egal.'),
      eingabe, fehlerBox,
      knopf('Weiter', 'haupt', weiter),
      knopf('Code mit Kamera scannen', 'zweit', function () { gehe('kamera'); }),
      beispiel ? knopf('Zum Ausprobieren: Beispiel-Code einsetzen', 'leise', function () { eingabe.value = beispiel; eingabe.focus(); }) : null] };
  };

  SCHIRME.kamera = function () {
    return { zurueck: 'einlCode', inhalt: [titel('Kommt in der echten App'),
      sehr('Später können Sie den Code einfach mit der Kamera des Handys einlesen. In dieser Demo gibt es das noch nicht. Bitte tippen Sie den Code ein.'),
      knopf('Zurück zum Code', 'haupt', function () { gehe('einlCode'); })] };
  };

  var STATUS_TEXT = {
    gueltig: 'Dieser Gutschein kann eingelöst werden.',
    teilweise: 'Ein Teil ist schon eingelöst. Der Rest kann noch eingelöst werden.',
    eingeloest: 'Hier ist nichts mehr übrig. Dieser Gutschein ist ganz eingelöst.',
    abgelaufen: 'Dieser Gutschein gilt nicht mehr.',
    unbezahlt: 'Dieser Gutschein wurde noch nicht bezahlt. Bitte nicht einlösen, bevor das Geld da ist.'
  };

  SCHIRME.karte = function () {
    var g = auswerten(finde(DB, Z.code), heute());
    var kinder = [
      h('div', { class: 'status st-' + g.status }, [h('div', { class: 'status-wort', text: STATUS_WORT[g.status] }), h('div', { class: 'status-text', text: STATUS_TEXT[g.status] })]),
      h('div', { class: 'code klein' }, [g.code]),
      h('div', { class: 'rest' }, [h('span', { class: 'rest-name', text: 'Restwert' }), h('span', { class: 'rest-zahl', text: euro(g.rest_cent) })]),
      h('div', { class: 'karte' }, [
        zeile('Geschenk', g.behandlung || 'Betrag'),
        zeile('Ursprünglicher Wert', euro(g.wert_cent)),
        zeile('Schon eingelöst', euro(g.eingeloest_cent)),
        zeile('Für', g.fuer || '–'),
        zeile('Von', g.von || '–'),
        zeile('Bezahlt', g.bezahlt ? 'Ja, ' + g.zahlart : 'Nein'),
        zeile('Gültig bis', datumDe(g.gueltig_bis))
      ])
    ];
    if (g.einl.length) {
      kinder.push(h('h2', { text: 'Bisher eingelöst' }));
      kinder.push(h('div', { class: 'karte' }, g.einl.map(function (x) { return zeile(datumDe(x.am), euro(x.betrag_cent)); })));
    }
    if (g.status === 'gueltig' || g.status === 'teilweise') {
      kinder.push(knopf('Alles einlösen (' + euro(g.rest_cent) + ')', 'haupt', function () { gehe('alleFrage'); }));
      kinder.push(knopf('Nur einen Teil einlösen', 'haupt', function () { Z.eingabe = ''; gehe('teilBetrag'); }));
    } else if (g.status === 'unbezahlt') {
      kinder.push(knopf('Jetzt als bezahlt eintragen', 'haupt', function () { gehe('bezahltWahl'); }));
    }
    kinder.push(knopf('Zurück zur Startseite', 'zweit', function () { gehe('start'); }));
    return { zurueck: Z.herkunft === 'liste' ? 'liste' : 'einlCode', inhalt: [titel('Der Gutschein')].concat(kinder) };
  };

  SCHIRME.bezahltWahl = function () {
    function w(art) { bezahltSetzen(DB, Z.code, art, heute()); sichereDb(DB); gehe('bezahltFertig'); }
    return { zurueck: 'karte', inhalt: [titel('Wie wurde bezahlt?'), sehr('Bitte nur eintragen, wenn das Geld wirklich da ist.'),
      knopf('Bar', 'haupt', function () { w('bar'); }),
      knopf('Per Überweisung', 'haupt', function () { w('Überweisung'); }),
      knopf('Mit PayPal', 'haupt', function () { w('PayPal'); }),
      knopf('Mit Karte', 'haupt', function () { w('Karte'); }),
      knopf('Nein, zurück', 'zweit', function () { gehe('karte'); })] };
  };
  SCHIRME.bezahltFertig = function () {
    return { zurueck: 'karte', inhalt: [gespeichert('Gespeichert ✓'), sehr('Der Gutschein ist jetzt als bezahlt eingetragen.'), knopf('Gutschein ansehen', 'haupt', function () { gehe('karte'); })] };
  };

  function einlFrage(betragCent, zurueckName) {
    var g = auswerten(finde(DB, Z.code), heute());
    return { zurueck: zurueckName, inhalt: [titel('Wirklich einlösen?'),
      h('div', { class: 'rest' }, [h('span', { class: 'rest-name', text: 'Wird abgebucht' }), h('span', { class: 'rest-zahl', text: euro(betragCent) })]),
      sehr('Das kann man danach nicht zurücknehmen. Es bleiben ' + euro(g.rest_cent - betragCent) + ' übrig.'),
      knopf('Ja, einlösen', 'haupt', function () {
        try { Z.ergebnis = einloesen(DB, Z.code, betragCent, heute()); sichereDb(DB); gehe('einlFertig'); }
        catch (e) { if (e instanceof GutscheinFehler) { Z.fehler = e.message; gehe('einlFehler'); } else { throw e; } }
      }),
      knopf('Nein, zurück', 'zweit', function () { gehe('karte'); })] };
  }
  SCHIRME.alleFrage = function () { return einlFrage(auswerten(finde(DB, Z.code), heute()).rest_cent, 'karte'); };

  SCHIRME.teilBetrag = function () {
    var g = auswerten(finde(DB, Z.code), heute());
    return { zurueck: 'karte', inhalt: [titel('Wie viel einlösen?'),
      ziffernfeld(function (cent) {
        if (cent > g.rest_cent) { throw new GutscheinFehler(euro(cent) + ' ist mehr als der Restwert. Es sind nur noch ' + euro(g.rest_cent) + ' übrig.'); }
        Z.teil = cent; gehe('teilFrage');
      }, 'Restwert: ' + euro(g.rest_cent) + '. Bitte tippen Sie den Betrag, der abgebucht werden soll.')] };
  };
  SCHIRME.teilFrage = function () { return einlFrage(Z.teil, 'teilBetrag'); };

  SCHIRME.einlFertig = function () {
    var g = Z.ergebnis.gutschein;
    return { zurueck: 'start', inhalt: [gespeichert('Eingelöst ✓'),
      h('div', { class: 'rest' }, [h('span', { class: 'rest-name', text: 'Abgebucht' }), h('span', { class: 'rest-zahl', text: euro(Z.ergebnis.betrag_cent) })]),
      sehr(g.rest_cent > 0 ? 'Auf dem Gutschein bleiben ' + euro(g.rest_cent) + ' übrig.' : 'Der Gutschein ist jetzt ganz eingelöst.'),
      knopf('Fertig', 'haupt', function () { gehe('start'); }),
      knopf('Gutschein ansehen', 'zweit', function () { gehe('karte'); })] };
  };
  SCHIRME.einlFehler = function () {
    return { zurueck: 'karte', inhalt: [titel('Das geht nicht'), meldung('fehler', Z.fehler || 'Es wurde nichts abgebucht.'), knopf('Zurück', 'haupt', function () { gehe('karte'); })] };
  };

  /* ---- Alle Gutscheine ---- */
  SCHIRME.liste = function () {
    var feld = h('input', { type: 'text', class: 'feld', id: 'suchfeld', autocomplete: 'off', enterkeyhint: 'search', 'aria-label': 'Suchen nach Name oder Code', placeholder: 'Name oder Code suchen' });
    feld.value = Z.suche || '';
    var behaelter = h('div', { class: 'eintraege', 'aria-live': 'polite' });
    function zeichne() {
      Z.suche = feld.value;
      behaelter.textContent = '';
      var l = liste(DB, feld.value, heute());
      if (!l.length) { behaelter.appendChild(p(feld.value.trim() ? 'Dazu wurde nichts gefunden.' : 'Es gibt noch keine Gutscheine.', 'hilfe')); return; }
      l.forEach(function (g) {
        behaelter.appendChild(h('button', { type: 'button', class: 'eintrag e-' + g.status, onclick: function () { Z.code = g.code; gehe('karte', { herkunft: 'liste' }); } }, [
          h('span', { class: 'e-code', text: g.code }),
          h('span', { class: 'e-wer', text: g.fuer ? 'Für ' + g.fuer : 'Ohne Namen' }),
          h('span', { class: 'e-wert', text: 'Wert ' + euro(g.wert_cent) + ' · Rest ' + euro(g.rest_cent) }),
          h('span', { class: 'e-status st-' + g.status, text: STATUS_WORT[g.status] })
        ]));
      });
    }
    feld.addEventListener('input', zeichne);
    zeichne();
    return { zurueck: 'start', inhalt: [titel('Alle Gutscheine'), feld, behaelter] };
  };

  /* ---- Start ---- */
  gehe('start', null, true);

  /* Dateien für den Offline-Start merken (Dienst-Skript). Nur über http/https; sonst bleibt die Demo ohne. */
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { /* ohne geht es auch */ }); });
  }
  window.CHUAN_DEMO = API; // für die Prüfskripte
}());
