@echo off
chcp 65001 > nul
cd /d "%~dp0"
title PoE2 Toolkit - Discord自動通知（常駐中・最小化しておいてください）

if not exist "node_modules" (
  echo 先に「1_SETUP.bat」を実行してください。
  pause
  exit /b 1
)

echo.
echo ============================================================
echo  Discord 自動通知を起動します（代表者PC用）
echo  ・1時間おきに相場を取得し、急変やウォッチリスト到達を通知
echo  ・毎日 08:00 / 20:00 (JST) に総合ダイジェストを通知
echo  ※ この画面は閉じずに「最小化（—）」しておいてください。
echo ============================================================
echo.

call npm run notify:daemon
if errorlevel 1 (
  echo.
  echo [エラー] 自動通知が停止しました。
  echo Webhook URL が未設定の場合は「4_DISCORD_SETUP.bat」を先に実行してください。
  pause
)
