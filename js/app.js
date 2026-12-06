document.addEventListener('DOMContentLoaded', () => {
  const activeScreen = document.querySelector('.screen.active');
  if (!activeScreen) {
    showScreen('home');
  }
  
  setupSearch();
  setupNetworkStatus();
  if (navigator.onLine === false && restoreCachedWeather()) return;
  initApp();
});

function initApp() {
  const geoButton = document.getElementById('retry-geo-btn');
  if (geoButton) geoButton.hidden = !navigator.geolocation;
  const requestId = ++currentWeatherRequestId;
  forecastRequestId += 1;
  return loadDefaultCity(requestId);
}

function retryGeolocation() {
  const geo = navigator.geolocation;
  if (!geo) {
    showToast('Геолокация недоступна. Выберите город через поиск.', 'info');
    return;
  }
  const geoButton = document.getElementById('retry-geo-btn');
  if (geoButton?.disabled) return;
  const requestId = ++currentWeatherRequestId;
  forecastRequestId += 1;
  if (geoButton) {
    geoButton.disabled = true;
    geoButton.setAttribute('aria-busy', 'true');
  }
  const finish = () => {
    if (!geoButton) return;
    geoButton.disabled = false;
    geoButton.removeAttribute('aria-busy');
  };
  const failed = () => {
    finish();
    if (requestId !== currentWeatherRequestId) return;
    showToast('Не удалось определить местоположение. Можно выбрать город через поиск.', 'info');
    // Keep an already rendered city. Restore the default only if this
    // request superseded the very first load, before any city appeared.
    if (!currentWeatherCityName) loadDefaultCity(requestId);
  };
  try {
    geo.getCurrentPosition(async ({ coords }) => {
      if (requestId !== currentWeatherRequestId) { finish(); return; }
      try {
        const data = await getCityByCoords(coords.latitude, coords.longitude);
        if (requestId !== currentWeatherRequestId) return;
        currentLat = data.coord.lat;
        currentLon = data.coord.lon;
        renderCurrentWeather(data);
        updateRainMap(currentLat, currentLon);
      } catch {
        failed();
      } finally {
        finish();
      }
    }, failed, { timeout: 8000, enableHighAccuracy: false, maximumAge: 300000 });
  } catch {
    failed();
  }
}

async function loadDefaultCity(requestId = ++currentWeatherRequestId, canApply = () => true) {
  try {
    const data = await fetchWeather(CONFIG.DEFAULT_CITY);
    if (requestId !== currentWeatherRequestId || !canApply()) return;

    currentLat = data.coord.lat;
    currentLon = data.coord.lon;
    renderCurrentWeather(data);
    updateRainMap(currentLat, currentLon);
  } catch {
    if (requestId !== currentWeatherRequestId || !canApply()) return;

    if (restoreCachedWeather(CONFIG.DEFAULT_CITY)) return;
    const cityLabel = document.getElementById('main-city');
    if (cityLabel) cityLabel.textContent = 'Не удалось загрузить';
    if (typeof renderWardrobe === 'function') renderWardrobe(null);
    const insights = document.getElementById('weather-insights-grid');
    if (insights?.getAttribute('aria-busy') === 'true') {
      insights.replaceChildren();
      insights.setAttribute('aria-busy', 'false');
    }
  }
}

async function loadCityWeather(city) {
  const requestId = ++currentWeatherRequestId;
  forecastRequestId += 1;
  const selection = city && typeof city === 'object' && Number.isFinite(city.lat) && Number.isFinite(city.lon) ? city : null;
  const query = selection?.weatherQuery || city;
  const displayName = selection?.localName || query;
  const previousCityName = currentWeatherCityName || '';
  const hero = document.querySelector('.weather-hero');
  const cityLabel = document.getElementById('main-city');
  if (hero) hero.dataset.loadState = 'loading';
  if (cityLabel) cityLabel.textContent = `Загружаем ${displayName}…`;

  try {
    const data = await (selection ? getCityByCoords(selection.lat, selection.lon) : fetchWeather(query));
    if (requestId !== currentWeatherRequestId) return;

    currentLat = data.coord.lat;
    currentLon = data.coord.lon;
    const weatherQuery = /,[A-Z]{2}$/i.test(query) ? query : undefined;
    renderCurrentWeather(data, { weatherQuery, weatherSelection: selection });
    updateRainMap(currentLat, currentLon);
    closeSearchResults();
  } catch (error) {
    if (requestId === currentWeatherRequestId) {
      // Prefer a city-matched snapshot even when another city's weather is still visible.
      if (!selection && restoreCachedWeather(query)) return;
      const hasPreviousWeather = Boolean(previousCityName);
      if (hero) hero.dataset.loadState = hasPreviousWeather ? 'stale' : 'error';
      if (cityLabel) cityLabel.textContent = previousCityName || 'Не удалось загрузить';
      const description = document.getElementById('main-desc');
      if (description) {
        description.textContent = hasPreviousWeather
          ? 'Не удалось обновить · показаны последние успешные данные'
          : 'Погодные данные пока недоступны';
      }

      const message = error instanceof Error && error.message
        ? error.message
        : 'Не удалось загрузить погоду. Попробуйте ещё раз';
      showToast(message, 'danger');
    }
  }
}

function getWeatherRefreshQuery() {
  return typeof currentWeatherQuery !== 'undefined' && currentWeatherQuery ? currentWeatherQuery : currentWeatherCityName;
}

function setupNetworkStatus() {
  const banner = document.getElementById('network-status');
  const message = document.getElementById('network-status-message');
  const retryButton = document.getElementById('network-retry-btn');
  if (!banner) return;

  const setOfflineState = () => {
    banner.hidden = false;
    banner.classList.remove('is-online');
    if (message) message.textContent = 'Нет подключения к интернету. Показываем последние загруженные данные.';
    if (retryButton) retryButton.disabled = true;
    document.body.dataset.network = 'offline';
  };

  const setOnlineState = () => {
    banner.hidden = false;
    banner.classList.add('is-online');
    if (message) message.textContent = 'Подключение восстановлено. Обновляем погоду…';
    if (retryButton) retryButton.disabled = false;
    document.body.dataset.network = 'online';

    if (currentWeatherCityName) {
      loadCityWeather(getWeatherRefreshQuery());
    } else {
      initApp();
    }
  };

  window.addEventListener('offline', setOfflineState);
  window.addEventListener('online', setOnlineState);

  if (retryButton) {
    retryButton.addEventListener('click', () => {
      if (!navigator.onLine) {
        setOfflineState();
        return;
      }
      if (currentWeatherCityName) loadCityWeather(getWeatherRefreshQuery());
      else initApp();
    });
  }

  if (navigator.onLine === false) setOfflineState();
  else document.body.dataset.network = 'online';
}

function dismissNetworkStatus() {
  const banner = document.getElementById('network-status');
  if (banner && navigator.onLine !== false) banner.hidden = true;
}

function restoreCachedWeather(expectedCity) {
  if (typeof getLastWeatherSnapshot !== 'function') return false;
  const snapshot = getLastWeatherSnapshot();
  if (!snapshot) return false;

  const data = snapshot.data;
  if (expectedCity && String(data.name).trim().toLocaleLowerCase('ru-RU') !==
      String(expectedCity).trim().toLocaleLowerCase('ru-RU')) return false;
  currentLat = data.coord.lat;
  currentLon = data.coord.lon;
  renderCurrentWeather(data, { cached: true, savedAt: snapshot.savedAt, stale: snapshot.stale });
  updateRainMap(currentLat, currentLon);
  return true;
}
