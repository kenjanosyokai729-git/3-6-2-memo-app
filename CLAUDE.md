# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## プロジェクト概要

React 19 + Vite 8 で作るメモアプリ（JavaScript / JSX のみ、TypeScript は未使用）。Vite の `react` テンプレートから作成。メモの追加・一覧表示（作成日時付き）・編集・削除を実装済み。UI の文言は日本語（`<html lang="ja">`）。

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
- エントリの流れ: `index.html` → `src/main.jsx`（StrictMode でルートを描画）→ `src/App.jsx`。グローバルなリセットは `src/index.css`、画面のスタイルは `src/App.css`。
- アプリは現状 `src/App.jsx` 1 ファイルに集約されている。メモ（`{ id, text, createdAt }`）は `useState` で保持し、`useEffect` で変更のたびにローカルストレージ（キー `memos`）へ保存、初期表示時に `loadMemos` で読み込む（`createdAt` は ISO 文字列で保存し読み込み時に `Date` へ戻す）。編集は一覧内のインライン編集（`editingId` / `editText` で管理）。
