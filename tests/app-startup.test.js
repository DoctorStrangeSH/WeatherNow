const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const appSource = fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8');
const weather = (name, lat = 52.52, lon = 13.4) => ({ name, coord: { lat, lon } });

function createAppHarness(available = true) {
  const requests = [];
  const geo = [];
  const renderedCities = [];
  const notices = [];
  const cityLabel = { textContent: '' };
  const button = {
    hidden: true, disabled: false,
    setAttribute() {}, removeAttribute() {}
  };
  const context = vm.createContext({
    navigator: available ? { geolocation: {
      getCurrentPosition(success, error, options) { geo.push({ success, error, options }); }
    } } : {},
    document: {
      addEventListener() {},
      querySelector() { return null; },
      getElementById(id) {
        if (id === 'main-city') return cityLabel;
        if (id === 'retry-geo-btn') return button;
        return null;
      },
    },
    CONFIG: { DEFAULT_CITY: 'Berlin' },
    currentWeatherRequestId: 0, forecastRequestId: 0, currentWeatherCityName: '',
    currentLat: null, currentLon: null,
    fetchWeather(city) { return new Promise(resolve => requests.push({ city, resolve })); },
    getCityByCoords: async () => weather('Frankfurt', 50.11, 8.68),
    renderCurrentWeather(data) { renderedCities.push(data.name); context.currentWeatherCityName = data.name; },
    updateRainMap() {},
    closeSearchResults() {},
    showToast(message) { notices.push(message); }
  });
  vm.runInContext(appSource, context);
  return { context, requests, geo, renderedCities, notices, button };
}

const flushPromises = () => new Promise(resolve => setImmediate(resolve));

test('startup loads the default city without asking for location', async () => {
  const app = createAppHarness();
  const init = app.context.initApp();
  assert.equal(app.requests[0].city, 'Berlin');
  assert.equal(app.geo.length, 0);
  assert.equal(app.button.hidden, false);
  app.requests[0].resolve(weather('Berlin'));
  await init;
  assert.deepEqual(app.renderedCities, ['Berlin']);
});

test('explicit location has priority over the initial default-city request', async () => {
  const app = createAppHarness();
  const init = app.context.initApp();
  app.context.retryGeolocation();
  app.context.retryGeolocation();
  assert.equal(app.geo.length, 1, 'button cannot start duplicate location requests');
  assert.equal(app.geo[0].options.enableHighAccuracy, false);
  await app.geo[0].success({ coords: { latitude: 50.11, longitude: 8.68 } });
  assert.equal(app.button.disabled, false);
  app.requests[0].resolve(weather('Berlin'));
  await init;
  assert.deepEqual(app.renderedCities, ['Frankfurt']);
});

test('denial keeps the current city and does not ask on a subsequent refresh', async () => {
  const app = createAppHarness();
  const init = app.context.initApp();
  app.requests[0].resolve(weather('Berlin'));
  await init;
  app.context.retryGeolocation();
  app.geo[0].error();
  assert.equal(app.button.disabled, false);
  assert.equal(app.notices.length, 1);
  assert.deepEqual(app.renderedCities, ['Berlin']);
  assert.equal(app.requests.length, 1, 'avoid a redundant weather fetch on denial');
});

test('a later search selection supersedes pending geolocation', async () => {
  const app = createAppHarness();
  const init = app.context.initApp();
  app.requests[0].resolve(weather('Berlin'));
  await init;
  app.context.retryGeolocation();
  const selection = app.context.loadCityWeather('Hamburg');
  app.requests[1].resolve(weather('Hamburg'));
  await selection;
  await app.geo[0].success({ coords: { latitude: 50.11, longitude: 8.68 } });
  await flushPromises();
  assert.deepEqual(app.renderedCities, ['Berlin', 'Hamburg']);
});

test('browsers without geolocation can still load and search weather', async () => {
  const app = createAppHarness(false);
  const init = app.context.initApp();
  assert.equal(app.button.hidden, true);
  app.requests[0].resolve(weather('Berlin'));
  await init;
  assert.deepEqual(app.renderedCities, ['Berlin']);
});

test('the feels-like graph does not load its dependency before the canvas approaches', async () => {
  const source = fs.readFileSync(path.join(__dirname, '../js/feels-like.js'), 'utf8');
  let scheduled;
  let loads = 0;
  const canvas = {
    getContext() { throw new Error('an outdated canvas must not render'); }
  };
  const ctx = vm.createContext({
    document: { getElementById() { return canvas; } },
    scheduleChartRender(element, callback) {
      assert.equal(element, canvas);
      scheduled = callback;
    },
    async ensureChartLibrary() { loads += 1; }
  });
  vm.runInContext(source, ctx);
  ctx.renderFeelsLikeChart([{ time: '12:00', temp: 8, feels: 6 }]);
  assert.equal(loads, 0);
  assert.equal(typeof scheduled, 'function');
  await scheduled(() => false);
  assert.equal(loads, 1, 'dependency requested only after the chart is scheduled');
});
