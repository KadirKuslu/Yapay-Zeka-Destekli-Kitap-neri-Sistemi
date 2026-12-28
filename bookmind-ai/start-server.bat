@echo off
setlocal
set "PORT=%~1"
if not defined PORT set "PORT=8080"
set "PROJECT_ROOT=%~dp0"
if "%PROJECT_ROOT:~-1%"=="\" set "PROJECT_ROOT=%PROJECT_ROOT:~0,-1%"
set "PHP_HOME="
for /d %%D in ("%LOCALAPPDATA%\Microsoft\WinGet\Packages\PHP.PHP.*_Microsoft.Winget.Source_*") do (
  if exist "%%~fD\php.exe" set "PHP_HOME=%%~fD"
)
if not defined PHP_HOME (
  for %%P in (php.exe) do set "PHP_PATH=%%~$PATH:P"
  if defined PHP_PATH for %%I in ("%PHP_PATH%") do set "PHP_HOME=%%~dpI"
)
if not defined PHP_HOME (
  echo PHP was not found. Install PHP 8.4 or newer and try again.
  pause
  exit /b 1
)
echo BookMind AI is starting at http://127.0.0.1:%PORT%/
"%PHP_HOME%\php.exe" -d "extension_dir=%PHP_HOME%\ext" -d extension=pdo_sqlite -d extension=sqlite3 -d extension=mbstring -S 127.0.0.1:%PORT% -t "%PROJECT_ROOT%" "%PROJECT_ROOT%\router.php"
