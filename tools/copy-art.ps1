# Copies the Zombie Apocalypse Tileset sprites the game uses into public/art-local/zat/
# (a folder git ignores, because the tileset's license doesn't allow sharing its files).
#
# Usage, from the project folder:
#   powershell -ExecutionPolicy Bypass -File tools/copy-art.ps1 -Tileset "C:\path\to\Zombie Apocalypse Tileset"
# where -Tileset is the unzipped folder that holds "Organized separated sprites".

param(
  [Parameter(Mandatory = $true)][string]$Tileset,
  [string]$Dest = ''
)
$ErrorActionPreference = 'Stop'
if (-not $Dest) { $Dest = Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) '..\public\art-local\zat' }
Add-Type -AssemblyName System.Drawing

$Src = Join-Path $Tileset 'Organized separated sprites'
$Ref = Join-Path $Tileset 'Zombie Apocalypse Tileset Reference.png'
if (-not (Test-Path -LiteralPath $Src)) { throw "Can't find '$Src'. Point -Tileset at the unzipped tileset folder." }
New-Item -ItemType Directory -Force $Dest | Out-Null

# Game name = tileset folder. Each folder's PNGs are copied as name_0.png, name_1.png, ... in file-name order.
$map = [ordered]@{
  'player'    = 'Player Character Walking Animation Frames'
  'skinny'    = 'Skinny Walking Zombie Animation'
  'big'       = 'Big Zombie Walking Animation Frames'
  'kid'       = 'Kid Zombie Animation Frames'
  'windmill'  = 'Windmill with Fan Animation Frames'
  'smoke'     = 'Smoke Animation Frames'
  'crow'      = 'Black Bird Flying and Ground Eating Animation Frames'
  'corpse'    = 'Dead Corpses With Flies Animation Frames'
  'terrain'   = 'Terrain Variations'
  'flowers'   = 'Grass with Flowers'
  'path'      = 'Modular Terrain Path'
  'road'      = 'Modular Road'
  'tree'      = 'Trees'
  'bush'      = 'Modular Bushes'
  'straw'     = 'Modular Stacked Straw'
  'crop'      = 'Different Crops Lengths'
  'fence'     = 'Modular Fences'
  'tractor'   = 'Tractor'
  'scarecrow' = 'Scarecrow'
  'tomb'      = 'Tombstone'
  'car'       = 'Broken Cars and Tires'
  'urban'     = 'Urban Assets'
  'blood'     = 'Random Blood Stains'
  'explosion' = 'Explosion Animation Frames'
  'barrel'    = 'Exploding Barrel Animation Frames'
  'gas'       = 'Gas Station'
  'house'     = 'Modular Small Building'
  'bighouse'  = 'Modular Big Building'
  'item'      = 'Pickable Items and Weapons'
  'box'       = 'Spawning Item Box Animation Frames + Broken Box Pieces'
  'zhit'      = 'Damaged Skinny Zombie Animation Frames'
  'knife'     = 'Knife Attack Animation Frames'
  'pistol'    = 'Pistol Shooting Animation Frames'
}
$manifest = [ordered]@{}
foreach ($key in $map.Keys) {
  $files = Get-ChildItem -LiteralPath (Join-Path $Src $map[$key]) -File | Where-Object Extension -eq '.png' | Sort-Object Name
  $i = 0
  foreach ($f in $files) { Copy-Item -LiteralPath $f.FullName (Join-Path $Dest "$key`_$i.png"); $i++ }
  $manifest[$key] = $i
}

# Whole buildings, rebuilt from the reference sheet: crop an area, then drop the fully
# empty rows and columns (the reference sheet leaves a 1-pixel gap between tiles).
$sheet = New-Object System.Drawing.Bitmap $Ref
function Extract($x0, $y0, $x1, $y1, $name) {
  $rows = @(); for ($y = $y0; $y -le $y1; $y++) { for ($x = $x0; $x -le $x1; $x++) { if ($sheet.GetPixel($x, $y).A -gt 0) { $rows += $y; break } } }
  $cols = @(); for ($x = $x0; $x -le $x1; $x++) { for ($y = $y0; $y -le $y1; $y++) { if ($sheet.GetPixel($x, $y).A -gt 0) { $cols += $x; break } } }
  $out = New-Object System.Drawing.Bitmap $cols.Count, $rows.Count
  for ($j = 0; $j -lt $rows.Count; $j++) { for ($i = 0; $i -lt $cols.Count; $i++) { $out.SetPixel($i, $j, $sheet.GetPixel($cols[$i], $rows[$j])) } }
  $out.Save((Join-Path $Dest "$name.png"))
  "$name $($cols.Count)x$($rows.Count)"
  $out.Dispose()
}
Extract 408 19 491 122 'barn_red'
Extract 408 133 491 236 'barn_brown'
Extract 240 57 331 110 'gas_station'
$sheet.Dispose()

# Written without a byte-order mark, so any tool reads it cleanly.
$json = $manifest | ConvertTo-Json
[IO.File]::WriteAllText((Join-Path (Resolve-Path $Dest) 'manifest.json'), $json, (New-Object System.Text.UTF8Encoding $false))
"Copied $($manifest.Values | Measure-Object -Sum | Select-Object -ExpandProperty Sum) sprites to $Dest"
