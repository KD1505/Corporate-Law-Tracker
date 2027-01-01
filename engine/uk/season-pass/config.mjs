// Fixed commercial terms of the Interview Season Pass, plus the switches that keep it closed by default.
export const OFFER = Object.freeze({
  name: 'Interview Season Pass', pricePence: 2900, currency: 'GBP', priceLabel: '£29',
  seasonEnd: '2027-08-31', minimumMonths: 6, refundDays: 30, pilotCap: 25, holdMinutes: 30,
  firmsRequired: 10, mandatesRequired: 4, questionsRequired: 10,
  // Sales stop on their own if this many of the first `pilotCap` buyers ask for their money back.
  refundStop: 3,
  consentVersion: '2026-12-29-draft',
});

export function readConfig(env = process.env) {
  // PASS_STAGE: unset = every /pass address returns 404.
  // testers = people given free access can sign in and read; there is no offer page, sample or checkout.
  // live = the offer page is public. Payments still need PASS_SALES=open and ten reviewed packs.
  const stage = ['testers', 'live'].includes(env.PASS_STAGE) ? env.PASS_STAGE : 'off';
  return {
    stage,
    salesSwitch: env.PASS_SALES === 'open',
    secret: env.PASS_SECRET || '',
    adminToken: env.PASS_ADMIN_TOKEN || '',
    origin: env.PASS_ORIGIN || '',
    provider: env.PASS_PAYMENT_PROVIDER || 'none',
    hosted: Boolean(env.VERCEL || env.VERCEL_ENV),
    env,
  };
}

/** Access ends at the end of 31 August 2027 in London, or six calendar months after purchase, whichever is later. */
export function passExpiry(startMs) {
  const seasonEnd = Date.parse('2027-08-31T22:59:59.999Z'); // 23:59:59 British Summer Time
  const d = new Date(startMs), day = d.getUTCDate();
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + OFFER.minimumMonths);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return Math.max(seasonEnd, d.getTime());
}
