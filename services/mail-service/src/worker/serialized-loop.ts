/**
 * Verhindert parallele Drain-Schleifen (Claim-Race: zwei Jobs desselben
 * Graph-Postfachs → MailboxConcurrency).
 */
export function createSerializedLoop(tick: () => Promise<boolean>): { schedule: () => void } {
  let running = false;
  let wake = false;

  async function loop(): Promise<void> {
    if (running) {
      wake = true;
      return;
    }
    running = true;
    try {
      do {
        wake = false;
        while (await tick()) {
          /* weiterclaimen */
        }
      } while (wake);
    } finally {
      running = false;
    }
  }

  return {
    schedule() {
      void loop();
    },
  };
}
