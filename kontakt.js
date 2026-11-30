/* Kontaktdaten, die auf mehreren Seiten vorkommen (index, impressum, datenschutz).
   E-Mail-Adresse: EINE Stelle, nämlich diese Variable.
   30.11.2026: Adresse von Aldias vorgegeben (termine@chuan-thaimassage.de, er sprach sie ein; Domain chuan-thaimassage.de).
   Die frühere Angabe auf der Visitenkarte ("chuan-thaimassage@gmail.de") ist damit überholt.
   OFFEN: Postfach muss bei IONOS (oder wo die Domain liegt) eingerichtet sein, sonst läuft die Mail ins Leere. */
(function(){
  var MAIL = 'termine@chuan-thaimassage.de';
  if(!MAIL) return;
  document.querySelectorAll('[data-mail]').forEach(function(n){
    var a = document.createElement('a');
    a.href = 'mailto:' + MAIL;
    a.textContent = MAIL;
    n.replaceWith(a);
  });
})();
