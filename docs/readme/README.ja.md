<p align="center"><img src="../../build/icon.png" width="128" height="128" alt="SnapQR のアイコン"></p>

<h1 align="center">SnapQR</h1>

<p align="center">macOS のメニューバーから、画面上の QR コードをスキャン。</p>

<p align="center">
<a href="../../README.md">English</a> ·
<a href="README.zh.md">简体中文</a> ·
<a href="README.zh-Hant.md">繁體中文</a> ·
<b>日本語</b> ·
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
<img src="../screenshots/overview-light.png" width="720" alt="SnapQR の画像ビューアで開いたポスター。2 つのコードに番号が付き、1 つ目の横に結果カードが表示されている。隣は SnapQR ウインドウ">
</picture>
</p>

## 機能

- **範囲を選択**（<kbd>⌥</kbd><kbd>⇧</kbd><kbd>S</kbd>）：画面上のコードを自動でハイライト。1 つをクリック、まとめてスキャン、またはドラッグで範囲を選択できます。
- **コードのすぐ横に結果を表示**：スキャン後は画面が静止したままになり、コードの横にカードが現れて、コピーしたり開いたりできます。コードが複数あるときはそれぞれに番号が付き、<kbd>Tab</kbd> でカードが次のコードに移ります。<kbd>Esc</kbd> を押すか、ほかの場所をクリックすると閉じます。
- **画面全体**（<kbd>⌥</kbd><kbd>⇧</kbd><kbd>A</kbd>）：すべてのディスプレイを一度にスキャンし、見つかったコードをその場所でハイライトします。
- **画像**：画像をペースト（<kbd>⌘</kbd><kbd>V</kbd>）、ファイルを開く（<kbd>⌘</kbd><kbd>O</kbd>）、または SnapQR ウインドウやメニューバーアイコンにドロップ。画像はビューアで開き、コードが枠で囲まれ、その横に同じカードが表示されます。
- **内容を理解**：リンク、Wi-Fi、メール、電話、SMS、位置情報、連絡先、2FA 設定コード、テキストを判別し、それぞれに合ったアクションを表示。リンクについては、暗号化されていない HTTP、IP アドレスの直接指定、紛らわしいドメイン、短縮 URL に対して安全上の警告を出します。
- **リンクを好きな方法で開く**：デフォルトのブラウザ、インストール済みの任意のブラウザ、またはエミュレートしたデバイスで開けます。
- **デバイスウインドウ**：49 種類のデバイス（Chrome DevTools の全デバイスに加えて、WeChat のアプリ内ブラウザを表示する iPhone などいくつか）を、実機どおりのフレーム、セーフエリア、ユーザーエージェントで再現。回転、折りたたみ端末の展開、スクリーンショットの撮影ができ、フレームをドラッグして移動できます。
- **専用のウインドウ**：スキャンしたすべてのコードを、好きな場所に置ける通常のウインドウに表示し、テキストと日付で検索できます。上部には「範囲を選択」「画面全体」「画像を開く」ボタンがあります。メニューバーアイコンをクリックすると表示され、結果カードの「SnapQR で表示」を押すと、そのコードをこのウインドウで開きます。
- **設定ウインドウ**：メニューバーアイコンを右クリックすると、SnapQR について、設定、アップデートを確認、終了が表示されます。設定には「一般」「外観モード」「ショートカット」「読み取ったコード」「情報」のタブがあります。
- **Liquid Glass の外観**：ライト／ダークはシステムに連動。透明度とぼかしを調整できるガラス効果のほか、不透明な背景も選べます。
- **20 言語**に対応し、デフォルトではシステムの言語に従います。
- **履歴**：最近のスキャンを確認できます。
- **自動アップデート**：GitHub Releases から更新します。起動直後と数時間ごとに確認し、バックグラウンドで（または「ダウンロード」をクリックしたときに）ダウンロードして、終了時または「再起動してアップデート」をクリックしたときにインストールします。

## スクリーンショット

<p align="center">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="../screenshots/panel-dark.png">
<img src="../screenshots/panel-light.png" width="720" alt="SnapQR ウインドウに表示した Wi-Fi コードのページと、設定ウインドウ">
</picture>
</p>

<p align="center">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="../screenshots/devices-dark.png">
<img src="../screenshots/devices-light.png" width="360" alt="デバイスウインドウで開いたデバイス一覧">
</picture>
</p>

## 動作環境

- macOS 13 以降、Apple silicon または Intel。
- 「画面収録」の許可。「アクセスを許可」を押すと SnapQR がシステム設定のリストに追加され、横に表示される小さなガイドがどこでオンにするかを示します。
