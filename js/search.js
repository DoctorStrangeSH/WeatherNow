let searchTimeout;
const searchRequestIds = Object.create(null);

const RU_CITY_ALIASES = [
  { aliases: ['санкт-петербург', 'санкт петербург', 'санкт', 'сан', 'петер', 'петербург', 'спб', 'питер'], name: 'Saint Petersburg', localName: 'Санкт-Петербург', country: 'RU' },
  { aliases: ['москва', 'моск'], name: 'Moscow', localName: 'Москва', country: 'RU' },
  { aliases: ['казань', 'каз'], name: 'Kazan', localName: 'Казань', country: 'RU' },
  { aliases: ['новосибирск', 'новосиб'], name: 'Novosibirsk', localName: 'Новосибирск', country: 'RU' },
  { aliases: ['екатеринбург', 'екат'], name: 'Yekaterinburg', localName: 'Екатеринбург', country: 'RU' },
  { aliases: ['нижний новгород', 'нижний', 'нижн'], name: 'Nizhny Novgorod', localName: 'Нижний Новгород', country: 'RU' },
  { aliases: ['краснодар', 'краснод'], name: 'Krasnodar', localName: 'Краснодар', country: 'RU' },
  { aliases: ['сочи'], name: 'Sochi', localName: 'Сочи', country: 'RU' },
  { aliases: ['самара', 'сам'], name: 'Samara', localName: 'Самара', country: 'RU' },
  { aliases: ['омск'], name: 'Omsk', localName: 'Омск', country: 'RU' },
  { aliases: ['челябинск', 'челяб'], name: 'Chelyabinsk', localName: 'Челябинск', country: 'RU' },
  { aliases: ['ростов-на-дону', 'ростов'], name: 'Rostov-on-Don', localName: 'Ростов-на-Дону', country: 'RU' },
  { aliases: ['уфа'], name: 'Ufa', localName: 'Уфа', country: 'RU' },
  { aliases: ['пермь', 'перм'], name: 'Perm', localName: 'Пермь', country: 'RU' },
  { aliases: ['волгоград', 'волг'], name: 'Volgograd', localName: 'Волгоград', country: 'RU' },
  { aliases: ['воронеж', 'ворон'], name: 'Voronezh', localName: 'Воронеж', country: 'RU' },
  { aliases: ['саратов', 'сар'], name: 'Saratov', localName: 'Саратов', country: 'RU' },
  { aliases: ['тюмень', 'тюмен'], name: 'Tyumen', localName: 'Тюмень', country: 'RU' },
  { aliases: ['тольятти', 'толь'], name: 'Tolyatti', localName: 'Тольятти', country: 'RU' },
  { aliases: ['ижевск', 'ижев'], name: 'Izhevsk', localName: 'Ижевск', country: 'RU' },
  { aliases: ['барнаул', 'барн'], name: 'Barnaul', localName: 'Барнаул', country: 'RU' },
  { aliases: ['иркутск', 'иркут'], name: 'Irkutsk', localName: 'Иркутск', country: 'RU' },
  { aliases: ['хабаровск', 'хабар'], name: 'Khabarovsk', localName: 'Хабаровск', country: 'RU' },
  { aliases: ['владивосток', 'влад'], name: 'Vladivostok', localName: 'Владивосток', country: 'RU' },
  { aliases: ['калининград', 'калин'], name: 'Kaliningrad', localName: 'Калининград', country: 'RU' },
  { aliases: ['мурманск', 'мурм'], name: 'Murmansk', localName: 'Мурманск', country: 'RU' },
  { aliases: ['архангельск', 'арханг'], name: 'Arkhangelsk', localName: 'Архангельск', country: 'RU' },
  { aliases: ['ярославль', 'ярос'], name: 'Yaroslavl', localName: 'Ярославль', country: 'RU' },
  { aliases: ['тула'], name: 'Tula', localName: 'Тула', country: 'RU' },
  { aliases: ['рязань', 'ряз'], name: 'Ryazan', localName: 'Рязань', country: 'RU' },
  { aliases: ['пенза'], name: 'Penza', localName: 'Пенза', country: 'RU' },
  { aliases: ['липецк', 'лип'], name: 'Lipetsk', localName: 'Липецк', country: 'RU' },
  { aliases: ['курск'], name: 'Kursk', localName: 'Курск', country: 'RU' },
  { aliases: ['белгород', 'белг'], name: 'Belgorod', localName: 'Белгород', country: 'RU' },
  { aliases: ['ставрополь', 'ставр'], name: 'Stavropol', localName: 'Ставрополь', country: 'RU' },
  { aliases: ['махачкала', 'махач'], name: 'Makhachkala', localName: 'Махачкала', country: 'RU' },
  { aliases: ['томск'], name: 'Tomsk', localName: 'Томск', country: 'RU' },
  { aliases: ['кемерово', 'кемер'], name: 'Kemerovo', localName: 'Кемерово', country: 'RU' }
];

// The provider geocodes place names, not prefixes. Keep a small bilingual
// alias index for fast suggestions, without additional API requests.
const WORLD_CITY_ALIASES = [
  ['Abu Dhabi', 'Абу-Даби', 'AE', 'abudhabi', 'abu dabi'],
  ['Abuja', 'Абуджа', 'NG', 'абуджа'],
  ['Dubai', 'Дубай', 'AE', 'дубаи'],
  ['Sharjah', 'Шарджа', 'AE'],
  ['Ajman', 'Аджман', 'AE'],
  ['Doha', 'Доха', 'QA'],
  ['Riyadh', 'Эр-Рияд', 'SA', 'рияд'],
  ['Jeddah', 'Джидда', 'SA'],
  ['Muscat', 'Маскат', 'OM'],
  ['Manama', 'Манама', 'BH'],
  ['Istanbul', 'Стамбул', 'TR', 'истанбул'],
  ['Ankara', 'Анкара', 'TR'],
  ['Antalya', 'Анталья', 'TR', 'анталия'],
  ['Beijing', 'Пекин', 'CN', 'пекин', 'бейджинг', 'pekin', 'peking'],
  ['Shanghai', 'Шанхай', 'CN'],
  ['Hong Kong', 'Гонконг', 'HK'],
  ['Tokyo', 'Токио', 'JP'],
  ['Osaka', 'Осака', 'JP'],
  ['Seoul', 'Сеул', 'KR'],
  ['Singapore', 'Сингапур', 'SG'],
  ['Bangkok', 'Бангкок', 'TH'],
  ['New Delhi', 'Нью-Дели', 'IN', 'дели'],
  ['Tbilisi', 'Тбилиси', 'GE'],
  ['Yerevan', 'Ереван', 'AM'],
  ['Baku', 'Баку', 'AZ'],
  ['Almaty', 'Алматы', 'KZ', 'алма-ата'],
  ['Astana', 'Астана', 'KZ', 'нур-султан'],
  ['Tashkent', 'Ташкент', 'UZ'],
  ['Minsk', 'Минск', 'BY'],
  ['Berlin', 'Берлин', 'DE'],
  ['Munich', 'Мюнхен', 'DE', 'münchen'],
  ['Paris', 'Париж', 'FR'],
  ['London', 'Лондон', 'GB'],
  ['Rome', 'Рим', 'IT', 'roma'],
  ['Madrid', 'Мадрид', 'ES'],
  ['Lisbon', 'Лиссабон', 'PT'],
  ['Athens', 'Афины', 'GR'],
  ['Warsaw', 'Варшава', 'PL', 'warszawa'],
  ['Prague', 'Прага', 'CZ', 'praha'],
  ['Cairo', 'Каир', 'EG'],
  ['Cape Town', 'Кейптаун', 'ZA'],
  ['Toronto', 'Торонто', 'CA'],
  ['Sydney', 'Сидней', 'AU'],
  ['Buenos Aires', 'Буэнос-Айрес', 'AR']
].map(([name, localName, country, ...aliases]) => ({
  name, localName, country, weatherQuery: `${name},${country}`,
  flag: [...country].map(letter => String.fromCodePoint(0x1f1e6 + letter.charCodeAt(0) - 65)).join(''),
  searchTerms: [name, localName, ...aliases].map(normalizeCitySearchText)
}));

function normalizeCitySearchText(value) {
  return String(value || '')
    .toLocaleLowerCase('ru-RU')
    .replace(/ё/g, 'е')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\s\u2010-\u2015-]+/g, '')
    .replace(/[^\p{L}\p{N}]/gu, '');
}
const US_STATES = {
  'колорадо': 'Denver',
  'калифорния': 'Sacramento',
  'пенсильвания': 'Harrisburg',
  'техас': 'Austin',
  'флорида': 'Tallahassee',
  'нью-йорк': 'Albany',
  'иллинойс': 'Springfield',
  'огайо': 'Columbus',
  'джорджия': 'Atlanta',
  'северная каролина': 'Raleigh',
  'мичиган': 'Lansing',
  'вашингтон': 'Olympia',
  'аризона': 'Phoenix',
  'массачусетс': 'Boston',
  'вирджиния': 'Richmond',
  'орегон': 'Salem',
  'невада': 'Carson City',
  'гавайи': 'Honolulu',
  'аляска': 'Juneau',
  'монтана': 'Helena'
};

const US_CITIES = {
  'нью-йорк': 'New York',
  'лос-анджелес': 'Los Angeles',
  'чикаго': 'Chicago',
  'хьюстон': 'Houston',
  'финикс': 'Phoenix',
  'филадельфия': 'Philadelphia',
  'сан-антонио': 'San Antonio',
  'сан-диего': 'San Diego',
  'даллас': 'Dallas',
  'сан-хосе': 'San Jose',
  'сан-франциско': 'San Francisco',
  'майами': 'Miami',
  'сиэтл': 'Seattle',
  'бостон': 'Boston',
  'детройт': 'Detroit',
  'атланта': 'Atlanta',
  'вашингтон': 'Washington',
  'портленд': 'Portland',
  'лас-вегас': 'Las Vegas',
  'солт-лейк-сити': 'Salt Lake City',
  'денвер': 'Denver',
  'сакраменто': 'Sacramento',
  'харрисберг': 'Harrisburg',
  'остин': 'Austin',
  'таллахасси': 'Tallahassee',
  'олбани': 'Albany',
  'спрингфилд': 'Springfield',
  'колумбус': 'Columbus',
  'роли': 'Raleigh',
  'лансинг': 'Lansing',
  'олимпия': 'Olympia',
  'ричмонд': 'Richmond',
  'сейлем': 'Salem',
  'карсон-сити': 'Carson City',
  'гонолулу': 'Honolulu',
  'джуно': 'Juneau',
  'хелена': 'Helena'
};

function syncSearchClear(input) {
  const button = input?.parentElement?.querySelector('.city-search-clear');
  if (button) button.hidden = !input.value;
}

function setupSearch() {
  const inputs = [
    { input: document.getElementById('header-search'), resultsId: 'search-results' },
    { input: document.getElementById('mobile-search'), resultsId: 'search-results-mobile' }
  ];

  inputs.forEach(({ input, resultsId }) => {
    if (!input) return;

    input.setAttribute('autocomplete', 'off');
    input.setAttribute('autocorrect', 'off');
    input.setAttribute('autocapitalize', 'off');
    input.setAttribute('spellcheck', 'false');
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-haspopup', 'listbox');
    input.setAttribute('aria-expanded', 'false');
    input.setAttribute('aria-autocomplete', 'list');

    const clearButton = input.parentElement?.querySelector('.city-search-clear');
    clearButton?.addEventListener('click', () => {
      input.value = '';
      closeSearchResults();
      // Keep focus in the search field rather than on the button becoming hidden.
      input.focus();
      syncSearchClear(input);
    });
    syncSearchClear(input);

    input.addEventListener('input', () => {
      syncSearchClear(input);
      clearTimeout(searchTimeout);
      const query = input.value.trim();

      if (query.length < 2) {
        searchRequestIds[resultsId] = (searchRequestIds[resultsId] || 0) + 1;
        closeSearchResults();
        return;
      }

      searchTimeout = setTimeout(() => searchCitiesAndShow(query, resultsId), 300);
    });

    input.addEventListener('keydown', event => {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        document.getElementById(resultsId)?.querySelector('[role="option"]')?.focus();
        return;
      }

      if (event.key === 'Escape') {
        closeSearchResults();
        return;
      }

      if (event.key !== 'Enter' || !input.value.trim()) return;
      event.preventDefault();
      const query = input.value.trim();
      const first = document.getElementById(resultsId)?.querySelector('[role="option"]');
      const results = document.getElementById(resultsId);
      if (first && results.style.display !== 'none' && results.dataset.query === normalizeCitySearchText(query)) {
        const choices = results.querySelectorAll('[role="option"]');
        if (choices.length === 1) first.click();
        else first.focus();
        return;
      }
      const localMatch = searchLocalDictionary(query)[0];
      loadCityWeather(localMatch?.weatherQuery || localMatch?.name || query);
      input.value = '';
      syncSearchClear(input);
      closeSearchResults();
    });

    input.addEventListener('focus', () => {
      const query = input.value.trim();
      if (query.length >= 2) searchCitiesAndShow(query, resultsId);
    });
  });

  document.addEventListener('click', event => {
    if (!event.target.closest('.search-results, .city-search-field')) {
      closeSearchResults();
    }
  });
}

const US_REGION_CODES = {
  Alabama:'AL', Alaska:'AK', Arizona:'AZ', Arkansas:'AR', California:'CA', Colorado:'CO',
  Connecticut:'CT', Delaware:'DE', Florida:'FL', Georgia:'GA', Hawaii:'HI', Idaho:'ID',
  Illinois:'IL', Indiana:'IN', Iowa:'IA', Kansas:'KS', Kentucky:'KY', Louisiana:'LA',
  Maine:'ME', Maryland:'MD', Massachusetts:'MA', Michigan:'MI', Minnesota:'MN',
  Mississippi:'MS', Missouri:'MO', Montana:'MT', Nebraska:'NE', Nevada:'NV',
  'New Hampshire':'NH', 'New Jersey':'NJ', 'New Mexico':'NM', 'New York':'NY',
  'North Carolina':'NC', 'North Dakota':'ND', Ohio:'OH', Oklahoma:'OK', Oregon:'OR',
  Pennsylvania:'PA', 'Rhode Island':'RI', 'South Carolina':'SC', 'South Dakota':'SD',
  Tennessee:'TN', Texas:'TX', Utah:'UT', Vermont:'VT', Virginia:'VA', Washington:'WA',
  'West Virginia':'WV', Wisconsin:'WI', Wyoming:'WY', 'District of Columbia':'DC'
};

function mergeCitySearchResults(localCities, apiCities, normalizedQuery) {
  const regionsSeen = new Set();
  const remote = [];
  for (const city of apiCities) {
    const name = city.name;
    const localName = city.local_names?.ru || name;
    const country = city.country || '';
    const region = typeof city.state === 'string' ? city.state : '';
    if (!name || ![localName, name].some(value => normalizeCitySearchText(value).startsWith(normalizedQuery))) continue;
    const hasCoords = Number.isFinite(city.lat) && Number.isFinite(city.lon);
    const identity = hasCoords
      ? [country, city.lat.toFixed(5), city.lon.toFixed(5)].join(':')
      : [country, region, normalizeCitySearchText(name)].join(':');
    if (regionsSeen.has(identity)) continue;
    regionsSeen.add(identity);
    const usState = country === 'US' ? (Object.hasOwn(US_REGION_CODES, region) ? US_REGION_CODES[region] : '') : '';
    const weatherQuery = [name, usState, country].filter(Boolean).join(',');
    remote.push({ name, localName, country, region, weatherQuery,
      ...(hasCoords ? { lat: city.lat, lon: city.lon } : {}), flag: getCountryFlag(country) });
  }

  const local = localCities.filter(city => !remote.some(item => item.country === city.country &&
    [item.name, item.localName].some(name => normalizeCitySearchText(name) === normalizeCitySearchText(city.name))));
  const exact = city => [city.name, city.localName].some(name => normalizeCitySearchText(name) === normalizedQuery);
  return normalizedQuery.length <= 3 ? [...local, ...remote] :
    [...local, ...remote].sort((a,b) => Number(exact(b)) - Number(exact(a)));
}

function selectCitySuggestion(city) {
  return Number.isFinite(city.lat) && Number.isFinite(city.lon) ? city : (city.weatherQuery || city.name);
}

async function searchCitiesAndShow(query, resultsId = 'search-results') {
  const resultsEl = document.getElementById(resultsId);
  if (!resultsEl) return;

  const normalizedQuery = normalizeCitySearchText(query);
  const requestId = (searchRequestIds[resultsId] || 0) + 1;
  searchRequestIds[resultsId] = requestId;

  const results = searchLocalDictionary(normalizedQuery);
  if (results.length) renderSearchResults(resultsEl, results.slice(0, 8), query, resultsId);

  const apiCities = await searchCities(query);
  if (searchRequestIds[resultsId] !== requestId) return;

  renderSearchResults(resultsEl, mergeCitySearchResults(results, apiCities, normalizedQuery).slice(0, 8), query, resultsId);
}

function renderSearchResults(container, cities, query, resultsId) {
  container.replaceChildren();
  container.dataset.query = normalizeCitySearchText(query);

  if (cities.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'p-3 text-center text-muted';
    empty.textContent = 'Город не найден';
    container.appendChild(empty);
    container.style.display = 'block';
    setSearchExpanded(container.id, true);
    return;
  }

  cities.forEach(city => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'search-item d-flex align-items-center gap-3 p-3 rounded-3 w-100 text-start border-0';
    button.setAttribute('role', 'option');
    button.setAttribute('aria-selected', 'false');
    button.addEventListener('click', () => handleSearchClick(selectCitySuggestion(city), resultsId));
    button.addEventListener('keydown', event => {
      const options = [...container.querySelectorAll('[role="option"]')];
      const index = options.indexOf(button);

      if (event.key === 'ArrowDown') {
        event.preventDefault();
        options[Math.min(index + 1, options.length - 1)]?.focus();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        if (index === 0) {
          document.getElementById(resultsId === 'search-results' ? 'header-search' : 'mobile-search')?.focus();
        } else {
          options[index - 1]?.focus();
        }
      } else if (event.key === 'Escape') {
        closeSearchResults();
        document.getElementById(resultsId === 'search-results' ? 'header-search' : 'mobile-search')?.focus();
      }
    });

    const flag = document.createElement('span');
    flag.className = 'fs-5';
    flag.textContent = city.flag || '🏙️';

    const details = document.createElement('span');
    details.className = 'flex-grow-1';

    const name = document.createElement('span');
    name.className = 'd-block fw-bold';
    appendHighlightedText(name, city.localName, query);

    const country = document.createElement('small');
    country.className = 'd-block text-muted';
    country.textContent = [city.region, city.country].filter(Boolean).join(' · ');

    details.append(name, country);
    button.append(flag, details);
    container.appendChild(button);
  });

  container.style.display = 'block';
  setSearchExpanded(container.id, true);
}

function setSearchExpanded(resultsId, expanded) {
  const inputId = resultsId === 'search-results' ? 'header-search' : 'mobile-search';
  document.getElementById(inputId)?.setAttribute('aria-expanded', String(expanded));
}

function appendHighlightedText(container, value, query) {
  const text = String(value || '');
  const index = text.toLocaleLowerCase().indexOf(String(query || '').toLocaleLowerCase());

  if (!query || index < 0) {
    container.textContent = text;
    return;
  }

  container.append(
    document.createTextNode(text.slice(0, index))
  );

  const mark = document.createElement('span');
  mark.className = 'text-accent';
  mark.textContent = text.slice(index, index + query.length);

  container.append(
    mark,
    document.createTextNode(text.slice(index + query.length))
  );
}

function searchLocalDictionary(query) {
  const results = [];
  const normalizedQuery = normalizeCitySearchText(query);
  if (!normalizedQuery) return results;

  RU_CITY_ALIASES.forEach(city => {
    const matches = [city.localName, city.name, ...city.aliases]
      .some(alias => normalizeCitySearchText(alias).startsWith(normalizedQuery));
    if (!matches) return;
    results.push({ ...city, flag: '🇷🇺' });
  });

  if (normalizedQuery.length >= 2) {
    const worldMatches = WORLD_CITY_ALIASES
      .filter(city => city.searchTerms.some(term => term.startsWith(normalizedQuery)))
      .sort((left, right) => Number(right.searchTerms.includes(normalizedQuery)) -
        Number(left.searchTerms.includes(normalizedQuery)));
    results.push(...worldMatches);
  }

  Object.entries(US_STATES).forEach(([state, capital]) => {
    const stateQuery = normalizeCitySearchText(state);
    const explicitlyState = normalizedQuery === 'штат' + stateQuery || normalizedQuery === stateQuery + 'штат';
    if (!explicitlyState && (Object.hasOwn(US_CITIES, state) || !stateQuery.startsWith(normalizedQuery))) return;

    const stateName = state.charAt(0).toLocaleUpperCase() + state.slice(1);
    results.push({
      name: capital,
      localName: `${stateName} (столица)`,
      country: 'US',
      flag: '🇺🇸'
    });
  });

  Object.entries(US_CITIES).forEach(([localName, englishName]) => {
    if (![localName, englishName].some(text => normalizeCitySearchText(text).startsWith(normalizedQuery))) return;

    results.push({
      name: englishName,
      localName: localName.charAt(0).toLocaleUpperCase() + localName.slice(1),
      country: 'US',
      flag: '🇺🇸'
    });
  });

  return results;
}

function handleSearchClick(cityName, resultsId) {
  loadCityWeather(cityName);

  const inputId = resultsId === 'search-results' ? 'header-search' : 'mobile-search';
  const input = document.getElementById(inputId);

  if (input) {
    input.value = '';
    syncSearchClear(input);
  }
  closeSearchResults();
}

function closeSearchResults() {
  clearTimeout(searchTimeout);
  ['search-results', 'search-results-mobile'].forEach(id => {
    searchRequestIds[id] = (searchRequestIds[id] || 0) + 1;
    const element = document.getElementById(id);
    if (element) {
      element.style.display = 'none';
      setSearchExpanded(id, false);
    }
  });
}
