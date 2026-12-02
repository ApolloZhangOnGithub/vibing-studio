param([Parameter(Mandatory)][string]$Digest, [int]$Parts, [switch]$Apply, [int]$StudioPid)
$ErrorActionPreference = 'Stop'
if ($Digest -notmatch '^[a-f0-9]{64}$' -or $Parts -lt 1 -or $Parts -gt 128) { throw 'Invalid update manifest' }
$directory = Join-Path $env:USERPROFILE ".vibing-studio\updates\$Digest"
$installer = Join-Path $directory 'update.exe'
function Confirm-Package($file) {
  if ((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -ne $Digest) { throw 'Windows update checksum mismatch' }
}
if ($Apply) {
  $gate = New-Object Threading.Mutex($false, "Local\VibingStudioUpdate-$Digest-$StudioPid")
  if (!$gate.WaitOne(0)) { $gate.Dispose(); return }
  try {
    $studio = Get-Process -Id $StudioPid -ErrorAction SilentlyContinue
    if (!$studio -or $studio.ProcessName -ne 'Vibing Studio') { return }
    $exe = $studio.Path
    $studio.WaitForExit()
    $pending = Join-Path $directory "../pending-$StudioPid"
    if (!(Test-Path -LiteralPath $pending) -or (Get-Content -Raw $pending).Trim() -ne $Digest) { return }
    # Only the installed application owns this per-user NSIS installation.
    if (!(Test-Path (Join-Path (Split-Path $exe) 'Uninstall Vibing Studio.exe'))) { return }
    Confirm-Package $installer
    $argsInstall = @('/S','/currentuser','--updated')
    $result = Start-Process -FilePath $installer -ArgumentList $argsInstall -Wait -PassThru
    if ($result.ExitCode) { throw "Update exited with code $($result.ExitCode)" }
    $restart = Join-Path $directory "restart-$StudioPid"
    if (Test-Path $restart) {
      Remove-Item -LiteralPath $restart
      Start-Process -FilePath $exe
    }
    Remove-Item -LiteralPath $pending
  } finally { $gate.ReleaseMutex(); $gate.Dispose() }
  return
}
if (Test-Path -LiteralPath $installer) {
  try { Confirm-Package $installer; return } catch { Remove-Item -LiteralPath $installer }
}
& {
  $tmp = Join-Path $directory ([guid]::NewGuid().ToString() + '.tmp')
  try {
    $out = [IO.File]::Create($tmp)
    try {
      for ($i=0; $i -lt $Parts; $i++) {
        $inputFile = [IO.File]::OpenRead((Join-Path $directory "$i.part"))
        try { $inputFile.CopyTo($out) } finally { $inputFile.Dispose() }
      }
    } finally { $out.Dispose() }
    Confirm-Package $tmp
    if (!(Test-Path -LiteralPath $installer)) { [IO.File]::Move($tmp,$installer) }
  } finally { if (Test-Path -LiteralPath $tmp) { Remove-Item -LiteralPath $tmp } }
}
Confirm-Package $installer
