const API_KEY = '';

const els = {
    q: document.getElementById('q'),
    searchBtn: document.getElementById('searchBtn'),
    geoBtn: document.getElementById('geoBtn'),
    unitToggle: document.getElementById('unitToggle'),
    themeBtn: document.getElementById('themeBtn'),
    status: document.getElementById('status'),
    mainCard: document.getElementById('mainCard'),
    currentWrap: document.getElementById('currentWrap'),
    empty: document.getElementById('empty'),
    icon: document.getElementById('icon'),
    cond: document.getElementById('cond'),
    temp: document.getElementById('temp'),
    loc: document.getElementById('loc'),
    hum: document.getElementById('hum'),
    wind: document.getElementById('wind'),
    forecast: document.getElementById('forecast'),
    chartCanvas: document.getElementById('chartCanvas'),
    chartUnit: document.getElementById('chartUnit'),
    lastUpdate: document.getElementById('lastUpdate')
};

let unit = localStorage.getItem('weather_unit') || 'metric';
updateUnitUI();

els.searchBtn.addEventListener('click', () => { const city = els.q.value.trim(); if (city) fetchByCity(city); });
els.q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const city = els.q.value.trim(); if (city) fetchByCity(city); } });
els.geoBtn.addEventListener('click', useGeolocation);
els.unitToggle.addEventListener('click', toggleUnit);
els.themeBtn.addEventListener('click', toggleTheme);

function setStatus(msg, show = true) { els.status.textContent = msg; els.status.style.display = show ? 'block' : 'none'; }

function showLoader(msg = 'Loading...') { setStatus(msg); setStatus(msg, true); }
function hideLoader() { setStatus('', false); }

function updateUnitUI() { els.unitToggle.textContent = unit === 'metric' ? '°C' : '°F'; els.chartUnit.textContent = unit === 'metric' ? '°C' : '°F'; }

function toggleUnit() {
    unit = (unit === 'metric') ? 'imperial' : 'metric'; localStorage.setItem('weather_unit', unit); updateUnitUI();
    const locText = els.loc.dataset && els.loc.dataset.q; if (locText) { fetchByCity(locText); }
}

function toggleTheme() { const cur = document.documentElement.getAttribute('data-theme'); document.documentElement.setAttribute('data-theme', cur === 'dark' ? '' : 'dark'); }

async function useGeolocation() {
    if (!navigator.geolocation) { setStatus('Geolocation not supported by your browser'); return; }
    showLoader('Getting your location...');
    navigator.geolocation.getCurrentPosition(async (pos) => {
        try { const { latitude: lat, longitude: lon } = pos.coords; await fetchByCoords(lat, lon); }
        catch (err) { setStatus('Failed to fetch weather from location'); }
        finally { hideLoader(); }
    }, (err) => { hideLoader(); setStatus('Location permission denied or unavailable'); });
}

async function fetchByCity(city) {
    try {
        showLoader('Fetching weather for ' + city + ' ...');
        els.empty.style.display = 'none';
        const cw = await fetchCurrentByCity(city);
        if (!cw) return;
        const fc = await fetchForecastByCoords(cw.coord.lat, cw.coord.lon);
        renderAll(cw, fc);
        hideLoader();
    } catch (err) { hideLoader(); handleError(err); }
}

async function fetchByCoords(lat, lon) { try { showLoader('Fetching weather for your location...'); const cw = await fetchCurrentByCoords(lat, lon); if (!cw) return; const fc = await fetchForecastByCoords(lat, lon); renderAll(cw, fc); hideLoader(); } catch (err) { hideLoader(); handleError(err); } }

async function fetchCurrentByCity(city) {
    const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=${unit}`;
    const res = await fetch(url); if (!res.ok) { throw new Error('City not found'); } const data = await res.json(); return data;
}

async function fetchCurrentByCoords(lat, lon) {
    const url = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=${unit}`;
    const res = await fetch(url); if (!res.ok) { throw new Error('Failed to fetch current weather'); } return await res.json();
}

async function fetchForecastByCoords(lat, lon) {
    const url = `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=${unit}`;
    const res = await fetch(url); if (!res.ok) { throw new Error('Failed to fetch forecast'); } return await res.json();
}

function handleError(err) { console.error(err); if (err.message === 'City not found') setStatus('City not found — check spelling'); else setStatus('Network or API error. Check API key and connection.'); }

function renderAll(current, forecast) {
    els.currentWrap.style.display = 'block';
    const iconUrl = `https://openweathermap.org/img/wn/${current.weather[0].icon}@4x.png`;
    els.icon.src = iconUrl; els.cond.textContent = current.weather[0].description; els.temp.textContent = Math.round(current.main.temp) + (unit === 'metric' ? '°C' : '°F');
    els.loc.textContent = `${current.name}, ${current.sys.country}`; els.loc.dataset.q = current.name;
    els.hum.textContent = current.main.humidity; els.wind.textContent = current.wind.speed;
    els.lastUpdate.textContent = new Date().toLocaleString();

    applyTheme(current.weather[0].main || current.weather[0].description);
    renderForecastCards(forecast);
    renderHourlyChart(forecast);

    hideLoader();
}

function applyTheme(main) {
    const wrap = els.mainCard; wrap.classList.remove('theme-sunny', 'theme-clouds', 'theme-rain', 'theme-snow');
    const m = main.toLowerCase(); if (m.includes('cloud')) wrap.classList.add('theme-clouds'); else if (m.includes('rain') || m.includes('drizzle') || m.includes('thunder')) wrap.classList.add('theme-rain'); else if (m.includes('snow')) wrap.classList.add('theme-snow'); else wrap.classList.add('theme-sunny');
}

function renderForecastCards(forecast) {
    const map = new Map(); forecast.list.forEach(item => {
        const d = new Date(item.dt * 1000); const day = d.toISOString().slice(0, 10);
        const hour = d.getHours();
        if (!map.has(day)) map.set(day, item);
        else {
            const prev = map.get(day); if (Math.abs(new Date(prev.dt * 1000).getHours() - 12) > Math.abs(hour - 12)) map.set(day, item);
        }
    });

    const arr = Array.from(map.values()).slice(0, 5);
    els.forecast.innerHTML = '';
    arr.forEach(item => {
        const d = new Date(item.dt * 1000);
        const el = document.createElement('div'); el.className = 'f-card';
        el.innerHTML = `<div style="font-weight:700">${d.toLocaleDateString(undefined, { weekday: 'short' })}</div>
        <img src="https://openweathermap.org/img/wn/${item.weather[0].icon}@2x.png" width="48" height="48" alt=""> 
        <div style="font-weight:600">${Math.round(item.main.temp)}${unit === 'metric' ? '°C' : '°F'}</div>
        <div style="font-size:13px;color:var(--muted)">${item.weather[0].main}</div>`;
        els.forecast.appendChild(el);
    });
}

function renderHourlyChart(forecast) {
    const ctx = els.chartCanvas.getContext('2d'); const points = forecast.list.slice(0, 8);
    const temps = points.map(p => Math.round(p.main.temp)); const labels = points.map(p => new Date(p.dt * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));

    ctx.clearRect(0, 0, els.chartCanvas.width, els.chartCanvas.height);

    const W = els.chartCanvas.width = els.chartCanvas.offsetWidth; const H = els.chartCanvas.height = 140; const padding = 28;
    const maxT = Math.max(...temps); const minT = Math.min(...temps); const range = Math.max(1, maxT - minT);

    const xStep = (W - padding * 2) / (temps.length - 1 || 1);
    const coords = temps.map((t, i) => {
        const x = padding + i * xStep; const y = padding + ((maxT - t) / range) * (H - padding * 2);
        return { x, y };
    });

    ctx.strokeStyle = 'rgba(0,0,0,0.06)'; ctx.lineWidth = 1; for (let i = 0; i < 4; i++) { const yy = padding + i * (H - padding * 2) / 3; ctx.beginPath(); ctx.moveTo(padding, yy); ctx.lineTo(W - padding, yy); ctx.stroke(); }
    ctx.beginPath(); ctx.lineWidth = 2; ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--accent') || '#2563eb';
    coords.forEach((pt, i) => { if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y); }); ctx.stroke();
    const grad = ctx.createLinearGradient(0, 0, 0, H); grad.addColorStop(0, 'rgba(37,99,235,0.12)'); grad.addColorStop(1, 'rgba(37,99,235,0.02)');
    ctx.lineTo(coords[coords.length - 1].x, H - padding); ctx.lineTo(coords[0].x, H - padding); ctx.closePath(); ctx.fillStyle = grad; ctx.fill();
    ctx.fillStyle = '#fff'; coords.forEach((pt, i) => {
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 2; ctx.stroke(); ctx.fill();
        ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--text'); ctx.font = '12px Inter, Arial'; ctx.fillText(temps[i] + (unit === 'metric' ? '°C' : '°F'), pt.x - 14, pt.y - 10);
        ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--muted'); ctx.font = '11px Inter, Arial'; ctx.fillText(labels[i], pt.x - 20, H - 6);
    });
}

let resizeTimeout; window.addEventListener('resize', () => { clearTimeout(resizeTimeout); resizeTimeout = setTimeout(() => { const ev = new Event('resize-done'); window.dispatchEvent(ev); }, 200); });
window.addEventListener('resize-done', () => {
    const city = els.loc.dataset.q; if (city) { fetchByCity(city); }
});