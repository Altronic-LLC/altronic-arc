<#
.SYNOPSIS
    Creates the Shop Floor board's lists on Altronic_PMO (Operations):
    "SFB Claims", "SFB Work Center Settings" and "SFB Areas". Idempotent;
    -WhatIf reports only.

.DESCRIPTION
    One row per job an operator starts at a work center kiosk. The handoff's
    APP_CONTRACT §6 is the spec; the column names are the contract with ARC
    AND with the Fabric pipeline that will copy this list into the warehouse,
    so keep them stable once created.

      SFB Claims   Title (shown "Claim" - "<order> · <op> · <badge>", set by ARC),
                   ORDER_OP_KEY (indexed), ORDER_NO, OPERATION,
                   WORK_CENTER (indexed), BADGE_ID, EMPLOYEE_NAME, DEVICE_ID,
                   FINISHED_UTC (indexed), FINISH_REASON (choice: finished /
                   switched / stale / released), CLOSED_BY,
                   OPEN_JOB_KEY (UNIQUE, indexed), OPEN_BADGE_KEY (UNIQUE, indexed),
                   CLAIM_STATE (indexed: open / closed - added 2026-11-12;
                   RE-RUN this script on a list made before that)
                   STARTED_UTC is the item's own Created (server time).

      SFB Work Center Settings   (added 2026-11-12) the automatic close of
                   jobs left running. Title = a work center number, or DEFAULT
                   for every work center without a row of its own;
                   CleanupEnabled (yes/no), CloseAfterHours (number, blank =
                   the default's), Note; ShiftsPerDay (number 1-3, blank = the
                   default's - added 2026-11-18, RE-RUN this script on a list
                   made before that; ARC reads without it until then). Seeded
                   with DEFAULT = on, 16 hours, 1 shift, ONLY while the list
                   is empty; a re-run fills in DEFAULT's ShiftsPerDay = 1 only
                   if it is blank. ShiftTimes (multi-line plain text, one line
                   per shift "06:00-15:00", read from the DEFAULT row only -
                   added 2026-11-19, re-run as above): a re-run fills in
                   DEFAULT's with the starting shifts (6-3, 2-11, 10 PM-9 AM)
                   only if it is blank. JobsAtOnce (number 1-50, blank = the
                   default's - added 2026-11-19, re-run as above): how many
                   jobs a work center runs side by side; a re-run fills in
                   DEFAULT's = 1 only if it is blank. Managed by ARC admins on
                   /operations/shop-floor/settings; give everyone READ and
                   only ARC admins EDIT in SharePoint - that permission is
                   the real boundary.

      SFB Areas    (added 2026-11-13) groups of work centers and the
                   supervisors who look after them. Title = the area's name;
                   WorkCenters (plain text, one code per line - a work center
                   may be in several areas); Supervisors (plain text,
                   "Name <email>" per line, picked in ARC from the directory);
                   SortOrder (number). Managed by ARC admins on
                   /operations/shop-floor/settings; everyone READ, ARC admins
                   EDIT. No seed - ARC shows the whole plant until an area exists.
                   BuildRequests (yes/no, added 2026-12-02): its supervisors -
                   the Manufacturing Engineer - open ARC's build-request page;
                   work centers are optional on such an area. Re-run to add it
                   to a list made before then.

    THE LOCK: SharePoint refuses a second item carrying a value already held
    in an "Enforce unique values" column. So:

      Start   creates a row with OPEN_JOB_KEY = ORDER_OP_KEY and
              OPEN_BADGE_KEY = BADGE_ID. A second Start on the same job (or by
              the same badge) is refused by SharePoint itself.
      Finish  PATCHes OPEN_JOB_KEY to ORDER_OP_KEY#<item id> (and the badge
              key the same way) - still unique, and the job is free again.

    Unique columns must be INDEXED, and both are set here at creation, while
    the list is empty (SharePoint can't add the constraint once duplicates
    exist).

    After creating, this script writes and reads back every column with a
    throwaway row, then tries ONE duplicate create and prints what SharePoint
    answers. That single try is NOT the lock test - two creates at the same
    moment are. Run the dev page for that:

        npm run dev  ->  http://localhost:5173/dev/shop-floor-lock-test

    RUN IN YOUR OWN TERMINAL - the sign-in is interactive.

.EXAMPLE
    .\create-shop-floor-lists.ps1 -WhatIf
    .\create-shop-floor-lists.ps1
#>

[CmdletBinding()]
param(
    [switch]$WhatIf,
    [switch]$DeviceCode
)

$ErrorActionPreference = "Stop"
Import-Module Microsoft.Graph.Authentication

$siteId = "coopermachineryservices.sharepoint.com,915a6183-2b71-4dfd-a8b9-181126dfbe78,3eb6cb9c-6535-4c69-a8d7-e90b2f90a9eb"
$graph = "https://graph.microsoft.com/v1.0/sites/$siteId"
$CLAIMS_NAME = "SFB Claims"
$SETTINGS_NAME = "SFB Work Center Settings"
$AREAS_NAME = "SFB Areas"

$text = @{ maxLength = 255 }

$claimColumns = @(
    @{ name = "ORDER_OP_KEY"; displayName = "ORDER_OP_KEY"; text = $text; indexed = $true
       description = "SAP order + internal op counter, from Fabric shopfloor.schedule. Opaque - never parsed." },
    @{ name = "ORDER_NO"; displayName = "ORDER_NO"; text = $text },
    @{ name = "OPERATION"; displayName = "OPERATION"; text = $text },
    @{ name = "WORK_CENTER"; displayName = "WORK_CENTER"; text = $text; indexed = $true },
    @{ name = "BADGE_ID"; displayName = "BADGE_ID"; text = $text
       description = "The operator's employee number (badge), six digits." },
    @{ name = "EMPLOYEE_NAME"; displayName = "EMPLOYEE_NAME"; text = $text },
    @{ name = "DEVICE_ID"; displayName = "DEVICE_ID"; text = $text },
    @{ name = "FINISHED_UTC"; displayName = "FINISHED_UTC"; indexed = $true
       dateTime = @{ format = "dateTime"; displayAs = "standard" }
       description = "Blank while the job is running." },
    @{ name = "FINISH_REASON"; displayName = "FINISH_REASON"
       choice = @{ allowTextEntry = $false; displayAs = "dropDownMenu"; choices = @("finished", "switched", "stale", "released") } },
    @{ name = "CLOSED_BY"; displayName = "CLOSED_BY"; text = $text
       description = "Badge of whoever closed it, when not the operator (a supervisor release)." },
    @{ name = "OPEN_JOB_KEY"; displayName = "OPEN_JOB_KEY"; text = $text; indexed = $true; enforceUniqueValues = $true
       description = "THE LOCK. = ORDER_OP_KEY while running; ORDER_OP_KEY#<id> once closed." },
    @{ name = "OPEN_BADGE_KEY"; displayName = "OPEN_BADGE_KEY"; text = $text; indexed = $true; enforceUniqueValues = $true
       description = "One job per operator. = BADGE_ID while running; BADGE_ID#<id> once closed." },
    @{ name = "CLAIM_STATE"; displayName = "CLAIM_STATE"; text = $text; indexed = $true
       description = "open while the job runs, closed after. INDEXED: the kiosks read the open claims by it every few seconds." }
)

$settingsColumns = @(
    @{ name = "CleanupEnabled"; displayName = "Cleanup on"; boolean = @{}
       description = "Close a job left running past CloseAfterHours automatically (the kiosks do it)." },
    @{ name = "CloseAfterHours"; displayName = "Close after (hours)"; number = @{ decimalPlaces = "none"; minimum = 1; maximum = 720 }
       description = "Blank = the DEFAULT row's hours." },
    @{ name = "ShiftsPerDay"; displayName = "Shifts a day"; number = @{ decimalPlaces = "none"; minimum = 1; maximum = 3 }
       description = "1, 2 or 3 shifts a day - for the at-risk rule. Blank = the DEFAULT row's." },
    @{ name = "ShiftTimes"; displayName = "Shift times"; text = @{ allowMultipleLines = $true; textType = "plain" }
       description = "DEFAULT row only: one line per shift, 24-hour plant time, e.g. 06:00-15:00. An end before the start runs past midnight." },
    @{ name = "JobsAtOnce"; displayName = "Jobs at once"; number = @{ decimalPlaces = "none"; minimum = 1; maximum = 50 }
       description = "How many jobs the work center runs side by side (1 for a machine, the technicians for a bench area) - for the at-risk rule. Blank = the DEFAULT row's." },
    @{ name = "Note"; displayName = "Note"; text = @{ allowMultipleLines = $true; textType = "plain" } }
)

# The starting shifts (Tim, 2026-11-19): day 6 AM-3 PM, 2nd 2 PM-11 PM, overnight 10 PM-9 AM.
$STARTING_SHIFT_TIMES = "06:00-15:00`n14:00-23:00`n22:00-09:00"

$areaColumns = @(
    @{ name = "WorkCenters"; displayName = "Work centers"; text = @{ allowMultipleLines = $true; textType = "plain" }
       description = "SAP work center codes, one per line." },
    @{ name = "Supervisors"; displayName = "Supervisors"; text = @{ allowMultipleLines = $true; textType = "plain" }
       description = "One 'Name <email>' per line. Picked in ARC from the staff directory." },
    @{ name = "SortOrder"; displayName = "Order"; number = @{ decimalPlaces = "none" } },
    @{ name = "BuildRequests"; displayName = "Build requests"; boolean = @{}
       description = "Yes = its supervisors (the Manufacturing Engineer) see ARC's build-request page. Work centers optional." }
)

# --- auth -------------------------------------------------------------------
$ctx = Get-MgContext
if (-not $ctx -or $ctx.Scopes -notcontains "Sites.Manage.All") {
    Write-Host "Signing in for write access (Sites.Manage.All)..." -ForegroundColor Cyan
    if ($DeviceCode) { Connect-MgGraph -Scopes "Sites.Manage.All" -UseDeviceCode -NoWelcome }
    else             { Connect-MgGraph -Scopes "Sites.Manage.All" -NoWelcome }
}
if ($WhatIf) { Write-Host "`n*** -WhatIf: nothing will be changed ***" -ForegroundColor Magenta }

# --- find the list (paged: an unpaged call silently returns a subset) --------
$found = @{}
$uri = "$graph/lists?`$select=id,displayName&`$top=200"
while ($uri) {
    $page = Invoke-MgGraphRequest -Method GET -Uri $uri
    foreach ($l in $page.value) { $found[$l.displayName] = $l.id }
    $uri = $page["@odata.nextLink"]
}

Write-Host "`n=== $CLAIMS_NAME ===" -ForegroundColor Cyan
$claimsId = $found[$CLAIMS_NAME]
if ($claimsId) {
    Write-Host "  EXISTS  $CLAIMS_NAME ($claimsId)" -ForegroundColor Yellow
} elseif ($WhatIf) {
    Write-Host "  WOULD CREATE  $CLAIMS_NAME with $($claimColumns.Count) columns" -ForegroundColor Cyan
} else {
    Write-Host "  CREATE  $CLAIMS_NAME..." -ForegroundColor Green
    $body = @{ displayName = $CLAIMS_NAME; list = @{ template = "genericList" } } | ConvertTo-Json -Depth 4
    $claimsId = (Invoke-MgGraphRequest -Method POST -Uri "$graph/lists" -Body $body -ContentType "application/json")["id"]
}

if ($claimsId) {
    $have = (Invoke-MgGraphRequest -Method GET -Uri "$graph/lists/$claimsId/columns").value
    foreach ($c in $claimColumns) {
        $existing = $have | Where-Object { $_["name"] -eq $c.name }
        if (-not $existing) {
            if ($WhatIf) { Write-Host "    WOULD ADD  $($c.name)" -ForegroundColor Cyan; continue }
            Invoke-MgGraphRequest -Method POST -Uri "$graph/lists/$claimsId/columns" `
                -Body ($c | ConvertTo-Json -Depth 6) -ContentType "application/json" | Out-Null
            Write-Host "    added      $($c.name)" -ForegroundColor Green
            continue
        }
        # An existing column missing its index or its unique constraint is fixed
        # here - the lock does nothing without them.
        $patch = @{}
        if ($c.indexed -and -not $existing["indexed"]) { $patch.indexed = $true }
        if ($c.enforceUniqueValues -and -not $existing["enforceUniqueValues"]) { $patch.enforceUniqueValues = $true }
        if ($patch.Count -gt 0) {
            if ($WhatIf) { Write-Host "    WOULD SET  $($c.name): $($patch.Keys -join ', ')" -ForegroundColor Cyan; continue }
            Invoke-MgGraphRequest -Method PATCH -Uri "$graph/lists/$claimsId/columns/$($existing["id"])" `
                -Body ($patch | ConvertTo-Json) -ContentType "application/json" | Out-Null
            Write-Host "    set        $($c.name): $($patch.Keys -join ', ')" -ForegroundColor Green
        }
    }

    # Title: app-set, so nobody types it.
    $title = (Invoke-MgGraphRequest -Method GET -Uri "$graph/lists/$claimsId/columns").value |
        Where-Object { $_["name"] -eq "Title" }
    if (-not $WhatIf) {
        Invoke-MgGraphRequest -Method PATCH -Uri "$graph/lists/$claimsId/columns/$($title["id"])" `
            -Body (@{ displayName = "Claim"; required = $false } | ConvertTo-Json) -ContentType "application/json" | Out-Null
        Write-Host "    Title shown as 'Claim'" -ForegroundColor Green
    }

    # --- confirm the two lock columns really are unique + indexed ------------
    $cols = (Invoke-MgGraphRequest -Method GET -Uri "$graph/lists/$claimsId/columns").value
    foreach ($n in @("OPEN_JOB_KEY", "OPEN_BADGE_KEY")) {
        $col = $cols | Where-Object { $_["name"] -eq $n }
        if (-not $col) { if (-not $WhatIf) { Write-Host "  $n is MISSING" -ForegroundColor Red }; continue }
        $ok = $col["indexed"] -and $col["enforceUniqueValues"]
        $colour = if ($ok) { "Green" } else { "Red" }
        Write-Host ("  {0}: indexed={1} enforceUniqueValues={2}" -f $n, $col["indexed"], $col["enforceUniqueValues"]) -ForegroundColor $colour
    }
}

# --- SFB Work Center Settings ------------------------------------------------
Write-Host "`n=== $SETTINGS_NAME ===" -ForegroundColor Cyan
$settingsId = $found[$SETTINGS_NAME]
if ($settingsId) {
    Write-Host "  EXISTS  $SETTINGS_NAME ($settingsId)" -ForegroundColor Yellow
} elseif ($WhatIf) {
    Write-Host "  WOULD CREATE  $SETTINGS_NAME with $($settingsColumns.Count) columns + the DEFAULT row (on, 16 h, 1 shift)" -ForegroundColor Cyan
} else {
    Write-Host "  CREATE  $SETTINGS_NAME..." -ForegroundColor Green
    $body = @{ displayName = $SETTINGS_NAME; list = @{ template = "genericList" } } | ConvertTo-Json -Depth 4
    $settingsId = (Invoke-MgGraphRequest -Method POST -Uri "$graph/lists" -Body $body -ContentType "application/json")["id"]
}

if ($settingsId) {
    $have = (Invoke-MgGraphRequest -Method GET -Uri "$graph/lists/$settingsId/columns").value
    foreach ($c in $settingsColumns) {
        if ($have | Where-Object { $_["name"] -eq $c.name }) { continue }
        if ($WhatIf) { Write-Host "    WOULD ADD  $($c.name)" -ForegroundColor Cyan; continue }
        Invoke-MgGraphRequest -Method POST -Uri "$graph/lists/$settingsId/columns" `
            -Body ($c | ConvertTo-Json -Depth 6) -ContentType "application/json" | Out-Null
        Write-Host "    added      $($c.name)" -ForegroundColor Green
    }
    $titleCol = (Invoke-MgGraphRequest -Method GET -Uri "$graph/lists/$settingsId/columns").value |
        Where-Object { $_["name"] -eq "Title" }
    if (-not $WhatIf) {
        Invoke-MgGraphRequest -Method PATCH -Uri "$graph/lists/$settingsId/columns/$($titleCol["id"])" `
            -Body (@{ displayName = "Work center" } | ConvertTo-Json) -ContentType "application/json" | Out-Null

        # Seed DEFAULT only while the list is EMPTY: after that the list is
        # the source of truth, and a re-run must not put back a row an admin
        # changed or removed.
        $rows = Invoke-MgGraphRequest -Method GET -Uri "$graph/lists/$settingsId/items?`$top=1"
        if ($rows.value.Count -eq 0) {
            Invoke-MgGraphRequest -Method POST -Uri "$graph/lists/$settingsId/items" -ContentType "application/json" `
                -Body (@{ fields = @{ Title = "DEFAULT"; CleanupEnabled = $true; CloseAfterHours = 16; ShiftsPerDay = 1
                                      ShiftTimes = $STARTING_SHIFT_TIMES; JobsAtOnce = 1
                                      Note = "Every work center without a row of its own." } } | ConvertTo-Json -Depth 4) | Out-Null
            Write-Host "    seeded     DEFAULT = on, 16 hours, 1 shift, the starting shift times, 1 job at a time" -ForegroundColor Green
        } else {
            # A list made before ShiftsPerDay / ShiftTimes / JobsAtOnce: fill DEFAULT's in,
            # but only where BLANK - never over a value an admin set.
            $all = Invoke-MgGraphRequest -Method GET -Uri "$graph/lists/$settingsId/items?`$expand=fields(`$select=Title,ShiftsPerDay,ShiftTimes,JobsAtOnce)&`$top=999"
            $def = $all.value | Where-Object { "$($_.fields["Title"])".Trim().ToUpper() -eq "DEFAULT" } | Select-Object -First 1
            if ($def -and -not $def.fields["ShiftsPerDay"]) {
                Invoke-MgGraphRequest -Method PATCH -Uri "$graph/lists/$settingsId/items/$($def.id)/fields" -ContentType "application/json" `
                    -Body (@{ ShiftsPerDay = 1 } | ConvertTo-Json) | Out-Null
                Write-Host "    set        DEFAULT ShiftsPerDay = 1 (it was blank)" -ForegroundColor Green
            }
            if ($def -and -not "$($def.fields["ShiftTimes"])".Trim()) {
                Invoke-MgGraphRequest -Method PATCH -Uri "$graph/lists/$settingsId/items/$($def.id)/fields" -ContentType "application/json" `
                    -Body (@{ ShiftTimes = $STARTING_SHIFT_TIMES } | ConvertTo-Json) | Out-Null
                Write-Host "    set        DEFAULT ShiftTimes = the starting shifts (they were blank)" -ForegroundColor Green
            }
            if ($def -and -not $def.fields["JobsAtOnce"]) {
                Invoke-MgGraphRequest -Method PATCH -Uri "$graph/lists/$settingsId/items/$($def.id)/fields" -ContentType "application/json" `
                    -Body (@{ JobsAtOnce = 1 } | ConvertTo-Json) | Out-Null
                Write-Host "    set        DEFAULT JobsAtOnce = 1 (it was blank)" -ForegroundColor Green
            }
        }

        # Write and read back each column with a throwaway row.
        $probe = @{ Title = "VERIFY"; CleanupEnabled = $false; CloseAfterHours = 48; ShiftsPerDay = 2
                    ShiftTimes = "05:30-14:00`n22:00-06:30"; JobsAtOnce = 6; Note = "verify" }
        $row = Invoke-MgGraphRequest -Method POST -Uri "$graph/lists/$settingsId/items" -ContentType "application/json" `
            -Body (@{ fields = $probe } | ConvertTo-Json -Depth 4)
        $back = Invoke-MgGraphRequest -Method GET -Uri "$graph/lists/$settingsId/items/$($row.id)?`$expand=fields"
        $bad = @()
        foreach ($k in $probe.Keys) {
            # SharePoint may hand a multi-line value back with CRLF.
            if (("$($back.fields[$k])" -replace "`r", "") -ne "$($probe[$k])") { $bad += "$k = '$($back.fields[$k])' (wrote '$($probe[$k])')" }
        }
        Invoke-MgGraphRequest -Method DELETE -Uri "$graph/lists/$settingsId/items/$($row.id)" | Out-Null
        if ($bad) {
            Write-Host "  These did NOT read back as written:" -ForegroundColor Red
            $bad | ForEach-Object { Write-Host "    $_" -ForegroundColor Red }
        } else {
            Write-Host "  Every settings column wrote and read back correctly (test row deleted)." -ForegroundColor Green
        }
    }
}

# --- SFB Areas ---------------------------------------------------------------
Write-Host "`n=== $AREAS_NAME ===" -ForegroundColor Cyan
$areasId = $found[$AREAS_NAME]
if ($areasId) {
    Write-Host "  EXISTS  $AREAS_NAME ($areasId)" -ForegroundColor Yellow
} elseif ($WhatIf) {
    Write-Host "  WOULD CREATE  $AREAS_NAME with $($areaColumns.Count) columns" -ForegroundColor Cyan
} else {
    Write-Host "  CREATE  $AREAS_NAME..." -ForegroundColor Green
    $body = @{ displayName = $AREAS_NAME; list = @{ template = "genericList" } } | ConvertTo-Json -Depth 4
    $areasId = (Invoke-MgGraphRequest -Method POST -Uri "$graph/lists" -Body $body -ContentType "application/json")["id"]
}

if ($areasId) {
    $have = (Invoke-MgGraphRequest -Method GET -Uri "$graph/lists/$areasId/columns").value
    foreach ($c in $areaColumns) {
        if ($have | Where-Object { $_["name"] -eq $c.name }) { continue }
        if ($WhatIf) { Write-Host "    WOULD ADD  $($c.name)" -ForegroundColor Cyan; continue }
        Invoke-MgGraphRequest -Method POST -Uri "$graph/lists/$areasId/columns" `
            -Body ($c | ConvertTo-Json -Depth 6) -ContentType "application/json" | Out-Null
        Write-Host "    added      $($c.name)" -ForegroundColor Green
    }
    if (-not $WhatIf) {
        $titleCol = (Invoke-MgGraphRequest -Method GET -Uri "$graph/lists/$areasId/columns").value |
            Where-Object { $_["name"] -eq "Title" }
        Invoke-MgGraphRequest -Method PATCH -Uri "$graph/lists/$areasId/columns/$($titleCol["id"])" `
            -Body (@{ displayName = "Area" } | ConvertTo-Json) -ContentType "application/json" | Out-Null

        # Write and read back each column with a throwaway row.
        $probe = @{ Title = "VERIFY"; WorkCenters = "90100001`n90100002"; Supervisors = "Verify Person <verify@example.com>"; SortOrder = 7; BuildRequests = $true }
        $row = Invoke-MgGraphRequest -Method POST -Uri "$graph/lists/$areasId/items" -ContentType "application/json" `
            -Body (@{ fields = $probe } | ConvertTo-Json -Depth 4)
        $back = Invoke-MgGraphRequest -Method GET -Uri "$graph/lists/$areasId/items/$($row.id)?`$expand=fields"
        $bad = @()
        foreach ($k in $probe.Keys) {
            $got = "$($back.fields[$k])" -replace "`r`n", "`n"
            if ($got -ne "$($probe[$k])") { $bad += "$k = '$got' (wrote '$($probe[$k])')" }
        }
        Invoke-MgGraphRequest -Method DELETE -Uri "$graph/lists/$areasId/items/$($row.id)" | Out-Null
        if ($bad) {
            Write-Host "  These did NOT read back as written:" -ForegroundColor Red
            $bad | ForEach-Object { Write-Host "    $_" -ForegroundColor Red }
        } else {
            Write-Host "  Every area column wrote and read back correctly (test row deleted)." -ForegroundColor Green
        }
    }
}

# --- write and read back every column, then ONE duplicate try ----------------
if (-not $WhatIf -and $claimsId) {
    Write-Host "`n=== Write/read-back check ===" -ForegroundColor Cyan
    $key = "VERIFY-" + [guid]::NewGuid().ToString("N").Substring(0, 8)
    $fields = @{
        Title = "VERIFY"; ORDER_OP_KEY = $key; ORDER_NO = "0"; OPERATION = "0000"; WORK_CENTER = "VERIFY"
        BADGE_ID = "000000"; EMPLOYEE_NAME = "verify"; DEVICE_ID = "verify"; FINISH_REASON = "released"
        CLOSED_BY = "000000"; OPEN_JOB_KEY = $key; OPEN_BADGE_KEY = "$key-BADGE"; CLAIM_STATE = "closed"
    }
    $row = Invoke-MgGraphRequest -Method POST -Uri "$graph/lists/$claimsId/items" -ContentType "application/json" `
        -Body (@{ fields = $fields } | ConvertTo-Json -Depth 4)
    Invoke-MgGraphRequest -Method PATCH -Uri "$graph/lists/$claimsId/items/$($row.id)/fields" -ContentType "application/json" `
        -Body (@{ FINISHED_UTC = "2026-01-15T14:30:00Z" } | ConvertTo-Json) | Out-Null
    $back = Invoke-MgGraphRequest -Method GET -Uri "$graph/lists/$claimsId/items/$($row.id)?`$expand=fields"
    $bad = @()
    foreach ($k in $fields.Keys) {
        if ("$($back.fields[$k])" -ne "$($fields[$k])") { $bad += "$k = '$($back.fields[$k])' (wrote '$($fields[$k])')" }
    }
    $fin = $back.fields["FINISHED_UTC"]
    $finIso = if ($fin -is [datetime]) { $fin.ToUniversalTime().ToString("yyyy-MM-ddTHH:mm") } else { "$fin".Substring(0, 16) }
    if ($finIso -ne "2026-01-15T14:30") { $bad += "FINISHED_UTC = '$fin'" }

    Write-Host "  One duplicate create (same OPEN_JOB_KEY)..." -ForegroundColor Gray
    $dupe = @{} + $fields
    $dupe.OPEN_BADGE_KEY = "$key-OTHER"
    try {
        $second = Invoke-MgGraphRequest -Method POST -Uri "$graph/lists/$claimsId/items" -ContentType "application/json" `
            -Body (@{ fields = $dupe } | ConvertTo-Json -Depth 4)
        $bad += "A DUPLICATE OPEN_JOB_KEY WAS ACCEPTED - the unique constraint isn't working"
        Invoke-MgGraphRequest -Method DELETE -Uri "$graph/lists/$claimsId/items/$($second.id)" | Out-Null
    } catch {
        Write-Host "    refused, as it should be:" -ForegroundColor Green
        Write-Host "    $($_.Exception.Message)" -ForegroundColor Gray
        if ($_.ErrorDetails.Message) { Write-Host "    $($_.ErrorDetails.Message)" -ForegroundColor Gray }
    }

    Invoke-MgGraphRequest -Method DELETE -Uri "$graph/lists/$claimsId/items/$($row.id)" | Out-Null
    if ($bad) {
        Write-Host "  These did NOT read back as written - fix before using ARC:" -ForegroundColor Red
        $bad | ForEach-Object { Write-Host "    $_" -ForegroundColor Red }
    } else {
        Write-Host "  Every column wrote and read back correctly (test row deleted)." -ForegroundColor Green
    }
}

Write-Host "`n=== Next ===" -ForegroundColor Cyan
if ($claimsId) { Write-Host "  VITE_SP_SFB_CLAIMS_LIST_ID = $claimsId" -ForegroundColor Green }
if ($settingsId) { Write-Host "  VITE_SP_SFB_SETTINGS_LIST_ID = $settingsId" -ForegroundColor Green }
if ($areasId) { Write-Host "  VITE_SP_SFB_AREAS_LIST_ID = $areasId" -ForegroundColor Green }
Write-Host "  In SharePoint: $SETTINGS_NAME and $AREAS_NAME -> Settings -> Permissions: everyone Read, ARC admins Edit." -ForegroundColor Gray
Write-Host "  Put it in .env.local, restart npm run dev, then run the lock test at" -ForegroundColor Gray
Write-Host "  http://localhost:5173/dev/shop-floor-lock-test (needs VITE_USE_MOCK=false)." -ForegroundColor Gray
