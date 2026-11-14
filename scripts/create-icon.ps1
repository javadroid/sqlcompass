param(
    [string]$OutputDir = "E:\AAAAA\Portfolio\sqlcompass\build"
)

if (!(Test-Path $OutputDir)) {
    New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
}

Add-Type -AssemblyName System.Drawing

function Draw-CompassIcon([int]$sz) {
    $bmp = New-Object System.Drawing.Bitmap($sz, $sz)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

    $g.Clear([System.Drawing.Color]::Transparent)

    $cx = [float]($sz / 2.0)
    $cy = [float]($sz / 2.0)
    $radius = [float](($sz / 2.0) * 0.90)

    # 1. Dark MongoDB Slate outer circle: #001E2B
    $bgBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 0, 30, 43))
    $g.FillEllipse($bgBrush, [float]($cx - $radius), [float]($cy - $radius), [float]($radius * 2), [float]($radius * 2))

    # 2. Inner track: #0C1821
    $innerRadius = [float]($radius * 0.84)
    $innerBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 12, 24, 33))
    $g.FillEllipse($innerBrush, [float]($cx - $innerRadius), [float]($cy - $innerRadius), [float]($innerRadius * 2), [float]($innerRadius * 2))

    # 3. LeafyGreen Outer Glow Ring: #00ED64
    $ringThickness = [Math]::Max([float]2.0, [float]($sz * 0.045))
    $ringPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 0, 237, 100), $ringThickness)
    $g.DrawEllipse($ringPen, [float]($cx - $radius + ($ringThickness/2)), [float]($cy - $radius + ($ringThickness/2)), [float](($radius - ($ringThickness/2)) * 2), [float](($radius - ($ringThickness/2)) * 2))

    # 4. Database Disk Accent Rings at bottom: #00684A
    $dbDiskPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(160, 0, 104, 74), [float]($sz * 0.02))
    $dbDiskBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(80, 0, 104, 74))
    $diskW = [float]($innerRadius * 1.3)
    $diskH = [float]($innerRadius * 0.35)
    $diskX = [float]($cx - ($diskW / 2))
    $diskY = [float]($cy + ($innerRadius * 0.32))
    $g.FillEllipse($dbDiskBrush, $diskX, $diskY, $diskW, $diskH)
    $g.DrawEllipse($dbDiskPen, $diskX, $diskY, $diskW, $diskH)

    # 5. Cardinal marks
    $markPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(220, 0, 237, 100), [Math]::Max([float]1.5, [float]($sz * 0.02)))
    $tickLen = [float]($sz * 0.08)
    $g.DrawLine($markPen, $cx, [float]($cy - $innerRadius), $cx, [float]($cy - $innerRadius + $tickLen))
    $g.DrawLine($markPen, $cx, [float]($cy + $innerRadius), $cx, [float]($cy + $innerRadius - $tickLen))
    $g.DrawLine($markPen, [float]($cx - $innerRadius), $cy, [float]($cx - $innerRadius + $tickLen), $cy)
    $g.DrawLine($markPen, [float]($cx + $innerRadius), $cy, [float]($cx + $innerRadius - $tickLen), $cy)

    # 6. Compass Needle (pointing North-East at -45 deg)
    $needleLen = [float]($innerRadius * 0.78)
    $needleW = [float]($sz * 0.09)

    # North-East pointer: Bright LeafyGreen #00ED64
    $nePoints = @(
        [System.Drawing.PointF]::new($cx, $cy),
        [System.Drawing.PointF]::new([float]($cx + $needleLen * 0.707), [float]($cy - $needleLen * 0.707)),
        [System.Drawing.PointF]::new([float]($cx - $needleW * 0.707), [float]($cy - $needleW * 0.707))
    )
    $neBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 0, 237, 100))
    $g.FillPolygon($neBrush, $nePoints)

    # North-East secondary face: #00A35C
    $neFace2 = @(
        [System.Drawing.PointF]::new($cx, $cy),
        [System.Drawing.PointF]::new([float]($cx + $needleLen * 0.707), [float]($cy - $needleLen * 0.707)),
        [System.Drawing.PointF]::new([float]($cx + $needleW * 0.707), [float]($cy + $needleW * 0.707))
    )
    $neFace2Brush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 0, 163, 92))
    $g.FillPolygon($neFace2Brush, $neFace2)

    # South-West pointer: Bright White #FFFFFF
    $swPoints = @(
        [System.Drawing.PointF]::new($cx, $cy),
        [System.Drawing.PointF]::new([float]($cx - $needleLen * 0.707), [float]($cy + $needleLen * 0.707)),
        [System.Drawing.PointF]::new([float]($cx + $needleW * 0.707), [float]($cy + $needleW * 0.707))
    )
    $swBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 240, 245, 242))
    $g.FillPolygon($swBrush, $swPoints)

    # South-West secondary face: Muted Slate #889397
    $swFace2 = @(
        [System.Drawing.PointF]::new($cx, $cy),
        [System.Drawing.PointF]::new([float]($cx - $needleLen * 0.707), [float]($cy + $needleLen * 0.707)),
        [System.Drawing.PointF]::new([float]($cx - $needleW * 0.707), [float]($cy - $needleW * 0.707))
    )
    $swFace2Brush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 136, 147, 151))
    $g.FillPolygon($swFace2Brush, $swFace2)

    # 7. Center Pivot: Outer Slate, Core LeafyGreen
    $pivotOuter = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 0, 30, 43))
    $pivotInner = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 0, 237, 100))
    $pRad = [float]($sz * 0.055)
    $g.FillEllipse($pivotOuter, [float]($cx - $pRad), [float]($cy - $pRad), [float]($pRad * 2), [float]($pRad * 2))
    $g.FillEllipse($pivotInner, [float]($cx - ($pRad * 0.45)), [float]($cy - ($pRad * 0.45)), [float]($pRad * 0.9), [float]($pRad * 0.9))

    $g.Dispose()
    return $bmp
}

# 1. Save 512x512 PNG
$bmp512 = Draw-CompassIcon 512
$pngPath = Join-Path $OutputDir "icon.png"
$bmp512.Save($pngPath, [System.Drawing.Imaging.ImageFormat]::Png)
Write-Host "Created high-res PNG: $pngPath"

# 2. Save Multi-Resolution Windows ICO
$icoPath = Join-Path $OutputDir "icon.ico"
$sizes = @(256, 128, 64, 48, 32, 16)
$bmps = @()
$pngStreams = @()

foreach ($s in $sizes) {
    $b = Draw-CompassIcon $s
    $ms = New-Object System.IO.MemoryStream
    $b.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmps += $b
    $pngStreams += $ms
}

# Write standard Windows ICO format with embedded PNG frames
$fs = New-Object System.IO.FileStream($icoPath, [System.IO.FileMode]::Create)
$bw = New-Object System.IO.BinaryWriter($fs)

# ICONDIR header
$bw.Write([UInt16]0) # Reserved
$bw.Write([UInt16]1) # Type 1 = Icon
$bw.Write([UInt16]$sizes.Count) # Image count

$offset = 6 + (16 * $sizes.Count)

for ($i = 0; $i -lt $sizes.Count; $i++) {
    $s = $sizes[$i]
    $data = $pngStreams[$i].ToArray()
    $w = if ($s -ge 256) { 0 } else { [byte]$s }
    $h = if ($s -ge 256) { 0 } else { [byte]$s }

    # ICONDIRENTRY
    $bw.Write([byte]$w)
    $bw.Write([byte]$h)
    $bw.Write([byte]0) # Colors (0 = >= 8bpp)
    $bw.Write([byte]0) # Reserved
    $bw.Write([UInt16]1) # Color planes
    $bw.Write([UInt16]32) # Bits per pixel
    $bw.Write([UInt32]$data.Length) # Image bytes
    $bw.Write([UInt32]$offset) # Offset
    $offset += $data.Length
}

for ($i = 0; $i -lt $sizes.Count; $i++) {
    $data = $pngStreams[$i].ToArray()
    $bw.Write($data)
    $pngStreams[$i].Dispose()
    $bmps[$i].Dispose()
}

$bw.Flush()
$fs.Close()
$bmp512.Dispose()

Write-Host "Created multi-resolution Windows ICO: $icoPath"
