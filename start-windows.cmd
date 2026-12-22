@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 24 LTS from https://nodejs.org/ first. & pause & exit /b 1)
node -e "if(Number(process.versions.node.split('.')[0])<24)process.exit(1)" || (echo Node.js 24 or newer is required. & pause & exit /b 1)
call npm install || goto fail
call npm test || goto fail
call npm run build || goto fail
echo Open http://localhost:4173 in your browser.
call npm run preview -- --port 4173 --strictPort
pause
exit /b
:fail
echo Failed. See the error above and QA.md.
pause
exit /b 1
