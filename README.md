# Ghost Transit

A desktop app for simulating a connected phone’s location, following routes at adjustable speeds, finding nearby bus stops, and scheduling movement.

**[Download for Apple Silicon Mac](https://github.com/rehanjafar/motion-injection/releases/tag/v0.3.1)** · [Release history](https://github.com/rehanjafar/motion-injection/releases) · [Validation results](docs/transit-validation.md) · [Report a problem](https://github.com/rehanjafar/motion-injection/issues)

Ghost Transit runs on the computer. The iPhone does not run this desktop app independently. USB movement requires the cable; Wi-Fi movement requires a working connection to the Mac. The Mac must remain awake and the app open.

An independent derivative of [Ghost by Blueturboguy07 and contributors](https://github.com/blueturboguy07/ghost-location), based on commit `5d8d65a43bd243590210c4a6be1ce30ba7bb3d7d`. Original attribution and GPL-3.0-or-later licensing are retained. This is not an official upstream or Publik release.

## Contents

- [Compatibility and requirements](#compatibility-and-requirements)
- [Install or update on Mac](#install-or-update-on-mac)
- [macOS says the app is damaged or cannot be verified](#macos-says-the-app-is-damaged-or-cannot-be-verified)
- [First iPhone connection](#first-iphone-connection)
- [Fixed locations](#fixed-locations)
- [Plan and follow a route](#plan-and-follow-a-route)
- [Travel modes and bus services](#travel-modes-and-bus-services)
- [Speed changes and waits](#speed-changes-and-waits)
- [Schedule a departure](#schedule-a-departure)
- [Switch between fixed locations and routes](#switch-between-fixed-locations-and-routes)
- [USB, Wi-Fi, sleep and disconnection](#usb-wi-fi-sleep-and-disconnection)
- [Restore and recovery](#restore-and-recovery)
- [Troubleshooting](#troubleshooting)
- [Privacy, storage and external services](#privacy-storage-and-external-services)
- [Build and verify from source](#build-and-verify-from-source)
- [Validation and limitations](#validation-and-limitations)
- [License and credits](#license-and-credits)

![Ghost Transit showing real map tiles and nearby bus-stop icons](docs/images/ghost-transit-overview.png)

## Compatibility and requirements

| Component | Current status |
| --- | --- |
| Apple Silicon Mac (M-series) | Downloadable DMG and ZIP builds |
| Intel Mac / Windows | Source supports these targets; this release does not provide verified installers for them |
| iPhone over USB | Version 0.2.1 physically tested with iOS 26.5; see validation below |
| iPhone over Wi-Fi | Implemented, but not physically verified for this derivative |
| Android | Bundled helper/runtime and automated checks; physical Android operation not verified here |
| iPhone-only use | Not supported by this Mac app |

You need a compatible Mac, a data-capable USB cable for initial setup, an unlocked phone that trusts the Mac, and internet for map tiles, searches and route planning. The installer includes the phone communication tools; normal users do not need Node.js or Python. Initial iPhone preparation may download developer support files.

## Install or update on Mac

1. Download the **DMG** from the release linked above. Choose `mac-arm64` for an Apple Silicon Mac. The ZIP contains the same app as an alternative to the disk image; you only need one.
2. If an older Ghost Transit is running, use **Restore real location**, then quit it.
3. Open the DMG and drag **Ghost Transit** into **Applications**. Replace the previous app when Finder asks. For the ZIP, extract it and move the app into Applications.
4. Eject the disk image and launch the app from Applications, not from inside the DMG.
5. Connect the phone and complete the in-app **Setup** guide.

Updating the application bundle keeps the app’s existing local settings. It does not migrate settings from upstream Ghost, which uses a different app identity. A scheduled departure found after restarting requires review; it is not automatically executed.

### Signing status

Version **0.3.1 uses an ad-hoc signature**: a local integrity signature without an Apple Developer ID. It is **not notarized by Apple**. Passing signature verification means the bundle is internally consistent; it does not mean Apple has approved its publisher or granted Gatekeeper approval.

Versions 0.2.1 and 0.3.0 skipped application signing. Their bundles can fail verification with `code has no resources but signature indicates they must be present`, even though they launched in local development tests. Use the replacement build rather than repeatedly opening an affected copy.

## macOS says the app is damaged or cannot be verified

These messages need different checks:

| Message or symptom | What to do |
| --- | --- |
| “App is damaged and can’t be opened” on 0.2.1 / 0.3.0 | Replace the app with 0.3.1, which repairs the bundle-signing problem. Do not reuse the old DMG or ZIP. |
| Developer cannot be verified / Apple cannot check it | The replacement is still unnotarized. After trying to launch it, check **System Settings → Privacy & Security**. If macOS offers **Open Anyway** and you trust this exact download, that is Apple’s per-app approval flow. |
| Download checksum does not match | Discard that download and download the release again. Do not run a mismatched file. |
| Signature verification fails on the replacement | Stop and report the version and error. Re-download before considering any approval. |
| “Will damage your computer” or a malware warning | Do not treat this as the ordinary unidentified-developer prompt. Stop and investigate the warning. |
| No Open Anyway option | macOS or device-management policy may prevent an exception. This project cannot promise approval for an unnotarized app. |

See [Apple’s guidance on safely opening apps](https://support.apple.com/102445). The project does not require disabling Gatekeeper globally or deleting quarantine attributes. Ad-hoc signing is not a substitute for Developer ID signing and notarization, which are needed for normal trusted distribution.

Optional Terminal checks, run in the folder containing the downloaded files:

```sh
shasum -a 256 Ghost-Transit-0.3.1-mac-arm64.dmg
```

Compare the complete result against `SHA256SUMS.txt` from the **same release**. To check an installed app:

```sh
codesign --verify --deep --strict --verbose=2 "/Applications/Ghost Transit.app"
```

A successful `codesign` check is distinct from macOS deciding whether to permit an unnotarized internet download.

## First iPhone connection

1. Connect the iPhone directly to the Mac with a USB **data** cable.
2. Unlock it. Accept **Trust This Computer** if prompted and enter its passcode on the phone.
3. Enable **Developer Mode** under **Settings → Privacy & Security → Developer Mode** on the iPhone. Follow its restart and confirmation prompts if required.
4. Open Ghost Transit. Choose **Mac + iPhone** in the setup guide and select the phone in the **Phone** menu.
5. If the app asks you to **Prepare**, do that while online and wait for the phone to become ready.
6. Open Maps on the phone when testing so you can observe the result. A command acknowledgement in Ghost Transit is not a measurement of what another app displays.

If Developer Mode is absent or the phone never appears, consult the in-app guide and the troubleshooting table. For Android-specific setup, use the Android guide in the app; it requires USB debugging and the Appium Settings mock-location helper.

## Fixed locations

1. Open **Fixed location**.
2. Search for a place, click the map, select a bus stop, or enter latitude and longitude.
3. Check the selected phone and destination.
4. Press **Set location**. Selecting a pin alone does not change the phone.
5. To move to another fixed point, select it and press **Update location**.
6. Press **Restore real location** when finished.

Use the save control to keep a named place. Saved and recent places can be selected again later. Locations are coordinates, not guarantees about how every phone app will interpret or display them.

## Plan and follow a route

1. Open **Route** and choose **Car**, **Walking**, or **Bus**.
2. Select the start on the map and press **Add selected pin to route**. You can instead add the current simulated location if a session is active.
3. Add the destination and any intermediate stops, in travel order. Custom routes accept **2–12 stops**.
4. Set optional waits and departure speeds at the stops.
5. Press **Plan route** and inspect the line, distance and estimated time.
6. Press **Start route**. This moves the phone to the route’s first point before movement begins; it does not automatically connect your real location to the route.
7. Use **Pause route** to hold position and **Resume route** to continue. At the destination, the phone holds that point until you change or restore it.

Route planning requires internet. Playback uses the downloaded geometry and sends location updates approximately once per second. A slow or interrupted connection can pause movement instead of skipping ahead. After changing the mode or moving/removing stops, plan again.

## Travel modes and bus services

| Mode | Routing behavior | Default departure speed when selected |
| --- | --- | --- |
| Car | OSRM driving roads | 40 km/h |
| Walking | FOSSGIS pedestrian routing, including supported walkable paths | 5 km/h |
| Bus — Between stops I select | Custom route between your pins using driving roads | 30 km/h |
| Bus — Mapped bus service | OpenStreetMap service geometry in its mapped direction | 30 km/h |

Speeds are simulation settings, not local speed limits. A mode change for a new draft does not redirect an already-running journey.

### Nearby bus-stop icons

Press **Find stops near map centre** to find mapped stops within **1 km** of the current map centre. Click a blue bus icon for its name, reference and operator when available, then **Select this stop**. Use **Show bus-stop icons** to show/hide them. Panning does not continuously issue new searches; search again after moving to another area. Results are capped at 500 stops and cached briefly.

### Follow a mapped service

1. Choose **Bus → Mapped bus service**.
2. Centre the map near the service you want.
3. Press **Find services near map centre**.
4. Select a service **and direction**, then **Plan route**.
5. Review the full mapped path and its stops, adjust timing if needed, then start or schedule it.

Mapped intermediate stops default to a 20-second wait. The data may omit stop names or be incomplete/outdated. The app rejects unsupported, disconnected or unordered paths instead of drawing invented straight-line connections. Switching a mapped service to car/walking retains its endpoints for a new custom plan.

Mapped services are **not live buses, official departure times, traffic predictions, transfers or a full public-transport trip planner**. Custom bus mode is not a bus-specific road-access engine: it does not model bus-only lanes or vehicle clearance restrictions.

## Speed changes and waits

- **Change speed now:** enter **1–160 km/h** and press **Apply speed**, or use a preset. During a running route the change applies to the next movement interval. A paused route stays paused.
- **Wait at a stop:** enter a whole number of seconds from **0–86,400** in that stop’s **Wait** field. Zero means no intentional wait.
- **Choose the next segment’s speed:** enter a speed in **Depart** at the segment’s starting stop. Leave it blank to keep the preceding speed.
- **At the first stop:** its departure speed, when set, overrides the default starting speed. The Start button shows that chosen speed.
- **At future stops:** a saved departure speed still takes effect when the stop is reached, even after a manual speed change earlier in the journey.
- **Editing timings:** stop-field changes configure the next start/schedule; they do not rewrite the running journey. Use **Apply speed** for a live change.

Example: start at 5 km/h, wait 30 seconds at stop 2, then depart stop 2 at 30 km/h. The preview estimate includes waits and segment speeds. It is a simulation estimate, not a predicted transit arrival time. The final destination holds until you change or restore it; it has no timed automatic departure.

## Schedule a departure

1. Plan the route and finish its stop timings.
2. Expand **Schedule departure**.
3. Choose a date and time in **this Mac’s local time zone**, within the next **30 days**.
4. Select a ready phone and press **Schedule this route**.
5. Check the schedule card for the captured route, phone and departure time.

There is **one pending scheduled departure** at a time; scheduling another replaces it. Scheduling stores a copy of the route and initial speed. Editing another draft afterwards does not alter that copy. This is a one-off departure, not a recurring daily schedule.

Keep Ghost Transit open, the Mac awake and the selected phone connected. A normal scheduled start moves the phone to the first stop just like **Start route**.

| Event | Scheduled movement behavior |
| --- | --- |
| You change editor tabs or edit a draft | Schedule remains armed |
| You press Cancel schedule | Pending departure is removed; existing movement is not stopped |
| You manually apply a fixed location, start/resume a route, or Restore | Pending departure is cancelled |
| Mac sleeps or the app restarts | Schedule requires review; no automatic catch-up |
| Phone is unavailable or a device operation is busy at departure | Schedule requires review |
| Departure is more than a minute late | Schedule requires review |
| Scheduled journey has already started | Use Pause or Restore to stop movement; dismissing its schedule card does not stop it |

Use **Review scheduled route** to reopen the saved plan. Choose a new future time and schedule again after an interruption. Scheduled movement is not a background service and cannot run after the app has quit.

## Switch between fixed locations and routes

**Changing tabs only changes the editor.** A running route continues while you inspect or edit a fixed-location pin. Route drafts and timing fields remain available when you return.

Pressing **Set/Update location** from the fixed tab applies that pin and holds the existing route. **Return to route & resume** explicitly moves the phone back to the held route point, then continues; it does not calculate a connecting path from the fixed pin. **Show current route** displays the held/running plan.

You can also plan a new route while another runs. **Start planned route instead** replaces movement on the same phone without first restoring real location. Switching to a different phone requires resolving the previous phone session.

## USB, Wi-Fi, sleep and disconnection

| Situation | Expected behavior |
| --- | --- |
| USB connected, app open, Mac awake | Fixed refreshes and route movement can continue |
| USB unplugged during a USB session | Movement cannot continue; the phone may retain its last simulated location |
| Working Wi-Fi handoff, then USB unplugged | Can continue while the phone remains connected to the running Mac over Wi-Fi |
| Phone leaves the Wi-Fi network | Connection may be lost and movement pauses |
| Mac sleeps / app quits / Mac shuts down | New movement cannot be sent; do not assume the phone returns to real location |

For Wi-Fi, first connect and prepare over USB. With the Mac and phone on the same trusted Wi-Fi network, choose **Switch to Wi-Fi** and wait for success before unplugging. A failed handoff attempts to keep or recover USB. **Physical Wi-Fi operation has not been verified for this derivative.** It is not an iPhone-only mode.

For Android, USB-assisted Wi-Fi handoff can enable debugging on port 5555. Use a trusted network and disable network debugging separately when finished. Restore does not revoke debugging authorization.

## Restore and recovery

Use **Restore real location** before unplugging or quitting, and check Maps on the phone. Restore also cancels pending scheduled movement and automatic location retry. If the phone is disconnected, reconnect the same phone and try Restore again.

The **restore on quit** preference is an attempt to restore, not a guarantee when the phone is unreachable. Force-quitting, sleep and unplugging do not prove restoration. On reopening, a previous session needs attention; follow the app’s Retry/Restore controls rather than assuming it is inactive.

An unresolved record for an older phone can be discarded when a different usable phone appears, as inherited from upstream. That does not restore the absent phone. Check and restore the original phone separately if needed.

## Troubleshooting

| Problem | Checks and next step |
| --- | --- |
| Phone is missing | Unlock it, check Trust, use a data cable/direct USB port, refresh the phone list, then follow Setup. |
| iPhone needs preparation | Enable Developer Mode, keep the phone unlocked and Mac online, and use Prepare. |
| Location command failed | Keep/reconnect the same phone and use Retry or Restore. Do not interpret an error as successful restoration. |
| Route pauses unexpectedly | Check the cable/network and Mac sleep. Resume when ready; the app deliberately pauses on delayed updates. |
| Map tiles are blank | Check internet/service availability. Coordinate selection can still work; new searches/routes need their providers. |
| Bus stops/services are busy | Wait at least 30 seconds, then retry explicitly. A public provider can be unavailable. |
| No mapped bus service / route has gaps | Try another area/direction or custom selected stops. Coverage is limited by OpenStreetMap. |
| No walking/driving route | Move pins closer to connected paths/roads and plan again. There is no straight-line fallback. |
| Speed “changes back” later | Check the next stop’s Depart field: planned departure speeds override earlier manual changes when reached. |
| Schedule did not start | Read the schedule card; check the phone, sleep/restart, chosen local time and date. Review and reschedule. |
| Another app rejects simulated location | Some apps detect/reject developer-simulated locations. Ghost Transit does not guarantee compatibility with every app. |

When reporting a problem, include Ghost Transit version, Mac model/chip and macOS version, phone/iOS version, USB or Wi-Fi, the operation attempted and the exact error. Omit serial numbers, pairing files, account credentials and private coordinates from public issues.

## Privacy, storage and external services

There are no app accounts or analytics. This does not mean the external map providers receive no information.

| Action | External service / information sent |
| --- | --- |
| View the map | OpenStreetMap tile servers receive tile requests identifying the viewed area |
| Search for a place | Photon (or the configured HTTPS Photon endpoint) receives the submitted search |
| Plan car/custom bus | OSRM receives the selected waypoint coordinates |
| Plan walking | FOSSGIS receives the selected waypoint coordinates |
| Find bus stops/services | VK Maps (`maps.mail.ru`) or FOSSGIS (`overpass-api.de`) receives the search centre or service relation ID |

Transit queries do not include phone identifiers. Results are bounded and cached briefly. Providers may log requests and do not guarantee availability. There is no offline map download or continuous background bus-stop search.

Preferences, saved/recent places, scheduled route copies and session-recovery records are local and **unencrypted**. On Mac, normal settings are in the app’s Electron user-data folder under `~/Library/Application Support/Ghost Transit/`; development/test runs may use separate folders. Do not delete settings to stop a simulated location—restore the phone first.

Android preparation installs Appium Settings. Restore ends simulation but does not uninstall that helper or revoke its permissions. For dependency and service attribution, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Build and verify from source

Use a matching native host for the target architecture, Node.js 24 and npm. Building the iPhone sidecar also needs compatible Python (3.12/3.13 used by the build workflow) and native build tools. A binary installer already bundles these dependencies.

```sh
git clone https://github.com/rehanjafar/motion-injection.git
cd motion-injection
npm ci
npm test
npm run build
npm run runtime:prepare
npm run dev
```

If the default Python is incompatible, select a compatible installed interpreter, for example:

```sh
GHOST_BUILD_PYTHON=/opt/homebrew/bin/python3.13 npm run runtime:prepare
```

That path is an example for Homebrew on Apple Silicon, not a required location. See [iPhone sidecar build details](sidecar/README.md). Some historical upstream documents link to upstream downloads, which do not contain Ghost Transit’s additions.

### Browser preview

`npm run preview` provides a UI preview. It cannot control a phone or execute a route; desktop-only controls report that limitation. It is not an iPhone installation.

### Checks and packaging

```sh
npm test
npm run test:renderer-session
npm run test:live
npm run dist
npm run test:mac-signature
```

- `npm test`: controller, routes, scheduling, transports and other regression tests, including the Python bridge when its runtime is available.
- `test:renderer-session`: isolated fake-phone interface checks; external requests are blocked.
- `test:live`: public example map/search/routing/transit requests; no phone adapters loaded.
- `dist`: prepares the renderer, validates bundled runtimes and creates installers. On Mac, the after-sign hook rejects invalid resource seals or native binary signatures before shipping.
- `test:mac-signature`: repeat the Mac signature check on the built app. It does not check notarization or promise Gatekeeper approval.

Installer output is in `release/`. The source uses ad-hoc signing for local Mac builds. Keep hardened runtime enabled with the documented Electron entitlements. For trusted distribution, configure your own Developer ID signing and Apple notarization rather than treating ad-hoc signing as publisher verification. See [electron-builder’s signing documentation](https://www.electron.build/v26/docs/features/code-signing/code-signing-mac/).

[Desktop checks](.github/workflows/checks.yml) runs tests and renderer builds on Linux, macOS and Windows, Python bridge protocol tests on Linux, and the isolated Electron interface check on Linux under Xvfb. See the [maintenance map](docs/architecture.md) for code boundaries and departure invariants.

The native installer workflow remains an inactive template at [docs/native-build-workflow.yml](docs/native-build-workflow.yml). Packaging needs prepared phone runtimes on the matching native host; the routine checks do not create or publish installers.

## Validation and limitations

- **0.2.1:** physical USB iPhone test on iOS 26.5 acknowledged a fixed location, movement at 10 and 30 km/h, and Restore. The owner confirmed Maps moved and returned to real location.
- **0.3.0:** 159 automated tests passed. Isolated UI and packaged-app checks covered scheduling controls, timing configuration, travel modes, switching, real maps, car/walking routes and bus-stop icons. Live mapped-service geometry was checked against TTC 19 Bay. There was no new physical phone movement test for these additions.
- **0.3.1:** repairs the Mac bundle-signing configuration and adds mandatory signature verification. The release remains ad-hoc signed and unnotarized; local launch success is not proof of first-run approval on another Mac.

Public services can fail or throttle requests. Mapped stops and bus services may be missing or out of date. Physical Android, Wi-Fi, Intel Mac, Windows and other phone/iOS combinations remain unverified for this derivative. Historical upstream results do not establish Ghost Transit compatibility.

See [the validation record](docs/transit-validation.md) for concrete results and [the upstream hardware matrix](docs/hardware-test-matrix.md) for broader testing context.

## License and credits

GPL-3.0-or-later: [LICENSE](LICENSE). Original Ghost authors and contributors retain their attribution. Dependency notices and corresponding-source references are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Map and transit data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), licensed under ODbL. Mapping references: [bus stops](https://wiki.openstreetmap.org/wiki/Tag:highway%3Dbus_stop) and [bus route relations](https://wiki.openstreetmap.org/wiki/Tag:route%3Dbus).
