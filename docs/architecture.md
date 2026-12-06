# Desktop maintenance map

Ghost Transit has three runtime boundaries. Keep device commands in the backend and let the renderer use only the preload API.

| Area | Responsibility |
| --- | --- |
| `electron/main.mjs` | Window lifecycle, IPC validation, application protocol and shutdown |
| `electron/preload.cjs` | Explicit renderer-to-backend API |
| `src/app-shell.js` | Initial desktop/preview layout, with explicit host, preview and version inputs |
| `src/setup-guides.js` | The four host/phone setup checklists used by onboarding and setup |
| `src/main.js` | UI state, feature rendering and event handlers |
| `backend/controller.mjs` | Serializes device operations, session recovery and route playback |
| `backend/departure-scheduler.mjs` | Departure timer, missed-start policy and dispatch of the saved plan |
| `backend/{ios,android}.mjs` | Phone-specific transport adapters |
| `backend/store.mjs` | Serialized recovery/settings persistence |
| `sidecar/ios_bridge.py` | Private JSONL protocol to the iPhone developer-service runtime |

## Departure invariants

The controller validates and persists an immutable copy of the planned route and initial speed before arming its departure. The scheduler uses the same state object and injected clock, persistence and device-operation callbacks. It never calls a phone adapter directly.

- A reopened schedule becomes `needs-review`; it does not automatically re-arm.
- A departure more than 60 seconds late, a sleeping computer, a busy controller or an unavailable phone requires review. Playback never catches up missed movement.
- A due schedule is persisted as `starting` before the first device operation. If cancellation changes the schedule while persistence is in progress, the scheduler must not start it.
- Manual location changes, Restore and explicit cancellation retain the controller's existing serialization and cancellation behavior.
- Disposal clears the departure timer. Route playback has a separate timer and in-flight update guard.

The existing routing and controller tests exercise these boundaries using fake adapters and clocks. `npm run test:renderer-session` exercises the interface with a fake phone and blocked external requests. Neither establishes physical-phone compatibility.

## Checks

[Desktop checks](../.github/workflows/checks.yml) runs the Node tests and renderer build on Linux, macOS and Windows, the Python bridge protocol tests on Linux, and the isolated Electron interface check on Linux under Xvfb. The fast checks skip downloading Electron because they do not launch it; the interface job installs its executable normally.

The [native installer workflow](native-build-workflow.yml) remains an inactive template. Packaging also needs prepared phone runtimes on the matching native OS/architecture. Ordinary checks do not sign, publish or validate installers.
