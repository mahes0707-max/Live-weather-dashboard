
// ── Config ──
const API_KEY = ''; // Open-Meteo is free, no key needed
let isCelsius = true;
let currentData = null;
let lastCity = 'London';

// ── Helpers ──
const $ = id => document.getElementById(id);
function toF(c) { return Math.round(c * 9/5 + 32); }
function tempStr(c) { return isCelsius ? `${Math.round(c)}` : `${toF(c)}`; }
function tempUnit() { return isCelsius ? '°C' : '°F'; }

function showError(msg) {
  const t = $('error-toast');
  t.textContent = msg; t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3500);
}

function setLoading(v) {
  $('loading').classList.toggle('hidden', !v);
}

// ── Stars ──
(function buildStars() {
  const c = $('stars');
  for (let i = 0; i < 120; i++) {
    const s = document.createElement('div');
    s.className = 'star';
    const size = Math.random() * 2 + 1;
    s.style.cssText = `
      width:${size}px;height:${size}px;
      left:${Math.random()*100}%;top:${Math.random()*100}%;
      --d:${2+Math.random()*4}s;--op:${0.3+Math.random()*0.7};
      animation-delay:${Math.random()*5}s;
    `;
    c.appendChild(s);
  }
})();

// ── Live Clock ──
(function clock() {
  function tick() {
    const now = new Date();
    $('live-time').textContent = now.toLocaleTimeString('en-GB');
    $('live-date').textContent = now.toLocaleDateString('en-GB', { weekday:'long', day:'numeric', month:'long', year:'numeric' });
  }
  tick(); setInterval(tick, 1000);
})();

// ── Weather Code → Emoji & label ──
function codeToEmoji(code, isDay) {
  const map = {
    0: [isDay ? '☀️':'🌙','Clear sky'],
    1: ['🌤','Mainly clear'], 2: ['⛅','Partly cloudy'], 3: ['☁️','Overcast'],
    45: ['🌫','Foggy'], 48: ['🌫','Icy fog'],
    51: ['🌦','Light drizzle'], 53: ['🌦','Drizzle'], 55: ['🌧','Heavy drizzle'],
    61: ['🌧','Light rain'], 63: ['🌧','Rain'], 65: ['🌧','Heavy rain'],
    71: ['🌨','Light snow'], 73: ['🌨','Snow'], 75: ['❄️','Heavy snow'],
    77: ['🌨','Snow grains'],
    80: ['🌦','Rain showers'], 81: ['🌧','Showers'], 82: ['⛈','Heavy showers'],
    85: ['🌨','Snow showers'], 86: ['🌨','Heavy snow showers'],
    95: ['⛈','Thunderstorm'], 96: ['⛈','Thunderstorm & hail'], 99: ['⛈','Heavy T-storm'],
  };
  return map[code] || ['🌡','Unknown'];
}

function uvLabel(uv) {
  if (uv <= 2) return ['Low', '15%'];
  if (uv <= 5) return ['Moderate', '30%'];
  if (uv <= 7) return ['High', '55%'];
  if (uv <= 10) return ['Very High', '80%'];
  return ['Extreme', '98%'];
}

function aqiLabel(aqi) {
  if (aqi <= 50) return 'Good';
  if (aqi <= 100) return 'Moderate';
  if (aqi <= 150) return 'Unhealthy for sensitive';
  if (aqi <= 200) return 'Unhealthy';
  if (aqi <= 300) return 'Very Unhealthy';
  return 'Hazardous';
}

// ── Geocode city ──
async function geocode(city) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;
  const r = await fetch(url);
  const d = await r.json();
  if (!d.results || !d.results.length) throw new Error('City not found');
  return d.results[0];
}

// ── Fetch weather ──
async function fetchWeather(lat, lon) {
  const url = `https://api.open-meteo.com/v1/forecast?` +
    `latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,` +
    `relative_humidity_2m,surface_pressure,visibility,is_day,uv_index` +
    `&hourly=temperature_2m,weather_code,precipitation_probability` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max` +
    `&timezone=auto&forecast_days=7`;
  const r = await fetch(url);
  return r.json();
}

async function fetchAQI(lat, lon) {
  const url = `https://air-quality-api.open-meteo.com/v1/air-quality?` +
    `latitude=${lat}&longitude=${lon}` +
    `&current=european_aqi,pm10,pm2_5,nitrogen_dioxide,ozone&timezone=auto`;
  const r = await fetch(url);
  return r.json();
}

// ── Render ──
function render(geo, wx, aqi) {
  currentData = { geo, wx, aqi };
  const c = wx.current;
  const daily = wx.daily;
  const hourly = wx.hourly;
  const isDay = c.is_day;

  // Hero
  const parts = [geo.name];
  if (geo.admin1) parts.push(geo.admin1);
  $('hero-city').innerHTML = geo.name.replace(/(.{1})/, '<em>$1</em>');
  $('hero-country').textContent = [geo.admin1, geo.country].filter(Boolean).join(', ');
  const [icon, desc] = codeToEmoji(c.weather_code, isDay);
  $('hero-icon').textContent = icon;
  $('hero-desc').textContent = desc;
  $('hero-temp').innerHTML = `${tempStr(c.temperature_2m)}<sup>${tempUnit()}</sup>`;
  $('hero-feels').textContent = `Feels like ${tempStr(c.apparent_temperature)}${tempUnit()}`;

  $('stat-humidity').textContent = `${c.relative_humidity_2m}%`;
  const wspd = isCelsius ? `${Math.round(c.wind_speed_10m)} km/h` : `${Math.round(c.wind_speed_10m * 0.621)} mph`;
  $('stat-wind').textContent = wspd;
  const vis = Math.round((c.visibility||10000)/1000);
  $('stat-vis').textContent = `${vis} km`;
  $('stat-pressure').textContent = `${Math.round(c.surface_pressure)} hPa`;

  // UV
  const uv = Math.round(c.uv_index || 0);
  $('uv-val').textContent = uv;
  const [ul, upct] = uvLabel(uv);
  $('uv-label').textContent = ul;
  $('uv-thumb').style.left = upct;

  // Humidity ring
  $('humidity-val').textContent = c.relative_humidity_2m;
  const offset = 251.2 * (1 - c.relative_humidity_2m/100);
  $('humidity-arc').style.strokeDashoffset = offset;

  // Wind compass
  const dir = c.wind_direction_10m || 0;
  $('wind-needle-g').style.transform = `rotate(${dir}deg)`;
  $('wind-speed').textContent = Math.round(c.wind_speed_10m);
  const dirs = ['N','NE','E','SE','S','SW','W','NW'];
  const dirLabel = dirs[Math.round(dir/45)%8];
  $('wind-unit').textContent = `km/h — ${dirLabel}`;

  

  // Sun arc
  const todaySunrise = daily.sunrise[0];
  const todaySunset = daily.sunset[0];
  $('sunrise-time').textContent = todaySunrise.split('T')[1].slice(0,5);
  $('sunset-time').textContent = todaySunset.split('T')[1].slice(0,5);
  const now = Date.now();
  const rise = new Date(todaySunrise).getTime();
  const set = new Date(todaySunset).getTime();
  const dayFrac = Math.max(0, Math.min(1, (now - rise)/(set - rise)));
  const angle = Math.PI * dayFrac;
  const px = 10 + 180 * dayFrac;
  const py = 65 - 85 * Math.sin(angle);
  $('sun-dot').setAttribute('cx', px);
  $('sun-dot').setAttribute('cy', py);

  // AQI
  if (aqi && aqi.current) {
    const aqiv = Math.round(aqi.current.european_aqi || 0);
    $('aqi-val').textContent = aqiv;
    $('aqi-desc').textContent = aqiLabel(aqiv);
    const aqiPct = Math.min(aqiv/300*100, 100);
    $('aqi-marker').style.left = `${aqiPct}%`;
    const comps = [
      ['PM2.5', (aqi.current.pm2_5||0).toFixed(1)],
      ['PM10',  (aqi.current.pm10||0).toFixed(1)],
      ['NO₂',  (aqi.current.nitrogen_dioxide||0).toFixed(1)],
      ['O₃',   (aqi.current.ozone||0).toFixed(1)],
    ];
    $('aqi-comps').innerHTML = comps.map(([k,v])=>
      `<div class="aqi-comp"><div class="aqi-comp-label">${k}</div><div class="aqi-comp-val">${v} μg/m³</div></div>`
    ).join('');
  }
}

// ── Load city ──
async function loadCity(city) {
  setLoading(true);
  try {
    const geo = await geocode(city);
    const [wx, aqi] = await Promise.all([
      fetchWeather(geo.latitude, geo.longitude),
      fetchAQI(geo.latitude, geo.longitude)
    ]);
    render(geo, wx, aqi);
    lastCity = city;
  } catch(e) {
    showError(e.message || 'Failed to fetch weather');
  } finally {
    setLoading(false);
  }
}

// ── Geolocation ──
async function loadByGeo() {
  if (!navigator.geolocation) { loadCity('London'); return; }
  setLoading(true);
  navigator.geolocation.getCurrentPosition(async pos => {
    try {
      const { latitude: lat, longitude: lon } = pos.coords;
      const [wx, aqi] = await Promise.all([
        fetchWeather(lat, lon),
        fetchAQI(lat, lon)
      ]);
      // Reverse geocode
      const r = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`);
      const d = await r.json();
      const geo = {
        name: d.address.city || d.address.town || d.address.village || 'Your Location',
        admin1: d.address.state || '',
        country: d.address.country || '',
        latitude: lat, longitude: lon
      };
      render(geo, wx, aqi);
    } catch(e) { loadCity('London'); }
    finally { setLoading(false); }
  }, () => { loadCity('London'); });
}

// ── Unit toggle ──
$('btn-c').addEventListener('click', () => {
  isCelsius = true;
  $('btn-c').classList.add('active'); $('btn-f').classList.remove('active');
  if (currentData) render(currentData.geo, currentData.wx, currentData.aqi);
});
$('btn-f').addEventListener('click', () => {
  isCelsius = false;
  $('btn-f').classList.add('active'); $('btn-c').classList.remove('active');
  if (currentData) render(currentData.geo, currentData.wx, currentData.aqi);
});

// ── Search ──
function doSearch() {
  const val = $('city-search').value.trim();
  if (val) { loadCity(val); $('city-search').value = ''; }
}
$('search-btn').addEventListener('click', doSearch);
$('city-search').addEventListener('keydown', e => { if (e.key === 'Enter') doSearch(); });

// ── Init ──
loadByGeo();

// Auto-refresh every 10 min
setInterval(() => {
  if (lastCity) loadCity(lastCity);
}, 600000);
