// Times of an analog clock and the pictures of them, shared by the clock games.
// A time is { h: 1–12, m: 0–55 by five, half: 'am' | 'pm' }: what a twelve-hour dial and an a.m./p.m. clock show.
// Needs shared/quiz.js loaded first, and shared/clock.css for the looks.
// Classic script on purpose: ES modules don't load from file://.
const wrap12 = h => (h + 11) % 12 + 1;
const hours24 = t => t.h % 12 + (t.half === 'pm' ? 12 : 0);
const sameTime = (a, b) => a.h === b.h && a.m === b.m && a.half === b.half;
const digits = t => `${t.h}:${String(t.m).padStart(2, '0')}`;
const digits24 = t => `${hours24(t)}:${String(t.m).padStart(2, '0')}`;
const withHalf = t => `${digits(t)} ${t.half === 'am' ? 'a.m.' : 'p.m.'}`;
const randomTime = half => ({ h: 1 + Math.floor(Math.random() * 12), m: 5 * Math.floor(Math.random() * 12), half });

// ---------- Time of day ----------
// Sky colours at the hours of a day, [hour, top, bottom], blended in between.
const SKY = [
  [0, '#070a24', '#151a45'], [5, '#141640', '#2e2766'], [6, '#36397f', '#ff8f6b'], [7, '#4f9cf0', '#ffc99a'],
  [9, '#3aa0ff', '#9fdcff'], [16, '#3592f0', '#b5e4ff'], [18, '#4f78cf', '#ffc27a'], [19.5, '#4a3d8f', '#ff6f5e'],
  [20.5, '#22205e', '#6c3f86'], [21.5, '#0d1033', '#231f58'], [24, '#070a24', '#151a45'],
];
const SUNRISE = 6, SUNSET = 20;

// What one is busy with by then, from the hour on.
const DOINGS = [
  [0, '😴', 'ночь, все спят'], [6.5, '🥣', 'утро, завтрак'], [8, '🏫', 'утро, уроки'], [12, '🍲', 'день, обед'],
  [14, '⚽', 'день, гуляем'], [18, '🍽️', 'вечер, ужин'], [20, '🛁', 'вечер, пора готовиться ко сну'], [22, '😴', 'ночь, все спят'],
];
const doing = t => DOINGS.findLast(([from]) => hours24(t) + t.m / 60 >= from);

const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
const css = c => `rgb(${c.join(',')})`;

// [top, bottom] as [r, g, b].
function sky(hour) {
  const i = SKY.findIndex(([h]) => h > hour) - 1;
  const [h0, top0, bottom0] = SKY[i], [h1, top1, bottom1] = SKY[i + 1];
  const k = (hour - h0) / (h1 - h0);
  return [mix(rgb(top0), rgb(top1), k), mix(rgb(bottom0), rgb(bottom1), k)];
}

// The same stars every time, so the sky does not flicker from one question to the next.
const STARS = Array.from({ length: 22 }, (_, i) => [(i * 37 + 11) % 97, (i * 53 + 7) % 62, (i * 29) % 5 / 10 + .5]);

function scene(t) {
  const hour = hours24(t) + t.m / 60;
  const [top, bottom] = sky(hour);
  const day = hour >= SUNRISE && hour < SUNSET;
  // Along an arc from the left edge to the right one: the sun over the day, the moon over the night.
  const k = day ? (hour - SUNRISE) / (SUNSET - SUNRISE) : ((hour - SUNSET + 24) % 24) / (24 - SUNSET + SUNRISE);
  const node = el('div', 'scene');
  node.style.background = `linear-gradient(${css(top)}, ${css(bottom)})`;

  const stars = el('div', 'stars');
  stars.style.opacity = day ? 0 : 1;
  stars.append(...STARS.map(([x, y, o]) => {
    const star = el('i');
    Object.assign(star.style, { left: `${x}%`, top: `${y}%`, opacity: o });
    return star;
  }));

  const body = el('div', `body ${day ? 'sun' : 'moon'}`);
  Object.assign(body.style, { left: `${8 + k * 84}%`, top: `${78 - Math.sin(k * Math.PI) * 58}%` });

  node.append(stars, body);
  node.insertAdjacentHTML('beforeend', `
    <svg class="ground" viewBox="0 0 400 26" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 14 Q 60 0 130 12 T 260 10 T 400 8 V 26 H 0 Z" fill="rgba(8, 6, 26, ${day ? .45 : .8})"/>
    </svg>`);
  const [, emoji, what] = doing(t);
  const busy = el('span', 'doing', emoji);
  busy.title = what;
  node.append(busy);
  return node;
}

// ---------- Dial ----------
// A face with no numbers: minute marks, longer ones at the hours and the longest at 12, 3, 6 and 9.
// Every dial gets its own gradient ids: several can be on the page at once, and one must not paint with another's.
let dialCount = 0;
function analogSvg(t) {
  const id = `dial-${++dialCount}`;
  const marks = Array.from({ length: 60 }, (_, i) => {
    const quarter = i % 15 === 0, hour = i % 5 === 0;
    const [r0, w] = quarter ? [72, 6] : hour ? [78, 4] : [86, 1.6];
    return `<line x1="0" y1="-${r0}" x2="0" y2="-90" stroke-width="${w}" transform="rotate(${i * 6})" stroke="${hour ? '#2a2250' : '#8b84b8'}" stroke-linecap="round"/>`;
  }).join('');
  const hourAngle = (t.h % 12 + t.m / 60) * 30, minuteAngle = t.m * 6;
  const svg = `
  <svg class="analog" viewBox="-100 -100 200 200" role="img" aria-label="Часы со стрелками">
    <defs>
      <radialGradient id="${id}-face" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e3defa"/></radialGradient>
      <linearGradient id="${id}-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22e3ff"/><stop offset=".5" stop-color="#9b5cff"/><stop offset="1" stop-color="#ff3ea5"/></linearGradient>
    </defs>
    <circle r="98" fill="url(#${id}-rim)"/>
    <circle r="92" fill="url(#${id}-face)"/>
    ${marks}
    <polygon points="0,-70 -7,-60 7,-60" fill="#ff3ea5"/>
    <g transform="rotate(${hourAngle})"><rect x="-5" y="-50" width="10" height="62" rx="5" fill="#14082e"/></g>
    <g transform="rotate(${minuteAngle})"><rect x="-3" y="-80" width="6" height="92" rx="3" fill="#6a2fd6"/></g>
    <circle r="8" fill="#ff3ea5" stroke="#14082e" stroke-width="2.5"/>
  </svg>`;
  const box = el('div');
  box.innerHTML = svg;
  return box.firstElementChild;
}
