@echo off
chcp 65001 > nul
cd /d "%~dp0"
title PoE2 Toolkit - 起動中（終了するときはこの画面を閉じてください）

where node > nul 2>&1
if errorlevel 1 (
  echo [エラー] Node.js が見つかりません。0_GUIDE_FIRST.html を確認してください。
  pause
  exit /b 1
)

if not exist ".next\BUILD_ID" (
  echo [案内] 初回セットアップがまだ完了していません。
  echo 先に「1_SETUP.bat」を実行してください。
  pause
  exit /b 1
)

echo.
echo ============================================================
echo  PoE2 Toolkit を起動しています...
echo  数秒後に自動でブラウザが開きます（ http://localhost:3000 ）。
echo  ※ ツールを使っている間、この画面は閉じないでください。
echo  ※ 終了するときは右上の「×」で閉じてください。
echo ============================================================
echo.

start "" /b cmd /c "timeout /t 4 /nobreak > nul && start http://localhost:3000"
call npm run start
if errorlevel 1 (
  echo.
  echo [エラー] 起動に失敗しました。
  echo すでに別の PoE2 Toolkit が起動していないか確認してください。
  pause
)
