import { OFFER } from './config.mjs';

/** Plain-text emails. They carry no tracking. */
export function compose({ kind, url, minutes, firm, text }) {
  const link = `Open this link to sign in. It works once and lasts ${minutes} minutes:\n${url}\n\nIf it has expired, ask for a new one on the sign-in page.`;
  if (kind === 'welcome') return { subject: 'Your Interview Season Pass is ready', text: `Thank you for buying the ${OFFER.name}.\n\n${link}\n\nYou agreed to start using the pass straight away. You can still have the full ${OFFER.priceLabel} back for any reason within ${OFFER.refundDays} days: sign in and choose Account.\n\nCorpLawTracker` };
  if (kind === 'free') return { subject: 'You have free access to the Interview Season Pass', text: `You have been given free access to the ${OFFER.name}. There is nothing to pay.\n\n${link}\n\nCorpLawTracker` };
  if (kind === 'correction') return { subject: `Correction to the ${firm} pack`, text: `We corrected something in the ${firm} interview pack:\n\n${text}\n\nRead the corrected pack:\n${url}\n\nIf you planned to use this point in an interview, please check it first.\n\nCorpLawTracker` };
  return { subject: 'Your CorpLawTracker sign-in link', text: `${link}\n\nIf you did not ask for this, you can ignore it.\n\nCorpLawTracker` };
}

/** Keeps messages in memory for tests and local use. A real sender has the same single `send` method. */
export class Outbox {
  constructor() { this.sent = []; }
  async send(message) { this.sent.push({ to: message.to, kind: message.kind, url: message.url, ...compose(message) }); }
}
