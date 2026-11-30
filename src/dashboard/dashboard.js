/** Grenzen der BMI-Kategorien (WHO) und der dargestellte Bereich der Skala. */
const BMI_CATEGORIES = [
    { key: 'under', label: 'Untergewicht', from: 15, to: 18.5 },
    { key: 'normal', label: 'Normalgewicht', from: 18.5, to: 25 },
    { key: 'over', label: 'Übergewicht', from: 25, to: 30 },
    { key: 'obese', label: 'Adipositas', from: 30, to: 40 }
];
const SCALE_MIN = 15;
const SCALE_MAX = 40;

const numberFormat = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Eine Nachkommastelle, echtes Minuszeichen. */
function formatNumber(value, { signed = false } = {}) {
    const text = numberFormat.format(Math.abs(value));
    if (value < 0) return `−${text}`;
    if (signed && value > 0) return `+${text}`;
    return text;
}

function formatShortDate(date) {
    return date.toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
}

function categoryFor(bmi) {
    return BMI_CATEGORIES.find((c) => bmi < c.to) || BMI_CATEGORIES[BMI_CATEGORIES.length - 1];
}

/**
 * Data class representing a single BMI tracking record.
 */
class BmiTracking {
    /**
     * @param {string|Date} date - The date when BMI was tracked
     * @param {number} bmi - The Body Mass Index value
     * @param {number} [weightKg] - Weight in kg (optional)
     * @param {number} [heightCm] - Height in cm (optional)
     */
    constructor(date, bmi, weightKg = null, heightCm = null) {
        this.date = typeof date === 'string' ? new Date(date) : date;
        this.bmi = bmi !== null && bmi !== '' && Number.isFinite(Number(bmi)) && Number(bmi) > 0 ? Number(bmi) : null;
        this.weightKg = weightKg !== null && weightKg !== undefined && Number.isFinite(Number(weightKg)) ? Number(weightKg) : null;
        this.heightCm = heightCm !== null && heightCm !== undefined && Number.isFinite(Number(heightCm)) ? Number(heightCm) : null;
    }

    get formattedDate() {
        if (isNaN(this.date.getTime())) {
            return '–';
        }
        return this.date.toLocaleDateString('de-DE', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    }

    get formattedBmi() {
        return this.bmi === null ? '–' : formatNumber(this.bmi);
    }

    get formattedWeight() {
        return this.weightKg !== null ? `${formatNumber(this.weightKg)} kg` : '–';
    }

    get category() {
        return this.bmi === null ? '–' : categoryFor(this.bmi).label;
    }

    get categoryCssClass() {
        return this.bmi === null ? '' : `cat--${categoryFor(this.bmi).key}`;
    }
}

/** Gespeicherte Einträge (gleiche Quelle wie die Tabelle), älteste zuerst. */
function toTrackings(entries) {
    return entries.map((entry) => new BmiTracking(entry.createdAt, entry.bmi, entry.weightKg, entry.heightCm))
        .filter((entry) => Number.isFinite(entry.date.getTime()))
        .sort((a, b) => a.date - b.date);
}

/** Wunsch-BMI aus den Einstellungen, falls gesetzt. */
async function loadWishBmi() {
    if (!window.BmiStorage) return null;
    try {
        const settings = await window.BmiStorage.getSettings();
        const wish = Number(settings && settings.wishBmi);
        return settings && settings.wishBmi !== '' && Number.isFinite(wish) ? wish : null;
    } catch (error) {
        return null;
    }
}

function renderAll(trackings, wishBmi) {
    const withBmi = trackings.filter((t) => t.bmi !== null);
    renderPeriod(trackings);
    renderScale(withBmi, wishBmi);
    renderOverviewStats(trackings, withBmi);
    renderTrackingsTable(trackings);
    renderChart(withBmi, wishBmi);
}

/**
 * Lädt die gespeicherten Messungen und rendert die Übersicht.
 * Ältere Anfragen werden verworfen, wenn inzwischen neu geladen wurde.
 */
let dashboardRequest = 0;
async function initDashboard() {
    const root = document.querySelector('.dashboard');
    if (!root) return;
    const request = ++dashboardRequest;
    const status = root.querySelector('#dashboard-status');
    if (status) status.textContent = 'Daten werden geladen …';
    try {
        const [entries, wishBmi] = await Promise.all([BmiStorage.getEntries(), loadWishBmi()]);
        if (!root.isConnected || request !== dashboardRequest) return;
        const trackings = toTrackings(entries);
        renderAll(trackings, wishBmi);
        if (status) {
            status.textContent = trackings.length
                ? ''
                : 'Noch keine Messungen. Größe in den Einstellungen speichern, dann unter „Eintragen“ ein Gewicht erfassen.';
        }
    } catch (error) {
        if (!root.isConnected || request !== dashboardRequest) return;
        renderAll([], null);
        if (status) status.textContent = `Daten konnten nicht geladen werden: ${error.message}`;
    }
}

function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
}

/** Zeitraum als Seitenuntertitel, z. B. „10.–26. Oktober 2026 · 5 Messungen“. */
function renderPeriod(trackings) {
    if (!trackings.length) {
        setText('period', '–');
        return;
    }
    const first = trackings[0].date;
    const last = trackings[trackings.length - 1].date;
    const long = { day: 'numeric', month: 'long', year: 'numeric' };
    let range;
    if (first.toDateString() === last.toDateString()) {
        range = last.toLocaleDateString('de-DE', long);
    } else if (first.getFullYear() === last.getFullYear() && first.getMonth() === last.getMonth()) {
        range = `${first.getDate()}.–${last.toLocaleDateString('de-DE', long)}`;
    } else {
        range = `${first.toLocaleDateString('de-DE', long)} – ${last.toLocaleDateString('de-DE', long)}`;
    }
    setText('period', range);
}

/** Position auf der Skala in Prozent. */
function scalePercent(bmi) {
    const clamped = Math.min(SCALE_MAX, Math.max(SCALE_MIN, bmi));
    return ((clamped - SCALE_MIN) / (SCALE_MAX - SCALE_MIN)) * 100;
}

/**
 * Zeichnet die BMI-Skala: vier Kategorien, Maßband-Ticks je BMI-Punkt,
 * Marker auf dem aktuellen Wert und Ring auf dem Wunsch-BMI.
 */
function renderScale(trackings, wishBmi) {
    const track = document.getElementById('scale-track');
    const ticks = document.getElementById('scale-ticks');
    const labels = document.getElementById('scale-labels');
    const marker = document.getElementById('scale-marker');
    const target = document.getElementById('scale-target');
    if (!track) return;

    const latest = trackings.length ? trackings[trackings.length - 1] : null;
    const current = latest ? categoryFor(latest.bmi) : null;

    setText('latest-bmi', latest ? latest.formattedBmi : '–');
    setText('latest-date', latest ? latest.formattedDate : '–');
    const categoryEl = document.getElementById('latest-category');
    if (categoryEl) {
        categoryEl.textContent = latest ? latest.category : '–';
        categoryEl.className = latest ? `cat ${latest.categoryCssClass}` : 'cat';
    }

    track.replaceChildren(...BMI_CATEGORIES.map((c) => {
        const segment = document.createElement('span');
        segment.className = `bmi-scale__segment cat--${c.key}${c === current ? ' is-active' : ''}`;
        segment.style.left = `${scalePercent(c.from)}%`;
        segment.style.width = `${scalePercent(c.to) - scalePercent(c.from)}%`;
        return segment;
    }));

    const boundaries = BMI_CATEGORIES.slice(1).map((c) => c.from);
    const tickEls = [];
    for (let value = SCALE_MIN + 1; value < SCALE_MAX; value += 1) {
        const tick = document.createElement('span');
        tick.className = 'bmi-scale__tick';
        tick.style.left = `${scalePercent(value)}%`;
        tickEls.push(tick);
    }
    boundaries.forEach((value) => {
        const tick = document.createElement('span');
        tick.className = 'bmi-scale__tick bmi-scale__tick--major';
        tick.style.left = `${scalePercent(value)}%`;
        tickEls.push(tick);
    });
    ticks.replaceChildren(...tickEls);

    const labelValues = [SCALE_MIN, ...boundaries, SCALE_MAX];
    labels.replaceChildren(...labelValues.map((value, i) => {
        const label = document.createElement('span');
        label.className = 'bmi-scale__label';
        if (i === 0) label.classList.add('bmi-scale__label--start');
        if (i === labelValues.length - 1) label.classList.add('bmi-scale__label--end');
        label.style.left = `${scalePercent(value)}%`;
        label.textContent = Number.isInteger(value) ? String(value) : formatNumber(value);
        return label;
    }));

    const legend = document.getElementById('scale-legend');
    if (legend) {
        const ranges = {
            under: 'unter 18,5',
            normal: '18,5 bis 24,9',
            over: '25 bis 29,9',
            obese: 'ab 30'
        };
        legend.replaceChildren(...BMI_CATEGORIES.map((c) => {
            const item = document.createElement('li');
            item.className = `scale-legend__item${c === current ? ' is-active' : ''}`;
            const name = document.createElement('span');
            name.className = `cat cat--${c.key}`;
            name.textContent = c.label;
            const range = document.createElement('span');
            range.className = 'meta';
            range.textContent = ranges[c.key];
            item.append(name, range);
            return item;
        }));
    }

    if (latest) {
        marker.style.left = `${scalePercent(latest.bmi)}%`;
        marker.hidden = false;
    } else {
        marker.hidden = true;
    }

    const note = document.getElementById('scale-note');
    if (wishBmi !== null) {
        target.style.left = `${scalePercent(wishBmi)}%`;
        target.hidden = false;
        if (!latest) {
            if (note) note.textContent = `Wunsch-BMI ${formatNumber(wishBmi)}`;
            return;
        }
        const diff = latest.bmi - wishBmi;
        if (note) {
            note.textContent = Math.abs(diff) < 0.05
                ? `Wunsch-BMI ${formatNumber(wishBmi)} erreicht`
                : `Wunsch-BMI ${formatNumber(wishBmi)} · noch ${formatNumber(Math.abs(diff))} Punkte entfernt`;
        }
    } else {
        target.hidden = true;
        if (note) note.textContent = 'Wunsch-BMI in den Einstellungen festlegen, um ihn hier zu sehen';
    }
}

/**
 * Renders high-level summary statistics.
 * @param {BmiTracking[]} trackings - alle Messungen
 * @param {BmiTracking[]} withBmi - nur Messungen mit berechnetem BMI
 */
function renderOverviewStats(trackings, withBmi) {
    for (const id of ['bmi-change', 'bmi-change-ref', 'latest-weight', 'weight-change', 'tracking-span']) {
        setText(id, '–');
    }
    setText('tracking-count', String(trackings.length));
    if (trackings.length === 0) return;

    const first = trackings[0];
    const latest = trackings[trackings.length - 1];

    if (withBmi.length > 1) {
        const lastBmi = withBmi[withBmi.length - 1];
        const previous = withBmi[withBmi.length - 2];
        setText('bmi-change', formatNumber(lastBmi.bmi - previous.bmi, { signed: true }));
        setText('bmi-change-ref', `BMI seit ${formatShortDate(previous.date)}`);
    } else {
        setText('bmi-change-ref', 'Noch keine zweite Messung');
    }

    setText('latest-weight', latest.formattedWeight);
    if (first !== latest && first.weightKg !== null && latest.weightKg !== null) {
        setText('weight-change', `${formatNumber(latest.weightKg - first.weightKg, { signed: true })} kg seit ${formatShortDate(first.date)}`);
    } else {
        setText('weight-change', 'Erste Messung');
    }

    setText('tracking-count', String(trackings.length));
    const days = Math.round((latest.date - first.date) / 86400000);
    setText('tracking-span', days > 0 ? `in ${days} Tagen` : 'heute');
}

/**
 * Populates the table of recent trackings.
 * @param {BmiTracking[]} trackings
 */
function renderTrackingsTable(trackings) {
    const tbody = document.getElementById('recent-trackings-body');
    if (!tbody) return;

    tbody.innerHTML = '';

    // Show newest first in table
    const sortedTrackings = [...trackings].reverse();

    sortedTrackings.forEach((entry) => {
        const row = document.createElement('tr');

        const dateCell = document.createElement('td');
        dateCell.textContent = entry.formattedDate;
        row.appendChild(dateCell);

        const bmiCell = document.createElement('td');
        bmiCell.className = 'num';
        bmiCell.textContent = entry.formattedBmi;
        row.appendChild(bmiCell);

        const categoryCell = document.createElement('td');
        const category = document.createElement('span');
        category.className = `cat ${entry.categoryCssClass}`;
        category.textContent = entry.category;
        categoryCell.appendChild(category);
        row.appendChild(categoryCell);

        const weightCell = document.createElement('td');
        weightCell.className = 'num muted';
        weightCell.textContent = entry.formattedWeight;
        row.appendChild(weightCell);

        tbody.appendChild(row);
    });
}

/** Liest eine Farbe aus den Design-Tokens. */
function token(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** Hex-Farbe mit Deckkraft. */
function withAlpha(hex, alpha) {
    const value = hex.replace('#', '');
    const r = parseInt(value.slice(0, 2), 16);
    const g = parseInt(value.slice(2, 4), 16);
    const b = parseInt(value.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Renders the BMI progression chart.
 * @param {BmiTracking[]} trackings
 * @param {number|null} wishBmi
 */
function renderChart(trackings, wishBmi) {
    const canvas = document.getElementById('myChart');
    if (!canvas || typeof Chart === 'undefined') return;

    const existing = Chart.getChart(canvas);
    if (existing) existing.destroy();

    const legendTarget = document.getElementById('legend-target');
    if (legendTarget) legendTarget.hidden = wishBmi === null;
    if (!trackings.length) return;

    const accent = token('--accent');
    const text = token('--text');
    const muted = token('--text-3');
    const surface = token('--surface');
    const bg = token('--bg');
    const line = token('--line');
    const mono = token('--font-mono');

    const labels = trackings.map((t) => formatShortDate(t.date));
    const bmiValues = trackings.map((t) => t.bmi);
    const lastIndex = bmiValues.length - 1;

    const rangeValues = wishBmi !== null ? [...bmiValues, wishBmi] : bmiValues;
    const yMin = Math.floor(Math.min(...rangeValues) - 1);
    const yMax = Math.ceil(Math.max(...rangeValues) + 1);

    /* Normalbereich als ruhiges Band hinter der Linie, Wunsch-BMI als gestrichelte Linie */
    const referencePlugin = {
        id: 'bmiReferences',
        beforeDatasetsDraw(chart) {
            const { ctx, chartArea, scales: { y } } = chart;
            ctx.save();
            ctx.beginPath();
            ctx.rect(chartArea.left, chartArea.top, chartArea.width, chartArea.height);
            ctx.clip();

            const bandTop = y.getPixelForValue(25);
            const bandBottom = y.getPixelForValue(18.5);
            ctx.fillStyle = withAlpha(accent, 0.08);
            ctx.fillRect(chartArea.left, bandTop, chartArea.width, bandBottom - bandTop);

            if (wishBmi !== null) {
                const yPos = Math.round(y.getPixelForValue(wishBmi)) + 0.5;
                ctx.strokeStyle = muted;
                ctx.lineWidth = 1.5;
                ctx.setLineDash([4, 4]);
                ctx.beginPath();
                ctx.moveTo(chartArea.left, yPos);
                ctx.lineTo(chartArea.right, yPos);
                ctx.stroke();
            }
            ctx.restore();
        }
    };

    new Chart(canvas, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'BMI',
                    data: bmiValues,
                    borderColor: accent,
                    borderWidth: 2,
                    fill: false,
                    tension: 0.35,
                    pointRadius: bmiValues.map((_, i) => (i === lastIndex ? 5 : 3)),
                    pointHoverRadius: 6,
                    pointBackgroundColor: bmiValues.map((_, i) => (i === lastIndex ? accent : surface)),
                    pointBorderColor: accent,
                    pointBorderWidth: 2
                }
            ]
        },
        plugins: [referencePlugin],
        options: {
            responsive: true,
            maintainAspectRatio: false,
            layout: { padding: { top: 8, right: 8 } },
            animation: { duration: 500, easing: 'easeOutQuart' },
            interaction: { mode: 'index', intersect: false },
            scales: {
                y: {
                    min: yMin,
                    max: yMax,
                    border: { display: false },
                    grid: { color: line, drawTicks: false },
                    ticks: {
                        stepSize: 1,
                        padding: 12,
                        color: muted,
                        font: { family: mono, size: 12 },
                        callback: (value) => String(value)
                    }
                },
                x: {
                    border: { display: false },
                    grid: { display: false },
                    ticks: {
                        padding: 8,
                        color: muted,
                        font: { family: mono, size: 12 }
                    }
                }
            },
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: text,
                    titleColor: bg,
                    bodyColor: bg,
                    titleFont: { family: mono, size: 12, weight: '400' },
                    bodyFont: { size: 13, weight: '500' },
                    padding: 12,
                    cornerRadius: 8,
                    displayColors: false,
                    callbacks: {
                        title: (items) => trackings[items[0].dataIndex].formattedDate,
                        label: (context) => {
                            const entry = trackings[context.dataIndex];
                            return `BMI ${entry.formattedBmi} · ${entry.formattedWeight}`;
                        }
                    }
                }
            }
        }
    });
}

// Initialize on DOM load
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDashboard, { once: true });
} else {
    initDashboard();
}

// Neu laden, wenn ein anderer Tab den lokalen Speicher ändert – ohne Listener anzuhäufen.
window.bmiDashboardEvents?.abort();
window.bmiDashboardEvents = new AbortController();
const dashboardRoot = document.querySelector('.dashboard');
window.addEventListener('storage', () => {
    if (dashboardRoot?.isConnected) initDashboard();
}, { signal: window.bmiDashboardEvents.signal });

// Export for module/test environments if supported
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { BmiTracking, toTrackings, initDashboard };
}
