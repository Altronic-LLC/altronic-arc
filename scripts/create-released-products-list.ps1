<#
.SYNOPSIS
    Creates the "Released Products Listing" list on Altronic_Engineering and
    loads it from the old list's Excel export. Idempotent and add-only.

.DESCRIPTION
    The old SharePoint list never came across to the new tenant; all that is
    left is its "Export to Excel" file. That export carries the old list's
    schema in row 1, the headers in row 2 and one product per row after that.
    This script reads the .xlsx itself (it is a zip of XML), so no
    ImportExcel module is needed and no product data lives in this repo.

    The new list, with readable internal names:

      Title           (shown "Product Name")                text, required, indexed, unique
      DateReleased    (shown "Date Released")               date only, required
      ProductContact  (shown "Product Information Contact") choice, fill-in allowed
      PartNumbers     (shown "Part Numbers")                multiple lines, PLAIN text, required
      CustomerPartNumber (shown "Customer Part Number")     multiple lines, PLAIN text

    What the load does to the old values:

      - Part Numbers / Customer Part Number were SharePoint rich text, full of
        leftover fonts, underlines and &#58; entities. They are turned into
        plain text, one line per paragraph or line break, so they read and
        search cleanly. Nothing but formatting is dropped.
      - Dates are stored at midday UTC (ARC's rule for a date-only value), read
        with the same midday pivot ARC uses, so each shows the day it showed
        before.
      - Product Information Contact keeps whatever was typed (the old column
        allowed fill-in values too). Its drop-down offers every name in the
        file, one spelling per name.
      - Product names are trimmed at both ends; nothing else is changed.

    Excel turns a product name like "4-1" into a date. Such a row is SKIPPED
    and listed, with its date and part numbers so you can tell which product it
    was. Give the real name with -TitleOverrides @{ 20 = "..." } (the key is the
    spreadsheet row number) and run the script again; it only adds what's
    missing.

    Rows are matched on Product Name (case-insensitive): a product already on
    the list is never rewritten. After loading, every row is read back and
    compared with what was written.

    RUN IN YOUR OWN TERMINAL - the sign-in is interactive. If the Windows
    account window never appears (it can open behind VS Code), use -DeviceCode.

.PARAMETER Path
    The Excel export of the old list.

.PARAMETER ParseOnly
    Read the file and show what would be loaded. No sign-in, nothing written.

.PARAMETER WhatIf
    Sign in and report what would be created and loaded. Nothing written.

.PARAMETER TitleOverrides
    Product names for rows whose name Excel mangled, keyed by spreadsheet row.

.EXAMPLE
    .\create-released-products-list.ps1 -Path "C:\...\Released Products Listing.xlsx" -ParseOnly
    .\create-released-products-list.ps1 -Path "C:\...\Released Products Listing.xlsx" -WhatIf
    .\create-released-products-list.ps1 -Path "C:\...\Released Products Listing.xlsx"
    .\create-released-products-list.ps1 -Path "C:\...\Released Products Listing.xlsx" -TitleOverrides @{ 20 = "Real name" }
#>

[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Path,
    [switch]$ParseOnly,
    [switch]$WhatIf,
    [switch]$DeviceCode,
    [hashtable]$TitleOverrides = @{},
    [string]$ListName = "Released Products Listing"
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$siteId = "coopermachineryservices.sharepoint.com,ddb5fc80-ea51-4d56-b008-ce6a82af49b0,aa6b9467-3f57-4213-bbd4-60b94403421a"
$siteUrl = "https://coopermachineryservices.sharepoint.com/sites/Altronic_Engineering"
$graph = "https://graph.microsoft.com/v1.0/sites/$siteId"

# Header in the export -> internal name in the new list.
$HEADERS = [ordered]@{
    "Product Name"                = "Title"
    "Date Released"               = "DateReleased"
    "Product Information Contact" = "ProductContact"
    "Part Numbers"                = "PartNumbers"
    "Customer Part Number"        = "CustomerPartNumber"
}

# ---------------------------------------------------------------------------
# Reading the .xlsx
# ---------------------------------------------------------------------------

# OOXML escapes characters it can't store as _xHHHH_ (an underscore itself is
# _x005F_), so "_x005F_x0020_" means the literal text "_x0020_".
function ConvertFrom-OoxmlEscapes([string]$s) {
    if (-not $s) { return $s }
    return [regex]::Replace($s, "_x([0-9A-Fa-f]{4})_", { param($m) [string][char][Convert]::ToInt32($m.Groups[1].Value, 16) })
}

function Read-XlsxRows([string]$file) {
    $zip = [System.IO.Compression.ZipFile]::OpenRead((Resolve-Path $file).Path)
    try {
        function Read-Entry($name) {
            $e = $zip.GetEntry($name)
            if (-not $e) { return $null }
            $r = New-Object System.IO.StreamReader($e.Open())
            try { [xml]$r.ReadToEnd() } finally { $r.Dispose() }
        }
        $ns = @{ m = "http://schemas.openxmlformats.org/spreadsheetml/2006/main" }

        $shared = @()
        $sst = Read-Entry "xl/sharedStrings.xml"
        if ($sst) {
            foreach ($si in (Select-Xml -Xml $sst -XPath "//m:si" -Namespace $ns)) {
                # A string is either one <t>, or several runs <r><t>; join them.
                $text = ($si.Node.SelectNodes(".//*[local-name()='t']") | ForEach-Object { $_.InnerText }) -join ""
                $shared += , (ConvertFrom-OoxmlEscapes $text)
            }
        }

        $sheet = Read-Entry "xl/worksheets/sheet1.xml"
        $rows = @()
        foreach ($rowNode in (Select-Xml -Xml $sheet -XPath "//m:sheetData/m:row" -Namespace $ns)) {
            $row = @{ Number = [int]$rowNode.Node.r; Cells = @{} }
            foreach ($c in $rowNode.Node.SelectNodes("*[local-name()='c']")) {
                $col = ($c.r -replace "\d", "")
                $v = $c.SelectSingleNode("*[local-name()='v']")
                $type = $c.GetAttribute("t")
                switch ($type) {
                    "s"         { $row.Cells[$col] = @{ Kind = "text"; Value = $shared[[int]$v.InnerText] } }
                    "inlineStr" { $row.Cells[$col] = @{ Kind = "text"; Value = (ConvertFrom-OoxmlEscapes $c.InnerText) } }
                    "str"       { $row.Cells[$col] = @{ Kind = "text"; Value = (ConvertFrom-OoxmlEscapes $v.InnerText) } }
                    "b"         { $row.Cells[$col] = @{ Kind = "text"; Value = $v.InnerText } }
                    default {
                        if ($v) {
                            # A number. It may be a real number, or a date Excel made
                            # out of text (it carries a style then).
                            $row.Cells[$col] = @{ Kind = "number"; Value = $v.InnerText; Styled = [bool]$c.GetAttribute("s") }
                        }
                    }
                }
            }
            $rows += $row
        }
        return , $rows
    } finally {
        $zip.Dispose()
    }
}

# ---------------------------------------------------------------------------
# Cleaning values
# ---------------------------------------------------------------------------

# SharePoint rich text -> plain text, one line per paragraph / line break.
function ConvertTo-PlainText([string]$html) {
    if (-not $html) { return "" }
    $s = $html -replace "\r\n?", "`n"
    $s = $s -replace "(?i)<br\s*/?>", "`n"
    # A paragraph boundary is a new line whichever side it's on: the export has
    # "791979-16<p>791979-16W</p>" as well as "...</p><p>...".
    $s = $s -replace "(?i)</?(p|div|li|tr|h[1-6])\b[^>]*>", "`n"
    $s = $s -replace "<[^>]*>", ""
    $s = [System.Net.WebUtility]::HtmlDecode($s)
    $s = $s -replace "[\u200B\uFEFF]", ""          # zero-width spaces SharePoint leaves behind
    $lines = $s -split "`n" | ForEach-Object { ($_ -replace "[\s\u00A0]+", " ").Trim() } | Where-Object { $_ }
    return ($lines -join "`n")
}

# The export writes dates as UTC text at local midnight (04:00Z-08:00Z).
# ARC's rule: a stored time after 12:00 UTC belongs to the next day, and a
# date-only value is written at midday UTC.
function ConvertTo-SpDateOnly($cell) {
    if (-not $cell) { return $null }
    if ($cell.Kind -eq "number") {
        $d = [DateTime]::FromOADate([double]::Parse($cell.Value, [Globalization.CultureInfo]::InvariantCulture))
    } else {
        $dto = [DateTimeOffset]::Parse($cell.Value, [Globalization.CultureInfo]::InvariantCulture)
        $utc = $dto.UtcDateTime
        $d = if ($utc.Hour -ge 12) { $utc.Date.AddDays(1) } else { $utc.Date }
    }
    return $d.ToString("yyyy-MM-dd") + "T12:00:00Z"
}

function Get-CellText($cell) {
    if (-not $cell) { return "" }
    if ($cell.Kind -eq "number") { return [string]$cell.Value }
    return [string]$cell.Value
}

# ---------------------------------------------------------------------------
# Parse the file
# ---------------------------------------------------------------------------

if (-not (Test-Path $Path)) { throw "File not found: $Path" }
$rows = Read-XlsxRows $Path

$headerRow = $rows | Where-Object { $_.Cells.Values | Where-Object { $_.Kind -eq "text" -and $_.Value -eq "Product Name" } } | Select-Object -First 1
if (-not $headerRow) { throw "No header row with 'Product Name' in $Path - is this the list's Excel export?" }
$colOf = @{}
foreach ($k in $headerRow.Cells.Keys) {
    $h = $headerRow.Cells[$k].Value
    if ($HEADERS.Contains($h)) { $colOf[$HEADERS[$h]] = $k }
}
foreach ($name in $HEADERS.Values) {
    if (-not $colOf.ContainsKey($name)) { throw "Column '$name' not found in the header row." }
}

$records = @()
$skipped = @()
foreach ($r in ($rows | Where-Object { $_.Number -gt $headerRow.Number })) {
    $titleCell = $r.Cells[$colOf.Title]
    $date = ConvertTo-SpDateOnly $r.Cells[$colOf.DateReleased]
    $parts = ConvertTo-PlainText (Get-CellText $r.Cells[$colOf.PartNumbers])
    $customer = ConvertTo-PlainText (Get-CellText $r.Cells[$colOf.CustomerPartNumber])
    $contact = (Get-CellText $r.Cells[$colOf.ProductContact]).Trim()

    if (-not $titleCell -and -not $date -and -not $parts) { continue }   # a blank row

    $title = $null
    if ($TitleOverrides.ContainsKey($r.Number)) {
        $title = ([string]$TitleOverrides[$r.Number]).Trim()
    } elseif ($titleCell -and $titleCell.Kind -eq "text") {
        $title = $titleCell.Value.Trim()
    }

    if (-not $title) {
        $why = if ($titleCell -and $titleCell.Kind -eq "number") {
            "Excel turned the product name into a number/date ($([DateTime]::FromOADate([double]$titleCell.Value).ToString('d MMM yyyy')))"
        } else { "no product name" }
        $skipped += [pscustomobject]@{ Row = $r.Number; Why = $why; Released = $date; PartNumbers = ($parts -replace "`n", " | ") }
        continue
    }

    $records += [pscustomobject]@{
        Row                = $r.Number
        Title              = $title
        DateReleased       = $date
        ProductContact     = $contact
        PartNumbers        = $parts
        CustomerPartNumber = $customer
    }
}

# Product Name is unique on the list, so a duplicate in the file must be caught here.
$dupes = $records | Group-Object { $_.Title.ToLowerInvariant() } | Where-Object Count -gt 1
if ($dupes) {
    foreach ($d in $dupes) { Write-Host "  DUPLICATE product name '$($d.Group[0].Title)' on rows $(($d.Group.Row) -join ', ')" -ForegroundColor Red }
    throw "Product Name is unique on the list - fix the duplicates (or rename one with -TitleOverrides) and run again."
}

$missing = $records | Where-Object { -not $_.DateReleased -or -not $_.PartNumbers }
if ($missing) {
    foreach ($m in $missing) { Write-Host "  Row $($m.Row) '$($m.Title)' has no Date Released or Part Numbers (both required)" -ForegroundColor Red }
    throw "Required values missing - fix the file and run again."
}

# One drop-down choice per name, case-insensitive, preferring a spelling that
# isn't all capitals ("Pat Example" over "PAT EXAMPLE"). Every row still keeps
# exactly what was typed, since fill-in is allowed.
$choiceByKey = [ordered]@{}
foreach ($c in ($records.ProductContact | Where-Object { $_ })) {
    $k = $c.ToLowerInvariant()
    if (-not $choiceByKey.Contains($k)) { $choiceByKey[$k] = $c }
    elseif ($choiceByKey[$k] -ceq $choiceByKey[$k].ToUpperInvariant() -and $c -cne $c.ToUpperInvariant()) { $choiceByKey[$k] = $c }
}
$choices = @($choiceByKey.Values | Sort-Object)

Write-Host "`n=== $Path ===" -ForegroundColor Cyan
Write-Host "  $($records.Count) products to load, $($skipped.Count) skipped, $($choices.Count) contact names" -ForegroundColor Green
if ($skipped) {
    Write-Host "`n  SKIPPED - give the real name with -TitleOverrides @{ <row> = `"...`" }:" -ForegroundColor Red
    $skipped | Format-Table -AutoSize -Wrap | Out-String -Width 200 | Write-Host -ForegroundColor Red
}

if ($ParseOnly) {
    foreach ($r in $records) {
        Write-Host ("`n  [row {0}] {1}  ({2})  {3}" -f $r.Row, $r.Title, $r.DateReleased.Substring(0, 10), $r.ProductContact) -ForegroundColor White
        Write-Host ("      Part Numbers: " + ($r.PartNumbers -replace "`n", "`n                    ")) -ForegroundColor Gray
        if ($r.CustomerPartNumber) {
            Write-Host ("      Customer P/N: " + ($r.CustomerPartNumber -replace "`n", "`n                    ")) -ForegroundColor Gray
        }
    }
    Write-Host "`n-ParseOnly - nothing was signed in to or written.`n" -ForegroundColor Yellow
    exit 0
}

# ---------------------------------------------------------------------------
# The list
# ---------------------------------------------------------------------------

Import-Module Microsoft.Graph.Authentication
$ctx = Get-MgContext
if (-not $ctx -or $ctx.Scopes -notcontains "Sites.Manage.All") {
    Write-Host "Signing in for write access (Sites.Manage.All)..." -ForegroundColor Cyan
    if ($DeviceCode) { Connect-MgGraph -Scopes "Sites.Manage.All" -UseDeviceCode -NoWelcome }
    else             { Connect-MgGraph -Scopes "Sites.Manage.All" -NoWelcome }
}
if ($WhatIf) { Write-Host "`n*** -WhatIf: nothing will be changed ***" -ForegroundColor Magenta }

$plainNote = @{ allowMultipleLines = $true; textType = "plain"; linesForEditing = 6; appendChangesToExistingText = $false }
$columns = @(
    @{ name = "DateReleased"; displayName = "Date Released"; required = $true
       dateTime = @{ format = "dateOnly"; displayAs = "standard" } },
    @{ name = "ProductContact"; displayName = "Product Information Contact"
       choice = @{ allowTextEntry = $true; displayAs = "dropDownMenu"; choices = $choices } },
    @{ name = "PartNumbers"; displayName = "Part Numbers"; required = $true; text = $plainNote },
    @{ name = "CustomerPartNumber"; displayName = "Customer Part Number"; text = $plainNote }
)

# Paged: an unpaged call silently returns a subset of the site's lists.
$listId = $null
$uri = "$graph/lists?`$select=id,displayName&`$top=200"
while ($uri) {
    $page = Invoke-MgGraphRequest -Method GET -Uri $uri
    foreach ($l in $page.value) { if ($l.displayName -eq $ListName) { $listId = $l.id } }
    $uri = $page["@odata.nextLink"]
}

Write-Host "`n=== $ListName ===" -ForegroundColor Cyan
if ($listId) {
    Write-Host "  EXISTS  $ListName ($listId)" -ForegroundColor Yellow
} elseif ($WhatIf) {
    Write-Host "  WOULD CREATE  $ListName with $($columns.Count) columns, Title shown as 'Product Name' (indexed, unique)" -ForegroundColor Cyan
    Write-Host "  WOULD ADD     $($records.Count) products" -ForegroundColor Cyan
    Write-Host "`n-WhatIf - nothing was changed.`n" -ForegroundColor Yellow
    exit 0
} else {
    Write-Host "  CREATE  $ListName..." -ForegroundColor Green
    $body = @{ displayName = $ListName; list = @{ template = "genericList" }; columns = $columns } | ConvertTo-Json -Depth 8
    $listId = (Invoke-MgGraphRequest -Method POST -Uri "$graph/lists" -Body $body -ContentType "application/json")["id"]
}

# Columns: add what's missing (an existing column is left as it is).
$have = (Invoke-MgGraphRequest -Method GET -Uri "$graph/lists/$listId/columns").value
foreach ($c in $columns) {
    if ($have | Where-Object { $_["name"] -eq $c.name }) { continue }
    if ($WhatIf) { Write-Host "    WOULD ADD    $($c.name)" -ForegroundColor Cyan; continue }
    Invoke-MgGraphRequest -Method POST -Uri "$graph/lists/$listId/columns" `
        -Body ($c | ConvertTo-Json -Depth 6) -ContentType "application/json" | Out-Null
    Write-Host "    added        $($c.name)" -ForegroundColor Green
}

# Title: shown "Product Name", indexed and unique, as on the old list.
$title = $have | Where-Object { $_["name"] -eq "Title" }
if ($title.displayName -eq "Product Name" -and $title.indexed -and $title.enforceUniqueValues) {
    Write-Host "    Title - already 'Product Name', indexed, unique"
} elseif ($WhatIf) {
    Write-Host "    WOULD SET    Title -> 'Product Name', indexed, unique" -ForegroundColor Cyan
} else {
    Invoke-MgGraphRequest -Method PATCH -Uri "$graph/lists/$listId/columns/$($title["id"])" -ContentType "application/json" `
        -Body (@{ displayName = "Product Name"; indexed = $true; enforceUniqueValues = $true } | ConvertTo-Json) | Out-Null
    $after = Invoke-MgGraphRequest -Method GET -Uri "$graph/lists/$listId/columns/$($title["id"])"
    if ($after.indexed -and $after.enforceUniqueValues) {
        Write-Host "    Title - 'Product Name', indexed, unique" -ForegroundColor Green
    } else {
        Write-Host "    Title - renamed, but Graph does NOT report it indexed + unique. Set it in List settings." -ForegroundColor Red
    }
}

# ---------------------------------------------------------------------------
# Load - add-only, matched on Product Name
# ---------------------------------------------------------------------------

$existing = @{}
if ($listId) {
    $uri = "$graph/lists/$listId/items?`$expand=fields(`$select=Title)&`$top=999"
    while ($uri) {
        $page = Invoke-MgGraphRequest -Method GET -Uri $uri
        foreach ($i in $page.value) { if ($i.fields.Title) { $existing[$i.fields.Title.Trim().ToLowerInvariant()] = $i.id } }
        $uri = $page["@odata.nextLink"]
    }
}

$toAdd = @($records | Where-Object { -not $existing.ContainsKey($_.Title.ToLowerInvariant()) })
Write-Host "`n=== Load ===" -ForegroundColor Cyan
Write-Host "  $($existing.Count) already on the list, $($toAdd.Count) to add" -ForegroundColor Green

if ($WhatIf) {
    $toAdd | ForEach-Object { Write-Host "    WOULD ADD    [row $($_.Row)] $($_.Title)" -ForegroundColor Cyan }
    Write-Host "`n-WhatIf - nothing was changed.`n" -ForegroundColor Yellow
    exit 0
}

function Invoke-WithRetry([scriptblock]$call) {
    for ($attempt = 1; ; $attempt++) {
        try { return & $call }
        catch {
            $status = $_.Exception.Response.StatusCode.value__
            if ($attempt -lt 5 -and ($status -eq 429 -or $status -ge 500)) {
                $wait = [Math]::Min(60, [Math]::Pow(2, $attempt) * 2)
                Write-Host "      ($status - waiting ${wait}s and trying again)" -ForegroundColor DarkYellow
                Start-Sleep -Seconds $wait
                continue
            }
            throw
        }
    }
}

$written = @{}
$failed = @()
foreach ($r in $toAdd) {
    $fields = [ordered]@{
        Title        = $r.Title
        DateReleased = $r.DateReleased
        PartNumbers  = $r.PartNumbers
    }
    if ($r.ProductContact) { $fields.ProductContact = $r.ProductContact }
    if ($r.CustomerPartNumber) { $fields.CustomerPartNumber = $r.CustomerPartNumber }
    try {
        $item = Invoke-WithRetry { Invoke-MgGraphRequest -Method POST -Uri "$graph/lists/$listId/items" -ContentType "application/json" `
            -Body (@{ fields = $fields } | ConvertTo-Json -Depth 4) }
        $written[$item.id] = $fields
        Write-Host "    added        [row $($r.Row)] $($r.Title)" -ForegroundColor Green
    } catch {
        $failed += "[row $($r.Row)] $($r.Title): $($_.Exception.Message)"
        Write-Host "    FAILED       [row $($r.Row)] $($r.Title): $($_.Exception.Message)" -ForegroundColor Red
    }
}

# ---------------------------------------------------------------------------
# Read back - a 2xx from a write is not evidence the value landed
# ---------------------------------------------------------------------------

Write-Host "`n=== Read-back check ===" -ForegroundColor Cyan
$bad = @()
$select = "Title,DateReleased,ProductContact,PartNumbers,CustomerPartNumber"
foreach ($id in $written.Keys) {
    $back = (Invoke-WithRetry { Invoke-MgGraphRequest -Method GET -Uri "$graph/lists/$listId/items/$id`?`$expand=fields(`$select=$select)" }).fields
    $want = $written[$id]
    foreach ($k in $want.Keys) {
        $got = $back[$k]
        if ($k -eq "DateReleased") {
            # Graph hands a date back as a DateTime; compare the UTC day.
            $gotDay = ([DateTimeOffset]$got).UtcDateTime.ToString("yyyy-MM-dd")
            if ($gotDay -ne $want[$k].Substring(0, 10)) { $bad += "item $id ${k}: '$gotDay' (wrote '$($want[$k])')" }
        } else {
            $gotText = "$got" -replace "\r\n", "`n"
            if ($gotText -ne $want[$k]) { $bad += "item $id ${k}: '$gotText' (wrote '$($want[$k])')" }
        }
    }
}
if ($bad) {
    Write-Host "  These did NOT read back as written:" -ForegroundColor Red
    $bad | ForEach-Object { Write-Host "    $_" -ForegroundColor Red }
} else {
    Write-Host "  All $($written.Count) added products read back exactly as written." -ForegroundColor Green
}

# ---------------------------------------------------------------------------
# Summary
# ---------------------------------------------------------------------------

Write-Host "`n=== Done ===" -ForegroundColor Cyan
Write-Host "  Added $($written.Count), already there $($existing.Count), failed $($failed.Count), skipped $($skipped.Count)" -ForegroundColor Green
if ($failed) { $failed | ForEach-Object { Write-Host "    FAILED $_" -ForegroundColor Red } }
if ($skipped) {
    $example = ($skipped.Row | ForEach-Object { '{0} = "..."' -f $_ }) -join "; "
    Write-Host "  Skipped rows need a name: re-run with -TitleOverrides @{ $example }" -ForegroundColor Yellow
}
Write-Host "`n  List id: $listId" -ForegroundColor Green
Write-Host "  Site contents: $siteUrl/_layouts/15/viewlsts.aspx" -ForegroundColor Gray
Write-Host "  The old list defaulted Date Released to today and had a default contact;" -ForegroundColor Gray
Write-Host "  neither default is set here. Add them in List settings if wanted." -ForegroundColor Gray
