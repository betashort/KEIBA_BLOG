# サーバ不要のウィンドウアプリ (exe) を作る。
# 出力: tools/thumbnail_generator/dist/KeibaThumbnail.exe
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

python -m pip install -r requirements.txt pyinstaller

$font = "C:\Windows\Fonts\NotoSansJP-VF.ttf"
if (Test-Path $font) {
    New-Item -ItemType Directory -Force -Path "assets\fonts" | Out-Null
    Copy-Item $font "assets\fonts\NotoSansJP-VF.ttf" -Force
}

python -m PyInstaller `
    --noconfirm `
    --clean `
    --onefile `
    --windowed `
    --name KeibaThumbnail `
    --add-data "assets;assets" `
    app.py

Write-Host ""
Write-Host "完成: $PSScriptRoot\dist\KeibaThumbnail.exe"
