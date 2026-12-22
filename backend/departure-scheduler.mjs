/** Dispatches one persisted departure; device operations remain with Controller. */
export class DepartureScheduler {
  constructor({ state, now, persist, notify, device, startRoute, isClosing, isSuspended }) {
    Object.assign(this, { state, now, persist, notify, device, startRoute, isClosing, isSuspended });
    this.timer = null;
  }

  clear() {
    clearTimeout(this.timer);
    this.timer = null;
  }

  arm() {
    this.clear();
    if (this.isClosing() || this.state.schedule?.status !== 'armed') return;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.check().catch(error => {
        this.state.warning = error.message;
        this.notify();
      });
    }, 1000);
    this.timer.unref?.();
  }

  async review(message) {
    this.clear();
    if (!this.state.schedule) return;
    this.state.schedule.status = 'needs-review';
    this.state.schedule.message = message;
    await this.persist();
    this.notify();
  }

  async check() {
    const scheduled = this.state.schedule;
    if (!scheduled || scheduled.status !== 'armed' || this.isClosing()) return;
    const late = this.now() - Date.parse(scheduled.startAt);
    if (late < 0) {
      this.arm();
      return;
    }
    if (late > 60_000 || this.isSuspended() || this.state.busy ||
        (this.state.session && this.state.session.deviceId !== scheduled.deviceId)) {
      await this.review('Departure missed or the phone is busy. Review and schedule again.');
      return;
    }
    try {
      const device = this.device(scheduled.deviceId);
      if (device.state !== 'ready') throw new Error('The scheduled phone is not ready.');
      scheduled.status = 'starting';
      await this.persist();
      // Cancellation while the journal was being written must win.
      if (this.state.schedule !== scheduled || this.isSuspended() || this.isClosing()) return;
      await this.startRoute(scheduled.plan, scheduled.deviceId, scheduled);
      if (this.state.schedule === scheduled) {
        scheduled.status = 'started';
        scheduled.message = 'Scheduled route started.';
        await this.persist();
        this.notify();
      }
    } catch (error) {
      if (this.state.schedule === scheduled) await this.review(`Could not start: ${error.message}`);
    }
  }
}
