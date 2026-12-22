# Ghost Transit setup quickstart

Ghost Transit runs on your computer and simulates a connected phone’s location. Keep the app open and the computer awake. Selecting a map pin only changes the preview; **Set location** or **Start route** sends it to the selected phone.

## Install the desktop app

Download the Apple Silicon Mac installer from [Ghost Transit 0.3.1](https://github.com/rehanjafar/motion-injection/releases/tag/v0.3.1). Choose `Ghost-Transit-0.3.1-mac-arm64.dmg` or the ZIP from that release. Restore an active phone session and quit the old app before replacing **Ghost Transit** in Applications.

This release is ad-hoc signed and unnotarized. Follow the [installation and macOS approval guide](README.md#install-or-update-on-mac). If macOS reports damage or refuses approval, use the [troubleshooting guide](README.md#macos-says-the-app-is-damaged-or-cannot-be-verified). A local signature is not Apple approval.

Intel Mac and Windows are source-build targets; this derivative’s current release provides Apple Silicon Mac installers. Upstream Ghost downloads do not contain Ghost Transit’s additions. For another target, see [source builds](README.md#build-and-verify-from-source) and the [hardware validation limits](README.md#validation-and-limitations).

## Connect a phone

On first launch, choose your computer and phone, follow the matching checklist, then select **Continue to map**. Reopen **Setup** to review the instructions.

| Phone | Prepare it |
| --- | --- |
| iPhone | Connect with a USB data cable, unlock it, trust your computer, enable Developer Mode and restart if requested. Select the phone in Ghost Transit and choose **Prepare**. Windows also needs Apple’s USB support. |
| Android | Enable Developer options and USB debugging, connect a USB data cable and authorize your computer. Choose **Prepare** in Ghost Transit; select **Appium Settings** as the mock-location app if Android asks. |

Wait for the selected phone to show **Ready**. A completed checklist alone does not establish a working connection. See [first iPhone connection](README.md#first-iphone-connection) and [compatibility and requirements](README.md#compatibility-and-requirements).

## Set a location or follow a route

1. For a fixed point, search, drop a pin or enter coordinates. Check the phone and point, then choose **Set location**. Choose another point and **Update location** to move it.
2. For movement, select **Route**, choose Car, Walking or Bus, and add a start and destination in travel order. Select **Plan route**, review the geometry, then **Start route**.
3. Set speed in **km/h**, from 1–160. Per-stop waits and departure speeds are captured when starting or scheduling. **Pause** holds the current point; **Resume** continues from it.
4. Check the result in the phone’s Maps app. Command acknowledgements do not prove what another app displays.
5. Choose **Restore real location** when finished, and check Maps before disconnecting.

Read the current behavior guides for [routes](README.md#plan-and-follow-a-route), [travel modes](README.md#travel-modes-and-bus-services), [speed and waits](README.md#speed-changes-and-waits), and [scheduled departures](README.md#schedule-a-departure).

## Wi-Fi, interruption and recovery

Start with a working USB connection. Keep the cable connected until **Switch to Wi-Fi** confirms the same phone on the same network. Follow the [connection guide](README.md#usb-wi-fi-sleep-and-disconnection) for iPhone and Android details.

Disconnection, sleep or slow updates can pause movement. Reconnect the same phone and review its state before resuming. Restarted or missed schedules require review; they do not catch up automatically. Unplugging does not guarantee restoration. See [Restore and recovery](README.md#restore-and-recovery) and [troubleshooting](README.md#troubleshooting).

For a problem report, [open an issue in this repository](https://github.com/rehanjafar/motion-injection/issues) with app version, computer/phone OS and the exact error. Remove device identifiers and private locations. [Privacy and external services](README.md#privacy-storage-and-external-services) explains what stays local and which map providers receive requests.
