
const $ = id => document.getElementById(id);
const root = document.documentElement;

// ==========================================
// MODO CLARO Y OSCURO
// ==========================================

let theme = 'light';

try {
    theme = localStorage.getItem('eco-theme') || 'light';
} catch (e) {}

function setTheme(t) {

    root.dataset.theme = t;

    $('themeText').textContent =
        t === 'dark' ? 'Modo oscuro' : 'Modo claro';

    $('theme').setAttribute(
        'aria-checked', String(t === 'dark')
    );

    $('theme').setAttribute(
        'aria-label',
        t === 'dark'
            ? 'Activar modo claro'
            : 'Activar modo oscuro'
    );

    try {
        localStorage.setItem('eco-theme', t);
    } catch (e) {}
}

setTheme(theme);

$('theme').onclick = () => {
    setTheme(
        root.dataset.theme === 'dark' ? 'light' : 'dark'
    );
};

// ==========================================
// NAVEGACIÓN
// ==========================================

const titles = {

    overview: [
        'Resumen general',
        'Supervisa el estado y las mediciones de tu red de sensores.'
    ],

    agents: [
        'Agentes',
        'Consulta las mediciones y ejecuta pruebas de recuperación.'
    ],

    history: [
        'Historial',
        'Consulta los eventos, diagnósticos y acciones correctivas.'
    ]
};

function go(page) {

    document.querySelectorAll('.page').forEach(x => {

        x.classList.toggle('active', x.id === page);

    });

    document.querySelectorAll('[data-page]').forEach(x => {

        x.classList.toggle(
            'active', x.dataset.page === page
        );

        if (x.dataset.page === page) {
            x.setAttribute('aria-current', 'page');
        } else {
            x.removeAttribute('aria-current');
        }
    });

    $('pageTitle').textContent = titles[page][0];
    $('pageSub').textContent = titles[page][1];

    window.scrollTo(0, 0);
}

document.querySelectorAll('[data-page],[data-go]')
    .forEach(x => {

        x.onclick = () => go(
            x.dataset.page || x.dataset.go
        );

    });

// ==========================================
// DATOS Y VARIABLES
// ==========================================

const time = d => {

    return d instanceof Date && !isNaN(d)
        ? d.toLocaleTimeString('es-PE', {
            hour12: false
        })
        : '—';
};

const esc = v => String(v ?? '').replace(
    /[&<>"']/g,
    c => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[c])
);

const agents = Array.from(
    { length: 3 },
    (_, i) => ({
        id: i + 1,
        state: 'waiting',
        data: null,
        last: null,
        stamp: null,
        points: [],
        busy: false,
        start: 0
    })
);

let events = [];
let recoveries = [];
let sessionFrom = null;
let historyOK = false;
let online = false;

// ==========================================
// ESTADOS VISUALES
// ==========================================

function badge(state) {

    const states = {
        normal: 'Normal',
        anomaly: 'Anómalo',
        inactive: 'Inactivo',
        waiting: 'Esperando',
        disconnected: 'Desconectado'
    };

    return `
        <span class="status ${state}">
            <i class="dot"></i>
            ${states[state] || 'Esperando'}
        </span>
    `;
}

function eventBadge(type) {

    let cls = '';

    if (type === 'Recuperado' ||
        type === 'Conexión') {

        cls = 'normal';

    } else if (type === 'Alerta') {

        cls = 'anomaly';

    } else if (type === 'Error' ||
               type === 'Desconexión') {

        cls = 'inactive';
    }

    return `
        <span class="status ${cls}">
            ${esc(type)}
        </span>
    `;
}

function fmt(a, k) {

    return online &&
           ['normal', 'anomaly'].includes(a.state) &&
           Number.isFinite(a.data?.[k])

        ? a.data[k].toFixed(2)
        : '—';
}

// ==========================================
// ACTUALIZACIÓN DE LA INTERFAZ
// ==========================================

function render() {

    $('activeCount').textContent = online

        ? agents.filter(
            a => a.state === 'normal'
          ).length + ' / 3'

        : '—';

    $('anomalyCount').textContent = online

        ? agents.filter(
            a => a.state === 'anomaly'
          ).length

        : '—';

    $('recoveryCount').textContent =
        historyOK ? recoveries.length : '—';

    const durations = recoveries.filter(Number.isFinite);

    $('avgRecovery').textContent =
        historyOK && durations.length

        ? (
            durations.reduce((a, b) => a + b, 0)
            / durations.length
          ).toFixed(1) + ' s'

        : '—';

    $('summaryRows').innerHTML = agents.map(a => `

        <tr>
            <td>Agente 0${a.id}</td>

            <td>
                ${badge(online ? a.state : 'waiting')}
            </td>

            <td class="num">${fmt(a, 'temp')} °C</td>

            <td class="num">${fmt(a, 'hum')} %</td>

            <td class="num">${fmt(a, 'pres')} hPa</td>

            <td class="num">${time(a.last)}</td>
        </tr>

    `).join('');

    agents.forEach(a => {

        let id = a.id;

        $('s' + id).innerHTML =
            badge(online ? a.state : 'waiting');

        for (const k of ['temp', 'hum', 'pres']) {

            $('v' + k + id).textContent = fmt(a, k);
        }

        $('f' + id).disabled =
        $('a' + id).disabled =
            !online || a.state !== 'normal' || a.busy;

        $('note' + id).textContent =

            !online
                ? 'Servidor no disponible'

                : a.busy
                    ? 'Prueba en curso · recuperación automática'

                    : a.state === 'inactive' ||
                      a.state === 'disconnected'

                        ? 'Sin mediciones actuales'

                        : 'Última lectura: ' + time(a.last);

    });

    drawChart();
}

function setOnline(value) {

    online = value;

    $('connection').classList.toggle(
        'offline', !value
    );

    $('connectionText').textContent = value

        ? 'Servidor central en línea'
        : 'Servidor central sin conexión';
}

// ==========================================
// PROCESAMIENTO DEL HISTORIAL DE JAVA
// ==========================================

function parseHistory(raw) {

    const out = [];

    for (const line of raw.split(/\r?\n/)) {

        const m = line.match(
            /^\[(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2}):(\d{2})\]\s*(.+)$/
        );

        if (!m) continue;

        const date = new Date(
            +m[3],
            +m[2] - 1,
            +m[1],
            +m[4],
            +m[5],
            +m[6]
        );

        const msg = m[7];

        const types = {
            COMANDO: 'Comando',
            ALERTA: 'Alerta',
            DIAGNOSTICO: 'Diagnóstico',
            RECUPERADO: 'Recuperado',
            DESCONECTADO: 'Desconexión',
            ERROR: 'Error'
        };

        const tag = msg.match(/^\[([A-Z]+)\]\s*/);

        let type = tag

            ? (types[tag[1]] || 'Otro')

            : /agente\s+\d+\s+conectado/i.test(msg)

                ? 'Conexión'
                : 'Otro';

        let match = msg.match(/agente\s+(\d+)/i)

            || (
                type === 'Diagnóstico'

                ? msg.match(/:\s*(\d+)\s*$/)
                : null
            );

        let id = match ? Number(match[1]) : null;

        // Atribuir un diagnóstico sin identificador
        // únicamente cuando existe un agente candidato.

        if (!id &&
            type === 'Diagnóstico' &&
            /inactivo/i.test(msg)) {

            const candidates = [...new Set(

                out.filter(e =>

                    e.date.getTime() === date.getTime() &&
                    e.type === 'Alerta' &&
                    /no responde/i.test(e.message) &&
                    e.id

                ).map(e => e.id)

            )];

            if (candidates.length === 1) {
                id = candidates[0];
            }
        }

        const command = type === 'Comando'

            ? msg.match(
                /\b(SIMULAR_CAIDA|SIMULAR_ANOMALIA|REACTIVAR|RECALIBRAR)\b/
              )?.[1]

            : null;

        const message = command ||
            msg.replace(/^\[[A-Z]+\]\s*/, '');

        out.push({
            id,
            type,
            message,
            date
        });
    }

    return out;
}

// ==========================================
// MÉTRICAS DE RECUPERACIÓN
// ==========================================

function ingestHistory(raw) {

    const ordered = parseHistory(raw);

    if (sessionFrom === null ||
        sessionFrom > ordered.length) {

        sessionFrom = ordered.length;
    }

    const pending = new Map();

    recoveries = [];

    ordered.forEach((e, i) => {

        if (!e.id) return;

        if (e.type === 'Comando' &&
            /^SIMULAR_/.test(e.message)) {

            pending.set(e.id, e.date);
        }

        if (e.type === 'Desconexión') {
            pending.delete(e.id);
        }

        if (e.type === 'Recuperado') {

            const began = pending.get(e.id);

            if (i >= sessionFrom) {

                recoveries.push(

                    began
                        ? Math.max(0, (e.date - began) / 1000)
                        : null
                );

                const a = agents[e.id - 1];

                if (a &&
                    a.busy &&
                    e.date.getTime() >= a.start - 1000) {

                    a.busy = false;
                }
            }

            pending.delete(e.id);
        }

    });

    events = ordered.slice().reverse();

    historyOK = true;

    renderHistory();
}

// ==========================================
// ENVIAR COMANDOS AL BACKEND JAVA
// ==========================================

async function simulate(a, mode) {

    if (a.busy || !online ||
        a.state !== 'normal') {

        return;
    }

    a.busy = true;
    a.start = Date.now();

    render();

    try {

        const res = await fetch(

            `/api/comando/${a.id}/${mode === 'fall'
                ? 'caida'
                : 'anomalia'}`,

            {
                method: 'POST',
                signal: AbortSignal.timeout(5000)
            }
        );

        if (!res.ok) {

            throw new Error(await res.text());
        }

    } catch (e) {

        a.busy = false;

        render();

        alert(
            'No se pudo confirmar el comando: ' + e.message
        );
    }
}

// ==========================================
// CONSULTAR DATOS REALES DEL SERVIDOR JAVA
// ==========================================

async function refresh() {

    try {

        const res = await fetch('/api/agentes', {
            cache: 'no-store',
            signal: AbortSignal.timeout(5000)
        });

        if (!res.ok) {

            throw new Error('HTTP ' + res.status);
        }

        const data = await res.json();

        if (!Array.isArray(data)) {

            throw new Error('Respuesta inválida');
        }

        setOnline(true);

        agents.forEach(a => {

            const row = data.find(x => x.id === a.id);

            const old = a.state;

            a.state = ({

                NORMAL: 'normal',
                ANOMALO: 'anomaly',
                INACTIVO: 'inactive',
                DESCONECTADO: 'disconnected',
                CONECTADO: 'waiting',
                ESPERANDO: 'waiting'

            })[row?.estado] || 'waiting';

            const d = row?.datos;

            a.data = d

                ? {
                    temp: d.temperatura,
                    hum: d.humedad,
                    pres: d.presion
                  }

                : null;

            if (d?.timestamp &&
                d.timestamp !== a.stamp &&
                ['normal', 'anomaly'].includes(a.state)) {

                a.stamp = d.timestamp;

                const dt = new Date(d.timestamp);

                a.last = isNaN(dt) ? null : dt;

                a.points.push({
                    data: a.data,
                    date: a.last
                });

            } else if (

                ['inactive', 'disconnected']
                    .includes(a.state) &&

                old !== a.state

            ) {

                a.points.push({
                    data: null,
                    date: new Date()
                });
            }

            // Conservar las últimas 20 lecturas.

            const limite = Date.now() - 40000;
            a.points = a.points.filter(p =>p.date && p.date.getTime() >= limite);

            if (a.busy && (

                a.state === 'disconnected' ||

                (
                    a.state === 'normal' &&
                    ['inactive', 'anomaly'].includes(old)
                ) ||

                Date.now() - a.start > 25000

            )) {

                a.busy = false;
            }

        });

    } catch (e) {

        setOnline(false);

        console.warn(e);
    }

    // Obtener el historial persistente.

    try {

        const r = await fetch('/api/historial', {

            cache: 'no-store',
            signal: AbortSignal.timeout(5000)

        });

        if (!r.ok) {

            throw new Error('HTTP ' + r.status);
        }

        ingestHistory(await r.text());

    } catch (e) {

        historyOK = false;

        $('eventCount').textContent =
            'Historial no disponible · se conservan los últimos eventos cargados';

        console.warn(e);
    }

    render();

    setTimeout(refresh, 1000);
}

// ==========================================
// CREACIÓN DE TARJETAS DE AGENTES
// ==========================================

$('agentCards').innerHTML = agents.map(a => `

    <article class="card agent">

        <div class="agent-title">

            <div class="agent-name">

                <div class="agent-icon">

                    <svg class="icon">
                        <use href="#server"/>
                    </svg>

                </div>

                <div>
                    <h3>Agente 0${a.id}</h3>
                    <p class="sub">127.0.0.1:${5000 + a.id}</p>
                </div>

            </div>

            <div id="s${a.id}"></div>

        </div>

        <div class="readings">

            <div class="reading">
                <p>Temperatura</p>
                <strong>
                    <span id="vtemp${a.id}"></span>
                    <small>°C</small>
                </strong>
            </div>

            <div class="reading">
                <p>Humedad</p>
                <strong>
                    <span id="vhum${a.id}"></span>
                    <small>%</small>
                </strong>
            </div>

            <div class="reading">
                <p>Presión atmosférica</p>
                <strong>
                    <span id="vpres${a.id}"></span>
                    <small>hPa</small>
                </strong>
            </div>

        </div>

        <div class="actions">

            <button class="fall" id="f${a.id}">
                Simular caída
            </button>

            <button class="fault" id="a${a.id}">
                Simular anomalía
            </button>

        </div>

        <p class="agent-note" id="note${a.id}"></p>

    </article>

`).join('');

// ==========================================
// HISTORIAL Y FILTROS
// ==========================================

function localDay(d) {

    return d.getFullYear() + '-' +

        String(d.getMonth() + 1).padStart(2, '0') + '-' +

        String(d.getDate()).padStart(2, '0');
}

function historyRow(e, full) {

    return `

        <tr>

            <td class="num">
                ${full
                    ? e.date.toLocaleDateString('es-PE') + ' '
                    : ''}

                ${time(e.date)}
            </td>

            <td>
                ${e.id ? `Agente 0${e.id}` : "—"}
            </td>

            <td>
                ${eventBadge(e.type)}
            </td>

            <td class="history-message">
                ${esc(e.message)}
            </td>

        </tr>
    `;
}

function validDates() {

    return !$('dateFrom').value ||
           !$('dateTo').value ||
           $('dateFrom').value <= $('dateTo').value;
}

function filteredEvents() {

    let from = $('dateFrom').value;
    let to = $('dateTo').value;

    if (!validDates()) return [];

    return events.filter(e => {

        let day = localDay(e.date);

        return (

            (
                $('agentFilter').value === 'all' ||
                String(e.id) === $('agentFilter').value
            ) &&

            (
                $('typeFilter').value === 'all' ||
                e.type === $('typeFilter').value
            ) &&

            (!from || day >= from) &&

            (!to || day <= to)

        );
    });
}

const emptyRow = `
    <tr>
        <td colspan="4" class="empty">
            No hay eventos con estos filtros.
        </td>
    </tr>
`;

function renderHistory() {

    const filtered = filteredEvents();

    $('recentRows').innerHTML = events

        .slice(0, 4)
        .map(e => historyRow(e, false))
        .join('') || emptyRow;

    $('historyRows').innerHTML = filtered

        .map(e => historyRow(e, true))
        .join('') || emptyRow;

    $('eventCount').textContent =
        filtered.length + ' eventos registrados';

    $('dateError').hidden = validDates();

    $('dateError').textContent =
        'La fecha inicial no puede ser posterior a la final.';

    $('export').disabled =
    $('report').disabled = !validDates();
}

[
    'agentFilter',
    'typeFilter',
    'dateFrom',
    'dateTo'

].forEach(id => {

    $(id).onchange = renderHistory;
});

$('today').onclick = () => {

    $('dateFrom').value =
    $('dateTo').value = localDay(new Date());

    renderHistory();
};

$('clearDates').onclick = () => {

    $('dateFrom').value =
    $('dateTo').value = '';

    renderHistory();
};

// ==========================================
// EXPORTAR CSV
// ==========================================

$('export').onclick = () => {

    const quote = v => '"' +

        String(v)
            .replace(/^[=+@-]/, m => "'" + m)
            .replace(/"/g, '""')

        + '"';

    let data = 'Fecha;Agente;Evento;Detalle\n' +

        filteredEvents().map(e => [

            e.date.toLocaleString('es-PE'),
            e.id,
            e.type,
            e.message

        ].map(quote).join(';')).join('\n');

    let url = URL.createObjectURL(

        new Blob(['\ufeff' + data], {
            type: 'text/csv;charset=utf-8'
        })

    );

    let a = document.createElement('a');

    a.href = url;

    a.download = 'ecomonitor_eventos_' +
        localDay(new Date()) + '.csv';

    a.click();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
};

// ==========================================
// GENERAR REPORTE
// ==========================================

$('report').onclick = () => {

    if (!validDates()) return;

    const rows = filteredEvents();

    const label = v => v

        ? v.split('-').reverse().join('/')
        : 'Sin límite';

    $('reportPeriod').textContent =

        'Desde: ' + label($('dateFrom').value) +

        ' · Hasta: ' + label($('dateTo').value) +

        ' · ' + $('agentFilter').selectedOptions[0].textContent +

        ' · ' + $('typeFilter').selectedOptions[0].textContent;

    const count = t => rows.filter(
        e => e.type === t
    ).length;

    $('reportKpis').innerHTML = [

        ['Eventos', rows.length],

        ['Alertas', count('Alerta')],

        [
            'Acciones correctivas',

            rows.filter(e =>

                e.type === 'Comando' &&

                ['REACTIVAR', 'RECALIBRAR']
                    .includes(e.message)

            ).length
        ],

        ['Recuperaciones', count('Recuperado')]

    ].map(([k, v]) => `

        <div>
            <small>${k}</small>
            <strong>${v}</strong>
        </div>

    `).join('');

    $('reportRows').innerHTML = rows

        .map(e => historyRow(e, true))
        .join('') || emptyRow;

    $('reportFoot').textContent =

        'Generado: ' +

        new Date().toLocaleString('es-PE') +

        ' · Fuente: historial del servidor central.';

    $('reportDialog').showModal();
};

$('closeReport').onclick = () => {

    $('reportDialog').close();
};

$('printReport').onclick = () => {

    window.print();
};

// ==========================================
// GRÁFICAS EN TIEMPO REAL
// ==========================================


function drawChart() {

    const k = $('measure').value;

    const ahora = Date.now();
    const ventana = 40000;
    const inicio = ahora - ventana;

    // Eliminar las mediciones antiguas.

    agents.forEach(a => {

        a.points = a.points.filter(p =>
            p.date && p.date.getTime() >= inicio
        );

    });

    const values = agents.flatMap(a =>

        a.points
            .map(p => p.data?.[k])
            .filter(v => Number.isFinite(v))

    );

    const base = {
        temp: [15, 40],
        hum: [30, 90],
        pres: [980, 1040]
    }[k];

    const min = Math.min(base[0], ...values);
    const max = Math.max(base[1], ...values);

    const span = max - min;

    const y = v => 20 + 200 * (max - v) / span;

    // Posición horizontal basada en el tiempo real.

    const x = fecha =>
        65 + ((fecha.getTime() - inicio) / ventana) * 805;

    let svg = '';

    svg += `
        <defs>
            <clipPath id="chartArea">
                <rect x="65" y="20"
                      width="805" height="200"/>
            </clipPath>
        </defs>
    `;

    // Eje vertical.

    for (let j = 0; j <= 4; j++) {

        const v = max - j * span / 4;

        svg += `
            <line
                x1="65"
                y1="${y(v)}"
                x2="870"
                y2="${y(v)}"
            />

            <text
                x="53"
                y="${y(v) + 4}"
                text-anchor="end"
            >
                ${v.toFixed(0)}
            </text>
        `;
    }

    const colors = [
        '#528cba',
        '#49a68d',
        '#9a85bd'
    ];

    // Dibujar las mediciones de cada agente.

    agents.forEach((a, j) => {

        let path = '';
        let anterior = null;

        a.points.forEach(p => {

            if (!p.data ||
                !Number.isFinite(p.data[k])) {

                anterior = null;
                return;
            }

            // Interrumpir la línea si hubo
            // ausencia de mediciones.

            const continuidad =
                anterior !== null &&
                p.date.getTime() - anterior <= 3500;

            path +=

                (continuidad ? ' L' : ' M') +

                x(p.date).toFixed(2) + ' ' +

                y(p.data[k]).toFixed(2);

            anterior = p.date.getTime();

        });

        svg += `
            <path
                d="${path}"
                fill="none"
                stroke="${colors[j]}"
                stroke-width="2.5"
                stroke-linecap="round"
                stroke-linejoin="round"
                clip-path="url(#chartArea)"
            />
        `;

        // Mostrar la última medición disponible.

        const ultimo = a.points[a.points.length - 1];

        if (ultimo?.data &&
            Number.isFinite(ultimo.data[k])) {

            svg += `
                <circle
                    cx="${x(ultimo.date)}"
                    cy="${y(ultimo.data[k])}"
                    r="3"
                    fill="${colors[j]}"
                    clip-path="url(#chartArea)"
                />
            `;
        }

    });

    // Eje horizontal basado en segundos.

    for (let j = 0; j <= 4; j++) {

        const segundos = 40 - j * 10;

        svg += `
            <text
                x="${65 + j * 805 / 4}"
                y="246"
                text-anchor="${j === 0
                    ? 'start'
                    : j === 4 ? 'end' : 'middle'}"
            >
                ${j === 4
                    ? 'Ahora'
                    : '−' + segundos + ' s'}
            </text>
        `;
    }

    $('chart').innerHTML = svg;
}


// ==========================================
// INICIALIZACIÓN DEL SISTEMA
// ==========================================

agents.forEach(a => {

    $('f' + a.id).onclick = () =>
        simulate(a, 'fall');

    $('a' + a.id).onclick = () =>
        simulate(a, 'anomaly');

});

render();
renderHistory();
refresh();
setInterval(drawChart, 1000);
