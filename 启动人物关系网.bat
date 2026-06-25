@echo off
title BookMap
:: Forward to the real launcher (%~dp0 is auto-resolved by filesystem)
call "%~dp0launcher.bat"
