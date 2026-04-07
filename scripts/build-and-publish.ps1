<#
.SYNOPSIS
    Builds and publishes the Sidian Activity Agent for deployment.

.DESCRIPTION
    This script builds the agent in Release mode and publishes a self-contained,
    single-file executable for Windows x64.

.PARAMETER Configuration
    Build configuration (Debug or Release). Defaults to Release.

.PARAMETER OutputPath
    Output path for the published executable. Defaults to ..\publish

.EXAMPLE
    .\build-and-publish.ps1

.EXAMPLE
    .\build-and-publish.ps1 -Configuration Debug -OutputPath "C:\Temp\Build"
#>

param(
    [Parameter(Mandatory=$false)]
    [ValidateSet("Debug", "Release")]
    [string]$Configuration = "Release",
    
    [Parameter(Mandatory=$false)]
    [string]$OutputPath = "..\publish"
)

$ErrorActionPreference = "Stop"

Write-Host ""
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host "  Sidian Activity Agent Builder     " -ForegroundColor Cyan
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host ""

# Navigate to src directory
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$srcDir = Join-Path $scriptDir "..\src"

if (-not (Test-Path $srcDir)) {
    Write-Error "Source directory not found: $srcDir"
    exit 1
}

Set-Location $srcDir
Write-Host "Working directory: $(Get-Location)" -ForegroundColor Gray
Write-Host ""

# Verify .NET SDK
Write-Host "[1/4] Verifying .NET SDK..." -ForegroundColor Cyan
try {
    $dotnetVersion = dotnet --version
    Write-Host "      .NET SDK version: $dotnetVersion" -ForegroundColor Gray
    
    # Check if it's .NET 8
    if (-not $dotnetVersion.StartsWith("8.")) {
        Write-Warning ".NET 8 SDK not found. Current version: $dotnetVersion"
        Write-Host "      Download from: https://dotnet.microsoft.com/download/dotnet/8.0" -ForegroundColor Yellow
        $continue = Read-Host "Continue anyway? (y/n)"
        if ($continue -ne 'y') {
            exit 1
        }
    }
}
catch {
    Write-Error ".NET SDK not found. Please install .NET 8 SDK from https://dotnet.microsoft.com/download/dotnet/8.0"
    exit 1
}
Write-Host ""

# Restore dependencies
Write-Host "[2/4] Restoring NuGet packages..." -ForegroundColor Cyan
dotnet restore
if ($LASTEXITCODE -ne 0) {
    Write-Error "Failed to restore packages"
    exit 1
}
Write-Host "      Packages restored ✓" -ForegroundColor Gray
Write-Host ""

# Build
Write-Host "[3/4] Building project ($Configuration)..." -ForegroundColor Cyan
dotnet build -c $Configuration --no-restore
if ($LASTEXITCODE -ne 0) {
    Write-Error "Build failed"
    exit 1
}
Write-Host "      Build succeeded ✓" -ForegroundColor Gray
Write-Host ""

# Publish
Write-Host "[4/4] Publishing self-contained executable..." -ForegroundColor Cyan
$publishArgs = @(
    "publish",
    "-c", $Configuration,
    "-r", "win-x64",
    "--self-contained", "true",
    "/p:PublishSingleFile=true",
    "/p:PublishTrimmed=false",
    "-o", $OutputPath
)

dotnet @publishArgs

if ($LASTEXITCODE -ne 0) {
    Write-Error "Publish failed"
    exit 1
}

$outputFullPath = Resolve-Path $OutputPath
$exePath = Join-Path $outputFullPath "SidianAgent.exe"

if (-not (Test-Path $exePath)) {
    Write-Error "Published executable not found at: $exePath"
    exit 1
}

$exeSize = (Get-Item $exePath).Length
$exeSizeMB = [math]::Round($exeSize / 1MB, 2)

Write-Host "      Publish succeeded ✓" -ForegroundColor Gray
Write-Host ""

Write-Host "=====================================" -ForegroundColor Green
Write-Host "  Build Complete!                   " -ForegroundColor Green
Write-Host "=====================================" -ForegroundColor Green
Write-Host ""
Write-Host "Output Details:" -ForegroundColor Cyan
Write-Host "  Location:      $outputFullPath" -ForegroundColor Gray
Write-Host "  Executable:    SidianAgent.exe" -ForegroundColor Gray
Write-Host "  Size:          $exeSizeMB MB" -ForegroundColor Gray
Write-Host "  Configuration: $Configuration" -ForegroundColor Gray
Write-Host "  Runtime:       win-x64 (self-contained)" -ForegroundColor Gray
Write-Host ""
Write-Host "Next Steps:" -ForegroundColor Cyan
Write-Host "  1. Test the executable:" -ForegroundColor Gray
Write-Host "     cd '$outputFullPath'" -ForegroundColor DarkGray
Write-Host "     .\SidianAgent.exe" -ForegroundColor DarkGray
Write-Host ""
Write-Host "  2. Install as service:" -ForegroundColor Gray
Write-Host "     cd '$outputFullPath'" -ForegroundColor DarkGray
Write-Host "     ..\scripts\install-service.ps1" -ForegroundColor DarkGray
Write-Host ""



