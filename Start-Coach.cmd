@echo off
cd /d "%~dp0"
title Orbit Duel - Testnet - Seller
node start-coach.js
if errorlevel 1 pause
