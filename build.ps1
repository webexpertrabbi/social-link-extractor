$ErrorActionPreference = 'Stop'
$projectRoot = $PSScriptRoot
$outputDirectory = Join-Path $projectRoot 'dist'
New-Item -ItemType Directory -Force -Path $outputDirectory | Out-Null
$runtimeFiles = @('manifest.json', 'background.js', 'extractors.js', 'content.js', 'icons', 'README.md')
$sourcePaths = $runtimeFiles | ForEach-Object { Join-Path $projectRoot $_ }
$archivePath = Join-Path $outputDirectory 'ds-social-link-extractor-1.0.0.zip'
Compress-Archive -LiteralPath $sourcePaths -DestinationPath $archivePath -Force
Write-Output $archivePath
