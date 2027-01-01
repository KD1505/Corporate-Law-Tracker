// Shared by the browser and the tests. No personal details leave the device.
const DAY = 86400000;
const at = iso => Date.parse(`${iso}T00:00:00Z`);
export const isoDay = ms => new Date(ms).toISOString().slice(0, 10);

const STEPS = [
  { id: 'read', minutes: 40, text: 'Read all the deals. For each one, say aloud who the client was and what the firm did.' },
  { id: 'choose', minutes: 20, text: 'Choose two deals to use in the interview. Write one sentence on why each interests you.' },
  { id: 'sources', minutes: 30, text: 'Open the main source for each chosen deal and read the passage behind two confirmed facts.' },
  { id: 'avoid', minutes: 10, text: 'Read "Do not say" for every deal. Correct anything similar in your notes.' },
  { id: 'q1', minutes: 40, text: 'Answer questions 1 to 4 aloud, two minutes each. Mark them and redo the weakest.' },
  { id: 'q2', minutes: 30, text: 'Answer questions 5 to 7 aloud. Mark them and redo the weakest.' },
  { id: 'q3', minutes: 30, text: 'Answer questions 8 to 10 aloud. Use your own experience in the motivation answer.' },
  { id: 'mock', minutes: 35, text: 'Ask someone to pick four questions at random and add the follow-ups. Do not look at your notes.' },
];
const LAST = { id: 'final', minutes: 25, text: 'Check what has changed, re-read your two deals, prepare two questions to ask, and confirm the time and place.' };
const SHORT = [
  { id: 'fast-read', minutes: 25, text: 'Read two deals only. Learn the client, the role, the status and one commercial point for each.' },
  { id: 'fast-practise', minutes: 25, text: 'Answer one deal question, one commercial question and "why this firm?" aloud. Mark each one.' },
];

/** Spreads the work over the days before the interview and keeps the last day light. */
export function countdown(today, interview) {
  if (!/^\d{4}-\d\d-\d\d$/.test(interview || '') || Number.isNaN(at(interview))) return { state: 'invalid', days: [] };
  const left = Math.round((at(interview) - at(today)) / DAY);
  if (left < 0) return { state: 'past', left, days: [] };
  if (left <= 1) return { state: 'soon', left, days: [{ date: today, steps: [...SHORT, LAST] }] };
  const start = Math.max(at(today), at(interview) - 14 * DAY);
  const working = Math.round((at(interview) - start) / DAY) - 1; // every day except the final evening
  const days = new Map();
  STEPS.forEach((step, i) => {
    const date = isoDay(start + Math.floor(i * working / STEPS.length) * DAY);
    days.set(date, [...(days.get(date) || []), step]);
  });
  days.set(isoDay(at(interview) - DAY), [LAST]);
  return { state: 'ready', left, days: [...days].map(([date, steps]) => ({ date, steps })) };
}

/** Developments after the application date on the chosen deals. No chosen deals means all of them. */
export function changesSince(changes, applied, chosen = []) {
  return changes.filter(c => c.date > applied && (!chosen.length || chosen.includes(c.mandate)));
}
