# Broadcast Madness

**An independent homage to the golden age of TV management games, inspired by Mad TV (1991).**

An original, unofficial project. Not affiliated with or endorsed by the creators or rights holders of Mad TV.

Du leitest Nordsee TV. Plane zwei Kanäle, sichere dir Filmrechte und finde Werbepartner, deren Zielgruppen zu deinem Programm passen. Das eigenständige Strategiespiel läuft als Web-App auf Deutsch oder Englisch.

[Jetzt spielen](https://riposte82.github.io/madtv-mobile/) · [Lokaler Start, iPhone-Installation und Deployment](DEPLOYMENT.md) · [Prüfbericht](ASTRA_RELEASE_REVIEW.md)

**Desktop-Schnellstart** · Nach `npm ci --ignore-scripts` und `npm run build:desktop` kannst du `artifacts/release/Broadcast-Madness.html` direkt öffnen. Für die iPhone-Installation verwende die HTTPS-Version.

## Der erste Sendetag

1. Drücke **Pause**. Wähle unter **Lizenzen → Spielfilme** einen Film aus und kaufe ihn. Tippe im Sendeplan auf Kanal 1 um 16 Uhr. Über **Gratis** kannst du auch ohne Startinvestition senden.
2. Wähle unter **Werbung** den Auftrag von Kiosk Komet. Die Vorschau zeigt, wie viele Ausstrahlungen voraussichtlich passen. Mit **Kontrahieren** nimmst du den Auftrag an.
3. Wähle **Sendeplan → Tag abschließen**. Bei ausreichender Reichweite zahlt der Kiosk 950 € je Sendung, höchstens viermal. Unter **Finanzen** siehst du die Buchungen. Verträge mit Einmalzahlung zahlen erst nach der letzten erforderlichen Ausstrahlung.
4. Mit **Kostenlos auffüllen** deckst du freie Zeiten bis zur Pflichtsendezeit ab. Der Plan wiederholt sich täglich. Achte auf Gebühren pro Sendung, Ermüdung und Fristen. Ab Tag 4 konkurrierst du um reguläre Aufträge.
5. Unter **Ausbau** erreichst du Studio, Archiv, Foyer und Sendemast. Ein Fingertipp auf einen belegten Block zeigt die Zuschauerprognose. Mit **Menü → Sichern** legst du einen zusätzlichen Spielstand an. Nach dem Laden läuft die Uhr erst wieder, wenn du ein Tempo wählst.

Die Simulation wertet den gesamten Tagesplan um Mitternacht aus. Änderungen vor der Abrechnung gelten für den ganzen Tag. Die Uhr läuft minutengenau: bei 1× entspricht eine echte Sekunde einer Spielminute (24 Minuten pro Spieltag). 2×, 4× und 8× beschleunigen den Ablauf; der Schnellabschluss ist für sofortige Tagesabrechnung verfügbar. Der Schnellabschluss pausiert am nächsten Morgen.

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) and [QWEN.md](QWEN.md) for the initial development brief.

## License and commercial edition

The public community edition remains available under GNU GPL v3.0; see [LICENSE](LICENSE). The project owner reserves the option to distribute a separately licensed commercial edition, subject to the rights held in each component. See [LICENSING.md](LICENSING.md) for the licensing policy and [CLA.md](CLA.md) for the proposed contributor agreement. Existing GPL rights remain unaffected. Third-party assets and code require a separate commercial-compatibility and provenance review. This is an independent fan-inspired project, not an official release or distribution of the original game.
