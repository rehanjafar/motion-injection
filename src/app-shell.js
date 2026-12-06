// Static desktop/preview layout. Runtime updates stay in the feature renderers.
export function appShell({ icon, version, isPreview, detectedHost }) {
  return `
  <header class="titlebar">
    <div class="window-inset" aria-hidden="true"></div>
    <a class="wordmark" href="#" aria-label="Ghost map"><span class="rail-emblem">${icon('map-pin')}</span><span>Ghost Transit</span></a>
    <div class="titlebar-right">
      <span class="preview-label" ${isPreview ? '' : 'hidden'}>Preview</span>
      <button id="saved-nav-button" class="toolbar-button" data-view="saved">${icon('bookmark')}<span>Saved</span><span class="toolbar-count" id="saved-dot" hidden></span></button>
      <button id="help-button" class="toolbar-button" aria-label="Device setup" title="Device setup">${icon('help-circle')}<span>Setup</span></button>
      <button id="settings-button" class="toolbar-button icon-only" aria-label="Settings" title="Settings">${icon('settings-2')}</button>
    </div>
  </header>

  <div class="workspace">
    <main class="map-workspace" aria-label="Location map">
      <div id="map" aria-label="Interactive map. Click to select a location. You can also use the coordinate fields." tabindex="0"></div>
      <div class="map-topbar">
        <div class="search-wrapper">
          <form id="search-form" role="search" class="search-box">${icon('search')}<input id="search-input" placeholder="Search for a place or coordinates" autocomplete="off" aria-label="Search places or coordinates" /><kbd id="search-key">${detectedHost === 'windows' ? 'Ctrl K' : '⌘K'}</kbd><button id="search-submit" type="submit" aria-label="Search">${icon('arrow-right')}</button></form>
          <div id="search-results" class="search-results" hidden></div>
        </div>
        <button id="connection-badge" class="connection-badge"><span class="status-dot"></span><span id="connection-text">No phone connected</span>${icon('chevron-down')}</button>
      </div>
      <div id="map-error" class="map-error" hidden>${icon('help-circle')}<span>Map tiles could not load. Coordinates still work.</span><button id="retry-map" class="text-button">Retry</button></div>
      <div id="destination-callout" class="destination-callout" hidden></div>
      <div class="map-controls"><button id="recenter-button" class="map-button" aria-label="Center map on selected place" title="Center map">${icon('crosshair')}</button><div class="zoom-buttons"><button id="zoom-in" class="map-button" aria-label="Zoom in" title="Zoom in">${icon('plus')}</button><button id="zoom-out" class="map-button" aria-label="Zoom out" title="Zoom out">${icon('minus')}</button></div></div>
      <div class="map-bottom"><div id="session-status" class="session-status" role="status"></div></div>
      <div class="map-footer"><span id="map-coordinates">41.88270° N · 87.62330° W</span><span><a href="https://photon.komoot.io" target="_blank" rel="noreferrer">Photon</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a></span></div>
    </main>

    <aside class="control-panel">
      <div class="panel-scroll">
        <div class="panel-heading"><span class="eyebrow" id="panel-eyebrow">Location</span><h1 id="panel-title">Set a location</h1><p id="panel-subtitle">Choose a phone and a point on the map.</p></div>
        <div class="location-modes" role="group" aria-label="Location mode"><button data-location-mode="fixed" aria-pressed="true">Fixed location</button><button data-location-mode="route" aria-pressed="false">Route</button></div>
        <section class="device-section" aria-labelledby="device-label"><div class="section-heading"><h2 id="device-label">Phone</h2><button id="scan-button" class="icon-button" aria-label="Refresh connected devices" title="Refresh connected devices">${icon('refresh-cw')}</button></div><div id="device-area"></div><div id="wifi-prompt" class="wifi-prompt" hidden><strong>Switch to Wi-Fi?</strong><p>Your phone is working over USB and this computer has Wi-Fi. Keep both on the same network and leave the cable connected until confirmed.</p><p id="wifi-prompt-android" hidden>Enables network debugging on Android. Use a trusted network; restart the phone to turn it off.</p><div><button id="wifi-prompt-switch" class="secondary-button compact">Switch to Wi-Fi</button><button id="wifi-prompt-dismiss" class="text-button">Stay on USB</button></div></div><button id="connection-options" class="setup-link">Connection: USB · Change</button></section>
        <section class="destination-section" aria-labelledby="destination-label">
          <div class="section-heading"><h2 id="destination-label">Destination</h2><button id="save-button" class="icon-button" aria-label="Save selected place" title="Save selected place" disabled>${icon('bookmark')}</button></div>
          <div id="destination-summary"></div>
          <form id="coordinate-form" class="coordinate-form"><label><span>Latitude</span><input id="latitude" type="number" min="-90" max="90" step="any" placeholder="41.88270" required aria-label="Latitude" /></label><label><span>Longitude</span><input id="longitude" type="number" min="-180" max="180" step="any" placeholder="−87.62330" required aria-label="Longitude" /></label><button type="submit" class="coordinate-submit" aria-label="Select these coordinates" title="Select these coordinates">${icon('arrow-right')}</button></form>
          <p class="coordinate-hint">Search, enter coordinates, or click the map.</p>
          <section class="transit-card" aria-label="Nearby bus stops">
            <div class="section-heading"><h2>Nearby bus stops</h2><span class="transit-tag">OSM</span></div>
            <label class="setting-row"><span>Show bus-stop icons</span><input id="show-bus-stops" type="checkbox" /></label>
            <button id="load-bus-stops" class="secondary-button">Find stops near map centre</button>
            <p id="bus-stop-status" class="action-hint" role="status">Search within 1 km of the map centre. Click an icon to select a stop.</p>
            <p class="transit-privacy">Search shares the map centre with VK Maps or FOSSGIS to find OpenStreetMap stops. Stop data may be incomplete.</p>
          </section>
          <div id="route-controls" hidden>
            <div class="travel-modes" role="group" aria-label="Travel mode"><button type="button" data-travel-mode="car" aria-pressed="true">Car</button><button type="button" data-travel-mode="walking" aria-pressed="false">Walking</button><button type="button" data-travel-mode="bus" aria-pressed="false">Bus</button></div>
            <div id="bus-route-options" hidden>
              <label class="field-label" for="bus-source">Bus route</label><select id="bus-source" class="text-input"><option value="custom">Between stops I select</option><option value="service">Mapped bus service</option></select>
              <div id="bus-service-options" hidden><button id="find-bus-services" class="secondary-button">Find services near map centre</button><label class="field-label" for="bus-service">Service and direction</label><select id="bus-service" class="text-input"><option value="">Find services first</option></select><p id="bus-service-status" class="action-hint">Mapped service paths, not live departures or timetables.</p></div>
            </div>
            <form id="speed-form" class="speed-card">
              <label for="travel-speed">Travel speed <span>km/h</span></label>
              <div class="speed-input-row"><input id="travel-speed" type="number" min="1" max="160" step="1" value="72" required /><button id="save-speed" type="submit" class="secondary-button">Apply speed</button></div>
              <div class="speed-presets"><button type="button" data-speed="5">5 km/h</button><button type="button" data-speed="20">20 km/h</button><button type="button" data-speed="40">40 km/h</button><button type="button" data-speed="80">80 km/h</button></div>
              <p id="speed-status" class="action-hint" role="status">Change speed before or during a route.</p>
            </form>
            <button id="add-current-stop" class="text-button">Add current simulated location</button>
            <button id="add-route-stop" class="secondary-button">${icon('plus')} Add selected pin to route</button>
            <p class="action-hint">Each stop can wait, then depart at a new speed. Blank speed keeps the previous speed. These timings apply when starting or scheduling.</p>
            <ol id="route-stops" class="route-stops"></ol>
            <div class="route-plan-actions"><button id="plan-route" class="secondary-button">Plan route</button><button id="clear-route" class="text-button">Clear</button></div>
            <p id="route-provider" class="route-provider">Stops are sent to OSRM when you plan. Roads by OpenStreetMap. Internet required.</p>
            <div id="route-summary" class="route-summary" hidden></div>
            <button id="route-play" class="primary-button" disabled>Start route</button>
            <details class="schedule-card"><summary>Schedule departure</summary><form id="schedule-form"><label class="field-label" for="departure-time">Start date and time · this Mac’s time zone</label><input id="departure-time" class="text-input" type="datetime-local" step="1" required /><button id="schedule-route" class="secondary-button" type="submit">Schedule this route</button></form><p class="action-hint">Uses a copy of this route and its stop timings. Keep the app open, Mac awake and phone connected. Sleep or a missed departure requires rescheduling.</p></details>
            <p id="route-hint" class="action-hint">Add a start and destination, in order.</p>
          </div>
          <div id="active-journey" class="journey-card" hidden><p id="active-journey-label"></p><div class="journey-actions"><button id="journey-toggle" class="secondary-button">Pause movement</button><button id="return-route" class="text-button">Show current route</button></div></div>
          <div id="schedule-status-card" class="schedule-card" hidden><p id="schedule-status" role="status"></p><button id="review-schedule" class="text-button">Review scheduled route</button><button id="cancel-schedule" class="text-button">Cancel schedule</button></div>
          <div id="fixed-actions"><button id="apply-button" class="primary-button" disabled><span>Set location</span>${icon('arrow-up-right')}</button><p id="apply-hint" class="action-hint">Connect a phone to get started.</p></div><button id="restore-button" class="restore-button" disabled>${icon('rotate-ccw')} Restore real location</button>
        </section>
        <section class="saved-section" aria-labelledby="saved-label"><div class="section-heading"><h2 id="saved-label">Saved places <span id="saved-count" class="count">0</span></h2><button id="view-saved-button" class="text-button">View all ${icon('arrow-right')}</button></div><div id="saved-list"></div></section>
      </div>
    </aside>
  </div>

  <dialog id="onboarding-dialog" class="onboarding-dialog" aria-labelledby="onboarding-title"><div class="onboarding-chrome"><span class="onboarding-brand">${icon('map-pin')} Ghost</span><span id="onboarding-progress">1 of 2</span></div><div id="onboarding-content"></div></dialog>

  <dialog id="setup-dialog" class="sheet-dialog" aria-labelledby="setup-title">
    <div class="sheet-heading"><div><span class="eyebrow">Device setup</span><h2 id="setup-title">Setup guide</h2></div><button class="icon-button" data-close="setup-dialog" aria-label="Close setup guide">${icon('x')}</button></div><p id="setup-intro" class="sheet-intro"></p><div id="setup-content"></div>
    <div class="setup-note">${icon('cable')}<span>Keep the cable connected while a location is active. Restore real location before unplugging when possible.</span></div><div class="dialog-actions"><button id="change-configuration" class="secondary-button">Change setup</button><button id="setup-scan" class="primary-button"><span>Check for my phone</span>${icon('refresh-cw')}</button></div><div id="setup-detection" class="setup-detection" role="status"></div>
  </dialog>

  <dialog id="wifi-dialog" class="sheet-dialog" aria-labelledby="wifi-title">
    <div class="sheet-heading"><div><span class="eyebrow">Phone connection</span><h2 id="wifi-title">Connect over Wi-Fi</h2></div><button class="icon-button" data-close="wifi-dialog" aria-label="Close connection settings">${icon('x')}</button></div>
    <p class="sheet-intro">Keep your phone and computer on the same Wi-Fi network. Leave the cable connected until Ghost confirms the switch.</p>
    <div class="location-modes" role="group" aria-label="Connection method"><button data-connection="usb">USB cable</button><button data-connection="wifi">Wi-Fi</button></div>
    <p id="wifi-status" class="settings-note" role="status"></p>
    <div id="wifi-handoff" class="settings-group" hidden><button id="switch-to-wifi" class="primary-button">Switch to Wi-Fi</button><p class="settings-note">Your current location carries over. A running route pauses during the switch and continues once connected.</p><p id="wifi-android-note" class="settings-note" hidden>This enables Android network debugging on port 5555. Use a trusted network; restart the phone to turn it off.</p></div>
    <details id="wifi-manual"><summary>Manual setup and troubleshooting</summary>
    <label class="field-label" for="wifi-phone">Your phone</label><select id="wifi-phone" class="text-input"><option value="ios">iPhone · iOS 17.4+</option><option value="android">Android · Android 11+</option></select>
    <div id="wifi-ios" class="settings-group">
      <h3>Pair once by cable</h3>
      <ol class="wifi-steps"><li>Choose USB cable above. Connect and unlock your iPhone, trust this computer and enable Developer Mode. On Windows, install Apple Devices first.</li><li>Select your iPhone in the main Phone menu, then choose Switch to Wi-Fi above.</li><li>Choose Wi-Fi above. Wait for the phone to appear, then unplug the cable. You can now set a location or start a route.</li></ol>
      <button id="enable-iphone-wifi" class="secondary-button">Enable Wi-Fi for selected iPhone</button>
      <p class="settings-note">If discovery fails, enable “Show this iPhone when on Wi-Fi” in Finder on Mac, or “Show this device when on Wi-Fi” in Apple Devices on Windows, and apply. Unlock the phone and refresh.</p>
    </div>
    <div id="wifi-android" class="settings-group" hidden>
      <h3>Pair with Wireless debugging</h3>
      <p class="settings-note">Choose Wi-Fi above. On Android 11 or later, enable Developer options (tap Build number seven times), then open Wireless debugging → Pair device with pairing code. Keep this screen open. No USB cable is needed.</p>
      <form id="wifi-pair-form" class="wifi-form">
        <label class="field-label" for="wifi-pair-address">Pairing IP address and port</label><input id="wifi-pair-address" class="text-input" placeholder="192.168.1.20:37123" autocomplete="off" required />
        <label class="field-label" for="wifi-pair-code">Six-digit pairing code</label><input id="wifi-pair-code" class="text-input" type="password" inputmode="numeric" pattern="[0-9]{6}" minlength="6" maxlength="6" autocomplete="off" required />
        <button id="wifi-pair-button" type="submit" class="secondary-button">Pair phone</button>
      </form>
      <form id="wifi-connect-form" class="wifi-form">
        <label class="field-label" for="wifi-connect-address">Connection IP address and port</label><input id="wifi-connect-address" class="text-input" placeholder="192.168.1.20:40567" autocomplete="off" required />
        <p class="settings-note">After pairing, go back to the main Wireless debugging screen and use its IP address and port here. This port is different from the pairing port and may change after reconnecting.</p>
        <button id="wifi-connect-button" type="submit" class="secondary-button">Connect paired phone</button>
      </form>
      <p class="settings-note">Once connected, close this panel and choose Prepare if needed. Keep Location on and select Appium Settings as the mock location app. Android 8–10 can switch from an authorized USB connection.</p>
    </div>
    </details>
    <p class="settings-note">Allow Ghost and its device tools through your computer’s local-network/firewall prompts. Guest Wi-Fi, client isolation and some VPNs can prevent devices from finding each other. Keep Ghost open; restore real location before disconnecting.</p>
    <div class="dialog-actions"><button id="wifi-refresh" class="primary-button">Refresh phones</button></div>
  </dialog>

  <dialog id="settings-dialog" class="sheet-dialog" aria-labelledby="settings-title">
    <div class="sheet-heading"><div><span class="eyebrow">Ghost</span><h2 id="settings-title">Settings</h2></div><button class="icon-button" data-close="settings-dialog" aria-label="Close settings">${icon('x')}</button></div>
    <div class="settings-group"><h3>Device setup</h3><div class="configuration-row"><div><strong id="settings-configuration">No setup selected</strong><small>Ghost uses this to show the right connection steps.</small></div><button id="rerun-onboarding" class="secondary-button compact">Change</button></div></div>
    <div class="settings-group"><h3>Location sessions</h3><label class="setting-row"><span><strong>Restore on quit</strong><small>Ghost tries to stop location simulation before it closes. Keep the phone connected.</small></span><input id="restore-preference" type="checkbox" class="switch" /></label></div>
    <div class="settings-group"><h3>Device tools</h3><div id="runtime-status"></div><button id="install-runtime" class="secondary-button">${icon('download')} Prepare device tools</button><p class="settings-note">First-time preparation may need an internet connection.</p></div>
    <form id="provider-form" class="settings-group"><h3>Place search</h3><label class="field-label" for="provider-url">Photon-compatible endpoint</label><input id="provider-url" class="text-input" type="url" required placeholder="https://photon.komoot.io/api/" /><p class="settings-note">Search runs only when you submit. Map tiles come from OpenStreetMap.</p><div class="button-row"><button type="submit" class="secondary-button compact">Save endpoint</button><button id="reset-provider" type="button" class="text-button">Reset</button></div></form><div class="settings-footer">Ghost Transit ${version} · Free and open source</div>
  </dialog>

  <dialog id="save-dialog" class="small-dialog" aria-labelledby="save-title"><div class="sheet-heading"><div><span class="eyebrow">Saved place</span><h2 id="save-title">Save this place</h2></div><button class="icon-button" data-close="save-dialog" aria-label="Close save place">${icon('x')}</button></div><form id="save-form"><label class="field-label" for="place-name">Name</label><input id="place-name" class="text-input" maxlength="120" required placeholder="Place name" /><input id="place-id" type="hidden" /><p id="save-coordinates" class="settings-note"></p><button class="primary-button" type="submit"><span>Save place</span>${icon('bookmark')}</button></form></dialog>
  <div id="toast" class="toast" role="status" hidden><span id="toast-icon"></span><span id="toast-message"></span><button id="toast-close" class="icon-button" aria-label="Dismiss notification">${icon('x')}</button></div>
`;
}
