// Setup copy shared by onboarding and the device setup sheet.
export const setupGuides = {
  'mac:ios': {
    title: 'Mac + iPhone',
    intro: 'One cable, one trust prompt, and Developer Mode.',
    steps: [
      ['Connect and trust', 'Unlock your iPhone, connect it to your Mac with a USB data cable, then tap Trust on the iPhone if prompted.'],
      ['Turn on Developer Mode', 'On iPhone, open Settings → Privacy & Security → Developer Mode. Turn it on, restart, then confirm with your passcode.'],
      ['Prepare the device tools', 'Keep the Mac online for the first setup. In Ghost, select the iPhone and choose Prepare so Ghost can mount the matching developer support image.'],
      ['Keep the cable connected', 'Leave the iPhone connected while a location is active. Use Restore real location before unplugging when possible.'],
    ],
  },
  'windows:ios': {
    title: 'Windows + iPhone',
    intro: 'Install Apple’s USB support, then trust and prepare the iPhone.',
    steps: [
      ['Install Apple Devices', 'Install or update the Apple Devices app from the Microsoft Store. Open it once so Windows can load Apple’s USB services.'],
      ['Connect and trust', 'Unlock your iPhone, connect it with a USB data cable, select it in Apple Devices, then confirm Trust on both the PC and iPhone if prompted.'],
      ['Turn on Developer Mode', 'On iPhone, open Settings → Privacy & Security → Developer Mode. Turn it on, restart, then confirm with your passcode.'],
      ['Prepare in Ghost', 'Return to Ghost, select the iPhone, and choose Prepare. Keep the PC online during the first preparation.'],
    ],
  },
  'mac:android': {
    title: 'Mac + Android',
    intro: 'Enable Android’s developer settings and authorize this Mac.',
    steps: [
      ['Unlock Developer options', 'On Android, open Settings → About phone and tap Build number seven times. Enter your screen lock if asked.'],
      ['Enable USB debugging', 'Open Settings → System → Developer options and turn on USB debugging. Menu names can vary by phone maker.'],
      ['Connect and authorize', 'Use a USB data cable, keep the phone unlocked, and accept the Allow USB debugging prompt for this Mac. No Mac USB driver is normally needed.'],
      ['Prepare the location helper', 'In Ghost, select the phone and choose Prepare. If Android asks for a mock location app, choose Appium Settings.'],
    ],
  },
  'windows:android': {
    title: 'Windows + Android',
    intro: 'Set up the USB driver, then enable and authorize debugging.',
    steps: [
      ['Check the USB driver', 'Connect with a USB data cable. If Windows does not detect the phone, install the ADB USB driver from your phone manufacturer.'],
      ['Unlock Developer options', 'On Android, open Settings → About phone and tap Build number seven times. Enter your screen lock if asked.'],
      ['Enable and authorize debugging', 'Turn on USB debugging in Developer options, reconnect the cable, and accept the computer’s RSA authorization prompt.'],
      ['Prepare the location helper', 'In Ghost, select the phone and choose Prepare. If Android asks for a mock location app, choose Appium Settings.'],
    ],
  },
};
