<#
.SYNOPSIS
  Creates a new Markdown blog post and automatically rebuilds posts.json and rss.xml.
.EXAMPLE
  .\new-post.ps1
  .\new-post.ps1 -Title "My New Video" -YouTube "https://youtu.be/dQw4w9WgXcQ" -Tags "video,tips"
#>
param(
  [string]$Title,
  [string]$YouTube = "",
  [string]$Excerpt = "",
  [string]$Tags = "",
  [switch]$Featured
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$postsDir = Join-Path $root "posts"
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

if ([string]::IsNullOrWhiteSpace($Title)) {
  $Title = Read-Host "Post title"
}
if ([string]::IsNullOrWhiteSpace($Title)) {
  Write-Error "Title is required."
  exit 1
}
if (-not $PSBoundParameters.ContainsKey("YouTube")) {
  $YouTube = Read-Host "YouTube URL or Video ID (press Enter to skip)"
}
if (-not $PSBoundParameters.ContainsKey("Excerpt")) {
  $Excerpt = Read-Host "Short excerpt (press Enter to skip)"
}
if (-not $PSBoundParameters.ContainsKey("Tags")) {
  $Tags = Read-Host "Tags comma-separated, e.g. video,notes (press Enter to skip)"
}

function Extract-YouTubeId([string]$inputVal) {
  if ([string]::IsNullOrWhiteSpace($inputVal)) { return "" }
  $v = $inputVal.Trim()
  if ($v -match '^[a-zA-Z0-9_-]{11}$') { return $v }
  if ($v -match 'youtu\.be/([a-zA-Z0-9_-]{11})') { return $Matches[1] }
  if ($v -match '[?&]v=([a-zA-Z0-9_-]{11})') { return $Matches[1] }
  if ($v -match '/(?:embed|shorts|live|v)/([a-zA-Z0-9_-]{11})') { return $Matches[1] }
  return ""
}

$slug = ($Title.ToLowerInvariant() -replace '[^a-z0-9]+', '-').Trim('-')
if ([string]::IsNullOrWhiteSpace($slug)) { $slug = "post-" + (Get-Date -Format "yyyyMMdd-HHmm") }
$date = Get-Date -Format "yyyy-MM-dd"
$ytId = Extract-YouTubeId $YouTube
$tagArr = @($Tags -split "," | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne "" })
$tagsFormatted = ($tagArr | ForEach-Object { '"' + ($_ -replace '"', '\"') + '"' }) -join ", "
$safeTitle = $Title -replace '"', '\"'
$safeExcerpt = $Excerpt -replace '"', '\"'
$featStr = if ($Featured) { "true" } else { "false" }

$md = @"
---
title: "$safeTitle"
date: "$date"
excerpt: "$safeExcerpt"
tags: [$tagsFormatted]
youtubeId: "$ytId"
cover: ""
featured: $featStr
---

Write your post here in Markdown.

## Notes

- Point one
- Point two
"@

$filePath = Join-Path $postsDir "$slug.md"
if (Test-Path $filePath) {
  Write-Error "File already exists: $filePath"
  exit 1
}

[System.IO.File]::WriteAllText($filePath, $md + "`n", $utf8NoBom)
Write-Host "Created: posts/$slug.md" -ForegroundColor Cyan

& (Join-Path $root "build-index.ps1")
