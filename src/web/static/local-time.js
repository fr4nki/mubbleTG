// The server writes dates in UTC; this shows them in the browser's time zone.
const pad = (number) => String(number).padStart(2, '0');

const localize = (root) => {
  for (const time of root.querySelectorAll('time[datetime]')) {
    const date = new Date(time.dateTime);
    if (Number.isNaN(date.getTime())) continue;
    time.textContent = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }
};

localize(document);
// Rows from "Show more" arrive later.
document.addEventListener('htmx:load', (event) => localize(event.detail.elt));
