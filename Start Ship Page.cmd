@echo off
title SC Ship Page (close this window to stop)
cd /d "%~dp0"
node server.mjs --open || pause
