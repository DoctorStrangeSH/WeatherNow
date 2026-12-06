const WARDROBE_PRESETS = {
  universal: 'Общий',
  women: 'Женский',
  men: 'Мужской'
};
const WARDROBE_STYLE_KEY = 'weathernow-wardrobe-style';

const WARDROBE_LAYERS = [
  { min: 27, category: 'Жарко',
    universal: 'Футболка или лёгкая рубашка, шорты или лёгкие брюки',
    women: 'Льняное платье свободного кроя или топ и лёгкие брюки',
    men: 'Льняная рубашка или футболка и лёгкие шорты',
    upper: '', shoes: 'Лёгкие кеды или сандалии', extra: 'Панама или кепка' },
  { min: 18, category: 'Тепло',
    universal: 'Футболка или рубашка и лёгкие брюки',
    women: 'Рубашка и прямые брюки или лёгкое платье',
    men: 'Футболка или поло и лёгкие чиносы',
    upper: '', shoes: 'Лёгкие кеды или удобные кроссовки' },
  { min: 10, category: 'Свежо',
    universal: 'Лонгслив или тонкий свитер',
    women: 'Водолазка и прямые джинсы или тонкий джемпер и плотные брюки',
    men: 'Лонгслив или тонкий джемпер и джинсы',
    upper: 'Лёгкая куртка или ветровка', shoes: 'Кроссовки или закрытые ботинки' },
  { min: 3, category: 'Прохладно',
    universal: 'Свитер или худи и плотные брюки',
    women: 'Тёплый джемпер и плотные брюки',
    men: 'Худи или шерстяной свитер и плотные джинсы',
    upper: 'Утеплённая куртка или пальто', shoes: 'Плотные ботинки с нескользкой подошвой' },
  { min: -5, category: 'Холодно',
    universal: 'Тёплый свитер и утеплённые брюки',
    women: 'Шерстяной джемпер и утеплённые прямые брюки',
    men: 'Флисовый джемпер и утеплённые брюки',
    upper: 'Тёплая зимняя куртка или пуховик', shoes: 'Утеплённые ботинки с нескользкой подошвой',
    extra: 'Шапка и перчатки' },
  { min: -Infinity, category: 'Очень холодно',
    universal: 'Термобельё и тёплый слой',
    women: 'Термобельё, шерстяной джемпер и утеплённые брюки',
    men: 'Термобельё, флис и утеплённые брюки',
    upper: 'Длинный пуховик или тёплая зимняя парка',
    shoes: 'Зимние ботинки с нескользкой подошвой', extra: 'Шапка, тёплые перчатки и бафф' }
];

let wardrobeCurrent = null;
let wardrobeForecast = null;
let wardrobeAdvice = null;

function wardrobeNumber(value) {
  if (typeof value !== 'number' && (typeof value !== 'string' || value.trim() === '')) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function wardrobeCondition(code) {
  if (!Number.isInteger(wardrobeNumber(code))) return null;
  code = Number(code);
  if (code >= 200 && code < 300) return 'thunder';
  if (code === 511 || (code >= 611 && code <= 616)) return 'mixed';
  if ((code >= 300 && code < 400) || (code >= 500 && code < 600)) return 'rain';
  if (code >= 600 && code < 700) return 'snow';
  if (code === 701 || code === 741) return 'fog';
  if (code >= 700 && code <= 804) return 'other';
  return null;
}

function wardrobeIsWet(condition) {
  return ['thunder', 'mixed', 'rain', 'snow'].includes(condition);
}

function getWardrobeRecommendation(temp, feelsLike, weatherCode, windSpeed, options = {}) {
  const measured = wardrobeNumber(temp);
  const perceived = wardrobeNumber(feelsLike);
  const drivingTemperature = perceived ?? measured;
  if (drivingTemperature === null) return null;
  const style = Object.hasOwn(WARDROBE_PRESETS, options.style) ? options.style : 'universal';
  const condition = wardrobeCondition(weatherCode);
  const wind = wardrobeNumber(windSpeed);
  const gust = wardrobeNumber(options.gust);
  const windy = (wind !== null && wind >= 8) || (gust !== null && gust >= 13);
  const wet = wardrobeIsWet(condition);
  const icy = condition === 'mixed' || condition === 'snow';
  const layer = WARDROBE_LAYERS.find(item => drivingTemperature >= item.min);
  const baseLayers = [layer[style]];
  const extras = layer.extra ? [layer.extra] : [];
  let outerwear = layer.upper;
  let shoes = layer.shoes;
  if (style === 'universal' && (layer.min === 10 || layer.min === -Infinity)) {
    baseLayers.push(layer.min === 10 ? 'Джинсы или плотные брюки' : 'Утеплённые зимние брюки');
  }

  if (wet) {
    outerwear = drivingTemperature < 10
      ? 'Водонепроницаемая куртка с утеплением или мембранная куртка поверх флиса'
      : 'Лёгкая непромокаемая куртка с капюшоном';
    shoes = icy || drivingTemperature < 3
      ? 'Утеплённые непромокаемые ботинки с нескользкой подошвой'
      : 'Непромокаемая обувь';
    if (condition === 'rain' && !windy && wind !== null) extras.push('Зонт');
  } else if (windy && !outerwear) {
    outerwear = 'Лёгкая ветровка';
  }

  if (windy) {
    outerwear = outerwear ? `${outerwear} · выбирайте верх, который не продувается` : 'Ветрозащитный верхний слой';
    if (drivingTemperature < 18 && layer.min !== -Infinity) extras.push('Шарф или бафф');
  }
  if (icy && drivingTemperature >= 3) extras.push('Перчатки');
  if (condition === 'fog') extras.push('Светоотражающий элемент');

  return {
    category: layer.category, temp: measured, feelsLike: perceived, condition, wind, gust,
    sections: [
      { title: 'Основной комплект', items: baseLayers },
      { title: 'Верхний слой', items: [outerwear || 'Дополнительная куртка не нужна'] },
      { title: 'Обувь', items: [shoes] },
      ...(extras.length ? [{ title: 'С собой', items: extras }] : [])
    ]
  };
}

function getWardrobeOutlook(entries, current, now = Date.now() / 1000) {
  const near = (Array.isArray(entries) ? entries : []).filter(entry => {
    const timestamp = wardrobeNumber(entry?.dt);
    return timestamp !== null && timestamp > now && timestamp <= now + 6 * 3600;
  });
  const upcomingWet = near.find(entry => {
    const probability = wardrobeNumber(entry.pop);
    return probability !== null && probability >= .55 && probability <= 1 &&
      wardrobeIsWet(wardrobeCondition(entry.weather?.[0]?.id));
  });
  const outlook = [];
  if (upcomingWet) {
    const condition = wardrobeCondition(upcomingWet.weather[0].id);
    const type = { rain: 'дождь', snow: 'снег', thunder: 'гроза', mixed: 'смешанные осадки' }[condition];
    outlook.push(`В ближайшие 6 ч возможны осадки (${type}, ${Math.round(Number(upcomingWet.pop) * 100)}%). Возьмите непромокаемый верх.`);
  }
  const nowTemperature = current.feelsLike ?? current.temp;
  if (near.some(entry => {
    const feels = wardrobeNumber(entry.main?.feels_like);
    return feels !== null && feels <= nowTemperature - 5;
  })) outlook.push('В ближайшие 6 ч может стать ощутимо холоднее. Возьмите запасной слой.');
  return outlook.join(' ');
}

function readWardrobeStyle() {
  try {
    const value = localStorage.getItem(WARDROBE_STYLE_KEY);
    if (Object.hasOwn(WARDROBE_PRESETS, value)) return value;
  } catch { /* The controls still work without storage. */ }
  return 'universal';
}

function renderWardrobe(data, options = {}) {
  const card = document.getElementById('wardrobe-container');
  if (!card) return;
  if (!card.dataset.initialized) {
    card.dataset.initialized = 'true';
    card.querySelectorAll('input[name="wardrobe-style"]').forEach(input => {
      input.checked = input.value === readWardrobeStyle();
      input.addEventListener('change', () => {
        if (!input.checked) return;
        try { localStorage.setItem(WARDROBE_STYLE_KEY, input.value); } catch { /* optional storage */ }
        refreshWardrobe(card);
      });
    });
  }
  wardrobeCurrent = { data, cached: options.cached === true };
  wardrobeForecast = null;
  refreshWardrobe(card);
}

function updateWardrobeForecast(city, forecastData) {
  const data = wardrobeCurrent?.data;
  if (!data || wardrobeCurrent.cached || city !== data.name) return;
  const id = wardrobeNumber(data.id);
  const forecastId = wardrobeNumber(forecastData?.city?.id);
  if (id !== null && forecastId !== null && id !== forecastId) return;
  if (data.sys?.country && forecastData?.city?.country && data.sys.country !== forecastData.city.country) return;
  wardrobeForecast = forecastData?.list;
  const card = document.getElementById('wardrobe-container');
  if (card) renderWardrobeOutlook(card);
}

function renderWardrobeOutlook(card) {
  const box = card.querySelector('#wardrobe-outlook');
  const forecast = wardrobeAdvice ? getWardrobeOutlook(wardrobeForecast, wardrobeAdvice) : '';
  if (box.textContent !== forecast) box.textContent = forecast;
  box.hidden = !forecast;
}

function refreshWardrobe(card) {
  const current = wardrobeCurrent?.data;
  const style = card.querySelector('input[name="wardrobe-style"]:checked')?.value;
  const advice = getWardrobeRecommendation(
    current?.main?.temp, current?.main?.feels_like, current?.weather?.[0]?.id, current?.wind?.speed,
    { style, gust: current?.wind?.gust }
  );
  const summary = card.querySelector('#wardrobe-summary');
  const actual = card.querySelector('#wardrobe-actual');
  const grid = card.querySelector('#wardrobe-grid');
  const context = card.querySelector('#wardrobe-context');
  const controls = card.querySelector('fieldset');
  card.hidden = false;
  controls.disabled = !advice;
  wardrobeAdvice = advice;
  renderWardrobeOutlook(card);
  actual.textContent = '';
  if (!advice) {
    grid.replaceChildren();
    summary.textContent = 'Нет данных о температуре';
    context.textContent = 'Пока не можем подобрать комплект.';
    return;
  }

  const degrees = value => `${Math.round(value)} °C`;
  summary.textContent = advice.feelsLike === null
    ? `${degrees(advice.temp)} · ${advice.category}`
    : `Ощущается как ${degrees(advice.feelsLike)} · ${advice.category}`;
  if (advice.feelsLike !== null && advice.temp !== null) actual.textContent = `На термометре ${degrees(advice.temp)}`;
  const notes = [];
  if (current.name) notes.push(current.name);
  if (wardrobeCurrent.cached) notes.push('по сохранённым данным');
  if (advice.feelsLike === null) notes.push('ощущаемая температура недоступна');
  if (advice.wind !== null) notes.push(`ветер ${advice.wind.toLocaleString('ru-RU')} м/с`);
  if (advice.gust !== null && advice.gust >= 13) notes.push(`порывы до ${advice.gust.toLocaleString('ru-RU')} м/с`);
  if (advice.gust === null && advice.wind === null) notes.push('ветер: нет данных');
  const conditions = { rain: 'дождь', snow: 'снег', mixed: 'смешанные осадки', thunder: 'гроза', fog: 'туман' };
  if (conditions[advice.condition]) notes.push(conditions[advice.condition]);
  else if (advice.condition === null) notes.push('осадки: нет данных');
  context.textContent = notes.join(' · ');

  const items = advice.sections.map(section => {
    const group = document.createElement('div');
    group.className = 'outfit-layer';
    const term = document.createElement('dt');
    term.textContent = section.title;
    const value = document.createElement('dd');
    value.textContent = section.items.join(', ');
    group.append(term, value);
    return group;
  });
  grid.replaceChildren(...items);
}
