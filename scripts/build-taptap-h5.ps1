$ErrorActionPreference = 'Stop'

$project = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$releaseSource = Join-Path $project 'platform/taptap-h5'
$version = ([IO.File]::ReadAllText((Join-Path $project 'package.json')) | ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'Unsupported game version' }

$dist = Join-Path $project 'dist'
[void][IO.Directory]::CreateDirectory($dist)
$workName = 'h5-build-' + [guid]::NewGuid().ToString('N')
$work = Join-Path $dist $workName
$game = Join-Path $work 'offwork-big-result'
$bundle = Join-Path $dist "offwork-big-result-v$version-h5.zip"
$pending = Join-Path $dist ($workName + '.zip')
$utf8 = [Text.UTF8Encoding]::new($false)

try {
    foreach ($folder in @('assets', 'css', 'js')) {
        [void][IO.Directory]::CreateDirectory((Join-Path $game $folder))
    }

    $page = [IO.File]::ReadAllText((Join-Path $project 'index.html'))
    $reset = '<button class="btn danger" id="set-reset"'
    foreach ($marker in @('<body>', '</head>', $reset)) {
        if (-not $page.Contains($marker)) { throw "H5 template anchor missing: $marker" }
    }
    $page = $page.Replace('<body>', '<body data-edition="taptap-h5">')
    $head = '<link rel="icon" href="assets/icon.png"><link rel="apple-touch-icon" href="assets/icon.png">'
    $page = $page.Replace('</head>', "$head`n</head>")
    $privacy = '<a class="btn small" href="privacy.html">隐私说明</a>'
    $page = $page.Replace($reset, "$privacy`n      $reset")
    [IO.File]::WriteAllText((Join-Path $game 'index.html'), $page, $utf8)

    Copy-Item -LiteralPath (Join-Path $releaseSource 'privacy.html') -Destination (Join-Path $game 'privacy.html')
    Copy-Item -LiteralPath (Join-Path $releaseSource 'icon.png') -Destination (Join-Path $game 'assets/icon.png')
    Copy-Item -LiteralPath (Join-Path $project 'css/style.css') -Destination (Join-Path $game 'css/style.css')
    foreach ($script in [regex]::Matches($page, '<script src="(js/[a-z-]+\.js)"></script>')) {
        $name = $script.Groups[1].Value
        Copy-Item -LiteralPath (Join-Path $project $name) -Destination (Join-Path $game $name)
    }

    Add-Type -AssemblyName System.IO.Compression
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $archive = [IO.Compression.ZipFile]::Open($pending, [IO.Compression.ZipArchiveMode]::Create)
    try {
        # The TapTap server interprets ZIP entry paths with forward slashes.
        foreach ($file in Get-ChildItem -LiteralPath $game -Recurse -File | Sort-Object FullName) {
            $entry = $file.FullName.Substring($work.Length + 1).Replace('\', '/')
            [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $file.FullName, $entry)
        }
    } finally { $archive.Dispose() }
    if ([IO.File]::Exists($bundle)) {
        [IO.File]::Replace($pending, $bundle, [NullString]::Value)
    } else {
        [IO.File]::Move($pending, $bundle)
    }
    Get-Item -LiteralPath $bundle | Select-Object FullName, Length
} finally {
    if (Test-Path -LiteralPath $pending -PathType Leaf) { Remove-Item -LiteralPath $pending }
    if (Test-Path -LiteralPath $work -PathType Container) {
        $resolved = (Resolve-Path -LiteralPath $work).Path
        if ($resolved -eq (Join-Path ((Resolve-Path -LiteralPath $dist).Path) $workName)) {
            Remove-Item -LiteralPath $resolved -Recurse -Force
        }
    }
}
