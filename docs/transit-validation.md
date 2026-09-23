# Ghost Transit validation

This file records checks for the derivative, separately from historical upstream results.

- Node 24.20.0: 138 tests passed, zero failed, one Python bridge wrapper skipped because its local virtual environment was absent.
- New controller checks verify distance/ETA after speed changes, paused-speed behavior, preference persistence, validation, and rollback on storage failure.
- Transit tests cover nodes/platforms, duplicates, malformed entries, caching, throttling, concurrent requests, failed/partial responses and streaming byte limits.
- Production renderer build passed.
- No phone commands were issued. Python bridge, hardware compatibility, runtime packaging and public installers were not validated in this run.

Desktop renderer results are recorded after running the isolated fixture. That fixture uses fake phones and stop data and blocks all external requests; it cannot establish real bus-stop coverage or phone behavior.

Isolated Electron renderer: passed route and fixed-location flows, Wi-Fi Set/Update, bus-stop icons, popup selection, show/hide, escaped labels, speed drafts and presets. Ten real-time heartbeats completed over 9.285 seconds; 800 external requests were blocked. Screenshot uses fixture stops/phones and intentionally has no map tiles. Mouse and keyboard marker activation were exercised.
