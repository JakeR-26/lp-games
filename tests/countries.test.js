import test from 'node:test';
import assert from 'node:assert/strict';
import { COUNTRIES, countryById, exactCountry, findCountries, plain } from '../shared/countries.js';

const names = text => findCountries(text).map(c => c.name);

test('197 countries, each with its own code and names', () => {
  assert.equal(COUNTRIES.length, 197);
  assert.equal(new Set(COUNTRIES.map(c => c.id)).size, 197);
  const keys = COUNTRIES.flatMap(c => c.keys);
  assert.equal(new Set(keys).size, keys.length, 'two countries share a name');
  for (const c of COUNTRIES) {
    assert.match(c.id, /^[A-Z]{2}$/);
    assert.ok(c.fame >= 1 && c.fame <= 5 && c.continent, c.name);
    assert.equal(exactCountry(c.name), c);
    assert.equal(countryById(c.id), c);
  }
});

test('part of a name finds the countries that fit', () => {
  assert.deepEqual(names('Sl'), ['Slovakia', 'Slovenia']);
  assert.deepEqual(names('korea'), ['North Korea', 'South Korea']);
  assert.deepEqual(names('guinea'), ['Guinea', 'Guinea-Bissau', 'Equatorial Guinea', 'Papua New Guinea']);
  assert.deepEqual(names('gam'), ['The Gambia']);
  assert.deepEqual(names('zz'), []);
  assert.deepEqual(names('  '), []);
});

test('accents, punctuation and other names do not matter', () => {
  assert.equal(plain("Côte d'Ivoire"), 'cote divoire');
  for (const [text, id] of [['sao tome and principe', 'ST'], ['uk', 'GB'], ['USA', 'US'], ['holland', 'NL'], ['Türkiye', 'TR'],
    ['guinea bissau', 'GW'], ['gambia', 'GM'], ['burma', 'MM'], ["cote d’ivoire", 'CI'], ['st lucia', 'LC']]) {
    assert.equal(exactCountry(text)?.id, id, text);
  }
  assert.equal(exactCountry('slov'), null);
});
