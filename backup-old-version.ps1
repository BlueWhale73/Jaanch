# Saves a copy of the OLD Jaanch (v1) from the live site into a folder "old-v1".
# Run this BEFORE you connect GitHub to Vercel. Right-click → "Run with PowerShell".
$base = "https://jaanch-eight.vercel.app"
$files = @("index.html", "styles.css", "app.js", "rules.js", "vision.js", "manifest.webmanifest", "data/register.json", "assets/mark.svg")
$out = Join-Path $PSScriptRoot "old-v1"
foreach ($f in $files) {
  $dest = Join-Path $out $f
  New-Item -ItemType Directory -Force -Path (Split-Path $dest) | Out-Null
  try { Invoke-WebRequest -Uri "$base/$f" -OutFile $dest -UseBasicParsing; Write-Host "saved $f" }
  catch { Write-Host "could not get $f" }
}
Write-Host "Done. Old version saved in $out"
Read-Host "Press Enter to close"
