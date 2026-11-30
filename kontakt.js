/* Kontaktdaten, die auf mehreren Seiten vorkommen (index, impressum, datenschutz).
   E-Mail-Adresse: EINE Stelle, nämlich diese Variable.
   OFFEN (30.11.2026): Die Visitenkarte nennt "chuan-thaimassage@gmail.de". Das ist vermutlich ein
   Tippfehler für .com, aber NICHT geraten. Erst eintragen, wenn die Inhaberin die Adresse bestätigt hat.
   Solange der Wert leer ist, zeigen alle Seiten den gelben Marker "[E-Mail ungeklärt]". */
(function(){
  var MAIL = '';
  if(!MAIL) return;
  document.querySelectorAll('[data-mail]').forEach(function(n){
    var a = document.createElement('a');
    a.href = 'mailto:' + MAIL;
    a.textContent = MAIL;
    n.replaceWith(a);
  });
})();
