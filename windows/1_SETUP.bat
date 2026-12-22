@echo off
chcp 65001 > nul
cd /d "%~dp0"
title PoE2 Toolkit - 初回セットアップ

where node > nul 2>&1
if errorlevel 1 (
  echo.
  echo [エラー] Node.js がインストールされていません。
  echo 「0_GUIDE_FIRST.html」を開いて、
  echo Node.js 22 LTS をインストールしてからもう一度実行してください。
  echo.
  pause
  exit /b 1
)

node scripts\win-setup.mjs
if errorlevel 1 (
  echo.
  echo [エラー] セットアップ中に問題が発生しました。
  echo 上に表示されたエラー内容をスクリーンショット等で管理者へ共有してください。
  echo.
  pause
  exit /b 1
)

echo.
echo 何かキーを押すとウィンドウを閉じます。
pause > nul
