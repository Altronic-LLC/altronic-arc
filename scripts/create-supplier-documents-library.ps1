<#
.SYNOPSIS
    Creates the "Supplier Documents" document library on Altronic_PMO, for
    the SRM tool's supplier documents (NDA, W-9, Liability Certification,
    Quality Certifications, Miscellaneous).

.DESCRIPTION
    Teresa Yurcich-Shannon, 2026-12-01. ARC keeps each supplier's documents
    in this library: one folder per supplier, named "{BP number} - {Company}",
    with one folder per document type inside it. ARC makes the folders the
    first time somebody adds a file, so the library starts empty.

    This script:
      1. creates the library (template documentLibrary), unless a list with
         that name already exists — then it reports it and carries on;
      2. checks a write: makes a throwaway folder, uploads a small text file
         into it, reads it back, and deletes the folder (a 2xx alone is not
         proof);
      3. creates the top-level "W-9" folder, unless it exists. Every
         supplier's W-9s go in a folder inside it ("W-9/103832 - Arrow
         Electronics"). ARC never creates this folder itself: one made by ARC
         would be readable by everyone the library lets in;
      4. prints the library's LIST id for the repo variable
         VITE_SP_SUPPLIER_DOCUMENTS_LIST_ID, and the permission steps.

    It does NOT set permissions — Graph can't stop a library or folder
    inheriting. Do it by hand (Tim, 2026-12-02):
      - the LIBRARY: everyone in PMO reads it; Supply Chain adds and edits;
      - the W-9 FOLDER: Supply Chain and Accounting only. Its supplier
        folders inherit that, so nobody has to lock each one.
    Whoever can't see the W-9 folder gets "W-9s are kept in a restricted
    folder" on the supplier page; the other document types work as usual.

    RUN THIS IN YOUR OWN TERMINAL. The sign-in is interactive. Pass
    -DeviceCode if the browser popup can't open.

.NOTES
    Reversible: delete the library in Site contents (it goes to the recycle
    bin). Nothing else is touched.
#>

param(
    [switch]$WhatIf,
    # Use the code-and-URL flow instead of a browser popup.
    [switch]$DeviceCode
)

$ErrorActionPreference = "Stop"
Import-Module Microsoft.Graph.Authentication

$siteId = "coopermachineryservices.sharepoint.com,915a6183-2b71-4dfd-a8b9-181126dfbe78,3eb6cb9c-6535-4c69-a8d7-e90b2f90a9eb"   # Altronic_PMO
$libraryName = "Supplier Documents"

$ctx = Get-MgContext
if (-not $ctx -or $ctx.Scopes -notcontains "Sites.Manage.All") {
    Write-Host "Signing in for write access (Sites.Manage.All)..." -ForegroundColor Cyan
    if ($DeviceCode) {
        Connect-MgGraph -Scopes "Sites.Manage.All" -UseDeviceCode -NoWelcome
    } else {
        Connect-MgGraph -Scopes "Sites.Manage.All" -NoWelcome
    }
}

$base = "https://graph.microsoft.com/v1.0/sites/$siteId"

# Lists are paged - follow nextLink, or a site with many lists hides one.
Write-Host "Looking for '$libraryName'..." -ForegroundColor Cyan
$lists = @()
$uri = "$base/lists?`$select=id,displayName,name,list,webUrl&`$top=200"
while ($uri) {
    $page = Invoke-MgGraphRequest -Method GET -Uri $uri
    $lists += $page.value
    $uri = $page["@odata.nextLink"]
}
$library = $lists | Where-Object { $_["displayName"] -eq $libraryName } | Select-Object -First 1

if ($library) {
    $template = $library["list"]["template"]
    Write-Host "EXISTS  $libraryName ($($library['id'])), template $template" -ForegroundColor Yellow
    if ($template -ne "documentLibrary") {
        throw "A list called '$libraryName' exists but isn't a document library (template $template). Rename or remove it first."
    }
} elseif ($WhatIf) {
    Write-Host "WOULD CREATE  document library '$libraryName'" -ForegroundColor Cyan
    return
} else {
    Write-Host "CREATE  $libraryName..." -ForegroundColor Green
    $library = Invoke-MgGraphRequest -Method POST -Uri "$base/lists" -ContentType "application/json" `
        -Body (@{ displayName = $libraryName; list = @{ template = "documentLibrary" } } | ConvertTo-Json -Depth 4)
    Write-Host "        created ($($library['id']))" -ForegroundColor Green
}

$listId = $library["id"]
$drive = Invoke-MgGraphRequest -Method GET -Uri "$base/lists/$listId/drive?`$select=id,webUrl"
Write-Host "  drive $($drive['id'])"
Write-Host "  $($drive['webUrl'])"

if (-not $WhatIf) {
    Write-Host ""
    Write-Host "=== Write check ===" -ForegroundColor Cyan
    $driveBase = "https://graph.microsoft.com/v1.0/drives/$($drive['id'])"
    $folder = Invoke-MgGraphRequest -Method POST -Uri "$driveBase/root/children" -ContentType "application/json" `
        -Body (@{ name = "ARC check - delete me"; folder = @{}; "@microsoft.graph.conflictBehavior" = "rename" } | ConvertTo-Json -Depth 4)
    try {
        $text = "ARC write check $(Get-Date -Format o)"
        $file = Invoke-MgGraphRequest -Method PUT -Uri "$driveBase/items/$($folder['id']):/check.txt:/content" `
            -ContentType "text/plain" -Body ([System.Text.Encoding]::UTF8.GetBytes($text))
        # Read it back through the file's pre-signed download link. Graph's
        # /content answers with a redirect, which Invoke-MgGraphRequest hands
        # back as nothing.
        $item = Invoke-MgGraphRequest -Method GET -Uri "$driveBase/items/$($file['id'])"
        $downloadUrl = $item["@microsoft.graph.downloadUrl"]
        if (-not $downloadUrl) { throw "Graph gave no download link for the check file." }
        $tmp = New-TemporaryFile
        try {
            Invoke-WebRequest -Uri $downloadUrl -OutFile $tmp.FullName -UseBasicParsing | Out-Null
            $read = [System.IO.File]::ReadAllText($tmp.FullName, [System.Text.Encoding]::UTF8)
        } finally {
            Remove-Item $tmp.FullName -ErrorAction SilentlyContinue
        }
        if ($read -eq $text) {
            Write-Host "  OK      wrote a file and read it back" -ForegroundColor Green
        } else {
            Write-Host "  FAILED  read back '$read'" -ForegroundColor Red
        }
    } finally {
        Invoke-MgGraphRequest -Method DELETE -Uri "$driveBase/items/$($folder['id'])" | Out-Null
        Write-Host "  removed the check folder (it's in the recycle bin)"
    }
}

# The top-level W-9 folder. Never renamed or replaced: `fail` on a clash.
$w9Name = "W-9"
Write-Host ""
Write-Host "=== Top-level W-9 folder ===" -ForegroundColor Cyan
$driveBase = "https://graph.microsoft.com/v1.0/drives/$($drive['id'])"
$rootChildren = Invoke-MgGraphRequest -Method GET -Uri "$driveBase/root/children?`$select=id,name,folder,webUrl&`$top=999"
$w9 = $rootChildren.value | Where-Object { $_["name"] -eq $w9Name -and $_["folder"] } | Select-Object -First 1
if ($w9) {
    Write-Host "  EXISTS  $w9Name" -ForegroundColor Yellow
} elseif ($WhatIf) {
    Write-Host "  WOULD CREATE  $w9Name" -ForegroundColor Cyan
} else {
    $w9 = Invoke-MgGraphRequest -Method POST -Uri "$driveBase/root/children" -ContentType "application/json" `
        -Body (@{ name = $w9Name; folder = @{}; "@microsoft.graph.conflictBehavior" = "fail" } | ConvertTo-Json -Depth 4)
    Write-Host "  CREATED $w9Name" -ForegroundColor Green
}
if ($w9) { Write-Host "  $($w9['webUrl'])" }

Write-Host ""
Write-Host "Set the repo variable, then redeploy:" -ForegroundColor Cyan
Write-Host "  VITE_SP_SUPPLIER_DOCUMENTS_LIST_ID = $listId"
Write-Host "and add it to .env.local for npm run dev."
Write-Host ""
Write-Host "Then set permissions by hand in SharePoint (Graph can't):" -ForegroundColor Yellow
Write-Host "  1. The LIBRARY (everyone in PMO reads; Supply Chain edits):"
Write-Host "     Library settings > Permissions for this document library > Stop Inheriting Permissions,"
Write-Host "     then PMO Visitors and PMO Members: Read; Supply Chain: Contribute."
Write-Host "  2. The W-9 FOLDER (Supply Chain and Accounting only):"
Write-Host "     select the W-9 folder > Manage access > Advanced settings > Stop Inheriting Permissions,"
Write-Host "     remove PMO Visitors and PMO Members (and anyone else), then grant Supply Chain and"
Write-Host "     Accounting: Contribute. Every supplier's W-9 folder inherits this."
Write-Host "  3. Check it: open the library as someone outside Supply Chain/Accounting - W-9 shouldn't show."
