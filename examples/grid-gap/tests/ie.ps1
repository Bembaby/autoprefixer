[CmdletBinding()]
param([int[]]$Widths=@(1200,940,390),[string[]]$Sources=@('public'),[string[]]$Builds=@('before','submitted','after'))
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -Path (Join-Path $PSScriptRoot 'paint.cs') -ReferencedAssemblies 'System.Windows.Forms','System.Drawing'
$site = (Resolve-Path (Join-Path $PSScriptRoot '../site')).Path
$manifest = Get-Content -Raw -LiteralPath (Join-Path $site 'manifest.json') | ConvertFrom-Json
function Wait-LocalPaint {
    for($i=0;$i -lt 5;$i++) { [System.Windows.Forms.Application]::DoEvents(); Start-Sleep -Milliseconds 20 }
}
function Get-LocalNode([string]$name) { return $browser.Document.GetElementById($name) }
function Read-LocalMetric([string]$expression) { return $browser.Document.InvokeScript('eval',[object[]]@($expression)) }
$rows = foreach ($set in $Sources) {
  foreach ($build in $Builds) {
    $file=Join-Path $site "$set-$build.html"
    if (-not (Test-Path -LiteralPath $file)) { throw 'Build the example before testing.' }
    $sha=(Get-FileHash -Algorithm SHA256 -LiteralPath $file).Hash.ToLower()
    if ($sha -ne $manifest.versions.$build.html.$set) { throw 'Unexpected HTML' }
    foreach ($width in $Widths) {
      $browser = New-Object System.Windows.Forms.WebBrowser
      try {
        $browser.Width=$width
        $browser.Height=752
        $browser.AllowWebBrowserDrop=$false
        $browser.ScriptErrorsSuppressed=$true
        $browser.DocumentText=[System.IO.File]::ReadAllText($file)
        $timer=[System.Diagnostics.Stopwatch]::StartNew()
        do {
          [System.Windows.Forms.Application]::DoEvents()
          Start-Sleep -Milliseconds 25
          if ($timer.Elapsed.TotalSeconds -gt 10) { throw 'Browser did not load local file' }
        } until ($browser.ReadyState -eq [System.Windows.Forms.WebBrowserReadyState]::Complete -and $null -ne (Get-LocalNode 'measure'))
        Wait-LocalPaint
        $display=(Get-LocalNode 'grid').DomElement.currentStyle.display
        $mode=Read-LocalMetric 'document.documentMode'
        $ready=Read-LocalMetric "document.documentElement.getAttribute('data-ready')"
        $header=(Get-LocalNode 'title').InnerText
        $count=(Get-LocalNode 'count').InnerText
        if ($width -eq 1200 -and $set -eq 'public' -and $build -ne 'submitted') { [LocalRender]::Paint($browser,(Join-Path $site "ie-$build.png")) }
        if ($mode -ne 11 -or $ready -ne 'yes' -or $header -notlike 'Inherit grid gaps*') { throw "Mode $mode ready $ready grid $display title $header count $count" }
        (Get-LocalNode 'measure').InvokeMember('click')
        Wait-LocalPaint
        $readout=(Get-LocalNode 'readout').InnerText
        $metrics=Read-LocalMetric 'JSON.stringify(window.measureGrid())' | ConvertFrom-Json
        if ($width -gt 670) {
          $gap=if ($build -eq 'before') {0} else {20}
          if ($display -ne '-ms-grid' -or $metrics.column -ne $gap -or $metrics.row -ne $gap) { throw "$set $build width $width grid $display readout $readout" }
        } elseif ($display -ne 'block') { throw "One column expected at $width" }
        (Get-LocalNode 'jobs').InvokeMember('click')
        if ((Get-LocalNode 'joblist').Children.Count -ne 9) { throw 'Job details unavailable' }
        $null=Read-LocalMetric "document.getElementById('search').value='1596';document.getElementById('search').oninput();"
        if ((Get-LocalNode 'state').InnerText -ne 'Merged') { throw 'Lookup failed' }
        (Get-LocalNode 'reset').InvokeMember('click')
        $null=Read-LocalMetric "document.getElementById('filter').value='Open';document.getElementById('filter').onchange();"
        if ((Get-LocalNode 'state').InnerText -ne 'Open') { throw 'State filter failed' }
        if ($display -eq 'block') { $metrics.column=$null; $metrics.row=$null }
        [pscustomobject]@{engine='MSHTML'; renderer=$browser.Version.ToString();mode=$mode;source=$set;version=$build;viewport=$width;display=$display;column=$metrics.column;row=$metrics.row;left=$metrics.left;top=$metrics.top;width=$metrics.width;height=$metrics.height;sha256=$sha;interactions='passed';count=$count}
      } finally { $browser.Dispose() }
    }
  }
}
$rows | Format-Table -Property source,version,viewport,mode,display,column,row,left,top,width,height,count
if ($rows.Count -gt 1) {
  $json = ($rows | ConvertTo-Json).Replace([Environment]::NewLine, [string][char]10)
  [System.IO.File]::WriteAllText((Join-Path $site 'ie.json'),$json + [char]10,[System.Text.UTF8Encoding]::new($false))
}
