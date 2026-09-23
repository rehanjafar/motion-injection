# Ghost Transit validation

## Version 0.3.1 — Mac signing repair

- Reproduced the 0.3.0 signing defect in both the packaged app and the installed Applications copy: `code has no resources but signature indicates they must be present`. Local launches and installer checksums did not catch it in the earlier checks.
- Explicit ad-hoc signing replaces skipped signing. Hardened runtime stays enabled with Electron JIT and library-loading entitlements. No Developer ID Application certificate was available.
- Build hook validates the app resource seal and all 164 native Mach-O signatures before installer creation.
- Packaged app launched with both phone runtimes available and one USB phone detected. Live search, driving/pedestrian routing, 145 bus-stop icons, timing configuration and schedule validation passed. No phone location changes were sent.
- ZIP extraction round-trip retained valid signatures. An intentionally added resource in a temporary extracted copy was correctly rejected by the verifier. DMG integrity and release checksums passed.
- Gatekeeper assessment remains **rejected**. This local integrity repair does not provide Apple notarization, trusted publisher identity or guaranteed first-run approval on another Mac.

## Version 0.3.0 — September 23, 2026

- Node 24.20.0: 159 tests passed, zero failed or skipped (including the Python bridge wrapper).
- Apple Silicon installer build, DMG checksum verification, ZIP integrity and packaged-backend/source comparison passed.
- Automated controller/routing coverage includes scheduled departure, immutable scheduled snapshots, cancellation, overdue/busy/offline/sleep handling, restart review, stop waits and speeds, fixed-location parking/resume, in-flight switching and independent draft/active geometry.
- Isolated renderer checks passed for schedule/cancel, timing drafts across heartbeats, fixed/route tabs, held-route return and car/walking/both bus modes. Fake phones only; external requests blocked.
- Live pedestrian check: Toronto Union Station to City Hall, 91 points / ~1,193 metres on the pedestrian service.
- Live mapped-bus check: TTC 19 Bay northbound to Dupont, 213 points / ~4,321 metres, 22 route stops. One earlier provider request was busy; a later explicit retry succeeded. Availability is not guaranteed.
- Packaged app check passed with one detected USB phone, both bundled runtimes, six live search results, a 116-point car route, 145 bus-stop icons and a 310-point pedestrian route. It exercised timing configuration and rejected a past schedule before device access. The first bus-stop request was busy; the next run succeeded. No phone location commands were sent.
- New movement behaviors use automated fake-adapter tests. The previous physical iPhone result below is not a new hardware test of 0.3.0.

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
