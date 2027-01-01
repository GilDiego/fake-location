import { apply, load, set } from '../lib/apply.ts';
import { parseSetRule } from '../lib/messages.ts';

export default defineBackground(() => {
  // One change at a time: two at once would register the same script twice.
  let queue: Promise<unknown> = Promise.resolve();
  const inTurn = (job: () => Promise<void>): Promise<void> => {
    const next = queue.then(job);
    queue = next.catch(() => undefined);
    return next;
  };

  // An update of the extension drops its registered scripts.
  browser.runtime.onInstalled.addListener(() => void inTurn(async () => apply(await load())));
  browser.runtime.onMessage.addListener((message: unknown, _sender, respond) => {
    const request = parseSetRule(message);
    if (!request) return false;
    inTurn(() => set(request)).then(
      () => respond(true),
      (error: unknown) => {
        console.error(error);
        respond(false);
      },
    );
    return true;
  });
});
