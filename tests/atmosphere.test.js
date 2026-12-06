const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const source = fs.readFileSync(path.join(__dirname, '../js/atmosphere.js'), 'utf8');
const sandbox = vm.createContext({});
vm.runInContext(source, sandbox);
const profile = sandbox.editorialAtmosphereProfile;

test('editorial rain and snow have separate size-aware budgets', () => {
  assert.equal(profile('rain', 5, 270, 320).type, 'rain');
  assert.equal(profile('snow', 5, 270, 320).type, 'snow');
  assert.ok(profile('snow', 5, 270, 320).count < profile('snow', 5, 270, 1200).count);
  assert.ok(profile('rain', 5, 270, 320).count < profile('thunder', 5, 270, 320).count);
});
test('wind advects particles without invalid speeds, fog remains its own layer', () => {
  assert.ok(profile('snow', 12, 270, 320).wind > 0);
  assert.ok(profile('snow', 12, 90, 320).wind < 0);
  assert.equal(profile('clear', 5, 20, 320).count, 0);
  assert.equal(profile('cloudy', 12, 20, 320).type, 'wind');
  assert.equal(profile('fog', 12, 20, 320).count, 0);
  assert.equal(profile('snow', 50, 20, 320).intensity, 20);
  assert.equal(profile('snow', 'bad', 20, 320).intensity, 0);
});
