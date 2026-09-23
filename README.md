# Ghost Transit

Phone location simulation with **nearby bus-stop icons** and **adjustable travel speed**, for macOS and Windows.

An independent derivative of [Ghost by Blueturboguy07 and contributors](https://github.com/blueturboguy07/ghost-location), based on commit `5d8d65a43bd243590210c4a6be1ce30ba7bb3d7d`. Original attribution and GPL-3.0-or-later licensing are retained. This project is not an official upstream or Publik release.

## Download for Apple Silicon Mac

[Download Ghost Transit 0.2.1](https://github.com/rehanjafar/ghost-transit/releases/tag/v0.2.1). Open the DMG and drag Ghost Transit into Applications. Connect your iPhone by USB, unlock it, and trust the Mac. Follow the in-app setup steps.

This build is unsigned and not notarized. macOS may require approval in System Settings → Privacy & Security after the first launch attempt.

Verified on an Apple Silicon Mac with an iPhone running iOS 26.5: fixed location, movement at 10 and 30 km/h, and Restore. The phone owner confirmed Maps moved and returned to the real location. Other phones, Wi-Fi operation, Windows and Intel Mac builds have not been physically verified for this release.

## Improvements

- **Bus stops on the map:** find mapped stops within 1 km of the map centre, show/hide distinct bus icons, inspect names and stop numbers, and select a stop as a destination or route waypoint.
- **Adjustable speed:** enter 1–160 km/h or use 5, 20, 40 and 80 km/h presets. Change speed before starting or during playback; remaining time recalculates. Speed changes do not jump the phone ahead or resume a paused route.
- **Wi-Fi fixed-location controls repaired:** Set, Update and Retry work for eligible Wi-Fi phones as well as USB phones.
- **Separate app identity:** Ghost Transit has its own application identifier and settings directory, avoiding upstream Ghost sessions.
- **Bounded transit requests:** input validation, response streaming limits, short caching, request throttling and explicit failure messages.

![Ghost Transit showing real map tiles and nearby bus-stop icons](docs/images/ghost-transit-overview.png)

## Run from source

Use Node.js 24 and npm:

```sh
npm ci
npm run build
npm test
```

For a browser interface preview, run `npm run preview`. Bus-stop lookup works in the browser; phone control requires Electron. The preview cannot simulate a connected phone or play a route.

For phone support and the full desktop application:

```sh
npm run runtime:prepare
npm run dev
```

Runtime preparation downloads Android tools and builds a Python iPhone sidecar. Python 3.12/3.13 and native build prerequisites may be required. See [upstream setup guidance](SETUP.md) and [iPhone build details](sidecar/README.md). Links to upstream downloads in those documents do not contain Ghost Transit's new features.

## Use bus stops and speed

1. Search for a place or pan the map to your area.
2. Click **Find stops near map centre**, or enable **Show bus-stop icons**. The search covers a 1 km radius around the map centre at the time you search.
3. Click a blue bus icon, then **Select this stop**. This only selects a destination; it does not change the phone's location.
4. Choose **Set location**, or switch to **Route**, add the selected stop, and repeat for further waypoints.
5. Enter your travel speed in km/h and click **Apply speed**, or choose a preset. Plan and start the route.
6. You can apply another speed while running or paused. Use **Pause** to hold position and **Restore real location** to end simulation.

Stops come from OpenStreetMap; coverage, names and platform placement can be incomplete. These are mapped stops, not real-time bus positions or timetables. Panning does not repeatedly query the service: search again for the new area. Speed presets only change movement speed; the planner still uses driving roads, including at the Walk/Cycle speeds. Stops may snap to a nearby drivable road.

## Privacy and device behavior

Bus-stop search sends the searched map centre to `maps.mail.ru` (VK Maps), with `overpass-api.de` (FOSSGIS) as a fallback, without phone identifiers. Map tiles use OpenStreetMap, submitted place searches use Photon, and route planning sends stops to OSRM. Stop requests are explicit, limited to one concurrent request, throttled to five seconds, and cached in memory for five minutes. There are no accounts or analytics in the application.

Device settings, saved/recent places and recovery records remain local and unencrypted. Android preparation installs Appium Settings; Restore stops simulation but does not uninstall the helper or revoke permissions. USB-to-Wi-Fi handoff can leave Android debugging enabled on port 5555. Use a trusted network and disable network debugging separately when finished.

Disconnecting or force-quitting does not guarantee restoration. An unresolved old-phone record may be discarded when another usable phone appears, as in upstream. Restore the original phone separately if necessary. Location-command acknowledgement is not proof of what another phone app displays.

## Validation and builds

```sh
npm test
npm run build
npm run test:renderer-session
npm run runtime:prepare
npm run dist
```

The isolated renderer test uses fake devices and blocks external network requests. Version 0.2.1 additionally passed live map, search, routing and transit checks, and a physical iPhone USB location test. Run `npm run test:live` to check public services without changing a phone location. Builds are unsigned. The native workflow template at `docs/native-build-workflow.yml` can be installed as `.github/workflows/build.yml` by a GitHub credential with workflow permission. Automated builds are not enabled in this initial upload. The template builds each matching OS/CPU target; source availability does not mean installers have been produced or tested.

See [Ghost Transit validation](docs/transit-validation.md) for actual checks and [upstream hardware matrix](docs/hardware-test-matrix.md) for remaining phone tests. Historical upstream validation and Publik materials under `docs/` describe upstream releases, not independently verified Ghost Transit results.

## License and data

GPL-3.0-or-later; see [LICENSE](LICENSE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). OpenStreetMap data is © OpenStreetMap contributors under ODbL. Transit tagging and query references: [bus stops](https://wiki.openstreetmap.org/wiki/Tag:highway%3Dbus_stop), [Overpass QL](https://wiki.openstreetmap.org/wiki/Overpass_API/Overpass_QL).
