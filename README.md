# 星灯の魔導学院

一人称視点で所属派閥（暁星会・翠葉寮・蒼月塔）を選び、日本語の音声詠唱で魔法を唱えながら、学園順位1位「星冠の首席」を目指す 3D 魔法学校＆不思議なダンジョン RPG です。

## 主な特徴

- **声で唱える魔法詠唱**: Web Speech API（`ja-JP`）によるひらがな判定・分割詠唱に対応（テキスト入力・スキップボタンなし）
- **派閥と物語の導き**: 開始時に三派閥から一つを選択（決定後は変更不可）。3D空間の黄金マーカー・ミニマップ・地図強調・左上ナビで次の目的地を案内
- **7つの区画と自動生成迷宮**: 中庭・大講堂・訓練場・大書庫・温室に加え、入るたびに構造が変わる「不思議な地下迷宮（B1F〜B4F）」と最下層「深層の星廟（B5F）」を収録
- **完全フロントエンド動作**: バックエンドや API キーは不要で、セーブデータはブラウザの `localStorage` に保存

## 動作環境

- 音声詠唱には **HTTPS 環境** または `localhost` が必要です（GitHub Pages は標準で HTTPS のためそのまま動作します）
- 推奨ブラウザ: Google Chrome / Microsoft Edge 最新版（Web Speech API 対応）

## ローカルでの起動方法

```bash
npm install
npm run dev
```

ビルド・型チェック・単体テスト:

```bash
npm run lint
npm test
npm run build
npm run preview
```

## GitHub Pages での公開方法（どの設定でも動作します）

このリポジトリはビルド済みファイル（`docs/`）と相対パス（`base: './'`）、自動公開ワークフロー（`.github/workflows/deploy.yml`）をすべて同梱しています。

### 方法A：ブランチからそのまま公開（いちばん簡単）
1. リポジトリの **Settings → Pages** を開く
2. **Source** で **Deploy from a branch** → ブランチ `main`、フォルダ **`/docs`**（または **`/ (root)`** でも自動で `/docs/` へ転送されます）を選んで保存

### 方法B：GitHub Actions で自動ビルド公開
1. リポジトリの **Settings → Pages** を開く
2. **Source** を **GitHub Actions** に変更（プッシュごとに `npm run lint` / `npm test` / `npm run build` が自動実行されます）

コードを修正して `docs/` を更新したい場合は以下を実行してください。

```bash
npm run build:pages
```
