/** Date helpers. Visit dates are stored as UTC midnight of the chosen calendar day. */
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });

/** Today's date in India as YYYY-MM-DD. */
const todayIST = () => fmt.format(new Date());

/** YYYY-MM-DD string -> Date at UTC midnight, or null if invalid. */
function parseDay(str) {
  if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
  const d = new Date(`${str}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== str ? null : d;
}

const dayString = (date) => new Date(date).toISOString().slice(0, 10);

function addDays(str, n) {
  const d = parseDay(str);
  d.setUTCDate(d.getUTCDate() + n);
  return dayString(d);
}

module.exports = { todayIST, parseDay, dayString, addDays };
