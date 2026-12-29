// Email is off. While OPEN is false no page asks for an address, the address endpoint refuses every
// request and the daily send does nothing, whatever keys are set in Vercel. To open: follow README.md.
export const OPEN = false;

export const SENDER = { name: "CorpLawTracker", email: "updates@corplawtracker.com" };
/** Change this whenever the wording people agree to changes. It is stored with each person's consent. */
export const WORDING = "2026-12-29";
export const CHOICES = {
  alerts: ["Changes to deals and firms I follow", "One email on a day when something changes. Nothing on other days."],
  brief: ["The weekly brief", "UK deals, rules, dates and applications closing, once a week."],
  testing: ["Try new features first", "Occasional invitations to test something and tell us what you think."],
  offers: ["Offers on paid products", "Occasional emails about paid CorpLawTracker products."],
};
/** Brevo's free plan allows 300 emails a day. Keep some back for confirmation emails. */
export const LIMITS = { daily: 300, reserve: 40, confirmPerDay: 100, confirmPerAddress: 2, perVisitorPerHour: 5, confirmHours: 48, follows: 60, firms: 5 };
