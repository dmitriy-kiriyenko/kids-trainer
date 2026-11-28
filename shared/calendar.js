// A game of naming months or days of the week in English, shared by the month and the weekday games.
// Questions are in English with a «?» that flips the question to Russian while it is hovered (or tapped on a phone),
// except the questions that ask the Russian name, which are in Russian.
// Needs shared/quiz.js loaded first, and shared/calendar.css for the looks.
// Classic script on purpose: ES modules don't load from file://.

/**
 * The question in English that turns into Russian while the «?» next to it is hovered, focused or tapped.
 */
function askNode(en, ru) {
  const node = el('div', 'ask');
  const faces = el('div', 'faces');
  faces.append(el('p', 'face en', en), el('p', 'face ru', ru));
  const peek = el('button', 'peek', '?');
  peek.type = 'button';
  peek.title = 'По-русски';
  peek.setAttribute('aria-label', `По-русски: ${ru}`);
  // Phones have no hover: a tap flips it, the next tap flips it back.
  peek.onclick = () => node.classList.toggle('peeking');
  node.append(faces, peek);
  return node;
}

/**
 * id: as in quiz(). units: [{ en, ru, abbr }] in calendar order; answers are indexes into it.
 * kinds: the kind of each of the QUESTIONS questions, dealt in a random order.
 * ask: { kind: index => { en, ru } | { ru } } makes a question to the unit at index; only ru means it is asked in Russian.
 * facts: [{ en, ru, answer, note? }] for the 'fact' kind. egg: optional, () => a fact that sometimes, eggChance
 *   of the games, takes the place of one.
 * traps(index): indexes of the units easiest to mix up with it, offered first among the wrong options.
 * options: how many answers to offer, all the units when it is their number.
 * why(unit): what a wrong answer actually is, e.g. «November — ноябрь, 11-й месяц.»
 */
function calendarQuiz(def) {
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const label = item => item.en ? 'Ответь по-английски <span class="ask-tip">· наведи на «?» — будет по-русски</span>' : 'Как по-английски?';

  // Answers repeat only once every unit has come up, and never twice in a row.
  function deal() {
    const egg = def.egg && Math.random() < (def.eggChance ?? .35);
    const all = def.units.map((_, i) => i);
    let items;
    do {
      const facts = shuffle(def.facts.slice());
      // used: answers of the current round. asked: kind:answer pairs, so no question comes up twice word for word.
      const used = new Set(), asked = new Set();
      const take = answer => { used.add(answer); return answer; };
      const fresh = kind => {
        const unasked = all.filter(i => !asked.has(`${kind}:${i}`));
        if (all.every(i => used.has(i))) used.clear();
        const left = unasked.filter(i => !used.has(i));
        const answer = take(pick(left.length ? left : unasked.length ? unasked : all));
        asked.add(`${kind}:${answer}`);
        return answer;
      };
      let eggUsed = !egg;
      // Facts first, their answers are fixed; then the other kinds get the months or days left.
      items = def.kinds.map(kind => {
        if (kind !== 'fact') return { kind };
        if (!eggUsed) {
          eggUsed = true;
          const fact = def.egg();
          return { kind, ...fact, answer: take(fact.answer) };
        }
        const fact = facts.find(f => !used.has(f.answer)) ?? facts[0];
        facts.splice(facts.indexOf(fact), 1);
        return { kind, ...fact, answer: take(fact.answer) };
      }).map(item => {
        if (item.kind === 'fact') return item;
        const answer = fresh(item.kind);
        return { kind: item.kind, answer, ...def.ask[item.kind](answer) };
      });
      items = shuffle(items);
    } while (items.some((item, i) => i && item.answer === items[i - 1].answer));
    return items;
  }

  function options(item) {
    const all = def.units.map((_, i) => i);
    const count = def.options ?? all.length;
    const wrong = [...new Set([...shuffle(def.traps(item.answer)), ...shuffle(all)])].filter(i => i !== item.answer);
    const chosen = shuffle([item.answer, ...wrong.slice(0, count - 1)]);
    return chosen.map((i, n) => ({ unit: def.units[i], ok: i === item.answer, label: [el('span', 'n', n + 1), def.units[i].en] }));
  }

  const answerOf = item => def.units[item.answer];
  const asked = item => item.en ?? item.ru;

  quiz({
    id: def.id,
    label,
    keys: `Клавиши: <b>1</b>–<b>${def.options ?? def.units.length}</b>`,
    deal,
    question: item => [item.en ? askNode(item.en, item.ru) : el('p', 'ask-ru', item.ru)],
    options,
    // Once answered, the question stays in Russian too, under the English one.
    reveal(item) {
      if (item.en) $('question').append(el('p', 'ask-under', item.ru));
    },
    hint: (item, picked) => [
      el('span', 'check', `${answerOf(item).en} — ${answerOf(item).ru}`),
      ...item.note ? [el('span', 'why', item.note)] : [],
      ...picked.ok ? [] : [el('span', 'why', def.why(picked.unit))],
    ],
    mistake(item, picked) {
      const sub = el('span', 'sub');
      sub.append(el('s', null, picked.unit.en), ` — ${def.why(picked.unit)}`);
      return [`${asked(item)} — `, el('b', null, answerOf(item).en), sub];
    },
  });
}
