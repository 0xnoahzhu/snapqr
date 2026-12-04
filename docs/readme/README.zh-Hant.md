<p align="center"><img src="../../build/icon.png" width="128" height="128" alt="SnapQR 圖示"></p>

<h1 align="center">SnapQR</h1>

<p align="center">從 macOS 選單列掃描螢幕上的 QR 碼。</p>

<p align="center">
<a href="../../README.md">English</a> ·
<a href="README.zh.md">简体中文</a> ·
<b>繁體中文</b> ·
<a href="README.ja.md">日本語</a> ·
<a href="README.ko.md">한국어</a> ·
<a href="README.es.md">Español</a> ·
<a href="README.fr.md">Français</a> ·
<a href="README.de.md">Deutsch</a> ·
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
<img src="../screenshots/overview-light.png" width="720" alt="在 SnapQR 圖片檢視器中開啟的海報，兩個碼都有編號，第一個碼旁邊是結果卡片，旁邊是 SnapQR 視窗">
</picture>
</p>

## 功能

- **框選辨識**（<kbd>⌥</kbd><kbd>⇧</kbd><kbd>S</kbd>）：自動標示螢幕上的條碼；可點選其中一個、一次掃描全部，或拖曳框選一個區域。
- **結果就在條碼旁邊**：掃描後畫面會保持凍結，條碼旁會出現一張卡片，可以複製或開啟。有多個條碼時，每個都會編號，按 <kbd>Tab</kbd> 可將卡片移到下一個；按 <kbd>Esc</kbd> 或點選其他地方即可關閉。
- **全螢幕辨識**（<kbd>⌥</kbd><kbd>⇧</kbd><kbd>A</kbd>）：一次掃描所有顯示器，並在原位置標示找到的每個條碼。
- **圖片**：貼上圖片（<kbd>⌘</kbd><kbd>V</kbd>）、開啟檔案（<kbd>⌘</kbd><kbd>O</kbd>），或將圖片拖放到 SnapQR 視窗或選單列圖示上。圖片會在檢視器中開啟，條碼會被框起來，旁邊同樣顯示卡片。
- **看懂內容**：連結、Wi-Fi、電子郵件、電話、簡訊、位置、聯絡人、雙重驗證（2FA）設定碼與純文字，各自提供合適的操作。遇到未加密的 HTTP、直接使用的 IP 位址、仿冒網域與短網址時，會提出安全警告。
- **用你習慣的方式開啟連結**：使用預設瀏覽器、任何已安裝的瀏覽器，或模擬裝置開啟。
- **裝置視窗**：49 款裝置（Chrome DevTools 的所有裝置，外加幾款，例如搭配微信內建瀏覽器的 iPhone），呈現真實的外框、安全區域與 User Agent。可旋轉、展開摺疊機、拍攝截圖，拖曳外框即可移動。
- **獨立視窗**：所有掃描過的條碼都在一般視窗中，可依文字與日期搜尋，視窗可放在任何位置，頂端有框選辨識、全螢幕辨識和開啟圖片按鈕。點選選單列圖示即可叫出視窗；在結果卡片上點選「在 SnapQR 中顯示」，會在這個視窗中開啟該條碼。
- **設定視窗**：在選單列圖示上按右鍵，可開啟關於、設定、檢查更新和結束。設定中有一般、外觀、快速鍵、已辨識的條碼和關於標籤頁。
- **Liquid Glass 外觀**：淺色與深色外觀跟隨系統，可選擇透明度與模糊程度皆可調整的玻璃效果，或不透明背景。
- **20 種語言**，預設跟隨系統語言。
- **歷史記錄**：保留最近的掃描結果。
- **自動更新**：透過 GitHub Releases 更新，啟動後不久及每隔幾小時檢查一次，在背景下載（或在你點選「下載」時下載），並在結束 App 或點選「重新啟動以更新」時安裝。

## 截圖

<p align="center">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="../screenshots/panel-dark.png">
<img src="../screenshots/panel-light.png" width="720" alt="SnapQR 視窗中一個 Wi-Fi 碼的頁面，旁邊是設定視窗">
</picture>
</p>

<p align="center">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="../screenshots/devices-dark.png">
<img src="../screenshots/devices-light.png" width="360" alt="裝置視窗中開啟的裝置列表">
</picture>
</p>

## 系統需求

- macOS 13 或以上版本，Apple silicon 或 Intel。
- 「螢幕錄製」權限。點按「授予權限」會將 SnapQR 加入系統設定中的列表，旁邊的小引導視窗會告訴你在哪裡開啟它。
