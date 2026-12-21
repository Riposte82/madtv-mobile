# Broadcast Madness im Browser und auf dem iPhone

Die vorgesehene Adresse nach erfolgreicher Veröffentlichung ist [https://riposte82.github.io/madtv-mobile/](https://riposte82.github.io/madtv-mobile/). Der Link ist ein Veröffentlichungsziel. Der aktuelle Prüfstand steht in [ASTRA_RELEASE_REVIEW.md](ASTRA_RELEASE_REVIEW.md).

## Direkt am Desktop spielen

Mit `npm run build:desktop` entsteht zusätzlich zur PWA die Einzeldatei `artifacts/release/Broadcast-Madness.html`. Öffne sie im Desktop-Browser. Das Spiel, die Schrift und Lizenztexte sind eingebettet. Die Speicherunterstützung für lokale Dateien hängt vom Browser ab. Prüfe vor einem längeren Spiel, ob du einen manuellen Spielstand wieder laden kannst. Für eine Installation auf dem iPhone verwende die HTTPS-Version.

## Auf dem iPhone installieren

1. Öffne die HTTPS-Adresse in Safari. Wähle **Teilen** und **Zum Home-Bildschirm**. Bei manchen Ansichten steckt **Teilen** im Seitenmenü.
2. Aktiviere **Als Web-App öffnen**, falls diese Option erscheint, und tippe auf **Hinzufügen**. Siehe [Apple-Anleitung für Safari](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/27/ios/27).
3. Starte die Web-App über das neue Symbol mit Internetverbindung. Warte im Spielmenü auf **Offline bereit**. Lege unter **Sichern** einen Spielstand an. Schließe die Web-App und öffne sie im Flugmodus erneut, um die Installation zu prüfen.

Spielstände bleiben in IndexedDB im jeweiligen Browserprofil bzw. in der installierten Web-App. Beginne ein längeres Spiel direkt dort, wo du weiterspielen möchtest. Es gibt keine Cloud-Synchronisation. Das Löschen von Websitedaten, privates Surfen oder knapper Speicher können Spielstände gefährden. Bei einer Speicherwarnung kann das Spiel weiterlaufen, aber der aktuelle Stand ist dann möglicherweise nur im Arbeitsspeicher. Spiele nur in einem Fenster gleichzeitig.

## GitHub Pages

1. Prüfe den Release-Branch und die Rechte an den Inhalten. Ein Push auf den Release-Branch veröffentlicht keine Website.
2. Wähle im Repository unter **Settings → Pages → Build and deployment → Source** die Option **GitHub Actions**. Prüfe die Freigaberegeln der Umgebung **github-pages** und aktiviere HTTPS, sofern die Option verfügbar ist.
3. Nach gesonderter Codeprüfung und Freigabe auf `main` startet ein Push dort [Broadcast Madness Pages](.github/workflows/pages.yml). Sobald der Workflow auf dem Standardbranch vorliegt, kann er auch über **Actions → Broadcast Madness Pages → Run workflow** mit dem freigegebenen Ref gestartet werden. Ein manueller Lauf veröffentlicht ebenfalls eine Website.
4. Die Pipeline verwendet Node 22, den Lockfile und die offiziellen [Pages-Aktionen](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages). Sie testet vor dem Upload und veröffentlicht ausschließlich `dist/`. Nur der Deploy-Job erhält Schreibzugriff auf Pages und das Identitätstoken.
5. Öffne die URL des Deploy-Jobs und teste Kauf, Platzierung, Werbeerlös, Wiederaufnahme und Offline-Neustart auch auf einem echten iPhone. Ein Rollback erfolgt über einen geprüften früheren Stand mit demselben Workflow.

Vite verwendet `base: './'`. HTML, Bundles, Schrift, Icons, Manifest und Worker funktionieren so auch unter `/madtv-mobile/`. Der Worker erhält beim Build eine Dateiliste und eine Inhaltsversion. Eine unvollständige Installation scheitert, ohne den vorherigen Cache zu löschen. Schließe nach einer Aktualisierung alle offenen Spielfenster und starte online neu. Bei einer bereits laufenden alten Version kann ein zweiter Neustart erforderlich sein.

## Lokale Prüfung

Verwende Node 22 mit npm. Für die Browserprüfung müssen die zum Lockfile passenden Playwright-Browser und deren Laufzeitbibliotheken vorhanden sein. Auf einem System mit den notwendigen Bibliotheken lädt `npx playwright install chromium webkit` die Browser. Alternativ kann `E2E_EXECUTABLE` auf ein kompatibles Chromium zeigen. WebKit wird bei vorhandener Installation automatisch ausgewählt.

```sh
npm ci --ignore-scripts
npm run audit:licenses
npm run typecheck
npm test
npm run test:balance
npm run build
npm run test:pwa
npm run test:e2e -- --workers=1
npm run preview -- --host 127.0.0.1 --port 4173 --base /madtv-mobile/
```

Öffne [die lokale Vorschau](http://127.0.0.1:4173/madtv-mobile/). Beende sie vor einem weiteren E2E-Lauf. Playwright startet seinen eigenen Server auf diesem Port. Für die Entwicklung mit `npm run dev` bleibt die Worker-Registrierung aus. Die Auslieferung braucht einen Webserver über HTTPS oder einen lokalen Testserver. Ein Doppelklick auf die HTML-Datei reicht nicht.
