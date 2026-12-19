<#
.SYNOPSIS
  Rebuilds posts/posts.json and rss.xml from all Markdown files in posts/.
.EXAMPLE
  .\build-index.ps1
  .\build-index.ps1 -SiteUrl "https://myblog.pages.dev" -SiteTitle "My Blog"
#>
param(
  [string]$SiteUrl = "https://example.com",
  [string]$SiteTitle = "My Blog",
  [string]$SiteDescription = "Videos, notes, and essays."
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$postsDir = Join-Path $root "posts"
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function Extract-YouTubeId([string]$inputVal) {
  if ([string]::IsNullOrWhiteSpace($inputVal)) { return "" }
  $v = $inputVal.Trim()
  if ($v -match '^[a-zA-Z0-9_-]{11}$') { return $v }
  if ($v -match 'youtu\.be/([a-zA-Z0-9_-]{11})') { return $Matches[1] }
  if ($v -match '[?&]v=([a-zA-Z0-9_-]{11})') { return $Matches[1] }
  if ($v -match '/(?:embed|shorts|live|v)/([a-zA-Z0-9_-]{11})') { return $Matches[1] }
  return ""
}

function Parse-MarkdownPost([string]$filePath) {
  $raw = [System.IO.File]::ReadAllText($filePath, $utf8NoBom) -replace "`r`n", "`n"
  $data = @{}
  $body = $raw

  if ($raw.StartsWith("---`n")) {
    $endIdx = $raw.IndexOf("`n---`n", 4)
    if ($endIdx -gt 0) {
      $fm = $raw.Substring(4, $endIdx - 4)
      $body = $raw.Substring($endIdx + 5).Trim()
      foreach ($line in ($fm -split "`n")) {
        $colon = $line.IndexOf(":")
        if ($colon -lt 1) { continue }
        $key = $line.Substring(0, $colon).Trim()
        $val = $line.Substring($colon + 1).Trim()
        if ($val.StartsWith("[") -and $val.EndsWith("]")) {
          $inner = $val.Substring(1, $val.Length - 2)
          $arr = @($inner -split "," | ForEach-Object { $_.Trim().Trim('"').Trim("'") } | Where-Object { $_ -ne "" })
          $data[$key] = $arr
        } elseif ($val -eq "true" -or $val -eq "false") {
          $data[$key] = ($val -eq "true")
        } else {
          $clean = $val.Trim('"').Trim("'")
          if ($key -eq "tags") {
            $data[$key] = @($clean -split "," | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne "" })
          } else {
            $data[$key] = $clean
          }
        }
      }
    }
  }

  $fileName = [System.IO.Path]::GetFileName($filePath)
  $slug = [System.IO.Path]::GetFileNameWithoutExtension($filePath)
  $wordCount = (($body -replace '```[\s\S]*?```', ' ' -replace '[#>*_`\[\]()-]', ' ').Trim() -split '\s+' | Where-Object { $_ -ne "" }).Count
  $mins = [Math]::Max(1, [int][Math]::Round($wordCount / 220.0))

  $tags = @()
  if ($data.ContainsKey("tags")) { $tags = @($data["tags"]) }

  $yt = ""
  if ($data.ContainsKey("youtubeId")) { $yt = Extract-YouTubeId $data["youtubeId"] }

  return [ordered]@{
    slug      = $slug
    file      = $fileName
    title     = if ($data["title"]) { [string]$data["title"] } else { $slug }
    date      = if ($data["date"]) { [string]$data["date"] } else { (Get-Date -Format "yyyy-MM-dd") }
    excerpt   = if ($data["excerpt"]) { [string]$data["excerpt"] } else { "" }
    tags      = $tags
    youtubeId = $yt
    cover     = if ($data["cover"]) { [string]$data["cover"] } else { "" }
    featured  = if ($data.ContainsKey("featured")) { [bool]$data["featured"] } else { $false }
    readTime  = "$mins min read"
  }
}

$files = Get-ChildItem -Path $postsDir -Filter "*.md" -File
$posts = @()
foreach ($f in $files) {
  $posts += (Parse-MarkdownPost $f.FullName)
}
$posts = @($posts | Sort-Object -Property { $_.date } -Descending)

$jsonPath = Join-Path $postsDir "posts.json"
$jsonText = (ConvertTo-Json -InputObject $posts -Depth 5) + "`n"
[System.IO.File]::WriteAllText($jsonPath, $jsonText, $utf8NoBom)

function Escape-Xml([string]$s) {
  return [System.Security.SecurityElement]::Escape([string]$s)
}

$base = $SiteUrl.TrimEnd("/")
$itemsXml = foreach ($p in $posts) {
  $link = "$base/post.html?slug=$([uri]::EscapeDataString($p.slug))"
  $pubDate = try { ([DateTime]::ParseExact($p.date, "yyyy-MM-dd", $null)).ToUniversalTime().ToString("r") } catch { (Get-Date).ToUniversalTime().ToString("r") }
  @"
    <item>
      <title>$(Escape-Xml $p.title)</title>
      <link>$(Escape-Xml $link)</link>
      <guid>$(Escape-Xml $link)</guid>
      <pubDate>$pubDate</pubDate>
      <description>$(Escape-Xml $p.excerpt)</description>
    </item>
"@
}

$rssXml = @"
<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>$(Escape-Xml $SiteTitle)</title>
    <link>$base/</link>
    <description>$(Escape-Xml $SiteDescription)</description>
$($itemsXml -join "`n")
  </channel>
</rss>
"@

$rssPath = Join-Path $root "rss.xml"
[System.IO.File]::WriteAllText($rssPath, $rssXml + "`n", $utf8NoBom)

Write-Host "Rebuilt posts/posts.json and rss.xml ($($posts.Count) posts)." -ForegroundColor Green
