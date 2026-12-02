param([Parameter(Mandatory)][string]$Executable, [switch]$WebviewProbe)
$ErrorActionPreference = 'Stop'
# Use a disposable profile for this test, without touching the runner's existing settings.
$profileDir = Join-Path ([System.IO.Path]::GetTempPath()) ("kurocat-smoke-" + [guid]::NewGuid())
$env:WEBVIEW2_USER_DATA_FOLDER = Join-Path $profileDir 'WebView'
$env:APPDATA = Join-Path $profileDir 'Roaming'
$env:LOCALAPPDATA = Join-Path $profileDir 'Local'
$dataDir = New-Item -ItemType Directory -Force (Join-Path $env:APPDATA 'kuro-cat-pet')
@{ scale = 0.8; alwaysOnTop = $true; clickThroughLocked = $false; showKeyBubbles = $true;
   catBreed = 'xiaoyuanbao'; renderMode = '2d'; soundEnabled = $false; autostart = $false; mcpEnabled = $true; obsEnabled = $true
} | ConvertTo-Json | Set-Content -Encoding utf8NoBOM (Join-Path $dataDir.FullName 'settings.json')
if ($WebviewProbe) {
    $probeServer = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, 27439)
    $probeServer.Start()
}
$app = Start-Process -FilePath (Resolve-Path $Executable) -PassThru
try {
    $deadline = [DateTime]::UtcNow.AddSeconds(45)
    do {
        Start-Sleep -Milliseconds 500
        $app.Refresh()
        if ($app.HasExited) { throw "Pet exited during startup (code $($app.ExitCode))" }
        # The pet intentionally skips the taskbar. Find its titled top-level window by PID.
        if (-not ('PetWindows' -as [type])) {
            Add-Type @'
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class PetWindows {
    delegate bool WindowVisitor(IntPtr h, IntPtr data);
    [DllImport("user32.dll")] static extern bool EnumWindows(WindowVisitor f, IntPtr data);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    public static bool Visible(uint pid) {
        bool found = false;
        EnumWindows((h,d) => {
            uint owner;
            GetWindowThreadProcessId(h, out owner);
            if (owner == pid && IsWindowVisible(h)) {
                var title = new StringBuilder(128);
                GetWindowText(h, title, title.Capacity);
                found = title.ToString() == "KuroCat";
            }
            return !found;
        }, IntPtr.Zero);
        return found;
    }
}
'@
        }
        $visible = [PetWindows]::Visible($app.Id)
    } until ($visible -or [DateTime]::UtcNow -gt $deadline)
    if (-not $visible) { throw 'No visible pet window' }
    Start-Sleep -Seconds 3
    if ($app.HasExited) { throw 'Pet stopped after window creation' }
    $listeners = @(Get-NetTCPConnection -State Listen | Where-Object OwningProcess -eq $app.Id)
    foreach ($listener in $listeners) {
        if ($listener.LocalAddress -notin @('127.0.0.1', '::1')) { throw "Non-loopback listener: $($listener.LocalAddress)" }
    }
    $health = Invoke-RestMethod 'http://127.0.0.1:27420/health' -NoProxy
    $request = '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'
    $tools = Invoke-RestMethod 'http://127.0.0.1:27420/mcp' -Method Post -ContentType 'application/json' -Body $request -NoProxy
    if ('list_cats' -notin $tools.result.tools.name) { throw 'Local MCP cat tools unavailable' }
    $list = '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"list_cats","arguments":{}}}'
    $response = Invoke-RestMethod 'http://127.0.0.1:27420/mcp' -Method Post -ContentType 'application/json' -Body $list -NoProxy
    $catalog = $response.result.content[0].text | ConvertFrom-Json
    $pet = @($catalog.cats | Where-Object { $_.id -eq 'xiaoyuanbao' })
    if ($catalog.activeCatId -ne 'xiaoyuanbao' -or $pet.Count -ne 1 -or $pet[0].name -cne '小圆宝') {
        throw 'Xiaoyuanbao missing or inactive in the desktop catalog'
    }
    $obs = Invoke-WebRequest 'http://127.0.0.1:27421/obs' -NoProxy
    if ($obs.Content -notmatch 'kuro-obs-token') { throw 'OBS transparent source missing session token' }
    if ($WebviewProbe) {
        $statePath = Join-Path $dataDir.FullName 'settings.json'
        $deadline = [DateTime]::UtcNow.AddSeconds(45)
        do {
            Start-Sleep -Milliseconds 300
            $marks = (Get-Content -Raw $statePath | ConvertFrom-Json).treatFedCount
        } until ($marks -ge 3 -or [DateTime]::UtcNow -ge $deadline)
        if ($probeServer.Pending()) { throw 'Out-of-origin request reached the probe server' }
        if ($marks -lt 3) { throw "WebView verification stopped at stage $marks (expected 3)" }
        Write-Host 'Production WebView policy passed: real desktop canvas pixels, separate legs during tail contact, two seated socks, and zero connections to the probe server.'
    }
    Write-Host 'Windows x64 startup passed. Pet window visible, MCP and OBS active on loopback.'
} finally {
    if (-not $app.HasExited) { Stop-Process -Id $app.Id; $app.WaitForExit() }
    if ($WebviewProbe) { $probeServer.Stop() }
}
