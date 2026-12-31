@echo off
title Ship page (close this window to stop)
cd /d "%~dp0"
start "" http://127.0.0.1:4189/
node server.mjs
pause
