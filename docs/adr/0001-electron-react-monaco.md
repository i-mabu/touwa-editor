# ADR-0001: デスクトップ基盤に Electron + React + Monaco を使う

- 状態: 採用
- 日付: 2026-11-29

## 背景

デスクトップ向けコードエディタには、成熟した編集コンポーネント、クロスプラットフォームのウィンドウ基盤、ローカルのファイル・プロセスへのアクセスが必要だった。

## 決定

- アプリ基盤は Electron（Main / Preload / Renderer の分離とサンドボックス化を前提）
- UI は React、編集コンポーネントは Monaco Editor
- Monaco は CDN ではなく同梱してセルフホストし、パッケージ版でもオフラインで動くようにする
- ビルドは electron-vite、パッケージングは electron-builder（Windows NSIS）

## 結果

- Monaco の言語機能（検索、マルチカーソル等）をそのまま活用できる
- Renderer を完全にサンドボックス化でき、Node.js へのアクセスを Preload の型付き API に限定できる
- バンドルサイズは大きくなるが、デスクトップ配布では許容範囲
