# Dynamisches DNS von Namecheap

Halte die Hosts einer bei [Namecheap](https://www.namecheap.com) registrierten
Domain auf der öffentlichen IPv4-Adresse deines Zuhauses: `example.com`, `www`,
`*`, `nas`… Gladys liest regelmäßig die öffentliche Adresse und meldet Namecheap
jede Änderung. Diese Integration ist **nur für Namecheap**: Für einen anderen
Anbieter von dynamischem DNS suche seine eigene Integration im Store.

> **Ohne die Hardware entwickelt: Rückmeldungen willkommen.** Diese Integration
> wurde gegen den echten Namecheap-Dienst getestet (abgelehntes Passwort,
> unbekannte Domain), aber ohne Namecheap-Domain und ohne echte
> Gladys-Installation: Das erfolgreiche Update wurde gegen einen simulierten
> Dienst getestet, der nach der dokumentierten Antwort von Namecheap gebaut
> ist. Wenn etwas nicht wie beschrieben funktioniert, sag es im
> [Gladys-Forum](https://community.gladysassistant.com) oder in den
> [Issues](https://github.com/guim31/gladys-namecheap-dns/issues).

## Was du brauchst

- Gladys Assistant 5.1.0 oder neuer, mit Internetzugang.
- Eine Domain bei Namecheap, die die DNS von Namecheap nutzt (BasicDNS,
  PremiumDNS oder FreeDNS von Namecheap).
- **Dynamic DNS eingeschaltet** für die Domain und für jeden Host einen **A +
  Dynamic DNS Record**. Nur IPv4: Das Dynamic DNS von Namecheap aktualisiert
  keine AAAA-Einträge.

## Einrichtung

1. Öffne im Namecheap-Dashboard **Domain List**, dann **Manage** neben der
   Domain, dann den Reiter **Advanced DNS**.
2. Schalte unter **Dynamic DNS** den Schalter ein und kopiere das angezeigte
   **Dynamic DNS Password**. Es ist nicht das Passwort deines Namecheap-Kontos.
3. Füge unter **Host Records** für jeden Host einen **A + Dynamic DNS Record**
   hinzu: `@` für die Domain selbst, `www`, `*` für alle Subdomains oder einen
   Namen deiner Wahl. Der Wert ist egal (`127.0.0.1`): Gladys ersetzt ihn.
4. Öffne in Gladys **Integrationen**, dann diese Integration, dann
   **Konfiguration**, und fülle aus:
   - **Domain**: die Domain, wie `example.com` (ohne `www`).
   - **Dynamic-DNS-Passwort**: das in Schritt 2 kopierte Passwort.
   - **Hosts**: die in Schritt 3 angelegten Hosts, durch Kommas getrennt, wie
     `@, www`. Standard: `@`. Ein ausgeschriebener Host (`www.example.com`)
     wird akzeptiert.
   - **Prüfung der öffentlichen Adresse**: wie oft die öffentliche Adresse
     gelesen wird, standardmäßig alle 5 Minuten. Namecheap selbst wird nur
     aufgerufen, wenn sich ein Host ändern muss.
   - **Sprache der Texte der Integration**: die Sprache der Funktionsnamen und
     der Ergebnisse.
5. Speichere. Der Verbindungsstatus sagt, was fehlt oder was Namecheap
   abgelehnt hat.
6. Füge im Reiter **Entdecken** die Geräte hinzu, denen du folgen willst.

## Geräte

- **Ein Gerät pro Host** („www.example.com (Namecheap)“) mit drei Texten:
  - **Zuletzt gesendete Adresse**: die letzte von Namecheap akzeptierte
    Adresse.
  - **Letztes Ergebnis**: `Aktuell`, `Wartet` oder der letzte Fehler (Passwort
    abgelehnt, Domain nicht gefunden, kein solcher Dynamic-DNS-Eintrag,
    Namecheap nicht erreichbar…).
  - **Letzte Aktualisierung**: wann Namecheap zuletzt ein Update akzeptiert
    hat.
- **Öffentliche Adresse (Namecheap)**: die **Öffentliche IPv4** deines
  Zuhauses.

Das Update wird nur gesendet, wenn die öffentliche Adresse von der zuletzt von
Namecheap akzeptierten abweicht, wenn sich ein Host oder das Passwort ändert,
oder auf Anfrage. Was Namecheap akzeptiert hat, wird gespeichert: Ein Neustart
von Gladys sendet nichts. Ein fehlgeschlagenes Update wird nach 2, 4, 8…
Minuten wiederholt (höchstens einer Stunde); ein abgelehntes Passwort, eine
unbekannte Domain oder ein fehlender Eintrag wartet auf eine neue Adresse oder
eine neue Konfiguration.

## Dashboard

Das Widget **Dynamisches DNS von Namecheap** zeigt die öffentliche Adresse,
eine Zeile pro Host (seine Adresse, wenn er aktuell ist, sonst den Fehler), die
Zeit der letzten Prüfung und eine Schaltfläche **Jetzt aktualisieren**. Seine
Einstellungen blenden die öffentliche Adresse (**Öffentliche Adresse
anzeigen**) und die Schaltfläche (**Schaltfläche Aktualisieren anzeigen**) aus.

## Szenen

### Auslöser

- **Namecheap: öffentliche Adresse geändert**: Die öffentliche IPv4-Adresse
  deines Zuhauses hat sich geändert. Variablen: **Neue Adresse**, **Vorherige
  Adresse**.
- **Namecheap: Host aktualisiert**: Namecheap hat einen Host auf eine neue
  Adresse gesetzt. Filter: **Host**. Variablen: **Host**, **Neue Adresse**.
- **Namecheap: Aktualisierung fehlgeschlagen**: Ein Host konnte nicht
  aktualisiert werden, einmal pro Fehler und nicht bei jedem Versuch. Filter:
  **Host**, **Grund**. Variablen: **Host**, **Grund**, **Antwort von
  Namecheap**.

### Aktionen

- **Namecheap: jetzt aktualisieren**: Sendet jeden Host an Namecheap, auch
  unverändert. Schlägt fehl, wenn ein Host nicht aktualisiert werden konnte. Ausgaben:
  **Aktuelle Hosts**, **Hosts mit Fehler**, **Öffentliche IPv4**.

Die Aktion **Jetzt aktualisieren** im Bildschirm Konfiguration macht dasselbe,
höchstens einmal pro Minute.

### Szenen-Ideen

- Eine Nachricht erhalten, wenn sich die öffentliche Adresse deines Zuhauses
  ändert.
- Eine Nachricht erhalten, wenn ein Update mit dem Grund **Passwort abgelehnt**
  fehlschlägt.

## Fehlerbehebung

- **„Namecheap lehnt das Passwort ab“**: Kopiere das Dynamic-DNS-Passwort der
  Domain erneut (Advanced DNS). Dynamic DNS aus- und wieder einschalten ergibt
  ein neues Passwort.
- **„Namecheap findet die Domain nicht“**: Prüfe die Schreibweise und ob die
  Domain die DNS von Namecheap nutzt.
- **„Ein Host hat bei Namecheap keinen A + Dynamic DNS Record“**: Lege den
  Eintrag in Advanced DNS an. Ein gewöhnlicher A-Eintrag reicht nicht.
- Ist das Problem bei Namecheap behoben, speichere die Konfiguration erneut
  oder nutze **Jetzt aktualisieren**: Ein abgelehnter Host wird vorher nicht
  wiederholt.
- **„Die öffentliche Adresse kann nicht gelesen werden“**: Gladys hat keinen
  Internetzugang, oder die drei Adressdienste (ipify, icanhazip, ident.me) sind
  nicht erreichbar.
- Für Details starte die Integration mit der Umgebungsvariable
  `LOG_LEVEL=debug`. Das Passwort erscheint nie in den Protokollen.

## Grenzen

- Nur Namecheap, eine Domain pro Installation, höchstens 9 Hosts.
- Nur IPv4: Das Dynamic DNS von Namecheap hat kein AAAA-Update.
- Die öffentliche Adresse wird bei drei Internetdiensten gelesen; zwei müssen
  übereinstimmen, bevor ein Host verschoben wird: Eine falsche Antwort ändert
  nie dein DNS.
- Hinter einem CGNAT (manche 4G- und Glasfaser-Router) ist die öffentliche
  Adresse geteilt, und dynamisches DNS kann dein Zuhause nicht erreichen.
- Nicht mit Namecheap, Inc. verbunden.
