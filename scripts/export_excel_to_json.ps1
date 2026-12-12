$ErrorActionPreference = "Stop"

$baseDir = "C:\Users\Justin\.gemini\antigravity\scratch\philly-restaurant-rankings"
$xlsxPath = Join-Path $baseDir "Philadelphia_Restaurant_Rankings_2026.xlsx"
$outJson = Join-Path $baseDir "scripts\restaurants_base.json"

$beforePids = @(Get-Process EXCEL -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Id)
$excel = $null
$wb = $null
$rows = @()

try {
    $excel = New-Object -ComObject Excel.Application
    $excel.Visible = $false
    $excel.DisplayAlerts = $false
    $wb = $excel.Workbooks.Open($xlsxPath, 0, $true)
    $ws = $wb.Worksheets.Item("Master Restaurants Philly 2026")

    for ($r = 2; $r -le 80; $r++) {
        $name = [string]$ws.Cells.Item($r, 2).Value2
        if ([string]::IsNullOrWhiteSpace($name)) { continue }

        $cuisine = [string]$ws.Cells.Item($r, 3).Value2
        $price = [string]$ws.Cells.Item($r, 4).Value2
        $neighborhood = [string]$ws.Cells.Item($r, 5).Value2
        $eaterRaw = [string]$ws.Cells.Item($r, 6).Value2
        $michelinRaw = [string]$ws.Cells.Item($r, 7).Value2
        $pmRaw = $ws.Cells.Item($r, 8).Value2
        $address = [string]$ws.Cells.Item($r, 12).Value2
        $websiteCell = $ws.Cells.Item($r, 13)
        $website = if ($websiteCell.Hyperlinks.Count -gt 0) {
            [string]$websiteCell.Hyperlinks.Item(1).Address
        } else {
            [string]$websiteCell.Value2
        }
        $description = [string]$ws.Cells.Item($r, 14).Value2

        if ($website -notmatch '^https?://') {
            throw "Invalid website URL on row $r ($name): $website"
        }
        if ([string]::IsNullOrWhiteSpace($description)) {
            throw "Missing description on row $r ($name)"
        }

        $slug = ($name.ToLowerInvariant() -replace '[^a-z0-9]+', '-').Trim('-')
        $pmRank = $null
        if ($pmRaw -is [double] -or $pmRaw -is [int]) {
            $pmRank = [int]$pmRaw
        }

        $rows += [PSCustomObject]@{
            id            = $slug
            name          = $name
            cuisine       = $cuisine
            price         = $price
            neighborhood  = $neighborhood
            eater38       = ($eaterRaw -eq "Yes")
            michelin      = if ($michelinRaw -and $michelinRaw -ne "-") { $michelinRaw } else { $null }
            phillyMagRank = $pmRank
            address       = $address
            website       = $website
            description   = $description
        }
    }
}
finally {
    if ($wb) { try { $wb.Close($false) } catch {}; [System.Runtime.Interopservices.Marshal]::ReleaseComObject($wb) | Out-Null }
    if ($excel) { try { $excel.Quit() } catch {}; [System.Runtime.Interopservices.Marshal]::ReleaseComObject($excel) | Out-Null }
    [GC]::Collect(); [GC]::WaitForPendingFinalizers()
}

$afterProcs = Get-Process EXCEL -ErrorAction SilentlyContinue | Where-Object { $beforePids -notcontains $_.Id -and $_.MainWindowTitle -eq "" }
foreach ($p in $afterProcs) { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue }

$e38Count = @($rows | Where-Object { $_.eater38 }).Count
$michCount = @($rows | Where-Object { $_.michelin -ne $null }).Count
$pmCount = @($rows | Where-Object { $_.phillyMagRank -ne $null }).Count

Write-Output "EXPORTED: $($rows.Count) restaurants (Eater38=$e38Count, Michelin=$michCount, PhillyMag=$pmCount)"
if ($rows.Count -ne 79 -or $e38Count -ne 38 -or $michCount -ne 32 -or $pmCount -ne 50) {
    throw "Count mismatch! Expected 79 / 38 / 32 / 50."
}

$jsonText = $rows | ConvertTo-Json -Depth 5
[System.IO.File]::WriteAllText($outJson, $jsonText, (New-Object System.Text.UTF8Encoding($false)))
Write-Output "WROTE: $outJson"
