param(
    [Parameter(Mandatory = $true)]
    [string]$ExePath,
    [string]$IconPath = "E:\AAAAA\Portfolio\sqlcompass\build\icon.ico"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$exeFull = (Resolve-Path -LiteralPath $ExePath).Path
$icoFull = (Resolve-Path -LiteralPath $IconPath).Path
$icoBytes = [System.IO.File]::ReadAllBytes($icoFull)

if ($icoBytes.Length -lt 6) {
    throw "Invalid .ico file (too small): $icoFull"
}
$reserved = [System.BitConverter]::ToUInt16($icoBytes, 0)
$icoType = [System.BitConverter]::ToUInt16($icoBytes, 2)
$count = [System.BitConverter]::ToUInt16($icoBytes, 4)
if ($reserved -ne 0 -or $icoType -ne 1 -or $count -eq 0) {
    throw "Invalid .ico header (reserved=$reserved, type=$icoType, count=$count): $icoFull"
}

Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;

public static class WinResUpdater {
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    public static extern IntPtr BeginUpdateResourceW(string pFileName, bool bDeleteExistingResources);

    [DllImport("kernel32.dll", SetLastError = true)]
    public static extern bool UpdateResourceW(
        IntPtr hUpdate,
        IntPtr lpType,
        IntPtr lpName,
        ushort wLanguage,
        byte[] lpData,
        uint cbData
    );

    [DllImport("kernel32.dll", SetLastError = true)]
    public static extern bool EndUpdateResourceW(IntPtr hUpdate, bool fDiscard);
}
"@

$RT_ICON = [IntPtr]3
$RT_GROUP_ICON = [IntPtr]14
$LANG_NEUTRAL = [uint16]0

$hUpdate = [WinResUpdater]::BeginUpdateResourceW($exeFull, $false)
if ($hUpdate -eq [IntPtr]::Zero) {
    $err = [System.Runtime.InteropServices.Marshal]::GetLastWin32Error()
    throw "BeginUpdateResourceW failed for '$exeFull' (Win32 error $err)"
}

$committed = $false
try {
    # Build GRPICONDIR (6 bytes) + N * GRPICONDIRENTRY (14 bytes each)
    $grpSize = 6 + ($count * 14)
    $grpBytes = New-Object byte[] $grpSize
    [Array]::Copy($icoBytes, 0, $grpBytes, 0, 6)

    for ($i = 0; $i -lt $count; $i++) {
        $entryOff = 6 + ($i * 16)
        $bytesInRes = [System.BitConverter]::ToUInt32($icoBytes, $entryOff + 8)
        $imageOff = [System.BitConverter]::ToUInt32($icoBytes, $entryOff + 12)
        if (($imageOff + $bytesInRes) -gt $icoBytes.Length) {
            throw "Corrupt .ico entry #$i (offset=$imageOff, size=$bytesInRes, file=$($icoBytes.Length))"
        }

        $imgBytes = New-Object byte[] $bytesInRes
        [Array]::Copy($icoBytes, [int]$imageOff, $imgBytes, 0, [int]$bytesInRes)

        $iconId = [uint16]($i + 1)
        $ok = [WinResUpdater]::UpdateResourceW($hUpdate, $RT_ICON, [IntPtr]$iconId, $LANG_NEUTRAL, $imgBytes, $bytesInRes)
        if (-not $ok) {
            $err = [System.Runtime.InteropServices.Marshal]::GetLastWin32Error()
            throw "UpdateResourceW(RT_ICON, $iconId) failed (Win32 error $err)"
        }

        $grpEntryOff = 6 + ($i * 14)
        [Array]::Copy($icoBytes, $entryOff, $grpBytes, $grpEntryOff, 12)
        $idBytes = [System.BitConverter]::GetBytes($iconId)
        [Array]::Copy($idBytes, 0, $grpBytes, $grpEntryOff + 12, 2)
    }

    $okGrp = [WinResUpdater]::UpdateResourceW($hUpdate, $RT_GROUP_ICON, [IntPtr]1, $LANG_NEUTRAL, $grpBytes, [uint32]$grpBytes.Length)
    if (-not $okGrp) {
        $err = [System.Runtime.InteropServices.Marshal]::GetLastWin32Error()
        throw "UpdateResourceW(RT_GROUP_ICON, 1) failed (Win32 error $err)"
    }

    $endOk = [WinResUpdater]::EndUpdateResourceW($hUpdate, $false)
    if (-not $endOk) {
        $err = [System.Runtime.InteropServices.Marshal]::GetLastWin32Error()
        throw "EndUpdateResourceW failed (Win32 error $err)"
    }
    $committed = $true
    Write-Output "Embedded $count icon frames from '$icoFull' into '$exeFull'."
} finally {
    if (-not $committed) {
        [void][WinResUpdater]::EndUpdateResourceW($hUpdate, $true)
    }
}
