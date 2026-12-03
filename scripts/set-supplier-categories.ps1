#Requires -Version 7
<#
.SYNOPSIS
    Sets every supplier's Category and Sub-Categories on the Suppliers List
    (Altronic_PMO) from Supply Chain's reviewed file - REPLACING what is there.

.DESCRIPTION
    Supply Chain (Teresa Yurcich-Shannon) reviewed all 531 suppliers and gave
    each one Category and up to three Sub-Categories (2026-12-03). The columns:

      Category       a NEW single-choice column (internal name Category).
      Sub-Category   the existing CoreCompetency column - already multi-choice
                     (checkBoxes) - shown as "Sub-Category". Its internal name
                     does not change, so ARC, SharePoint views and anything
                     reporting off the list keep working.

    A Sub-Category is NOT a child of the Category: the same Sub-Category sits
    under many Categories (Repair- and Spare parts under nine). So both
    columns are flat lists.

    THE FILE is a CSV with the columns ID, BP, Supplier, Category,
    Sub-Category, Sub-Category 2, Sub-Category 3 - the Suppliers sheet of
    "Completed Categories - cleaned.xlsx", saved as CSV. Other columns are
    ignored. It holds supplier names, so it must be OUTSIDE the repo (public).

    Three steps, each a test run until -Apply. -WhatIf (or leaving off
    -Apply) writes NOTHING to SharePoint; it writes a review CSV beside the
    input showing, per supplier, what it is now and what it would become.

      1. .\set-supplier-categories.ps1 -SetupColumns -Csv <file> -WhatIf
         .\set-supplier-categories.ps1 -SetupColumns -Csv <file> -Apply
         Creates the Category column (single choice, indexed, no fill-in
         values) with the file's Categories; adds the file's Sub-Categories
         to CoreCompetency's choices (never removes one here); shows
         CoreCompetency as "Sub-Category". Reads every change back.

      2. .\set-supplier-categories.ps1 -Csv <file> -WhatIf
         .\set-supplier-categories.ps1 -Csv <file> -Apply -Limit 5
         .\set-supplier-categories.ps1 -Csv <file> -Apply
         Sets each supplier's Category and Sub-Categories to EXACTLY what the
         file says - a value already there is replaced, and a supplier with
         no Sub-Category in the file has CoreCompetency cleared. Rules:
           - A row with no Category is left alone (Gallagher, the Test row).
           - The row's ID must still be the supplier with that BP number,
             re-read just before the write.
           - Every value must be a choice the column declares; one that isn't
             refuses the whole row, so a supplier is never half-set. A test
             run counts a value step 1 will add as valid, and says so.
           - A supplier already matching the file is not written.
           - ONE PATCH per supplier: Category as a string, CoreCompetency as
             an array WITH its Collection(Edm.String) annotation (a bare
             array is a 400). Read back and compared.
           - Suppliers on the list but not in the file are listed, untouched.

      3. .\set-supplier-categories.ps1 -TidyChoices -Csv <file> -WhatIf
         .\set-supplier-categories.ps1 -TidyChoices -Csv <file> -Apply
         AFTER step 2: removes, from both columns, every choice that no
         supplier holds and the file doesn't use - the old Core Competency
         spellings (IC, PCB/PCBA, Labels, ...) the file replaced. A choice a
         supplier holds is never removed.

    Sign-in: Graph through Microsoft.Graph.Authentication (Sites.Manage.All
    for -Apply, Sites.Read.All for a test run). RUN IN YOUR OWN TERMINAL -
    the sign-in is interactive; -DeviceCode if the window never appears.

.EXAMPLE
    $f = "C:\Working_Dir\ProcessImprovement\Arc\SAP Data\Supplier Eval\Completed Categories - cleaned.csv"
    .\set-supplier-categories.ps1 -SetupColumns -Csv $f -WhatIf
    .\set-supplier-categories.ps1 -Csv $f -WhatIf
#>

[CmdletBinding(SupportsShouldProcess)]
param(
    [Parameter(Mandatory)][string]$Csv,
    [switch]$SetupColumns,
    [switch]$TidyChoices,
    [switch]$Apply,
    # Load step: stop after this many writes (try a few first).
    [int]$Limit = 0,
    [switch]$DeviceCode,
    [string]$CategoryColumn = "Category"
)

$ErrorActionPreference = "Stop"

# -WhatIf (or no -Apply) is a test run. The preference is cleared so the
# cmdlets the script calls (Export-Csv, Graph) behave normally - the script
# itself decides what is written, through $DryRun.
$DryRun = [bool]$WhatIfPreference -or -not $Apply
$WhatIfPreference = $false

if ($SetupColumns -and $TidyChoices) { throw "Pass -SetupColumns OR -TidyChoices, not both (neither = load the file)." }

$siteId = "coopermachineryservices.sharepoint.com,915a6183-2b71-4dfd-a8b9-181126dfbe78,3eb6cb9c-6535-4c69-a8d7-e90b2f90a9eb"
$listId = "7e4dc4a4-40bf-4abd-a939-1c5d313526d0"   # Suppliers List
$graph = "https://graph.microsoft.com/v1.0/sites/$siteId/lists/$listId"
$SubColumn = "CoreCompetency"
$SubDisplayName = "Sub-Category"
$SubHeaders = @("Sub-Category", "Sub-Category 2", "Sub-Category 3")

function Normalize([string]$s) { (($s ?? "") -replace "\s+", " ").Trim().ToLowerInvariant() }
function Strip-Zeros([string]$s) { (($s ?? "").Trim()) -replace "^0+", "" }
function Clean([string]$s) { (($s ?? "") -replace "\s+", " ").Trim() }

# =============================================================================
# The file
# =============================================================================
$csvPath = (Resolve-Path $Csv).Path
$repo = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
if ($csvPath.StartsWith($repo, [System.StringComparison]::OrdinalIgnoreCase)) {
    throw "The file is inside the repo ($repo). It holds supplier names and the repo is public - keep it outside."
}
$raw = @(Import-Csv -Path $csvPath)
foreach ($h in @("ID", "BP", "Supplier", "Category", "Sub-Category")) {
    if (-not ($raw.Count -and $raw[0].PSObject.Properties.Name -contains $h)) {
        throw "The file has no '$h' column. Save the Suppliers sheet of 'Completed Categories - cleaned.xlsx' as CSV."
    }
}

$rows = [System.Collections.Generic.List[object]]::new()
$ids = @{}
$problems = @()
foreach ($r in $raw) {
    $id = "$($r.ID)".Trim()
    if (-not $id) { continue }
    if ($id -notmatch '^\d+$') { $problems += "ID '$id' ($($r.Supplier)) is not a list item id"; continue }
    if ($ids.ContainsKey($id)) { $problems += "ID $id is on more than one row"; continue }
    $ids[$id] = $true
    $cat = Clean $r.Category
    $subs = [System.Collections.Generic.List[string]]::new()
    foreach ($h in $SubHeaders) {
        $v = Clean ($r.PSObject.Properties.Name -contains $h ? $r.$h : "")
        if ($v -and (Normalize $v) -ne (Normalize $cat) -and -not ($subs | Where-Object { (Normalize $_) -eq (Normalize $v) })) { $subs.Add($v) }
    }
    $rows.Add([pscustomobject]@{ Id = $id; Bp = Strip-Zeros "$($r.BP)"; Name = "$($r.Supplier)".Trim(); Category = $cat; Subs = @($subs) })
}
if ($problems.Count) { $problems | ForEach-Object { Write-Host "  $_" -ForegroundColor Red }; throw "Fix the file first - nothing was read from or written to SharePoint." }

# The file's values, one spelling each. Two spellings of one value (case or
# spacing) would become two choices.
function Get-FileValues([string[]]$values, [string]$what) {
    $map = [ordered]@{}
    foreach ($v in $values) {
        if (-not $v) { continue }
        $k = Normalize $v
        if ($map.Contains($k) -and $map[$k] -cne $v) { throw "The file spells a $what two ways: '$($map[$k])' and '$v'. Pick one." }
        $map[$k] = $v
    }
    return $map
}
$fileCats = Get-FileValues @($rows | ForEach-Object { $_.Category }) "Category"
$fileSubs = Get-FileValues @($rows | ForEach-Object { $_.Subs }) "Sub-Category"
Write-Host ("File: {0} suppliers, {1} with a Category; {2} Categories, {3} Sub-Categories." -f `
    $rows.Count, @($rows | Where-Object Category).Count, $fileCats.Count, $fileSubs.Count) -ForegroundColor Cyan

# =============================================================================
# SharePoint
# =============================================================================
Import-Module Microsoft.Graph.Authentication
$scope = $DryRun ? "Sites.Read.All" : "Sites.Manage.All"
$ctx = Get-MgContext
if (-not $ctx -or ($ctx.Scopes -notcontains $scope -and $ctx.Scopes -notcontains "Sites.Manage.All")) {
    Write-Host "Signing in to Graph ($scope)..." -ForegroundColor Cyan
    if ($DeviceCode) { Connect-MgGraph -Scopes $scope -UseDeviceCode -NoWelcome } else { Connect-MgGraph -Scopes $scope -NoWelcome }
}
if ($DryRun) { Write-Host "`n*** TEST RUN - nothing is written to SharePoint (add -Apply to write) ***`n" -ForegroundColor Yellow }
else { Write-Host "`n*** -Apply: writing to the Suppliers List ***`n" -ForegroundColor Magenta }

function Get-Columns {
    $cols = Invoke-MgGraphRequest -Method GET -Uri "$graph/columns"
    $sub = $cols.value | Where-Object { $_.name -eq $SubColumn }
    if (-not $sub) { throw "The Suppliers List has no $SubColumn column." }
    if ($sub.choice.displayAs -ne "checkBoxes") {
        throw "$SubColumn is not a multi-choice (checkBoxes) column (displayAs = '$($sub.choice.displayAs)'). Stopping."
    }
    $cat = $cols.value | Where-Object { $_.name -eq $CategoryColumn }
    if ($cat) {
        if (-not $cat.choice) { throw "The Suppliers List already has a '$CategoryColumn' column that is not a choice column. Stopping - pick another name with -CategoryColumn." }
        if ($cat.choice.displayAs -eq "checkBoxes") { throw "'$CategoryColumn' is a multi-choice column; Category is one value per supplier. Stopping." }
    } else {
        $clash = $cols.value | Where-Object { $_.displayName -eq "Category" -and $_.name -ne $CategoryColumn }
        if ($clash) { throw "Another column is already shown as 'Category' (internal name $($clash.name)). Stopping." }
    }
    return @{ Sub = $sub; Cat = $cat }
}
function Choice-Map($col) {
    $m = @{}
    if ($col) { foreach ($c in $col.choice.choices) { $m[(Normalize $c)] = $c } }
    return $m
}
function Get-Suppliers([bool]$withCategory) {
    $select = "CompanyName,BusinessPartnerNumber,$SubColumn" + ($withCategory ? ",$CategoryColumn" : "")
    $uri = "$graph/items?`$expand=fields(`$select=$select)&`$top=999"
    $all = @{}
    while ($uri) {
        $page = Invoke-MgGraphRequest -Method GET -Uri $uri
        foreach ($i in $page.value) { $all["$($i.id)"] = $i.fields }
        $uri = $page["@odata.nextLink"]
    }
    return $all
}
function Get-Subs($fields) {
    $v = $fields.$SubColumn
    if ($null -eq $v) { return @() }
    return @($v | ForEach-Object { "$_" } | Where-Object { $_.Trim() })
}
function Set-Choices($col, [string[]]$choices, [string]$displayAs, [string]$displayName) {
    $body = @{ choice = @{ choices = @($choices); displayAs = $displayAs; allowTextEntry = [bool]$col.choice.allowTextEntry } }
    if ($displayName) { $body.displayName = $displayName }
    Invoke-MgGraphRequest -Method PATCH -Uri "$graph/columns/$($col.id)" -Body ($body | ConvertTo-Json -Depth 4) -ContentType "application/json" | Out-Null
    $back = Invoke-MgGraphRequest -Method GET -Uri "$graph/columns/$($col.id)"
    if ((@($back.choice.choices) -join "`n") -ne (@($choices) -join "`n")) { throw "$($col.name)'s choices didn't read back as set: $(@($back.choice.choices) -join ' | ')" }
    if ($back.choice.displayAs -ne $displayAs) { throw "$($col.name) read back as '$($back.choice.displayAs)', not $displayAs." }
    if ($displayName -and $back.displayName -ne $displayName) { throw "$($col.name) read back as '$($back.displayName)', not '$displayName'." }
}
function Sort-AZ([string[]]$v) { @($v | Sort-Object { $_.ToLowerInvariant() }) }
function Show-List([string]$label, $items, [string]$colour) {
    $items = @($items)
    Write-Host ("  {0,-9} {1}" -f $label, ($items.Count ? "($($items.Count)) " + ($items -join ', ') : "(none)")) -ForegroundColor $colour
}

$cols = Get-Columns

# =============================================================================
# STEP 1 - the columns
# =============================================================================
if ($SetupColumns) {
    # Category: create, or add the missing choices.
    Write-Host "=== $CategoryColumn (single choice) ===" -ForegroundColor Cyan
    $catNow = Choice-Map $cols.Cat
    $catAdd = @($fileCats.Keys | Where-Object { -not $catNow.ContainsKey($_) } | ForEach-Object { $fileCats[$_] })
    $catSpelt = @($fileCats.Keys | Where-Object { $catNow.ContainsKey($_) -and $catNow[$_] -cne $fileCats[$_] } |
        ForEach-Object { "'$($fileCats[$_])' (column has '$($catNow[$_])')" })
    if (-not $cols.Cat) { Write-Host "  Column doesn't exist - it will be CREATED: '$CategoryColumn', shown as Category, drop-down, indexed, no fill-in values." -ForegroundColor Green }
    Show-List "Adding" (Sort-AZ $catAdd) "Green"
    if ($catSpelt.Count) { Show-List "Spelt" $catSpelt "Yellow" }

    # Sub-Category: CoreCompetency's choices (add only) and its display name.
    Write-Host "`n=== $SubColumn (multi-choice, shown as $SubDisplayName) ===" -ForegroundColor Cyan
    $subNow = Choice-Map $cols.Sub
    $subAdd = @($fileSubs.Keys | Where-Object { -not $subNow.ContainsKey($_) } | ForEach-Object { $fileSubs[$_] })
    $subSpelt = @($fileSubs.Keys | Where-Object { $subNow.ContainsKey($_) -and $subNow[$_] -cne $fileSubs[$_] } |
        ForEach-Object { "'$($fileSubs[$_])' (column has '$($subNow[$_])')" })
    $rename = $cols.Sub.displayName -ne $SubDisplayName
    Write-Host ("  Shown as  '{0}'{1}" -f $cols.Sub.displayName, ($rename ? " -> '$SubDisplayName'" : " (already)")) -ForegroundColor ($rename ? "Green" : "DarkGray")
    Write-Host "  Now       $(@($cols.Sub.choice.choices).Count) choices"
    Show-List "Adding" (Sort-AZ $subAdd) "Green"
    if ($subSpelt.Count) { Show-List "Spelt" $subSpelt "Yellow"; Write-Host "            (the load writes the column's spelling; -TidyChoices can't fix a spelling - change it in SharePoint)" -ForegroundColor Yellow }

    if (-not $cols.Cat -or $catAdd.Count -or $subAdd.Count -or $rename) {
        if ($DryRun) { Write-Host "`nTest run - add -Apply to make these changes.`n" -ForegroundColor Yellow; return }
    } else { Write-Host "`nNothing to change.`n" -ForegroundColor Green; return }

    if (-not $cols.Cat) {
        $body = @{
            name = $CategoryColumn; displayName = "Category"; indexed = $true; enforceUniqueValues = $false
            choice = @{ choices = (Sort-AZ @($fileCats.Values)); displayAs = "dropDownMenu"; allowTextEntry = $false }
        } | ConvertTo-Json -Depth 4
        $made = Invoke-MgGraphRequest -Method POST -Uri "$graph/columns" -Body $body -ContentType "application/json"
        if ($made.name -ne $CategoryColumn) {
            throw "SharePoint created the column with the internal name '$($made.name)', not '$CategoryColumn'. ARC expects '$CategoryColumn' - tell Claude the name before going on."
        }
        $cols = Get-Columns
        if ((@($cols.Cat.choice.choices) -join "`n") -ne ((Sort-AZ @($fileCats.Values)) -join "`n")) { throw "$CategoryColumn's choices didn't read back as set." }
        if (-not $cols.Cat.indexed) { Write-Host "  Note: $CategoryColumn read back as NOT indexed - index it in List settings > Indexed columns." -ForegroundColor Yellow }
        Write-Host "`nCreated $CategoryColumn with $(@($cols.Cat.choice.choices).Count) choices and read it back." -ForegroundColor Green
    } elseif ($catAdd.Count) {
        Set-Choices $cols.Cat (Sort-AZ (@($cols.Cat.choice.choices) + $catAdd)) $cols.Cat.choice.displayAs $null
        Write-Host "`nAdded $($catAdd.Count) Category choices and read them back." -ForegroundColor Green
    }
    if ($subAdd.Count -or $rename) {
        $next = Sort-AZ (@($cols.Sub.choice.choices) + $subAdd)
        Set-Choices $cols.Sub $next "checkBoxes" ($rename ? $SubDisplayName : $null)
        Write-Host "Updated $SubColumn ($($next.Count) choices$($rename ? ", shown as $SubDisplayName" : '')) and read it back." -ForegroundColor Green
    }
    Write-Host ""
    return
}

$suppliers = Get-Suppliers ([bool]$cols.Cat)
Write-Host "Suppliers List: $($suppliers.Count) suppliers." -ForegroundColor Cyan

# =============================================================================
# STEP 3 - remove choices nobody holds and the file doesn't use
# =============================================================================
if ($TidyChoices) {
    if (-not $cols.Cat) { throw "There is no $CategoryColumn column yet - run -SetupColumns first." }
    $heldCats = @{}; $heldSubs = @{}
    foreach ($f in $suppliers.Values) {
        $c = "$($f.$CategoryColumn)"; if ($c.Trim()) { $heldCats[(Normalize $c)] = ($heldCats[(Normalize $c)] ?? 0) + 1 }
        foreach ($s in (Get-Subs $f)) { $heldSubs[(Normalize $s)] = ($heldSubs[(Normalize $s)] ?? 0) + 1 }
    }
    $changes = @()
    foreach ($spec in @(
            @{ Col = $cols.Cat; Held = $heldCats; File = $fileCats; Label = "$CategoryColumn" },
            @{ Col = $cols.Sub; Held = $heldSubs; File = $fileSubs; Label = "$SubColumn ($SubDisplayName)" })) {
        $now = @($spec.Col.choice.choices)
        $drop = @($now | Where-Object { -not $spec.Held.ContainsKey((Normalize $_)) -and -not $spec.File.Contains((Normalize $_)) })
        $unused = @($now | Where-Object { -not $spec.Held.ContainsKey((Normalize $_)) -and $spec.File.Contains((Normalize $_)) })
        Write-Host "`n=== $($spec.Label) ===" -ForegroundColor Cyan
        Write-Host "  Now       $($now.Count) choices"
        Show-List "Removing" $drop "Yellow"
        if ($unused.Count) { Show-List "Kept" $unused "DarkGray"; Write-Host "            (in the file but no supplier holds them yet - has the load run?)" -ForegroundColor DarkGray }
        if ($drop.Count) { $changes += @{ Col = $spec.Col; Next = @($now | Where-Object { $drop -notcontains $_ }) } }
    }
    if (-not $changes.Count) { Write-Host "`nNothing to remove.`n" -ForegroundColor Green; return }
    if ($DryRun) { Write-Host "`nTest run - add -Apply to remove them.`n" -ForegroundColor Yellow; return }
    foreach ($c in $changes) {
        Set-Choices $c.Col $c.Next $c.Col.choice.displayAs $null
        Write-Host "Removed from $($c.Col.name); $($c.Next.Count) choices left, read back." -ForegroundColor Green
    }
    Write-Host ""
    return
}

# =============================================================================
# STEP 2 - load the file
# =============================================================================
$catLive = Choice-Map $cols.Cat
$subLive = Choice-Map $cols.Sub
# Choices step 1 will add. A test run counts them as valid (and says so), so
# the whole load can be reviewed before SharePoint changes at all; -Apply
# refuses them, as the column would.
$catPending = @{}; $subPending = @{}
foreach ($k in $fileCats.Keys) { if (-not $catLive.ContainsKey($k)) { $catPending[$k] = $fileCats[$k] } }
foreach ($k in $fileSubs.Keys) { if (-not $subLive.ContainsKey($k)) { $subPending[$k] = $fileSubs[$k] } }
if ($catPending.Count -or $subPending.Count -or -not $cols.Cat) {
    $msg = "Not set up yet: " + $(if (-not $cols.Cat) { "the $CategoryColumn column; " } else { "" }) +
        "$($catPending.Count) Category and $($subPending.Count) Sub-Category choices."
    if ($DryRun) {
        Write-Host "$msg Counted as if -SetupColumns -Apply had run.`n" -ForegroundColor Yellow
        foreach ($k in $catPending.Keys) { $catLive[$k] = $catPending[$k] }
        foreach ($k in $subPending.Keys) { $subLive[$k] = $subPending[$k] }
    } else {
        throw "$msg Run -SetupColumns -Apply first."
    }
}

$results = [System.Collections.Generic.List[object]]::new()
$writes = 0
function Add-Result($row, [string]$outcome, [string]$catWas, [string]$subWas, [string]$note) {
    $results.Add([pscustomobject]@{
        outcome = $outcome; id = $row.Id; bp = $row.Bp; supplier = $row.Name
        categoryNow = $catWas; categoryNew = $row.Category
        subCategoriesNow = $subWas; subCategoriesNew = ($row.Subs -join "; ")
        note = $note
    })
    $colour = switch -Wildcard ($outcome) {
        "SET" { "Green" } "CHANGED" { "Green" } "WOULD*" { "Cyan" } "REFUSED*" { "Red" } "FAILED*" { "Red" } default { "DarkGray" }
    }
    $name = "$($row.Name)"; $name = $name.Substring(0, [math]::Min(34, $name.Length))
    Write-Host ("  {0,-14} {1,5}  {2,-34} {3}" -f $outcome, $row.Id, $name, $note) -ForegroundColor $colour
}

foreach ($row in $rows) {
    if (-not $row.Category) { Add-Result $row "SKIPPED" "" "" "no Category in the file - left alone"; continue }
    $f = $suppliers[$row.Id]
    if (-not $f) { Add-Result $row "SKIPPED" "" "" "item $($row.Id) is not on the Suppliers List"; continue }
    $liveBp = Strip-Zeros "$($f.BusinessPartnerNumber)"
    if ($liveBp -ne $row.Bp) { Add-Result $row "REFUSED" "" "" "item $($row.Id) is BP '$liveBp' ($($f.CompanyName)), not '$($row.Bp)'"; continue }

    # Spelled the way the column has them; one unknown value refuses the row.
    $unknown = @()
    $cat = $catLive[(Normalize $row.Category)]
    if (-not $cat) { $unknown += "Category '$($row.Category)'" }
    $subs = @(foreach ($s in $row.Subs) { $v = $subLive[(Normalize $s)]; if ($v) { $v } else { $unknown += "Sub-Category '$s'" } })
    $catWas = $cols.Cat ? "$($f.$CategoryColumn)".Trim() : ""
    $subWas = @(Get-Subs $f)
    if ($unknown.Count) { Add-Result $row "REFUSED" $catWas ($subWas -join "; ") "not a choice: $($unknown -join ', ')"; continue }

    $same = ($catWas -ceq $cat) -and ((@($subWas | Sort-Object) -join "|") -ceq (@($subs | Sort-Object) -join "|"))
    if ($same) { Add-Result $row "UNCHANGED" $catWas ($subWas -join "; ") ""; continue }
    $replacing = [bool]$catWas -or [bool]$subWas.Count
    $note = @()
    if ($subWas.Count -and -not $subs.Count) { $note += "clears Sub-Category" }
    # Each value against its OWN column: "Capacitors" is a Category the
    # Category column hasn't got yet AND a Sub-Category CoreCompetency has.
    $needs = @(@($cat | Where-Object { $catPending.ContainsKey((Normalize $_)) }) +
        @($subs | Where-Object { $subPending.ContainsKey((Normalize $_)) }))
    if ($needs.Count) { $note += "needs -SetupColumns first: $($needs -join ', ')" }

    if ($DryRun) { Add-Result $row ($replacing ? "WOULD CHANGE" : "WOULD SET") $catWas ($subWas -join "; ") ($note -join "; "); continue }
    if ($Limit -gt 0 -and $writes -ge $Limit) { Add-Result $row "NOT RUN" $catWas ($subWas -join "; ") "-Limit $Limit reached"; continue }

    # Fresh read just before the write: still this BP? What is there now?
    try {
        $item = Invoke-MgGraphRequest -Method GET -Uri "$graph/items/$($row.Id)?`$expand=fields(`$select=CompanyName,BusinessPartnerNumber,$CategoryColumn,$SubColumn)"
    } catch {
        if ("$_" -match "404|itemNotFound|NotFound") { Add-Result $row "SKIPPED" $catWas ($subWas -join "; ") "item no longer exists"; continue }
        throw
    }
    if ((Strip-Zeros "$($item.fields.BusinessPartnerNumber)") -ne $row.Bp) {
        Add-Result $row "REFUSED" $catWas ($subWas -join "; ") "item is now BP '$($item.fields.BusinessPartnerNumber)'"; continue
    }
    $catWas = "$($item.fields.$CategoryColumn)".Trim()
    $subWas = @(Get-Subs $item.fields)

    # One PATCH: a multi-choice write needs the annotation (a bare array is a
    # bare 400); [] clears it.
    $body = [ordered]@{
        $CategoryColumn            = $cat
        "$SubColumn@odata.type"    = "Collection(Edm.String)"
        $SubColumn                 = @($subs)
    } | ConvertTo-Json -Depth 4
    try {
        Invoke-MgGraphRequest -Method PATCH -Uri "$graph/items/$($row.Id)/fields" -Body $body -ContentType "application/json" | Out-Null
        $writes++
    } catch {
        Add-Result $row "FAILED" $catWas ($subWas -join "; ") "$($_.Exception.Message)"; continue
    }

    # Read it back - a 2xx is not proof the value landed.
    $back = Invoke-MgGraphRequest -Method GET -Uri "$graph/items/$($row.Id)?`$expand=fields(`$select=$CategoryColumn,$SubColumn)"
    $gotCat = "$($back.fields.$CategoryColumn)".Trim()
    $gotSubs = @(Get-Subs $back.fields | Sort-Object) -join "|"
    if ($gotCat -ceq $cat -and $gotSubs -ceq (@($subs | Sort-Object) -join "|")) {
        $done = @($note | Where-Object { $_ -notlike "needs*" }) -join "; "
        Add-Result $row ($replacing ? "CHANGED" : "SET") $catWas ($subWas -join "; ") $done
    } else {
        Add-Result $row "FAILED READBACK" $catWas ($subWas -join "; ") "reads back as: $gotCat / $($gotSubs -replace '\|', '; ')"
    }
}

# On the list but not in the file - nothing is done to them.
foreach ($id in ($suppliers.Keys | Sort-Object { [int]$_ })) {
    if ($ids.ContainsKey($id)) { continue }
    $f = $suppliers[$id]
    $row = [pscustomobject]@{ Id = $id; Bp = Strip-Zeros "$($f.BusinessPartnerNumber)"; Name = "$($f.CompanyName)"; Category = ""; Subs = @() }
    Add-Result $row "NOT IN FILE" ($cols.Cat ? "$($f.$CategoryColumn)".Trim() : "") ((Get-Subs $f) -join "; ") "on the Suppliers List but not in the file - left alone"
}

$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$resultFile = Join-Path (Split-Path $csvPath) ("{0} - {1} {2}.csv" -f [System.IO.Path]::GetFileNameWithoutExtension($csvPath), ($DryRun ? "test run" : "applied"), $stamp)
$results | Export-Csv -Path $resultFile -NoTypeInformation -Encoding utf8BOM

Write-Host "`n=== Summary ===" -ForegroundColor Cyan
$results | Group-Object outcome | Sort-Object Name | ForEach-Object { Write-Host ("  {0,-16} {1}" -f $_.Name, $_.Count) }
$landing = @($results | Where-Object { $_.outcome -in "WOULD SET", "WOULD CHANGE", "SET", "CHANGED" })
if ($landing.Count) {
    Write-Host "`n  Suppliers per Category ($($DryRun ? 'would be set' : 'set')):" -ForegroundColor Cyan
    $landing | Group-Object categoryNew | Sort-Object Count -Descending |
        ForEach-Object { Write-Host ("    {0,4}  {1}" -f $_.Count, $_.Name) }
}
Write-Host "`nWrote $resultFile" -ForegroundColor Green
if ($DryRun) { Write-Host "Test run - nothing was written. Review that file, then run again with -Apply (try -Limit 5 first).`n" -ForegroundColor Yellow }
else { Write-Host "Next: -TidyChoices -WhatIf to see the old choices nobody holds now.`n" }
