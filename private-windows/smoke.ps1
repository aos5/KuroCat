param([Parameter(Mandatory)][string]$Executable)
$ErrorActionPreference = 'Stop'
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
                found = title.ToString() == "KuroCat Private";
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
    if ($listeners.Count) { throw "Unexpected application listening port(s): $($listeners.LocalPort)" }
    Write-Host 'Windows x64 startup passed. Pet window visible. No application TCP listeners.'
} finally {
    if (-not $app.HasExited) { Stop-Process -Id $app.Id }
}
