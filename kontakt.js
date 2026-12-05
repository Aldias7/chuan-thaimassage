/* Kontaktdaten, die auf mehreren Seiten vorkommen (index, impressum, datenschutz).
   E-Mail-Adresse: EINE Stelle, nämlich diese Variable.
   30.11.2026: Adresse vom Auftraggeber vorgegeben (kontakt@chuan-thaimassage.de; Domain chuan-thaimassage.de). Der Wert steht inzwischen auch fest im HTML, damit der Text ohne Skript stimmt.
   Die frühere Angabe auf der Visitenkarte ("chuan-thaimassage@gmail.de") ist damit überholt.
   OFFEN: Postfach muss bei IONOS (oder wo die Domain liegt) eingerichtet sein, sonst läuft die Mail ins Leere. */
(function(){
  var MAIL = 'kontakt@chuan-thaimassage.de';
  if(!MAIL) return;
  document.querySelectorAll('[data-mail]').forEach(function(n){
    var a = document.createElement('a');
    a.href = 'mailto:' + MAIL;
    a.textContent = MAIL;
    n.replaceWith(a);
  });
})();
