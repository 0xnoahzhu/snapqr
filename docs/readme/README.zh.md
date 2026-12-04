<p align="center"><img src="../../build/icon.png" width="128" height="128" alt="SnapQR 图标"></p>

<h1 align="center">SnapQR</h1>

<p align="center">在 macOS 菜单栏中扫描屏幕上的二维码。</p>

<p align="center">
<a href="../../README.md">English</a> ·
<b>简体中文</b> ·
<a href="README.zh-Hant.md">繁體中文</a> ·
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
<img src="../screenshots/overview-light.png" width="720" alt="在 SnapQR 图片查看器中打开的海报，两个码都有编号，第一个码旁边是结果卡片，旁边是 SnapQR 窗口">
</picture>
</p>

## 功能

- **框选识别**（<kbd>⌥</kbd><kbd>⇧</kbd><kbd>S</kbd>）：自动高亮屏幕上的二维码；点击其中一个、一次扫描全部，或拖动框选一个区域。
- **结果就在码旁边**：扫描后屏幕保持定格，码旁边会出现一张卡片，可以复制或打开。有多个码时，每个码都有编号，按 <kbd>Tab</kbd> 可把卡片移到下一个；按 <kbd>Esc</kbd> 或点击别处即可关闭。
- **全屏识别**（<kbd>⌥</kbd><kbd>⇧</kbd><kbd>A</kbd>）：一次扫描所有显示器，并在原位置高亮找到的每一个码。
- **图片**：粘贴图片（<kbd>⌘</kbd><kbd>V</kbd>）、打开文件（<kbd>⌘</kbd><kbd>O</kbd>），或将图片拖到 SnapQR 窗口或菜单栏图标上。图片会在查看器中打开，其中的码会被框出，旁边同样显示卡片。
- **读懂内容**：链接、Wi-Fi、电子邮件、电话、短信、位置、联系人、双重验证（2FA）设置码和纯文本，每种都配有相应的操作。遇到明文 HTTP、裸 IP 地址、仿冒域名和短链接时，会给出安全提醒。
- **按你的方式打开链接**：用默认浏览器、任意已安装的浏览器，或模拟设备打开。
- **设备窗口**：49 款设备（包含 Chrome DevTools 的全部设备，另加几款，例如带微信内置浏览器的 iPhone），带有真实的边框、安全区域和 User Agent。可以旋转、展开折叠屏、截图，拖动边框即可移动。
- **独立窗口**：所有扫描过的码都在一个普通窗口里，可按文字和日期搜索，窗口可放在任意位置，顶部有框选识别、全屏识别和打开图片按钮。点击菜单栏图标即可调出它；在结果卡片上点击“在 SnapQR 中显示”，会在这个窗口中打开该码。
- **设置窗口**：右键点按菜单栏图标，可以打开关于、设置、检查更新和退出。设置中有通用、外观、快捷键、已识别的二维码和关于标签页。
- **Liquid Glass 外观**：浅色和深色外观跟随系统，可选透明度和模糊程度均可调节的玻璃效果，或不透明背景。
- **20 种语言**，默认跟随系统语言。
- **历史记录**：保存最近的扫描结果。
- **自动更新**：通过 GitHub Releases 更新，启动后不久及每隔几小时检查一次，在后台下载（或在你点击“下载”时下载），并在退出时或点击“重启以更新”时安装。

## 截图

<p align="center">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="../screenshots/panel-dark.png">
<img src="../screenshots/panel-light.png" width="720" alt="SnapQR 窗口中一个 Wi-Fi 码的页面，旁边是设置窗口">
</picture>
</p>

<p align="center">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="../screenshots/devices-dark.png">
<img src="../screenshots/devices-light.png" width="360" alt="设备窗口中打开的设备列表">
</picture>
</p>

## 系统要求

- macOS 13 或更高版本，Apple silicon 或 Intel。
- “屏幕录制”权限。点按“授予权限”会把 SnapQR 加入系统设置中的列表，旁边的小引导窗口会告诉你在哪里打开它。
