# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## プロジェクト概要

React 19 + Vite 8 で作るメモアプリ（JavaScript / JSX のみ、TypeScript は未使用）。Vite の `react` テンプレートから作成し、デモ用の内容を削除した最小構成の状態。現時点で `src/App.jsx` は見出しを表示するだけ。UI の文言は日本語（`<html lang="ja">`）。

## コマンド

```powershell
npm install        # 依存関係のインストール
npm run dev        # 開発サーバー起動 (http://localhost:5173)
npm run build      # 本番ビルド（dist/ に出力）
npm run preview    # ビルド結果のプレビュー
npm run lint       # oxlint による静的解析
```

テストフレームワークはまだ導入されていない。

## 補足

- リンターは ESLint ではなく **oxlint**（設定: `.oxlintrc.json`、プラグイン `react` と `oxc`）。有効なルールは `react/rules-of-hooks`（error）と `react/only-export-components`（warn）。
- エントリの流れ: `index.html` → `src/main.jsx`（StrictMode でルートを描画）→ `src/App.jsx`。グローバルスタイルは `src/index.css` のみで、コンポーネント別の CSS ファイルはまだない。
