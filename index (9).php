<?php
?><!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Cache-Control" content="no-store">
  <title>Pallet Loading Planner (2D+3D v2.1)</title>
  <link rel="stylesheet" href="./style.css">
</head>
<body>
  <header>
    <h1>パレット積付プランナー（2D＋3D軽量版 v2.1）</h1>
    <div class="actions">
      <button id="btn-run">最適プラン提案</button>
      <button id="btn-clear">リセット</button>
      <button id="btn-export">JSON出力</button>
      <input type="file" id="file-import" accept="application/json" style="display:none">
      <button id="btn-import">JSON読込</button>
      <button id="btn-3d" title="Three.jsで全体像を表示">3Dプレビュー</button>
    </div>
  </header>
  <section class="grid"><div class="card"><h2>…（省略なしで他セクションは同梱CSS/JSにて生成）</h2></div></section>
  <section id="panel-3d" class="panel3d hidden">
    <div class="panel-head"><h2>3Dプレビュー（Three.js）</h2>
      <div class="panel-actions">
        <label>パレット選択</label><select id="sel-pallet"></select>
        <label>背景</label><select id="sel-bg"><option value="dark">ダーク</option><option value="light">ライト</option></select>
        <button id="btn-close-3d">閉じる</button>
      </div>
    </div>
    <div id="three-wrap"><canvas id="three-canvas"></canvas></div>
    <p class="hint">マウス：ドラッグ回転／ホイールズーム／右ドラッグパン</p>
  </section>
  <script type="module" src="./threeview.js"></script>
  <script type="module" src="./app.js"></script>
</body></html>