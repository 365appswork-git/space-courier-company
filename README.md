# 宇宙運送会社、はじめました

React + TypeScript + Vite を使ったモバイルファーストのゲーム開発リポジトリです。Capacitor 8 による Android アプリ化を進めています。

## 開発環境

- Node.js 22+
- npm
- Android Studio 2025.2.1 以降
- Android SDK Platform 36

## Web 開発

```bash
npm install
npm run dev
npm run build
npm run preview
```

## Android 開発

Android ネイティブプロジェクトは `.github/workflows/android-scaffold.yml` により生成し、`android/` にコミットします。

```bash
npm install
npm run android:sync
npm run android:open
```

- アプリ名：宇宙運送会社、はじめました
- Android application ID：`jp.orcus.spacecourier`
- Capacitor：8.x
- Android target SDK：36

## セーブデータ

ゲームのセーブは端末内の `localStorage` に保存します。Android WebViewでもアプリデータとして保持されますが、アンインストールやアプリデータ削除では失われます。Android実機で終了・再起動・更新後の保持を検証します。

## 設計資料

ゲーム仕様と確定事項は OneDrive の設計資料を正とし、実装前に仕様の矛盾が見つかった場合はユーザーに確認します。
