/** Kurzer Klingelton für eingehende Chat-Anrufe (einmal pro callId im Host). */
export function playIncomingCallBeep(): void {
  try {
    const ctx = new AudioContext();
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.frequency.value = 880;
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    oscillator.start(ctx.currentTime);
    oscillator.stop(ctx.currentTime + 0.25);
    oscillator.onended = () => {
      void ctx.close();
    };
  } catch {
    // AudioContext nicht verfügbar (z. B. ältere Testumgebung ohne Web Audio).
  }
}
