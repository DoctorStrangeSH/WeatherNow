const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const searchSource = fs.readFileSync(path.join(__dirname, '../js/search.js'), 'utf8');

function loadSearch() {
  const context = vm.createContext({ getCountryFlag() { return ""; } });
  vm.runInContext(searchSource, context);
  return context;
}

test('partial Russian search finds Saint Petersburg before requiring the full name', () => {
  const search = loadSearch();
  for (const query of ['сан', 'санкт', 'петер', 'петербург', 'спб', 'питер', 'САНКТ-ПЕТЕРБУРГ']) {
    const results = search.searchLocalDictionary(query);
    assert.ok(
      results.some(city => city.name === 'Saint Petersburg' && city.localName === 'Санкт-Петербург'),
      `Expected Санкт-Петербург for query: ${query}`
    );
  }
});

test('city search normalization ignores case, ё, spaces and hyphens', () => {
  const search = loadSearch();
  assert.equal(search.normalizeCitySearchText('Санкт-Петербург'), 'санктпетербург');
  assert.equal(search.normalizeCitySearchText('САНКТ ПЕТЕРБУРГ'), 'санктпетербург');
  assert.equal(search.normalizeCitySearchText('Ёлки'), 'елки');
});

test('local Russian dictionary provides common cities for partial queries', () => {
  const search = loadSearch();
  const cases = [
    ['моск', 'Moscow'],
    ['каз', 'Kazan'],
    ['новосиб', 'Novosibirsk'],
    ['екат', 'Yekaterinburg'],
    ['краснод', 'Krasnodar'],
    ['сочи', 'Sochi'],
    ['ростов', 'Rostov-on-Don'],
    ['влад', 'Vladivostok'],
    ['мурм', 'Murmansk']
  ];
  for (const [query, expectedName] of cases) {
    assert.ok(search.searchLocalDictionary(query).some(city => city.name === expectedName), query);
  }
});

test('bilingual international prefixes give stable country-qualified results', () => {
  const search = loadSearch();
  for (const [prefix, expected] of [
    ['Абу', 'Abu Dhabi,AE'], ['Abu Dh', 'Abu Dhabi,AE'], ['Абу даби', 'Abu Dhabi,AE'],
    ['Пеки', 'Beijing,CN'], ['Дуба', 'Dubai,AE'], ['Стам', 'Istanbul,TR'],
    ['Мюнх', 'Munich,DE'], ['Сеул', 'Seoul,KR'], ['Рияд', 'Riyadh,SA']
  ]) {
    assert.equal(search.searchLocalDictionary(prefix)[0]?.weatherQuery, expected, prefix);
  }
  assert.equal(search.searchLocalDictionary('Абу')[0].localName, 'Абу-Даби');
  assert.equal(search.searchLocalDictionary('Абу')[1].weatherQuery, 'Abuja,NG');
  assert.equal(search.searchLocalDictionary('А').some(city => city.weatherQuery), false);
});

test('search does not substitute a different city because it contains a short local alias', () => {
  const search = loadSearch();
  assert.equal(search.searchLocalDictionary('Нижний Тагил').some(city => city.name === 'Nizhny Novgorod'), false);
  assert.equal(search.searchLocalDictionary('Казанлык').some(city => city.name === 'Kazan'), false);
  assert.equal(search.searchLocalDictionary('Нью-Йорк')[0].name, 'New York');
  assert.equal(search.searchLocalDictionary('штат Нью-Йорк')[0].name, 'Albany');
});

test('same-name geocoding results retain state and exact coordinates', () => {
  const search = loadSearch();
  const illinois = { name:'Springfield', country:'US', state:'Illinois', lat:39.80, lon:-89.65 };
  const massachusetts = { name:'Springfield', country:'US', state:'Massachusetts', lat:42.10, lon:-72.59 };
  const results = search.mergeCitySearchResults([], [illinois, massachusetts, illinois], 'springfield');
  assert.equal(results.length, 2);
  assert.equal(results[0].weatherQuery, 'Springfield,IL,US');
  assert.equal(results[1].weatherQuery, 'Springfield,MA,US');
  assert.equal(results[1].region, 'Massachusetts');
  assert.equal(search.selectCitySuggestion(results[1]).lat, 42.10);
});

test('forecast guard distinguishes places sharing the same name and country', () => {
  const uiSource = fs.readFileSync(path.join(__dirname, '../js/ui.js'), 'utf8');
  const context = vm.createContext({ document: { addEventListener() {} }, window: { addEventListener() {} } });
  vm.runInContext(uiSource, context);
  const city = { country: 'US', lat: 42.10, lon: -72.59 };
  assert.equal(context.forecastMatchesLocation({country:'US', coord:{lat:42.09,lon:-72.57}},city), true);
  assert.equal(context.forecastMatchesLocation({country:'US', coord:{lat:39.80,lon:-89.65}},city), false);
  assert.equal(context.forecastMatchesLocation({country:'US'},city), false);
});
