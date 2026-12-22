import { _electron } from 'playwright';
import packageInfo from '../package.json' with { type: 'json' };
import electronPath from 'electron';
import assert from 'node:assert/strict';
import { access, mkdtemp, realpath, rm, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixture = path.join(root, 'tests/fixtures/renderer-session-main.cjs');
const dist = path.join(root, 'dist');
await access(path.join(dist, 'index.html')).catch(() => {
  throw new Error('Build the renderer first, or run npm run test:renderer-session.');
});

const userData = await mkdtemp(path.join(tmpdir(), 'ghost-renderer-session-'));
const env = { ...process.env, GHOST_RENDERER_TEST_DATA: userData, GHOST_RENDERER_DIST: dist };
delete env.ELECTRON_RUN_AS_NODE;
let application, page;
const deadline = setTimeout(() => {
  console.error('FAIL: isolated renderer session check exceeded 90 seconds.');
  application?.process().kill('SIGKILL');
  process.exit(1);
}, 90_000);

try {
  application = await _electron.launch({ executablePath: electronPath, args: [fixture], cwd: root, env, timeout: 15_000 });
  page = await application.firstWindow();
  page.setDefaultTimeout(5000);
  await page.bringToFront();
  const frames = await page.evaluate(async () => {
    let count = 0;
    const tick = () => { if (++count < 3) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    await new Promise(resolve => setTimeout(resolve, 1000));
    return count;
  });
  assert.equal(frames, 3, 'The test display must produce animation frames for click stability checks.');
  const rendererErrors = [];
  page.on('pageerror', error => rendererErrors.push(error.message));
  await page.waitForFunction(() => document.querySelector('#apply-button')?.textContent.includes('Update location'));

  const actualData = await application.evaluate(({ app }) => app.getPath('userData'));
  assert.equal(await realpath(actualData), await realpath(userData), 'The test must use isolated settings.');
  assert.equal(await application.evaluate(() => globalThis.ghostRendererFixture?.mode), 'no-phone-no-network');

  const initial = await page.evaluate(() => window.ghost.getState());
  const phone = initial.devices[0];
  const target = { latitude: 35.6762, longitude: 139.6503 };
  await page.locator('#latitude').fill(String(target.latitude));
  await page.locator('#longitude').fill(String(target.longitude));
  await page.getByRole('button', { name: 'Select these coordinates', exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.ghostFixture.getCalls()), [], 'Choosing a pin must not apply it.');

  // Keep the select focused while real-time events pass the original five-second
  // failure boundary. Node identity catches menus being rebuilt on each event.
  await page.locator('#device-select').focus();
  const originalNodes = await page.evaluateHandle(() => ({
    select: document.querySelector('#device-select'),
    icon: document.querySelector('.rail-emblem svg'),
  }));
  const primaryColors = new Set();
  const started = performance.now();
  for (let heartbeat = 1; heartbeat <= 10; heartbeat += 1) {
    await delay(900);
    await page.evaluate(async count => {
      const current = await window.ghost.getState();
      await window.ghostFixture.setState({
        busy: false,
        session: { ...current.session, status: 'active', refreshCount: count, lastRefreshAt: new Date().toISOString() },
      });
    }, heartbeat);

    assert.equal(await page.locator('#apply-button').isEnabled(), true, `Update disabled at heartbeat ${heartbeat}.`);
    assert.match(await page.locator('#apply-button').textContent(), /Update location/);
    assert.equal(await page.locator('#device-select').inputValue(), phone.id, 'The selected phone changed.');
    assert.equal(await page.locator('#latitude').inputValue(), target.latitude.toFixed(6), 'The pending latitude changed.');
    assert.equal(await page.locator('#longitude').inputValue(), target.longitude.toFixed(6), 'The pending longitude changed.');
    assert.equal(await page.evaluate(nodes => (
      nodes.select === document.querySelector('#device-select') &&
      document.activeElement === nodes.select &&
      nodes.icon === document.querySelector('.rail-emblem svg')
    ), originalNodes), true, 'A heartbeat replaced a focused select or existing icon.');
    primaryColors.add(await page.locator('#apply-button').evaluate(button => getComputedStyle(button).backgroundColor));
  }
  const elapsedMs = Math.round(performance.now() - started);
  assert.ok(elapsedMs >= 8000, 'The check must span more than eight seconds.');
  assert.equal(primaryColors.size, 1, 'The active Update button changed color across heartbeats.');
  assert.deepEqual(await page.evaluate(() => window.ghostFixture.getCalls()), [], 'A heartbeat applied the preview target.');
  await originalNodes.dispose();

  // Settings drafts must survive the same event stream without losing focus.
  await page.locator('#settings-button').click();
  assert.equal(await page.locator('.settings-footer').textContent(), `Ghost Transit ${packageInfo.version} · Free and open source`);
  await page.locator('#provider-url').fill('https://example.invalid/unfinished-draft');
  await page.evaluate(async () => {
    const current = await window.ghost.getState();
    await window.ghostFixture.setState({ session: { ...current.session, refreshCount: 11 } });
  });
  assert.equal(await page.locator('#provider-url').inputValue(), 'https://example.invalid/unfinished-draft');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'provider-url');
  await page.getByRole('button', { name: 'Close settings', exact: true }).click();

  await page.evaluate(async () => {
    const current = await window.ghost.getState();
    await window.ghostFixture.setState({ devices: [], session: { ...current.session, status: 'waiting', autoReconnect: true } });
  });
  assert.match(await page.locator('#session-status').textContent(), /Waiting for your phone/);
  assert.equal(await page.locator('#apply-button').isDisabled(), true);
  assert.equal(await page.locator('#restore-button').isEnabled(), true, 'Offline Restore must remain available.');

  await page.evaluate(async device => {
    const current = await window.ghost.getState();
    await window.ghostFixture.setState({ devices: [device], busy: true, session: { ...current.session, status: 'reconnecting' } });
  }, phone);
  assert.match(await page.locator('#session-status').textContent(), /Reconnecting to your phone/);
  assert.equal(await page.locator('#apply-button').isDisabled(), true);
  assert.equal(await page.locator('#restore-button').isEnabled(), true, 'Restore must be available during automatic recovery.');

  await page.evaluate(async () => {
    const current = await window.ghost.getState();
    await window.ghostFixture.setState({ busy: false, session: { ...current.session, status: 'active' } });
  });
  assert.equal(await page.locator('#apply-button').isEnabled(), true, 'Recovery left Update disabled.');
  assert.equal(await page.locator('#device-select').inputValue(), phone.id);
  assert.equal(await page.locator('#latitude').inputValue(), target.latitude.toFixed(6));
  assert.equal(await page.locator('#longitude').inputValue(), target.longitude.toFixed(6));
  assert.deepEqual(await page.evaluate(() => window.ghostFixture.getCalls()), [], 'Recovery applied the uncommitted preview pin.');

  await page.getByRole('button', { name: 'Update location', exact: true }).click();
  await page.waitForFunction(() => !document.querySelector('#apply-button').disabled);
  assert.deepEqual(await page.evaluate(() => window.ghostFixture.getCalls()), [{
    method: 'applyLocation', deviceId: phone.id, ...target, label: 'Custom coordinates',
  }], 'Explicit Update must send exactly the selected target to the same phone.');
  assert.match(await page.locator('#session-refresh').textContent(), /Last command acknowledged.*Updates acknowledged/);
  assert.match(await page.locator('#session-refresh').textContent(), /phone-app location is not verified/);

  await page.locator('[data-location-mode="route"]').click();
  for (const [latitude, longitude] of [[41.8827, -87.6233], [41.89, -87.63]]) {
    await page.locator('#latitude').fill(String(latitude));
    await page.locator('#longitude').fill(String(longitude));
    await page.getByRole('button', { name: 'Select these coordinates', exact: true }).click();
    await page.locator('#add-route-stop').click();
  }
  assert.equal(await page.locator('#route-stops li').count(), 2);
  await page.locator('#plan-route').click();
  await page.waitForFunction(() => !document.querySelector('#route-play').disabled);
  assert.equal((await page.evaluate(() => window.ghostFixture.getCalls())).filter(c => c.method === 'applyLocation').length, 1, 'Planning a route cannot send a location.');
  assert.equal(await page.locator('.route-stop-marker').count(), 2);
  await page.locator('#route-play').click();
  await page.waitForFunction(() => document.querySelector('#route-play').textContent === 'Pause route');
  assert.equal(await page.locator('.route-location-dot').count(), 1);
  const beforeDot = await page.locator('.route-location-dot').getAttribute('d');
  await page.evaluate(async () => {
    const current = await window.ghost.getState();
    await window.ghostFixture.setState({route: {...current.route, traveledMeters: 600, remainingSeconds: 40, point: {latitude: 41.889, longitude: -87.6233}}});
  });
  assert.notEqual(await page.locator('.route-location-dot').getAttribute('d'), beforeDot, 'The route dot must follow backend positions.');
  await page.locator('#route-play').click();
  await page.waitForFunction(() => document.querySelector('#route-play').textContent.includes('Resume route'));
  await page.locator('#route-play').click();
  await page.waitForFunction(() => document.querySelector('#route-play').textContent === 'Pause route');
  const routeCalls = (await page.evaluate(() => window.ghostFixture.getCalls())).filter(c => c.method !== 'applyLocation');
  assert.deepEqual(routeCalls.map(c => c.method), ['planRoute', 'configureRoute', 'startRoute', 'pauseRoute', 'resumeRoute']);
  assert.equal(routeCalls[2].deviceId, phone.id);
  assert.equal(routeCalls[2].routeId, 'test-route');
  // Tabs are editing surfaces: heartbeats must not force Route back into view.
  await page.locator('[data-location-mode="fixed"]').click();
  await page.evaluate(()=>window.ghostFixture.setState({warning:null}));
  assert.equal(await page.locator('#fixed-actions').isVisible(),true);
  assert.equal(await page.locator('#coordinate-form').isVisible(),true);
  await page.locator('#apply-button').click();
  await page.waitForFunction(()=>document.querySelector('#active-journey-label').textContent.includes('Held'));
  await page.locator('#journey-toggle').click();
  await page.waitForFunction(()=>document.querySelector('#active-journey-label').textContent.includes('running'));
  assert.equal(await page.locator('#fixed-actions').isVisible(),true,'Resuming movement does not hijack the editing tab.');
  await page.locator('[data-location-mode="route"]').click();
  await page.locator('[data-stop-wait="0"]').fill('10');
  await page.locator('[data-stop-speed="0"]').fill('25');
  await page.evaluate(()=>window.ghostFixture.setState({warning:null}));
  assert.equal(await page.locator('[data-stop-wait="0"]').inputValue(),'10');
  assert.equal(await page.locator('[data-stop-speed="0"]').inputValue(),'25');
  await page.locator('.schedule-card summary').click();
  await page.locator('#departure-time').fill('2026-12-01T12:30');
  await page.locator('#schedule-route').click();
  await page.waitForFunction(()=>!document.querySelector('#schedule-status-card').hidden);
  const scheduledCalls=await page.evaluate(()=>window.ghostFixture.getCalls());
  const configuration=scheduledCalls.filter(c=>c.method==='configureRoute').at(-1);
  assert.equal(configuration.stops[0].dwellSeconds,10);assert.equal(configuration.stops[0].speedKmh,25);
  await page.locator('#cancel-schedule').click();
  await page.waitForFunction(()=>document.querySelector('#schedule-status-card').hidden);
  console.log('PASS: fixed/route tab switching, held route return, timing drafts, schedule and cancellation.');
  const artifacts = path.join(root, 'artifacts'); await mkdir(artifacts, {recursive: true});
  await page.waitForTimeout(1000);
  await page.screenshot({path: path.join(artifacts, 'ghost-route-playback.png')});
  await application.evaluate(({ BrowserWindow }) => (BrowserWindow.getAllWindows()[0].showInactive(),BrowserWindow.getAllWindows()[0].setSize(960, 680)));
  await page.locator('#route-play').scrollIntoViewIfNeeded();
  await page.screenshot({path: path.join(artifacts, 'ghost-route-compact.png')});
  console.log('PASS: route stop selection, planning without device mutation, start/pause/resume, moving dot, and compact controls.');
  // Pairing drafts must survive state pushes, and secrets disappear on submit.
  await page.locator('#connection-options').click();
  assert.equal(await page.locator('[data-connection="wifi"]').isEnabled(), true, 'A working USB route can switch to Wi-Fi.');
  await page.getByRole('button', {name: 'Close connection settings'}).click();
  assert.equal(await page.locator('#wifi-prompt').isVisible(), false);
  await page.evaluate(() => window.ghostFixture.setState({network: {wifi: true}}));
  assert.equal(await page.locator('#wifi-prompt').isVisible(), true);
  await page.locator('#wifi-prompt-dismiss').click();
  await page.evaluate(() => window.ghostFixture.setState({network: {wifi: true}}));
  assert.equal(await page.locator('#wifi-prompt').isVisible(), false, 'Dismissed prompts stay dismissed across heartbeats.');
  await page.locator('#connection-options').click();
  await page.locator('#switch-to-wifi').click();
  await page.waitForFunction(() => !document.querySelector('#wifi-dialog').open);
  const handedOff = await page.evaluate(() => window.ghost.getState());
  assert.equal(handedOff.session.connection, 'wifi'); assert.equal(handedOff.route.status, 'running');
  assert.deepEqual((await page.evaluate(() => window.ghostFixture.getCalls())).filter(c => c.method === 'switchToWifi'), [{method: 'switchToWifi', deviceId: phone.id}]);
  await page.locator('#connection-options').click();
  await page.evaluate(async () => { const s = await window.ghost.getState(); await window.ghostFixture.setState({preferences: {...s.preferences, connection: 'usb'}}); });
  await page.evaluate(() => window.ghostFixture.setState({session: null, route: null, devices: []}));
  await page.locator('[data-connection="wifi"]').click();
  await page.locator('#wifi-manual').evaluate(el => { el.open = true; });
  await page.locator('#wifi-phone').selectOption('android');
  await page.locator('#wifi-pair-address').fill('192.168.1.20:37123');
  await page.locator('#wifi-pair-code').fill('123456');
  await page.evaluate(() => window.ghostFixture.setState({warning: null}));
  assert.equal(await page.locator('#wifi-pair-code').inputValue(), '123456');
  assert.equal(await page.locator('#wifi-pair-address').inputValue(), '192.168.1.20:37123');
  await page.locator('#wifi-pair-button').click();
  assert.equal(await page.locator('#wifi-pair-code').inputValue(), '');
  await page.locator('#wifi-connect-address').fill('192.168.1.20:40567');
  await page.locator('#wifi-connect-button').click();
  await page.waitForFunction(() => !document.querySelector('#wifi-connect-button').disabled);
  const wifiCalls = (await page.evaluate(() => window.ghostFixture.getCalls())).filter(call => ['setConnection', 'connectWifi'].includes(call.method));
  assert.deepEqual(wifiCalls, [
    {method: 'setConnection', connection: 'wifi'},
    {method: 'connectWifi', platform: 'android', endpoint: '192.168.1.20:37123', code: '123456'},
    {method: 'connectWifi', platform: 'android', endpoint: '192.168.1.20:40567'},
  ]);
  await page.locator('#wifi-title').scrollIntoViewIfNeeded();
  await page.screenshot({path: path.join(artifacts, 'ghost-wifi-android.png')});
  await page.locator('#wifi-phone').selectOption('ios');
  await page.screenshot({path: path.join(artifacts, 'ghost-wifi-iphone.png')});
  await page.getByRole('button', {name: 'Close connection settings', exact: true}).click();
  assert.match(await page.locator('#connection-options').textContent(), /Wi-Fi/);
  console.log('PASS: Wi-Fi prompt, dismissal, active-route handoff, separate Android pairing/connect ports, persistent drafts and pairing-code cleanup.');
  // Transit UI checks use fake stops and no external requests or phone commands.
  await page.evaluate(async () => { const s = await window.ghost.getState(); await window.ghostFixture.setState({devices: [{id: 'ios:renderer-fixture', platform: 'ios', name: 'Wi-Fi test phone', connection: 'wifi', state: 'ready'}], session: null, route: null, preferences: {...s.preferences, connection: 'wifi'}}); });
  await page.locator('[data-location-mode="fixed"]').click();
  assert.equal(await page.locator('#apply-button').isEnabled(), true, 'Fixed Set must work on Wi-Fi.');
  await page.locator('#apply-button').click();
  await page.waitForFunction(() => document.querySelector('#apply-button').textContent.includes('Update location'));
  assert.equal(await page.locator('#apply-button').isEnabled(), true, 'Fixed Update must work on Wi-Fi.');
  await page.locator('#load-bus-stops').click();
  await page.waitForFunction(() => document.querySelectorAll('.bus-stop-marker').length === 2);
  await page.locator('.bus-stop-marker').first().focus();
  await page.locator('.bus-stop-marker').first().press('Enter');
  await page.screenshot({path: path.join(artifacts, 'transit-popup-debug.png')});
  assert.equal(await page.locator('.bus-stop-popup strong').textContent(), 'Michigan & Randolph');
  await page.getByRole('button', {name: 'Select this stop', exact: true}).click();
  assert.equal(await page.locator('#latitude').inputValue(), '41.889000');
  await page.locator('#show-bus-stops').uncheck();
  assert.equal(await page.locator('.bus-stop-marker').count(), 0);
  await page.locator('#show-bus-stops').check();
  assert.equal(await page.locator('.bus-stop-marker').count(), 2);
  await page.waitForTimeout(1000); // Let the selected-stop fly-to animation finish.
  await page.locator('.bus-stop-marker').nth(1).click();
  await page.locator('.bus-stop-popup strong').waitFor();
  assert.equal(await page.locator('.bus-stop-popup img').count(), 0, 'Stop labels must remain text.');
  await page.locator('.leaflet-popup-close-button').click();
  await page.locator('[data-location-mode="route"]').click();
  await page.locator('#travel-speed').fill('37');
  await page.evaluate(() => window.ghostFixture.setState({warning: null}));
  assert.equal(await page.locator('#travel-speed').inputValue(), '37', 'Draft speed survives state pushes.');
  await page.locator('#save-speed').click();
  await page.waitForFunction(() => document.querySelector('#speed-status').textContent.includes('37 km/h'));
  await page.locator('[data-speed="20"]').click();
  await page.waitForFunction(() => document.querySelector('#speed-status').textContent.includes('20 km/h'));
  const speedCalls = (await page.evaluate(() => window.ghostFixture.getCalls())).filter(c => c.method === 'setRouteSpeed');
  assert.equal(Math.round(speedCalls.at(-1).speedMph * 1.609344), 20);
  await page.locator('[data-travel-mode="walking"]').click();
  await page.locator('#plan-route').click();
  await page.waitForFunction(()=>document.querySelector('#route-summary').textContent.includes('Walking'));
  await page.locator('[data-travel-mode="bus"]').click();
  assert.match(await page.locator('#route-provider').textContent(),/Custom bus/);
  await page.locator('#plan-route').click();
  await page.waitForFunction(()=>document.querySelector('#route-summary').textContent.includes('Bus'));
  await page.locator('#bus-source').selectOption('service');
  await page.locator('#find-bus-services').click();
  await page.locator('#bus-service').selectOption('19');
  await page.locator('#plan-route').click();
  await page.waitForFunction(()=>document.querySelector('#route-stops').textContent.includes('Bus start'));
  assert.equal(await page.locator('#add-route-stop').isVisible(),false);
  console.log('PASS: walking/car/bus toggles and both custom and mapped bus modes.');
  await application.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(1440, 940));
  await page.locator('.transit-card').evaluate(el => el.scrollIntoView({block: 'start'}));
  await page.locator('#toast-close').click();
  await page.locator('.bus-stop-marker').first().focus();
  await page.locator('.bus-stop-marker').first().press('Enter');
  await page.waitForTimeout(300); // Finish Leaflet popup fade before the documentation capture.
  await page.screenshot({path: path.join(artifacts, 'ghost-transit-overview.png')});
  console.log('PASS: Wi-Fi Set/Update, bus-stop icons/popups/selection/toggle, escaped stop labels, speed drafts and presets.');
  assert.deepEqual(rendererErrors, [], 'The renderer raised an error.');
  const blockedRequests = await application.evaluate(() => globalThis.ghostRendererFixture.blockedRequests);
  assert.ok(blockedRequests > 0, 'The fixture did not demonstrate that external map requests were blocked.');

  console.log(`PASS: 10 heartbeats over ${elapsedMs} ms; active Update color/control, device, pending pin and focus preserved; waiting → reconnecting → active; only explicit Update applied the new target.`);
  console.log(`Isolation: no device adapters loaded; ${blockedRequests} external requests blocked; temporary settings only.`);
} catch (error) {
  // Only synthetic fixture data can appear here; no production profile is loaded.
  const artifacts = path.join(root, 'artifacts');
  await mkdir(artifacts, {recursive: true});
  if (page && !page.isClosed()) {
    console.error('Renderer state at failure:', await page.evaluate(() => ({
      viewport: {width: innerWidth, height: innerHeight},
      visibility: document.visibilityState,
      dialogs: [...document.querySelectorAll('dialog[open]')].map(el => el.id),
      coordinateButton: (() => {
        const el = document.querySelector('.coordinate-submit');
        if (!el) return null;
        const rect = el.getBoundingClientRect();
        return {disabled: el.disabled, rect: rect.toJSON(), display: getComputedStyle(el).display};
      })(),
    })).catch(() => 'unavailable'));
    await page.screenshot({path: path.join(artifacts, 'renderer-failure.png'), timeout: 5000}).catch(() => {});
  }
  throw error;
} finally {
  if (application) await application.close().catch(() => application.process().kill('SIGKILL'));
  clearTimeout(deadline);
  await rm(userData, { recursive: true, force: true, maxRetries: 3 });
}
