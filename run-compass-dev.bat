@echo off
title MongoDB Compass Dev Mode
cd /d "%~dp0packages\compass"
set "HADRON_DISTRIBUTION=compass"
echo ========================================================
echo Starting MongoDB Compass in Electron Dev Mode...
echo Webpack will compile assets and launch the Electron app.
echo ========================================================
node "%~dp0node_modules\@mongodb-js\webpack-config-compass\bin\webpack.js" serve --mode development
pause
