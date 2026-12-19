@echo off
rem ------------------------------------------------------------
rem Touwa Editor one-command build (Windows).
rem Installs dependencies, then runs the type check, the test suite,
rem the full verification set and the production build, in the same
rem order as CI (.github/workflows/ci.yml). Stops at the first
rem failing step and names it.
rem ------------------------------------------------------------
setlocal
chcp 65001 >nul
cd /d "%~dp0"

where npm >nul 2>nul
if errorlevel 1 (
  echo ERROR: npm not found. Install Node.js 22.18 or later. 1>&2
  exit /b 1
)

echo.
echo ===== 1/5 Install dependencies =====
if exist package-lock.json (
  call npm ci --no-audit --no-fund
) else (
  call npm install --no-audit --no-fund
)
if errorlevel 1 goto fail_install

echo.
echo ===== 2/5 Type check (npm run typecheck) =====
call npm run typecheck
if errorlevel 1 goto fail_typecheck

echo.
echo ===== 3/5 Tests (npm test) =====
call npm test
if errorlevel 1 goto fail_test

echo.
echo ===== 4/5 Verification (npm run verify:all) =====
call npm run verify:all
if errorlevel 1 goto fail_verify

echo.
echo ===== 5/5 Build (npm run build) =====
call npm run build
if errorlevel 1 goto fail_build

echo.
echo BUILD OK: touwa-editor build and tests succeeded (output: out\)
exit /b 0

:fail_install
echo ERROR: step failed: install dependencies 1>&2
exit /b 1

:fail_typecheck
echo ERROR: step failed: type check (npm run typecheck) 1>&2
exit /b 1

:fail_test
echo ERROR: step failed: tests (npm test) 1>&2
exit /b 1

:fail_verify
echo ERROR: step failed: verification (npm run verify:all) 1>&2
exit /b 1

:fail_build
echo ERROR: step failed: build (npm run build) 1>&2
exit /b 1
