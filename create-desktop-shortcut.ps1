# Book Character Map - Desktop Shortcut Creator
# Run this script ONCE to create a desktop shortcut.
# Right-click this .ps1 file -> "Run with PowerShell"

$desktop = [Environment]::GetFolderPath("Desktop")
$projectDir = "E:\书\书\book-character-map"
$shortcutPath = "$desktop\人物关系网.lnk"

$wshell = New-Object -ComObject WScript.Shell
$shortcut = $wshell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = "$projectDir\launcher.bat"
$shortcut.WorkingDirectory = "$projectDir"
$shortcut.Description = "Book Character Map - 人物关系网"
$shortcut.IconLocation = "%SystemRoot%\System32\SHELL32.dll, 167"
$shortcut.WindowStyle = 1
$shortcut.Save()

Write-Host "OK! Desktop shortcut created:" -ForegroundColor Green
Write-Host "  $shortcutPath" -ForegroundColor Cyan
Write-Host ""
Write-Host "Double-click '人物关系网' on your desktop to start the app." -ForegroundColor Yellow
Write-Host ""

pause
