const moscow = new Intl.DateTimeFormat('en', {
  timeZone: 'Europe/Moscow', year: 'numeric', month: 'numeric',
});

export function monthsSince(start, date) {
  const [year, month] = start.split('-').map(Number);
  const now = Object.fromEntries(moscow.formatToParts(date).map(part => [part.type, Number(part.value)]));
  return Math.max(0, (now.year - year) * 12 + now.month - month + 1);
}

function unit(count, one, few, many) {
  if (!count) return '';
  const last = count % 10;
  const teens = count % 100 >= 11 && count % 100 <= 14;
  const word = teens ? many : last === 1 ? one : last >= 2 && last <= 4 ? few : many;
  return count + ' ' + word;
}

export function formatTenure(months) {
  return [
    unit(Math.floor(months / 12), 'год', 'года', 'лет'),
    unit(months % 12, 'месяц', 'месяца', 'месяцев'),
  ].filter(Boolean).join(' ');
}
