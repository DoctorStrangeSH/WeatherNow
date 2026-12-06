let currentLat = null;
let currentLon = null;
let currentForecastData = null;
let currentForecastCity = '';
let currentForecastQuery = '';
let currentForecastLocation = null;
let currentWeatherCityName = '';
let currentWeatherQuery = '';
let currentWeatherRequestId = 0;
let forecastRequestId = 0;

function showScreen(screenName) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const screen = document.getElementById(`screen-${screenName}`);
  if (screen) {
    screen.classList.add('active');
  }
  document.querySelectorAll('.weather-navigation [data-nav-screen]').forEach(tab => {
    if (tab.dataset.navScreen === screenName) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  });
  document.dispatchEvent(new CustomEvent('screenChanged', { detail: screenName }));

  localStorage.setItem('weathernow-screen', screenName);

  if (screenName !== localStorage.getItem('weathernow-screen-restore')) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  localStorage.removeItem('weathernow-screen-restore');
}

function createWeatherInsight(label, value, icon, note = '') {
  const column = document.createElement('div');
  column.className = 'col-6 col-md-4';

  const card = document.createElement('article');
  card.className = 'weather-insight-card h-100';

  const symbol = document.createElement('span');
  symbol.className = 'weather-insight-icon';
  const iconElement = document.createElement('i');
  iconElement.className = `bi ${icon}`;
  iconElement.setAttribute('aria-hidden', 'true');
  symbol.append(iconElement);

  const title = document.createElement('p');
  title.className = 'weather-insight-label';
  title.textContent = label;

  const reading = document.createElement('strong');
  reading.className = 'weather-insight-value';
  reading.textContent = value;

  card.append(symbol, title, reading);

  if (note) {
    const detail = document.createElement('small');
    detail.className = 'weather-insight-note';
    detail.textContent = note;
    card.append(detail);
  }

  column.append(card);
  return column;
}

function renderWeatherInsights(data) {
  const grid = document.getElementById('weather-insights-grid');
  if (!grid) return;

  const pressure = Number.isFinite(Number(data.main?.pressure))
    ? `${Math.round(Number(data.main.pressure))} гПа`
    : 'Нет данных';
  const windDirection = formatWindDirection(data.wind?.deg);
  const windGust = Number.isFinite(Number(data.wind?.gust))
    ? `${Number(data.wind.gust).toLocaleString('ru-RU', { maximumFractionDigits: 1 })} м/с`
    : 'Нет данных';
  const daylight = formatDaylightDuration(data.sys?.sunrise, data.sys?.sunset);
  const timezone = Number(data.timezone) || 0;

  const sunrise = formatCityTime(data.sys?.sunrise, timezone);
  const sunset = formatCityTime(data.sys?.sunset, timezone);
  const sunNote = sunrise !== '—' && sunset !== '—'
    ? `Световой день: ${daylight}`
    : 'Время города';

  const items = [
    createWeatherInsight('Давление', pressure, 'bi-speedometer2', 'Атмосферное давление'),
    createWeatherInsight('Видимость', formatVisibility(data.visibility), 'bi-eye', 'Дальность обзора'),
    createWeatherInsight('Направление ветра', windDirection, 'bi-compass', 'Откуда дует ветер'),
    createWeatherInsight('Порывы ветра', windGust, 'bi-wind', 'Максимальные порывы'),
    createWeatherInsight('Восход', sunrise, 'bi-sunrise', 'Местное время'),
    createWeatherInsight('Закат', sunset, 'bi-sunset', sunNote)
  ];

  grid.replaceChildren(...items);
  grid.setAttribute('aria-busy', 'false');
}

function renderCurrentWeather(data, options = {}) {
  currentForecastData = null;
  if (options.cached !== true && typeof saveLastWeatherSnapshot === 'function') {
    saveLastWeatherSnapshot(data);
  }
  currentWeatherCityName = data.name || '';
  currentWeatherQuery = options.weatherSelection || options.weatherQuery || currentWeatherCityName;
  const weatherHero = document.querySelector('.weather-hero');
  if (weatherHero) weatherHero.dataset.loadState = 'ready';
  if (typeof dismissNetworkStatus === 'function') dismissNetworkStatus();
  document.getElementById('main-city').textContent = `${data.name}, ${data.sys.country}`;
  document.getElementById('main-temp').textContent = `${Math.round(data.main.temp)}°C`;
  const weatherDescription = capitalize(data.weather[0].description);
  const mainDescription = document.getElementById('main-desc');
  if (mainDescription) {
    if (options.cached === true) {
      const savedLabel = new Date(options.savedAt).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });
      mainDescription.textContent = options.stale === true
        ? `${weatherDescription} · устаревшие данные, сохранены ${savedLabel}`
        : `${weatherDescription} · сохранено ${savedLabel}`;
      mainDescription.classList.toggle('cache-warning', options.stale === true);
    } else {
      mainDescription.textContent = weatherDescription;
      mainDescription.classList.remove('cache-warning');
    }
  }
  document.getElementById('detail-humidity').textContent = `${data.main.humidity}%`;
  document.getElementById('detail-wind').textContent = `${data.wind.speed} м/с`;
  const feels = data.main.feels_like;
  document.getElementById('detail-feels').textContent =
    feels !== null && feels !== undefined && String(feels).trim() !== '' && Number.isFinite(Number(feels))
      ? `${Math.round(Number(feels))}°C` : '—';
  renderWeatherInsights(data);

  if (typeof updateWeatherTheme === 'function') {
    updateWeatherTheme(data.weather[0].id, data.timezone, data.wind?.speed, data.visibility, data.wind?.deg);
  }

  if (options.cached === true) {
    if (!restoreCachedForecast(data.name)) {
      const forecastContainer = document.getElementById('forecast-container');
      if (forecastContainer) {
        forecastContainer.dataset.state = 'offline';
        forecastContainer.textContent = 'Прогноз пока недоступен без подключения к интернету.';
      }
    }
  } else {
    loadForecast(data.name, options.weatherQuery || data.name, options.weatherSelection);
  }

  if (typeof renderFeelsLikeSection === 'function' && currentForecastData) {
    renderFeelsLikeSection(currentForecastData);
  }

  if (typeof renderWardrobe === 'function') {
    renderWardrobe(data, options);
  }

  const favBtn = document.getElementById('favorite-btn');
  if (favBtn) {
    favBtn.onclick = () => toggleFavorite(data.name, data.sys.country);
    updateFavoriteButton(data.name);
  }

  if (options.cached !== true && typeof checkWeatherForAlerts === 'function') {
    checkWeatherForAlerts(data);
  }

  const rainMapScreen = document.getElementById('screen-rainmap');
  if (rainMapScreen && rainMapScreen.classList.contains('active')) {
    if (typeof updateRainMap === 'function') {
      updateRainMap(data.coord.lat, data.coord.lon);
    }
  }
}

async function loadForecast(city, weatherQuery = city, location = null) {
  const requestId = ++forecastRequestId;
  currentForecastCity = city;
  currentForecastQuery = weatherQuery;
  currentForecastLocation = location;

  const container = document.getElementById('forecast-container');
  if (container) {
    container.dataset.state = 'loading';
    container.textContent = 'Загружаем прогноз…';
  }

  try {
    const forecastData = await fetchForecast(weatherQuery);
    if (requestId !== forecastRequestId) return;

    if (location && !forecastMatchesLocation(forecastData.city, location)) {
      throw new Error('Погодный сервис вернул прогноз другого города');
    }
    currentForecastData = forecastData;
    if (typeof updateWardrobeForecast === 'function') updateWardrobeForecast(city, forecastData);
    if (!location && typeof saveLastForecastSnapshot === 'function') {
      saveLastForecastSnapshot(city, forecastData);
    }
    const forecastContainer = document.getElementById('forecast-container');
    if (forecastContainer) forecastContainer.dataset.state = 'ready';
    const dailyForecast = groupForecastByDay(forecastData);
    renderForecast(dailyForecast);
    
    if (typeof renderFeelsLikeSection === 'function') {
      renderFeelsLikeSection(forecastData);
    }

  } catch (error) {
    if (requestId !== forecastRequestId) return;

    // Keep a usable forecast for this city when the network request fails.
    if (!location && restoreCachedForecast(city)) return;

    const forecastContainer = document.getElementById('forecast-container');
    if (forecastContainer) {
      forecastContainer.dataset.state = 'error';
      const message = document.createElement('p');
      message.className = 'col-12 text-center text-muted py-3 mb-2';
      message.textContent = error instanceof Error && error.message
        ? error.message
        : 'Не удалось загрузить прогноз';

      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'btn btn-glass btn-sm rounded-pill mx-auto';
      retry.textContent = 'Повторить загрузку';
      retry.addEventListener('click', retryForecast);
      forecastContainer.replaceChildren(message, retry);
    }
  }
}

function forecastMatchesLocation(city, selected) {
  if (!city?.coord || (selected.country && city.country !== selected.country)) return false;
  const { lat, lon } = city.coord;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return false;
  const northSouthKm = (lat - selected.lat) * 111.2;
  const deltaLon = ((lon - selected.lon + 540) % 360) - 180;
  const eastWestKm = deltaLon * 111.2 * Math.cos(selected.lat * Math.PI / 180);
  return Math.hypot(northSouthKm, eastWestKm) <= 35;
}

function retryForecast() {
  if (currentForecastCity) loadForecast(currentForecastCity, currentForecastQuery || currentForecastCity, currentForecastLocation);
}

function renderForecast(days) {
  const container = document.getElementById('forecast-container');
  if (!container) return;

  const dayNames = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
  const monthNames = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

  container.innerHTML = days.map((day, index) => {
    const date = parseForecastDate(day.date);
    const dayName = index === 0 ? 'Сегодня' : index === 1 ? 'Завтра' : dayNames[date.getDay()];
    const dateStr = `${date.getDate()} ${monthNames[date.getMonth()]}`;

    return `
      <div class="col-6 col-md-4 col-lg">
        <div class="glass-card rounded-4 p-2 p-md-3 text-center h-100 forecast-card">
          <p class="fw-bold small mb-1">${dayName}</p>
          <p class="text-muted small mb-2">${dateStr}</p>
          <div class="fs-2 mb-2">${getWeatherIconMarkup(day.icon)}</div>
          <div class="temp-range">
            <div class="temp-high" title="Максимальная">
              <i class="bi bi-arrow-up text-danger" style="font-size: 0.6rem;"></i>
              <span class="fw-bold">${day.maxTemp}°</span>
            </div>
            <div class="temp-low" title="Минимальная">
              <i class="bi bi-arrow-down text-primary" style="font-size: 0.6rem;"></i>
              <span class="text-muted">${day.minTemp}°</span>
            </div>
          </div>
          <small class="text-muted d-none d-md-block">${capitalize(day.description)}</small>
          <div class="d-flex justify-content-center gap-2 mt-2 small text-muted">
            <span title="Ветер"><i class="bi bi-wind me-1"></i>${day.wind}</span>
            <span title="Влажность"><i class="bi bi-droplet me-1"></i>${day.humidity}%</span>
          </div>
        </div>
      </div>
    `;
  }).join('');

  if (typeof renderTempChart === 'function') {
    renderTempChart(days);
  }
  renderHourlyForecast();
}

function renderHourlyForecast() {
  const container = document.getElementById('hourly-container');
  if (!container || !currentForecastData) return;

  const hourlyData = getNext24Hours(currentForecastData);

  if (hourlyData.length === 0) {
    container.innerHTML = `
      <div class="forecast-empty-state">
        <i class="bi bi-clock-history" aria-hidden="true"></i>
        <p class="fw-semibold mb-1">Почасовой прогноз пока недоступен</p>
        <small>Обновите данные немного позже</small>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div class="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
      <h5 class="fw-bold mb-0"><i class="bi bi-clock-history me-2"></i>Ближайшие 24 часа</h5>
      <span class="forecast-section-meta">Шаг прогноза · 3 часа</span>
    </div>
    <div class="hourly-chart-wrap mb-3">
      <canvas id="hourlyChart" role="img" aria-label="График температуры и вероятности осадков на ближайшие 24 часа"></canvas>
    </div>
    <div class="hourly-scroll d-flex gap-2 overflow-auto pb-2" aria-label="Почасовой прогноз на ближайшие 24 часа">
      ${hourlyData.map(hour => `
        <article class="hourly-forecast-item flex-shrink-0">
          <small class="hourly-forecast-day">${hour.dateLabel}</small>
          <span class="hourly-forecast-time">${hour.time}</span>
          <span class="hourly-forecast-icon" aria-hidden="true">${getWeatherIconMarkup(hour.icon)}</span>
          <p class="fw-bold mb-0">${hour.temp}°</p>
          <small class="hourly-forecast-rain ${hour.pop > 0 ? 'is-visible' : ''}">${hour.pop > 0 ? `<i class="bi bi-droplet-fill" aria-hidden="true"></i> ${hour.pop}%` : 'Без осадков'}</small>
        </article>
      `).join('')}
    </div>
  `;

  const highlights = getForecastHighlights(hourlyData);
  if (highlights.length) {
    const panel = document.createElement('section');
    panel.className = 'forecast-highlights';
    panel.setAttribute('aria-label', 'Важные изменения погоды');

    const heading = document.createElement('p');
    heading.className = 'forecast-highlights-title';
    heading.textContent = 'На что обратить внимание';
    panel.append(heading);

    highlights.forEach(highlight => {
      const item = document.createElement('p');
      item.className = 'forecast-highlight-item';
      const icon = document.createElement('i');
      icon.className = `bi ${highlight.icon}`;
      icon.setAttribute('aria-hidden', 'true');
      const text = document.createElement('span');
      text.textContent = highlight.text;
      item.append(icon, text);
      panel.append(item);
    });

    const chart = container.querySelector('.hourly-chart-wrap');
    if (chart) chart.after(panel);
  }

  if (typeof renderHourlyChart === 'function') {
    renderHourlyChart(hourlyData);
  }
}

function showToast(message, type = 'info') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'weather-toasts';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  const kind = ['success', 'danger', 'warning'].includes(type) ? type : 'info';
  toast.className = `weather-toast weather-toast--${kind}`;
  const content = document.createElement('span');
  content.setAttribute('role', kind === 'danger' ? 'alert' : 'status');
  content.textContent = String(message ?? '');
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'weather-toast__close';
  close.setAttribute('aria-label', 'Закрыть сообщение');
  close.textContent = '×';
  toast.append(content, close);
  container.appendChild(toast);

  let timer;
  const dismiss = () => {
    clearTimeout(timer);
    toast.remove();
  };
  const schedule = () => {
    clearTimeout(timer);
    if (!toast.matches(':hover, :focus-within')) timer = setTimeout(dismiss, kind === 'danger' ? 10000 : 6000);
  };
  close.addEventListener('click', dismiss);
  toast.addEventListener('pointerenter', () => clearTimeout(timer));
  toast.addEventListener('pointerleave', schedule);
  toast.addEventListener('focusin', () => clearTimeout(timer));
  toast.addEventListener('focusout', () => queueMicrotask(schedule));
  schedule();
}

window.addEventListener('beforeunload', () => {
  const activeScreen = document.querySelector('.screen.active');
  if (activeScreen) {
    localStorage.setItem('weathernow-screen', activeScreen.id.replace('screen-', ''));
  }
  localStorage.setItem('weathernow-scroll', window.scrollY);
});

function restoreState() {
  const savedScreen = localStorage.getItem('weathernow-screen');
  const savedScroll = localStorage.getItem('weathernow-scroll');

  if (savedScreen && savedScreen !== 'home') {
    localStorage.setItem('weathernow-screen-restore', 'true');
    showScreen(savedScreen);
  }

  if (savedScroll) {
    setTimeout(() => {
      window.scrollTo({ top: parseInt(savedScroll), behavior: 'instant' });
    }, 150);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  setTimeout(restoreState, 50);
});


function restoreCachedForecast(city) {
  if (typeof getLastForecastSnapshot !== 'function') return false;
  const snapshot = getLastForecastSnapshot(city);
  if (!snapshot) return false;

  currentForecastCity = city;
  currentForecastData = snapshot.data;
  const container = document.getElementById('forecast-container');
  if (container) {
    container.dataset.state = 'cached';
    renderForecast(groupForecastByDay(snapshot.data));
    const notice = document.createElement('p');
    notice.className = snapshot.stale ? 'forecast-cache-note is-stale' : 'forecast-cache-note';
    const savedLabel = new Date(snapshot.savedAt).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });
    notice.textContent = snapshot.stale
      ? `Устаревший прогноз · сохранён ${savedLabel}`
      : `Прогноз сохранён ${savedLabel}`;
    container.prepend(notice);
  }

  if (typeof renderFeelsLikeSection === 'function') {
    renderFeelsLikeSection(snapshot.data);
  }
  return true;
}
