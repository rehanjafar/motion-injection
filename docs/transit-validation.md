# Ghost Transit validation

## Version 0.2.1 — September 23, 2026

- Node 24.20.0: 141 tests passed, zero failed or skipped, including the Python bridge wrapper (22 Python tests).
- Built bundled iPhone and Android runtimes and an unsigned Apple Silicon Mac app. Runtime architecture/integrity checks, DMG verification and ZIP integrity checks passed.
- iPhone refresh stress check: 14 acknowledged transport calls with 12 refresh callbacks and concurrent discovery; clearing the location stopped refreshes.
- Live public services: 72 Toronto stops, six search results, a 52-point road route and a valid map tile response.
- Physical USB iPhone (iOS 26.5): fixed Toronto City Hall location acknowledged five times, then movement at 10 km/h (~13.91 metres) and 30 km/h (~41.71 metres) over equal short intervals. Restore acknowledged. The phone owner confirmed: “Moved and returned to real location.”
- Packaged app smoke test passed: native bridge, live tiles, six search results, 115-point road route, 145 bus-stop icons, saved places, speed persistence, compact layout and no renderer errors. No location session was started by this UI check.
- Hardware test used the real controller and iPhone adapter with the bundled runtime. The packaged UI was tested separately without issuing location commands.
- This validates the tested Mac/iPhone USB combination. Android hardware, Wi-Fi location control, Windows, Intel Mac and other iOS versions remain unverified for this derivative.

## Initial 0.2.0 checks


This file records checks for the derivative, separately from historical upstream results.

- Node 24.20.0: 138 tests passed, zero failed, one Python bridge wrapper skipped because its local virtual environment was absent.
- New controller checks verify distance/ETA after speed changes, paused-speed behavior, preference persistence, validation, and rollback on storage failure.
- Transit tests cover nodes/platforms, duplicates, malformed entries, caching, throttling, concurrent requests, failed/partial responses and streaming byte limits.
- Production renderer build passed.
- No phone commands were issued. Python bridge, hardware compatibility, runtime packaging and public installers were not validated in this run.

Desktop renderer results are recorded after running the isolated fixture. That fixture uses fake phones and stop data and blocks all external requests; it cannot establish real bus-stop coverage or phone behavior.

Isolated Electron renderer: passed route and fixed-location flows, Wi-Fi Set/Update, bus-stop icons, popup selection, show/hide, escaped labels, speed drafts and presets. Ten real-time heartbeats completed over 9.285 seconds; 800 external requests were blocked. Screenshot uses fixture stops/phones and intentionally has no map tiles. Mouse and keyboard marker activation were exercised.
