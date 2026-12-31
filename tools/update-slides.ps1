# Sync the slideshow with the Slides folder (img/slides).
# Photos live in img/slides only (single source, no duplicates in docs).
# Every image file in img/slides is brought to the canonical form: lowercase name with .jpg
# extension, max side 1280 px, JPEG q80. Files are converted or renamed in place.
# The slides block between <!-- slides:start --> and <!-- slides:end --> in index.html is rebuilt
# with the photos embedded as data URLs, so index.html stays a single self-contained file.
# Usage:
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools\update-slides.ps1
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools\update-slides.ps1 -Watch
# -Watch keeps running and re-syncs after every change in img/slides (debounced). Stop with Ctrl+C.
# Keep this file ASCII-only: PowerShell 5.1 reads UTF-8 without BOM as ANSI.
param(
    [string]$SlidesDir = 'img\slides',
    [int]$MaxSide = 1280,
    [int]$Quality = 80,
    [switch]$Watch
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root

$slidesPath = Join-Path $root $SlidesDir
$indexPath = Join-Path $root 'index.html'

if (-not (Test-Path -LiteralPath $indexPath)) { throw 'index.html not found' }
New-Item -ItemType Directory -Force -Path $slidesPath | Out-Null

$imageExtensions = @('.jpg', '.jpeg', '.png', '.webp', '.bmp')

$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$encParams = New-Object System.Drawing.Imaging.EncoderParameters(1)
$encParams.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]$Quality)

function Convert-PhotoToJpeg {
    param([string]$SourcePath, [string]$TargetPath)
    $img = [System.Drawing.Image]::FromFile($SourcePath)
    try {
        $orientation = 1
        if ($img.PropertyIdList -contains 0x0112) {
            $orientation = [BitConverter]::ToUInt16($img.GetPropertyItem(0x0112).Value, 0)
        }
        $swap = ($orientation -eq 6 -or $orientation -eq 8)
        $srcW = $img.Width
        $srcH = $img.Height
        $outW = if ($swap) { $srcH } else { $srcW }
        $outH = if ($swap) { $srcW } else { $srcH }
        $scale = [Math]::Min(1.0, $MaxSide / [Math]::Max($outW, $outH))
        $newW = [Math]::Max(1, [int][Math]::Round($outW * $scale))
        $newH = [Math]::Max(1, [int][Math]::Round($outH * $scale))
        $drawW = [Math]::Max(1, [int][Math]::Round($srcW * $scale))
        $drawH = [Math]::Max(1, [int][Math]::Round($srcH * $scale))

        $bmp = New-Object System.Drawing.Bitmap($newW, $newH)
        $g = [System.Drawing.Graphics]::FromImage($bmp)
        $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
        $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $g.Clear([System.Drawing.Color]::White)
        if ($orientation -eq 6) {
            $g.TranslateTransform($newW, 0)
            $g.RotateTransform(90)
        } elseif ($orientation -eq 8) {
            $g.TranslateTransform(0, $newH)
            $g.RotateTransform(-90)
        } elseif ($orientation -eq 3) {
            $g.TranslateTransform($newW, $newH)
            $g.RotateTransform(180)
        }
        $g.DrawImage($img, 0, 0, $drawW, $drawH)
        $g.Dispose()
        $bmp.Save($TargetPath, $codec, $encParams)
        $bmp.Dispose()
        return @{ Width = $newW; Height = $newH }
    } finally {
        $img.Dispose()
    }
}

function Get-ImageSize {
    param([string]$Path)
    $img = [System.Drawing.Image]::FromFile($Path)
    try {
        return @{ Width = $img.Width; Height = $img.Height }
    } finally {
        $img.Dispose()
    }
}

function Get-JpegDataUrl {
    param([string]$Path)
    $bytes = [System.IO.File]::ReadAllBytes($Path)
    return 'data:image/jpeg;base64,' + [Convert]::ToBase64String($bytes)
}

function Invoke-SlideSync {
    $sources = @(Get-ChildItem -LiteralPath $slidesPath -File |
        Where-Object { $imageExtensions -contains $_.Extension.ToLowerInvariant() } |
        Sort-Object Name)

    $variants = @('right', 'left', 'fog')
    $converted = 0
    $renamed = 0
    $usedNames = @{}
    $slideItems = New-Object System.Collections.ArrayList

    # Pass 1: files that already have the canonical name (<lowercase>.jpg)
    $canonicalFiles = New-Object System.Collections.ArrayList
    $otherFiles = New-Object System.Collections.ArrayList
    foreach ($src in $sources) {
        $base = [System.IO.Path]::GetFileNameWithoutExtension($src.Name).ToLowerInvariant()
        $canonicalName = $base + '.jpg'
        if ($src.Name -ceq $canonicalName) {
            [void]$canonicalFiles.Add($src)
        } else {
            [void]$otherFiles.Add($src)
        }
    }

    foreach ($src in $canonicalFiles) {
        $outName = $src.Name
        $usedNames[$outName] = $true
        $size = Get-ImageSize -Path $src.FullName
        if ([Math]::Max($size.Width, $size.Height) -gt $MaxSide) {
            $tempPath = Join-Path $slidesPath ('slide-' + [Guid]::NewGuid().ToString('N') + '.tmp')
            $newSize = Convert-PhotoToJpeg -SourcePath $src.FullName -TargetPath $tempPath
            Remove-Item -LiteralPath $src.FullName
            Move-Item -LiteralPath $tempPath -Destination $src.FullName
            $converted += 1
            Write-Host ("  converted in place: {0} ({1}x{2})" -f $outName, $newSize.Width, $newSize.Height)
            $size = $newSize
        }
        [void]$slideItems.Add(@{ File = $outName; Width = $size.Width; Height = $size.Height })
    }

    # Pass 2: files with another case, extension or size: rename or convert to the canonical name
    foreach ($src in $otherFiles) {
        $base = [System.IO.Path]::GetFileNameWithoutExtension($src.Name).ToLowerInvariant()
        $ext = $src.Extension.TrimStart('.').ToLowerInvariant()
        $outName = $base + '.jpg'
        if ($usedNames.ContainsKey($outName)) {
            $outName = $base + '-' + $ext + '.jpg'
        }
        $suffix = 2
        while ($usedNames.ContainsKey($outName)) {
            $outName = $base + '-' + $ext + '-' + $suffix + '.jpg'
            $suffix += 1
        }
        $outPath = Join-Path $slidesPath $outName
        $size = Get-ImageSize -Path $src.FullName
        $isJpeg = ($ext -eq 'jpg' -or $ext -eq 'jpeg')
        $fits = ([Math]::Max($size.Width, $size.Height) -le $MaxSide)

        if ($isJpeg -and $fits) {
            # Only the name is wrong: rename through a temporary file (safe for case-only renames)
            $tempPath = Join-Path $slidesPath ('slide-' + [Guid]::NewGuid().ToString('N') + '.tmp')
            Move-Item -LiteralPath $src.FullName -Destination $tempPath
            if (Test-Path -LiteralPath $outPath) { Remove-Item -LiteralPath $outPath }
            Move-Item -LiteralPath $tempPath -Destination $outPath
            $renamed += 1
            Write-Host ("  renamed: {0} -> {1}" -f $src.Name, $outName)
        } else {
            $tempPath = Join-Path $slidesPath ('slide-' + [Guid]::NewGuid().ToString('N') + '.tmp')
            $newSize = Convert-PhotoToJpeg -SourcePath $src.FullName -TargetPath $tempPath
            # Delete the source first: on Windows outPath and src.Name may be the same path
            # that differs only by case (for example IMG_1.JPG -> img_1.jpg)
            Remove-Item -LiteralPath $src.FullName
            if (Test-Path -LiteralPath $outPath) { Remove-Item -LiteralPath $outPath }
            Move-Item -LiteralPath $tempPath -Destination $outPath
            $converted += 1
            Write-Host ("  converted: {0} -> {1} ({2}x{3})" -f $src.Name, $outName, $newSize.Width, $newSize.Height)
            $size = $newSize
        }
        $usedNames[$outName] = $true
        [void]$slideItems.Add(@{ File = $outName; Width = $size.Width; Height = $size.Height })
    }

    # Rebuild the slides block in index.html
    $html = [System.IO.File]::ReadAllText($indexPath, [System.Text.Encoding]::UTF8)
    $newline = if ($html.Contains("`r`n")) { "`r`n" } else { "`n" }

    $startMarker = '<!-- slides:start -->'
    $endMarker = '<!-- slides:end -->'
    # Leading whitespace before the start marker belongs to the match: otherwise every rewrite
    # would add another indent before the marker and the rebuilt block would never be equal
    $pattern = '(?s)[ \t]*' + [regex]::Escape($startMarker) + '.*?' + [regex]::Escape($endMarker)
    $match = [regex]::Match($html, $pattern)
    if (-not $match.Success) {
        throw "Markers not found in index.html: $startMarker ... $endMarker"
    }

    # Keep the alt text that is already used in the slides markup
    $altMatch = [regex]::Match($match.Value, 'alt="([^"]+)"')
    if (-not $altMatch.Success) {
        $altMatch = [regex]::Match($html, 'class="slideshow__photo"[^>]*alt="([^"]+)"')
    }
    $alt = if ($altMatch.Success) { $altMatch.Groups[1].Value } else { '' }

    $lines = New-Object System.Collections.Generic.List[string]
    [void]$lines.Add('    ' + $startMarker)
    for ($i = 0; $i -lt $slideItems.Count; $i += 1) {
        $item = $slideItems[$i]
        $variant = $variants[$i % $variants.Count]
        $dataUrl = Get-JpegDataUrl -Path (Join-Path $slidesPath $item.File)
        [void]$lines.Add('    <figure class="slideshow__slide slideshow__slide--' + $variant + '" data-slideshow-slide>')
        [void]$lines.Add('      <img class="slideshow__photo" src="' + $dataUrl + '" alt="' + $alt + '" width="' + $item.Width + '" height="' + $item.Height + '" loading="lazy">')
        [void]$lines.Add('    </figure>')
    }
    [void]$lines.Add('    ' + $endMarker)
    $block = ($lines -join $newline)

    $htmlChanged = ($block -cne $match.Value)
    if ($htmlChanged) {
        $updatedHtml = $html.Substring(0, $match.Index) + $block + $html.Substring($match.Index + $match.Length)
        [System.IO.File]::WriteAllText($indexPath, $updatedHtml, (New-Object System.Text.UTF8Encoding($false)))
    }

    Write-Host ("Slides: total {0}, converted {1}, renamed {2}" -f $slideItems.Count, $converted, $renamed)
    if ($slideItems.Count -eq 0) {
        Write-Host 'Warning: no photos found; slideshow will be empty'
    }

    return [pscustomobject]@{
        Total = $slideItems.Count
        Converted = $converted
        Renamed = $renamed
        Changed = (((($converted + $renamed) -gt 0)) -or $htmlChanged)
    }
}

$initial = Invoke-SlideSync

# Photos belong to img/slides; images left in docs are not used. Remind about them.
$docsPath = Join-Path $root 'docs'
if (Test-Path -LiteralPath $docsPath) {
    $docsImages = @(Get-ChildItem -LiteralPath $docsPath -File | Where-Object { $imageExtensions -contains $_.Extension.ToLowerInvariant() })
    if ($docsImages.Count -gt 0) {
        Write-Host ("Note: {0} image(s) in docs are ignored; photos live in {1}" -f $docsImages.Count, $SlidesDir)
    }
}

if (-not $Watch) { return }

$watcher = New-Object System.IO.FileSystemWatcher
$watcher.Path = $slidesPath
$watcher.IncludeSubdirectories = $false
$watcher.Filter = '*.*'
$watcher.NotifyFilter = [System.IO.NotifyFilters]'FileName, DirectoryName, LastWrite, Size, CreationTime'

$eventIds = @()
foreach ($eventName in @('Created', 'Changed', 'Deleted', 'Renamed')) {
    $sourceId = 'slidesWatch_' + $eventName
    Register-ObjectEvent -InputObject $watcher -EventName $eventName -SourceIdentifier $sourceId | Out-Null
    $eventIds += $sourceId
}
$watcher.EnableRaisingEvents = $true

Write-Host ("Watching {0} for changes. Press Ctrl+C to stop." -f $SlidesDir)

$clock = [System.Diagnostics.Stopwatch]::StartNew()
$lastEventMs = -1
$quietMs = 1000

try {
    while ($true) {
        $queued = Wait-Event -Timeout 0.4
        while ($null -ne $queued) {
            Remove-Event -EventIdentifier $queued.EventIdentifier -ErrorAction SilentlyContinue
            $lastEventMs = $clock.ElapsedMilliseconds
            $queued = Wait-Event -Timeout 0
        }

        if ($lastEventMs -ge 0 -and ($clock.ElapsedMilliseconds - $lastEventMs) -ge $quietMs) {
            $lastEventMs = -1
            Write-Host ("[{0}] change detected, syncing..." -f (Get-Date -Format 'HH:mm:ss'))
            try {
                $result = Invoke-SlideSync
                if (-not $result.Changed) {
                    Write-Host 'No slide changes'
                }
            } catch {
                Write-Host ("Sync failed: {0}; retrying..." -f $_.Exception.Message)
                $lastEventMs = $clock.ElapsedMilliseconds
            }
        }
    }
} finally {
    $watcher.EnableRaisingEvents = $false
    foreach ($sourceId in $eventIds) {
        Unregister-Event -SourceIdentifier $sourceId -ErrorAction SilentlyContinue
    }
    $watcher.Dispose()
    Write-Host 'Watcher stopped.'
}
