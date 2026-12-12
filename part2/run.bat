@echo off
cd /d %~dp0
if exist .venv\Scripts\activate (
    call .venv\Scripts\activate
)
set NLTK_DATA=%~dp0.cache\nltk_data
set HF_HOME=%~dp0.cache\huggingface
set HF_HUB_DISABLE_XET=1
if "%FAKE_MODELS%"=="" set FAKE_MODELS=0
start "" http://127.0.0.1:5000
python app.py
pause
