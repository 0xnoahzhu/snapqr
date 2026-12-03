<p align="center"><img src="../../build/icon.png" width="128" height="128" alt="SnapQR-Symbol"></p>

<h1 align="center">SnapQR</h1>

<p align="center">QR-Codes auf deinem Bildschirm direkt aus der macOS-Menüleiste scannen.</p>

<p align="center">
<a href="../../README.md">English</a> ·
<a href="README.zh.md">简体中文</a> ·
<a href="README.zh-Hant.md">繁體中文</a> ·
<a href="README.ja.md">日本語</a> ·
<a href="README.ko.md">한국어</a> ·
<a href="README.es.md">Español</a> ·
<a href="README.fr.md">Français</a> ·
<b>Deutsch</b> ·
<a href="README.it.md">Italiano</a> ·
<a href="README.pt-BR.md">Português (Brasil)</a> ·
<a href="README.ru.md">Русский</a> ·
<a href="README.tr.md">Türkçe</a> ·
<a href="README.pl.md">Polski</a> ·
<a href="README.nl.md">Nederlands</a> ·
<a href="README.id.md">Bahasa Indonesia</a> ·
<a href="README.vi.md">Tiếng Việt</a> ·
<a href="README.th.md">ไทย</a> ·
<a href="README.ar.md">العربية</a> ·
<a href="README.hi.md">हिन्दी</a> ·
<a href="README.uk.md">Українська</a>
</p>

<p align="center">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="../screenshots/overview-dark.png">
<img src="../screenshots/overview-light.png" width="720" alt="Das SnapQR-Panel neben einer Seite, die im Gerätefenster des iPhone 16 Pro geöffnet ist">
</picture>
</p>

## Funktionen

- **Bereich wählen** (<kbd>⌥</kbd><kbd>⇧</kbd><kbd>S</kbd>): Codes auf dem Bildschirm werden automatisch hervorgehoben; klicke auf einen, scanne alle oder ziehe, um einen Bereich auszuwählen.
- **Ergebnisse direkt neben dem Code**: Nach einem Scan bleibt der Bildschirm eingefroren, und neben dem Code erscheint eine Karte, mit der du ihn kopieren oder öffnen kannst. Bei mehreren Codes ist jeder nummeriert, und <kbd>Tab</kbd> bewegt die Karte zum nächsten; <kbd>Esc</kbd> oder ein Klick an eine andere Stelle schließt sie.
- **Ganzer Bildschirm** (<kbd>⌥</kbd><kbd>⇧</kbd><kbd>A</kbd>): scannt alle Displays auf einmal und hebt jeden gefundenen Code dort hervor, wo er ist.
- **Bilder**: Füge ein Bild ein (<kbd>⌘</kbd><kbd>V</kbd>), öffne eine Datei (<kbd>⌘</kbd><kbd>O</kbd>) oder zieh eine auf das SnapQR-Fenster oder das Menüleistensymbol. Das Bild öffnet sich in einer Bildansicht, in der seine Codes umrandet sind und dieselbe Karte daneben erscheint.
- **Versteht, was es liest**: Links, Wi-Fi, E-Mail, Telefon, SMS, Orte, Kontakte, 2FA-Einrichtungscodes und reiner Text, jeweils mit den passenden Aktionen. Bei Links warnt SnapQR vor unverschlüsseltem HTTP, nackten IP-Adressen, täuschend ähnlichen Domains und Linkverkürzern.
- **Links öffnen, wie du willst**: im Standardbrowser, in jedem installierten Browser oder auf einem emulierten Gerät.
- **Gerätefenster**: 49 Geräte (alle Geräte aus Chrome DevTools plus ein paar weitere, etwa ein iPhone mit dem In-App-Browser von WeChat), dargestellt mit echten Rahmen, Safe Areas und User-Agents. Drehen, Foldables aufklappen, Screenshots aufnehmen und den Rahmen zum Verschieben ziehen.
- **Ein eigenes Fenster**: alle gescannten Codes, durchsuchbar nach Text und Datum, in einem normalen Fenster, das du überall platzieren kannst, mit den Schaltflächen „Bereich wählen“, „Ganzer Bildschirm“ und „Bild öffnen“ oben. Ein Klick auf das Menüleistensymbol holt es hervor; „In SnapQR zeigen“ auf einer Ergebniskarte öffnet den Code dort.
- **Einstellungsfenster**: Ein Rechtsklick auf das Menüleistensymbol zeigt Über, Einstellungen, Nach Updates suchen und Beenden. Die Einstellungen haben die Tabs Allgemein, Erscheinungsbild, Kurzbefehle, Gescannte Codes und Info.
- **Liquid-Glass-Look**: helles und dunkles Erscheinungsbild passend zum System, mit einem Glaseffekt, dessen Transparenz und Unschärfe du einstellen kannst, oder mit deckendem Hintergrund.
- **20 Sprachen**, standardmäßig passend zur Systemsprache.
- **Verlauf** der letzten Scans.
- **Aktualisiert sich selbst** über GitHub Releases: prüft kurz nach dem Start und danach alle paar Stunden, lädt Updates im Hintergrund herunter (oder wenn du auf „Laden“ klickst) und installiert sie beim Beenden oder wenn du auf „Neu starten zum Aktualisieren“ klickst.

## Screenshots

<p align="center">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="../screenshots/panel-dark.png">
<img src="../screenshots/panel-light.png" width="720" alt="Drei Codes in einem Bild gefunden, mit Sicherheitswarnungen zu einem unverschlüsselten HTTP-Link, neben dem Einstellungsfenster">
</picture>
</p>

<p align="center">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="../screenshots/devices-dark.png">
<img src="../screenshots/devices-light.png" width="360" alt="Die Geräteliste, geöffnet im Gerätefenster">
</picture>
</p>

## Voraussetzungen

- macOS 13 oder neuer, Apple silicon oder Intel.
- Berechtigung „Bildschirmaufnahme“. „Zugriff erlauben“ fügt SnapQR der Liste in den Systemeinstellungen hinzu, und eine kleine Anleitung daneben zeigt, wo du es einschaltest.
