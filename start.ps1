# 一键启动 InterviewSkills 本地知识库服务 (FastAPI + React Web UI)
Set-Location $PSScriptRoot
Write-Host "正在启动 InterviewSkills 知识库: http://127.0.0.1:8765" -ForegroundColor Cyan
iskill serve --host 127.0.0.1 --port 8765
