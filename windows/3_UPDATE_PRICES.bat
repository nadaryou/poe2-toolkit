@echo off
chcp 65001 > nul
cd /d "%~dp0"
title PoE2 Toolkit - 相場を手動更新

if not exist "node_modules" (
  echo 先に「1_SETUP.bat」を実行してください。
  pause
  exit /b 1
)

echo 最新の相場データを取得しています（20〜30秒ほどかかります）...
echo.
call npm run fetch:prices
if errorlevel 1 (
  echo.
  echo [エラー] 相場の取得に失敗しました。ネット接続を確認して再度お試しください。
  pause
  exit /b 1
)

call npm run backfill:ja
echo.
echo ============================================================
echo  相場の更新が完了しました！
echo  ブラウザで F5 キー（再読み込み）を押すと最新価格が表示されます。
echo ============================================================
echo.
pause
