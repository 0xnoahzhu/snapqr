<p align="center"><img src="build/icon.png" width="128" height="128" alt="SnapQR icon"></p>

<h1 align="center">SnapQR</h1>

<p align="center">Scan QR codes on your screen from the macOS menu bar.</p>

<p align="center">
<b>English</b> ·
<a href="docs/readme/README.zh.md">简体中文</a> ·
<a href="docs/readme/README.zh-Hant.md">繁體中文</a> ·
<a href="docs/readme/README.ja.md">日本語</a> ·
<a href="docs/readme/README.ko.md">한국어</a> ·
<a href="docs/readme/README.es.md">Español</a> ·
<a href="docs/readme/README.fr.md">Français</a> ·
<a href="docs/readme/README.de.md">Deutsch</a> ·
<a href="docs/readme/README.it.md">Italiano</a> ·
<a href="docs/readme/README.pt-BR.md">Português (Brasil)</a> ·
<a href="docs/readme/README.ru.md">Русский</a> ·
<a href="docs/readme/README.tr.md">Türkçe</a> ·
<a href="docs/readme/README.pl.md">Polski</a> ·
<a href="docs/readme/README.nl.md">Nederlands</a> ·
<a href="docs/readme/README.id.md">Bahasa Indonesia</a> ·
<a href="docs/readme/README.vi.md">Tiếng Việt</a> ·
<a href="docs/readme/README.th.md">ไทย</a> ·
<a href="docs/readme/README.ar.md">العربية</a> ·
<a href="docs/readme/README.hi.md">हिन्दी</a> ·
<a href="docs/readme/README.uk.md">Українська</a>
</p>

<p align="center">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/overview-dark.png">
<img src="docs/screenshots/overview-light.png" width="720" alt="A poster open in SnapQR's image viewer, its two codes numbered and a result card beside the first, next to the SnapQR window">
</picture>
</p>

## Features

- **Snap Area** (<kbd>⌥</kbd><kbd>⇧</kbd><kbd>S</kbd>): codes on screen are highlighted automatically; click one, scan them all, or drag to select an area.
- **Results right next to the code**: after a scan the screen stays frozen and a card appears beside the code, to copy it or open it. With several codes, each is numbered and <kbd>Tab</kbd> moves the card to the next one; <kbd>Esc</kbd> or a click elsewhere closes it.
- **Full Screen** (<kbd>⌥</kbd><kbd>⇧</kbd><kbd>A</kbd>): scans every display at once and highlights every code it finds where it is.
- **Images**: paste an image (<kbd>⌘</kbd><kbd>V</kbd>), open a file (<kbd>⌘</kbd><kbd>O</kbd>), or drop one on the SnapQR window or the menu bar icon. The image opens in a viewer with its codes outlined and the same card beside them.
- **Understands what it reads**: links, Wi-Fi, email, phone, SMS, locations, contacts, 2FA setup codes and plain text, each with the right actions. Links get safety warnings for plain HTTP, raw IP addresses, look-alike domains and link shorteners.
- **Open links your way**: in the default browser, any installed browser, or an emulated device.
- **Device window**: 49 devices (all of Chrome DevTools' devices plus a few extras, such as an iPhone with WeChat's in-app browser) drawn with real frames, safe areas and user agents. Rotate, unfold foldables, take screenshots, and drag the frame to move it.
- **A window of its own**: every scanned code, searchable by text and date, in an ordinary window you can place anywhere, with Snap Area, Full Screen and Open Image buttons at the top. Click the menu bar icon to bring it up; "Show in SnapQR" on a result card opens that code there.
- **Settings window**: right-click the menu bar icon for About, Settings, Check for Updates and Quit. Settings has General, Appearance, Shortcuts, Scanned codes and About tabs.
- **Liquid Glass look**: light and dark appearance following the system, with a glass effect whose transparency and blur you can adjust, or a solid background.
- **20 languages**, following the system language by default.
- **History** of recent scans.
- **Updates itself** from GitHub Releases: checks shortly after launch and every few hours, downloads in the background (or when you click Download), and installs when you quit or click Restart to Update.

## Screenshots

<p align="center">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/panel-dark.png">
<img src="docs/screenshots/panel-light.png" width="720" alt="A Wi-Fi code's page in the SnapQR window, next to the Settings window">
</picture>
</p>

<p align="center">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/devices-dark.png">
<img src="docs/screenshots/devices-light.png" width="360" alt="The device list open in the device window">
</picture>
</p>

## Requirements

- macOS 13 or later, Apple silicon or Intel.
- Screen Recording permission. Grant Access adds SnapQR to the list in System Settings, and a small guide next to it shows where to switch it on.
