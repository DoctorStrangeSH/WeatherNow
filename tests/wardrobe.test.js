const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const context = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/wardrobe.js'), 'utf8'), context);
const { getWardrobeRecommendation: outfit, getWardrobeOutlook: outlook } = context;
const all = advice => advice.sections.flatMap(section => section.items).join(' | ');

test('neutral preset uses feels-like even when actual is warmer', () => {
  const advice = outfit(20, 13, 800, 2);
  assert.equal(advice.category, 'Свежо');
  assert.equal(advice.temp, 20);
  assert.equal(advice.feelsLike, 13);
  assert.match(all(advice), /Лонгслив или тонкий свитер/);
  assert.match(all(advice), /Лёгкая куртка или ветровка/);
});

test('women and men get distinct outfits with the same weather protection', () => {
  const women = outfit(24, 21, 500, 3, { style: 'women' });
  const men = outfit(24, 21, 500, 3, { style: 'men' });
  assert.match(all(women), /лёгкое платье/);
  assert.match(all(men), /лёгкие чиносы/);
  for (const advice of [women, men]) {
    assert.match(all(advice), /непромокаемая куртка/);
    assert.match(all(advice), /Непромокаемая обувь/);
    assert.match(all(advice), /Зонт/);
  }
  assert.equal(all(outfit(20, 13, 800, 2, { style: 'constructor' })), all(outfit(20, 13, 800, 2)));
});

test('rain and gusts choose a hood instead of an umbrella', () => {
  const advice = outfit(8, 5, 500, 4, { gust: 16 });
  assert.match(all(advice), /Водонепроницаемая куртка с утеплением/);
  assert.match(all(advice), /не продувается/);
  assert.doesNotMatch(all(advice), /Зонт/);
  assert.doesNotMatch(all(outfit(8, 5, 201, 4)), /Зонт/);
});

test('snow, mixed precipitation and strong wind retain real winter layers', () => {
  for (const code of [601, 511, 616]) {
    const advice = outfit(-8, -10, code, 9);
    assert.equal(advice.category, 'Очень холодно');
    assert.match(all(advice), /Термобельё и тёплый слой/);
    assert.match(all(advice), /непромокаемые ботинки с нескользкой подошвой/);
    assert.match(all(advice), /тёплые перчатки/);
    assert.doesNotMatch(all(advice), /Зонт/);
  }
});

test('missing observations do not become zero; genuine zero remains valid', () => {
  const advice = outfit(12, null, '', undefined);
  assert.equal(advice.category, 'Свежо');
  assert.equal(advice.feelsLike, null);
  assert.equal(advice.wind, null);
  assert.equal(advice.condition, null);
  assert.equal(outfit(' ', '', 800, 0), null);
  assert.equal(outfit(12, 0, 800, 0).feelsLike, 0);
  assert.equal(outfit(12, 0, 800, 0).wind, 0);
  assert.doesNotMatch(all(outfit(12, null, 500, null)), /Зонт/);
});

test('outlook only warns about credible precipitation and five-degree cooling in next six hours', () => {
  const now = 1765000000;
  const current = outfit(17, 15, 800, 2);
  const event = (hours, pop, code, feels) => ({ dt: now + hours * 3600, pop,
    weather: [{ id: code }], main: { feels_like: feels } });
  assert.equal(outlook([event(-2, .9, 500, 2), event(7, .9, 500, 2),
    event(1, .1, 500, 14), event(2, null, 800, null), event(3, .9, 800, 11)], current, now), '');
  const forecast = outlook([event(3, .7, 500, 9)], current, now);
  assert.match(forecast, /дождь, 70%/);
  assert.match(forecast, /стать ощутимо холоднее/);
});
