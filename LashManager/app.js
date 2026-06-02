const API_BASE = "http://localhost:5253/api";
let appData = {clients:[], appointments:[], services:[], inventory:[], expenses:[]};
let currentCalDate = new Date();
let currentDateState = null;
const monthNamesPL = ["Styczeń", "Luty", "Marzec", "Kwiecień", "Maj", "Czerwiec", "Lipiec", "Sierpień", "Wrzesień", "Październik", "Listopad", "Grudzień"];
let isRegisterMode = false;

document.addEventListener("DOMContentLoaded", () => {
    checkSession(); 
});

function getToken() { return localStorage.getItem('jwt_token'); }
function setToken(token) { localStorage.setItem('jwt_token', token); }
function removeToken() { localStorage.removeItem('jwt_token'); }

async function apiFetch(endpoint, options = {}) {
    const token = getToken();
    const headers = {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        ...(options.headers || {})
    };
    
    try {
        const response = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
        
        if (response.status === 401) {
            removeToken();
            location.reload();
            return {};
        }
        
        if (!response.ok) {
            let errorMsg = `API Error: ${response.status} ${response.statusText}`;
            try {
                const errorData = await response.json();
                if (errorData.message) errorMsg = errorData.message;
            } catch (e) {}
            throw new Error(errorMsg);
        }
        
        const text = await response.text();
        return text ? JSON.parse(text) : {};
    } catch (e) {
        console.error(`apiFetch error on ${endpoint}:`, e);
        throw e;
    }
}

function checkSession() {
    if (getToken()) {
        showApp();
    } else {
        document.getElementById('auth-view').style.display = 'flex';
        document.getElementById('splash-screen').style.display = 'none'; 
    }
}

function showApp() {
    document.getElementById('auth-view').style.display = 'none';
    document.getElementById('main-header').style.display = 'flex';
    document.getElementById('main-nav').style.display = 'flex';
    document.getElementById('app-container').style.display = 'block';

    const splash = document.getElementById('splash-screen');
    const openEye = document.getElementById('splash-open');
    const closedEye = document.getElementById('splash-closed');
    
    if (sessionStorage.getItem('seenSplash')) { 
        splash.style.display = 'none'; 
    } else { 
        splash.style.display = 'flex';
        sessionStorage.setItem('seenSplash', 'true'); 
        setTimeout(() => { 
            openEye.style.display = 'none'; 
            closedEye.style.display = 'block'; 
            setTimeout(() => { 
                splash.classList.add('fade-out'); 
                setTimeout(() => { splash.style.display = 'none'; }, 500); 
            }, 400); 
        }, 800); 
    }

    const d = new Date(); 
    document.getElementById('header-date').innerHTML = `<span id="h-date-text">${d.toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' })}</span>`;
    
    loadData(); 
    initSummarySelectors();

    const s = document.getElementById('a-client-search'); 
    if(s) { 
        s.addEventListener('input', (e) => filterClientsForAppoint(e.target.value)); 
        s.addEventListener('focus', (e) => filterClientsForAppoint(e.target.value)); 
    }
    document.addEventListener('click', e => { 
        if(!e.target.closest('#a-client-search') && !e.target.closest('#a-client-results')) { 
            const r = document.getElementById('a-client-results'); if(r) r.style.display='none'; 
        } 
    });
}

function toggleAuth(mode) {
    isRegisterMode = (mode === 'register');
    const btn = document.getElementById('btn-auth-action');
    const tLogin = document.getElementById('tab-login');
    const tReg = document.getElementById('tab-register');
    const msg = document.getElementById('auth-msg');
    
    msg.innerText = '';

    if (isRegisterMode) {
        btn.innerText = "Zarejestruj się";
        btn.style.background = "var(--primary-dark)";
        tReg.style.borderBottom = "2px solid var(--primary)";
        tReg.style.color = "var(--primary)";
        tLogin.style.borderBottom = "none";
        tLogin.style.color = "var(--text-muted)";
    } else {
        btn.innerText = "Zaloguj się";
        btn.style.background = "var(--primary)";
        tLogin.style.borderBottom = "2px solid var(--primary)";
        tLogin.style.color = "var(--primary)";
        tReg.style.borderBottom = "none";
        tReg.style.color = "var(--text-muted)";
    }
}

async function performLogin() {
    const l = document.getElementById('auth-login').value;
    const p = document.getElementById('auth-pass').value;
    const msg = document.getElementById('auth-msg');
    
    if (!l || !p) { msg.innerText = "Wpisz login i hasło"; return; }

    const endpoint = isRegisterMode ? '/Auth/register' : '/Auth/login';
    
    try {
        const response = await fetch(`${API_BASE}${endpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: l, password: p })
        });
        
        if (response.ok) {
            if (isRegisterMode) {
                alert("Konto założone! Teraz możesz się zalogować.");
                toggleAuth('login');
                document.getElementById('auth-pass').value = '';
            } else {
                const data = await response.json();
                setToken(data.token);
                location.reload();
            }
        } else {
            msg.innerText = "Błąd logowania. Sprawdź dane.";
        }
    } catch (e) {
        msg.innerText = "Błąd połączenia z serwerem.";
        console.error(e);
    }
}

function performLogout() {
    if(confirm("Czy na pewno chcesz się wylogować?")) {
        removeToken();
        location.reload();
    }
}

function showToast(message) {
    const toast = document.getElementById('toast-notification');
    toast.innerText = message;
    toast.classList.add('show');
    setTimeout(() => { toast.classList.remove('show'); }, 3000);
}

let currentConfirmCallback = null;
function openConfirmModal(msg, callback) { document.getElementById('confirm-msg').innerText = msg; currentConfirmCallback = callback; document.getElementById('confirmModal').style.display = 'block'; }
function closeConfirmModal() { document.getElementById('confirmModal').style.display = 'none'; currentConfirmCallback = null; }
function confirmActionYes() { if (currentConfirmCallback) currentConfirmCallback(); closeConfirmModal(); }

function generateReminder() {
    const dateVal = document.getElementById('a-date').value;
    const timeVal = document.getElementById('a-time').value;
    if(!dateVal || !timeVal) { showToast("Wybierz datę i godzinę!"); return; }
    const appDate = new Date(dateVal);
    const today = new Date();
    const tomorrow = new Date();
    tomorrow.setDate(today.getDate() + 1);
    const isTomorrow = appDate.toDateString() === tomorrow.toDateString();
    let dateText = "";
    if (isTomorrow) { dateText = `jutro o ${timeVal}`; } 
    else { const day = String(appDate.getDate()).padStart(2, '0'); const month = String(appDate.getMonth() + 1).padStart(2, '0'); dateText = `dnia ${day}.${month} o ${timeVal}`; }
    const message = `Hej piękna! 🌸 Przypominam o naszej wizycie ${dateText}! Mam nadzieję, że wszystko aktualne! 🥰 Do zobaczenia 💖`;
    navigator.clipboard.writeText(message).then(() => { showToast("Skopiowano przypomnienie!"); }).catch(err => { console.error('Błąd kopiowania', err); showToast("Błąd kopiowania :("); });
}

async function loadData() {
    try { 
        const clientsRes = await apiFetch('/Clients');
        const servicesRes = await apiFetch('/Services');
        const appsRes = await apiFetch('/Appointments');
        
        appData.clients = Array.isArray(clientsRes) ? clientsRes : [];
        appData.services = Array.isArray(servicesRes) ? servicesRes : [];
        appData.appointments = Array.isArray(appsRes) ? appsRes : [];
        
        refreshUI(); 
        loadExternalApis();
    } catch(e) { 
        console.error("Błąd pobierania danych z C#", e); 
    }
}

async function loadExternalApis() {
    try {
        const weather = await apiFetch('/ExternalApi/weather');
        const dSpan = document.getElementById('h-date-text');
        if (dSpan && weather.temperature) {
            const d = new Date();
            const dateText = d.toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' });
            dSpan.innerHTML = `${dateText} <span style="color:var(--primary); font-size: 0.85rem; margin-left: 10px;">🌤️ ${weather.temperature}°C, 💧 ${weather.humidity}%</span>`;
        }
        
        const rates = await apiFetch('/ExternalApi/currency');
        const profitMain = document.getElementById('profit-val-main');
        if (profitMain && rates.eur) {
            const pln = parseFloat(profitMain.innerText) || 0;
            const eur = (pln / rates.eur).toFixed(2);
            profitMain.innerHTML = `${pln.toFixed(2)} PLN <span style="font-size: 0.8rem; color: #888;">(~${eur} €)</span>`;
        }
    } catch(e) {}
}

function refreshUI() { renderDashboard(); renderCalendar(currentCalDate); renderClients(); renderFinances(); renderSettings(); if(currentDateState) renderTimeline(currentDateState); }
function showView(id, el) { document.querySelectorAll('.view-section').forEach(e => e.classList.remove('active')); document.getElementById(id).classList.add('active'); if(el) { document.querySelectorAll('.nav-item').forEach(e => e.classList.remove('active')); el.classList.add('active'); } const titles = {'dashboard':'Pulpit', 'calendar':'Kalendarz', 'clients':'Klientki', 'finances':'Finanse', 'more':'Menu'}; if(titles[id]) document.getElementById('page-title').innerText = titles[id]; window.scrollTo(0,0); }
function showSubView(id) { document.querySelectorAll('.view-section').forEach(e => e.classList.remove('active')); document.getElementById(id).classList.add('active'); window.scrollTo(0,0); }

function renderTimeline(dateStr) {
    const container = document.getElementById('timeline-container'); const allDayContainer = document.getElementById('all-day-container'); container.innerHTML = ''; allDayContainer.innerHTML = '';
    const startHour = 7; const endHour = 23; const hourHeight = 60; 
    for (let h = startHour; h < endHour; h++) { const div = document.createElement('div'); div.className = 'timeline-hour'; div.style.top = ((h - startHour) * hourHeight) + 'px'; div.innerHTML = `<span>${h}:00</span>`; container.appendChild(div); }
    const todayStr = new Date().toISOString().split('T')[0];
    if (dateStr === todayStr) { const now = new Date(); const h = now.getHours(); const m = now.getMinutes(); if (h >= startHour && h < endHour) { const top = ((h - startHour) * hourHeight) + ((m / 60) * hourHeight); const line = document.createElement('div'); line.className = 'current-time-line'; line.style.top = top + 'px'; container.appendChild(line); } }
    const dayApps = appData.appointments.filter(a => a.date === dateStr);
    dayApps.forEach(app => {
        if(app.clientId === 'BLOCKER' || app.clientId === 'BLOCKER-ALL') return;
        const timeParts = (app.time || "12:00").split(':'); const h = parseInt(timeParts[0]); const m = parseInt(timeParts[1]);
        let durationMin = 90; let typeClass = 'type-inne'; 
        
        let hasNew = false; let hasRefill = false;
        if (app.serviceName) { 
            const sNames = app.serviceName.split(', ');
            sNames.forEach(sName => { 
                const serviceDef = appData.services.find(s => s.name === sName); 
                if (serviceDef) { 
                    if(serviceDef.category === 'nowe') hasNew = true; 
                    if(serviceDef.category === 'uzupelnienie') hasRefill = true; 
                } 
            }); 
        }
        if (hasNew) typeClass = 'type-nowe'; else if (hasRefill) typeClass = 'type-uzupelnienie'; else typeClass = 'type-inne';
        
        const top = ((h - startHour) * hourHeight) + ((m / 60) * hourHeight); const height = (durationMin / 60) * hourHeight;
        const el = document.createElement('div'); el.className = `timeline-event ${typeClass}`; el.style.top = top + 'px'; el.style.height = height + 'px';
        const client = appData.clients.find(c => c.id === app.clientId); const clientName = client ? client.name + ' ' + client.surname : 'Nieznany';
        const endDate = new Date(2000, 0, 1, h, m + durationMin); const endStr = endDate.toLocaleTimeString('pl-PL', {hour: '2-digit', minute:'2-digit'});
        const servicesList = app.serviceName || 'Brak usług';
        const noteHtml = app.notes ? `<div class="event-note" style="margin-top:2px; font-style:italic; border-top:1px solid rgba(0,0,0,0.05); padding-top:2px; font-size:0.7rem;">${app.notes}</div>` : '';
        el.innerHTML = `<strong>${clientName}</strong><div class="event-services" style="font-size:0.75rem; font-weight:500; opacity:0.9; margin-bottom:2px;">${servicesList}</div><small>${app.time} - ${endStr} (${app.price}zł)</small>${noteHtml}`; el.onclick = () => openAppointmentModal(app); 
        container.appendChild(el);
    });
}

function renderCalendar(d) {
    const grid = document.getElementById('calendar-grid'); grid.innerHTML = '';
    document.getElementById('cal-month-name').innerText = monthNamesPL[d.getMonth()] + " " + d.getFullYear();
    const y = d.getFullYear(), m = d.getMonth(), firstDay = new Date(y, m, 1).getDay(), daysInMonth = new Date(y, m + 1, 0).getDate();
    const startOffset = firstDay === 0 ? 6 : firstDay - 1; 
    for(let i=0; i<startOffset; i++) grid.innerHTML += '<div></div>';
    for(let day=1; day<=daysInMonth; day++) {
        const dateStr = `${y}-${String(m+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
        const hasVisit = appData.appointments.some(a => a.date === dateStr);
        const el = document.createElement('div');
        el.className = `day ${hasVisit ? 'has-event' : ''}`; el.innerText = day;
        if(currentDateState === dateStr) el.classList.add('active'); el.onclick = () => selectDate(dateStr, el);
        grid.appendChild(el);
    }
}

function changeMonth(delta) { currentCalDate.setMonth(currentCalDate.getMonth() + delta); renderCalendar(currentCalDate); }
function selectDate(dateStr, el) { document.querySelectorAll('.day').forEach(d => d.classList.remove('active')); if(el) el.classList.add('active'); currentDateState = dateStr; document.getElementById('day-details').style.display = 'block'; document.getElementById('selected-date-title').innerText = dateStr; renderTimeline(dateStr); }

function renderDashboard() {
    const now = new Date(); let inc = 0, count = 0;
    appData.appointments.forEach(a => { const ad = new Date(a.date); if(ad.getMonth() === now.getMonth() && ad.getFullYear() === now.getFullYear()) { inc += parseFloat(a.price || 0); count++; } });
    document.getElementById('income-val').innerText = inc + " zł"; document.getElementById('count-val').innerText = count;
    const l = document.getElementById('dashboard-visits'); l.innerHTML = '';
    const upcoming = appData.appointments.filter(a => new Date(a.date + 'T' + (a.time||'00:00')) >= now).sort((a,b) => new Date(a.date + 'T' + a.time) - new Date(b.date + 'T' + b.time)).slice(0, 5);
    if(upcoming.length === 0) l.innerHTML = '<p style="color:#999;text-align:center;padding:20px;">Brak nadchodzących wizyt.</p>';
    upcoming.forEach(a => { const c = appData.clients.find(x => x.id == a.clientId); const div = document.createElement('div'); div.className = 'list-item has-status'; div.innerHTML = `<div><strong>${c ? c.name+' '+c.surname : '???'}</strong><small>${a.date}, godz. ${a.time}</small></div><div style="font-weight:bold; color:var(--primary)">${a.price} zł</div>`; div.onclick = () => openAppointmentModal(a); l.appendChild(div); });
}

function renderClients() { const list = document.getElementById('clients-list'); list.innerHTML = ''; const term = document.getElementById('client-search').value.toLowerCase(); appData.clients.filter(c => !c.archived && (c.name.toLowerCase().includes(term) || c.surname.toLowerCase().includes(term))).forEach(c => { const div = document.createElement('div'); div.className = 'list-item'; div.innerHTML = `<div><strong>${c.name} ${c.surname}</strong><small>${c.ig || ''} ${c.isModel ? '<span class="tag model">Modelka</span>' : ''}</small></div>`; div.onclick = () => openClientModal(c); list.appendChild(div); }); }
function filterClientsForAppoint(term) { const res = document.getElementById('a-client-results'); res.innerHTML = ''; if(term.length < 1) { res.style.display = 'none'; return; } const filtered = appData.clients.filter(c => !c.archived && (c.name.toLowerCase().includes(term.toLowerCase()) || c.surname.toLowerCase().includes(term.toLowerCase()))); if(filtered.length > 0) { res.style.display = 'block'; filtered.forEach(c => { const div = document.createElement('div'); div.className = 'search-item'; div.innerText = c.name + ' ' + c.surname; div.onclick = () => { document.getElementById('a-client-search').value = c.name + ' ' + c.surname; document.getElementById('a-client-id').value = c.id; res.style.display = 'none'; }; res.appendChild(div); }); } else res.style.display = 'none'; }

function renderFinances() { const now = new Date(); let incM = 0; appData.appointments.forEach(a => { const d = new Date(a.date); if(d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()) incM += parseFloat(a.price||0); }); document.getElementById('profit-val-main').innerText = incM + ' zł'; }

function renderSettings() { const c = document.getElementById('settings-services-list'); if(!c) return; c.innerHTML = ''; const cats = {'nowe':'Nowe Założenie', 'uzupelnienie':'Uzupełnienie', 'inne':'Inne'}; for(const [key, label] of Object.entries(cats)) { const items = appData.services.filter(s => s.category === key); if(items.length > 0) { const h = document.createElement('h5'); h.style.marginTop='15px'; h.innerText = label; c.appendChild(h); items.forEach(s => { const div = document.createElement('div'); div.className='list-item'; div.innerHTML = `<div><strong>${s.name}</strong><small>${s.duration || 90} min</small></div><span>${s.price} zł</span>`; div.onclick = () => openServiceModal(s); c.appendChild(div); }); } } }

function initSummarySelectors(){ const sm = document.getElementById('sum-month'); if(sm && sm.children.length===0) monthNamesPL.forEach((m,i)=>{const o=document.createElement('option'); o.value=i; o.innerText=m; if(i===new Date().getMonth()) o.selected=true; sm.appendChild(o);}); const sy = document.getElementById('sum-year'); if(sy && sy.children.length===0) for(let y=new Date().getFullYear(); y>=2024; y--){const o=document.createElement('option'); o.value=y; o.innerText=y; sy.appendChild(o);} }

function openClientModal(c=null) { document.getElementById('clientModal').style.display='block'; if(c) { document.getElementById('c-id').value = c.id; document.getElementById('c-name').value = c.name; document.getElementById('c-surname').value = c.surname; document.getElementById('c-ig').value = c.ig || ''; document.getElementById('c-model').checked = (c.isModel == true || c.isModel == "true"); document.getElementById('c-survey').checked = (c.hasSurvey == true || c.hasSurvey == "true"); document.getElementById('c-notes').value = c.notes || ''; document.getElementById('btn-del-client').style.display = 'block'; } else { document.getElementById('c-id').value = ''; document.getElementById('c-name').value = ''; document.getElementById('c-surname').value = ''; document.getElementById('c-ig').value = ''; document.getElementById('c-model').checked = false; document.getElementById('c-survey').checked = false; document.getElementById('c-notes').value = ''; document.getElementById('btn-del-client').style.display = 'none'; } }
async function saveClient() { 
    try {
        const id = document.getElementById('c-id').value;
        const name = document.getElementById('c-name').value;
        const surname = document.getElementById('c-surname').value;
        if(!name || !surname) { showToast('Wpisz imię i nazwisko'); return; }
        const d = { 
            name: name, 
            surname: surname, 
            ig: document.getElementById('c-ig').value, 
            isModel: document.getElementById('c-model').checked, 
            hasSurvey: document.getElementById('c-survey').checked, 
            notes: document.getElementById('c-notes').value,
            archived: false
        };
        if (id) d.id = id;
        const url = id ? `/Clients/${id}` : '/Clients';
        const response = await apiFetch(url, { method: id ? 'PUT' : 'POST', body: JSON.stringify(d) });
        showToast('Profil zapisany!');
        closeModal('clientModal'); 
        loadData(); 
    } catch(e) {
        console.error('Błąd saveClient:', e);
        showToast('Błąd: ' + e.message);
    }
}
function deleteClient() { openConfirmModal("Czy na pewno chcesz usunąć klientkę?", async () => { try { await apiFetch(`/Clients/${document.getElementById('c-id').value}`, {method:'DELETE'}); showToast('Klientka usunięta'); closeModal('clientModal'); loadData(); } catch(e) { console.error('Błąd deleteClient:', e); showToast('Błąd: ' + e.message); } }); }

function openAppointmentModal(v=null, defaultDate=null) { document.getElementById('appointModal').style.display='block'; const cont = document.getElementById('services-list-container'); cont.innerHTML = ''; appData.services.forEach(s => { cont.innerHTML += `<label class="checkbox-row"><input type="checkbox" class="svc-chk" data-price="${s.price}" data-name="${s.name}" onchange="calcTotal()"> ${s.name} (${s.price}zł)</label>`; }); if(v) { document.getElementById('a-id').value = v.id; document.getElementById('a-date').value = v.date; document.getElementById('a-time').value = v.time; document.getElementById('a-client-id').value = v.clientId; const c = appData.clients.find(x=>x.id==v.clientId); document.getElementById('a-client-search').value = c ? c.name+' '+c.surname : ''; document.getElementById('a-notes').value = v.notes || ''; document.getElementById('btn-del-appoint').style.display='block'; if(v.serviceName) v.serviceName.split(', ').forEach(sn => { const el = document.querySelector(`.svc-chk[data-name="${sn}"]`); if(el) el.checked=true; }); calcTotal(); } else { document.getElementById('a-id').value = ''; document.getElementById('a-date').value = defaultDate || new Date().toISOString().split('T')[0]; document.getElementById('a-time').value = '12:00'; document.getElementById('a-client-id').value = ''; document.getElementById('a-client-search').value = ''; document.getElementById('a-notes').value = ''; document.getElementById('a-total').innerText = '0'; document.getElementById('btn-del-appoint').style.display='none'; document.querySelectorAll('.svc-chk').forEach(e => e.checked=false); } }
function calcTotal() { let t = 0; document.querySelectorAll('.svc-chk:checked').forEach(e => t += parseFloat(e.getAttribute('data-price'))); document.getElementById('a-total').innerText = t; }
async function saveAppointment() { 
    try {
        const sv = []; document.querySelectorAll('.svc-chk:checked').forEach(e => sv.push(e.getAttribute('data-name'))); 
        const id = document.getElementById('a-id').value;
        const clientId = document.getElementById('a-client-id').value;
        const date = document.getElementById('a-date').value;
        const time = document.getElementById('a-time').value;
        if(!clientId) { showToast('Wybierz klientkę'); return; }
        if(!date || !time) { showToast('Wybierz datę i godzinę'); return; }
        const d = { 
            date: date, 
            time: time, 
            clientId: clientId, 
            price: parseFloat(document.getElementById('a-total').innerText) || 0, 
            notes: document.getElementById('a-notes').value, 
            serviceName: sv.join(', ') 
        }; 
        if (id) d.id = id;
        const url = id ? `/Appointments/${id}` : '/Appointments';
        await apiFetch(url, { method: id ? 'PUT' : 'POST', body: JSON.stringify(d) }); 
        showToast('Wizyta zapisana!');
        closeModal('appointModal'); 
        loadData(); 
    } catch(e) {
        console.error('Błąd saveAppointment:', e);
        showToast('Błąd: ' + e.message);
    }
}
function deleteAppointment() { openConfirmModal("Czy na pewno chcesz usunąć wizytę?", async () => { try { await apiFetch(`/Appointments/${document.getElementById('a-id').value}`, {method:'DELETE'}); showToast('Wizyta usunięta'); closeModal('appointModal'); loadData(); } catch(e) { console.error('Błąd deleteAppointment:', e); showToast('Błąd: ' + e.message); } }); }

function openServiceModal(s=null) { document.getElementById('serviceModal').style.display='block'; if(s) { document.getElementById('s-id').value = s.id; document.getElementById('s-name').value = s.name; document.getElementById('s-price').value = s.price; document.getElementById('s-duration').value = s.duration || 90; document.getElementById('s-category').value = s.category; document.getElementById('btn-del-service').style.display='block'; } else { document.getElementById('s-id').value = ''; document.getElementById('s-name').value = ''; document.getElementById('s-price').value = ''; document.getElementById('s-duration').value = 90; document.getElementById('s-category').value = 'nowe'; document.getElementById('btn-del-service').style.display='none'; } }
async function saveService() { 
    try {
        const id = document.getElementById('s-id').value;
        const name = document.getElementById('s-name').value;
        const price = parseFloat(document.getElementById('s-price').value);
        if(!name || !price) { showToast('Wpisz nazwę i cenę'); return; }
        const data = { 
            name: name, 
            price: price, 
            duration: parseInt(document.getElementById('s-duration').value) || 90, 
            category: document.getElementById('s-category').value 
        }; 
        if (id) data.id = id;
        const url = id ? `/Services/${id}` : '/Services';
        await apiFetch(url, { method: id ? 'PUT' : 'POST', body: JSON.stringify(data) }); 
        showToast('Usługa zapisana!');
        closeModal('serviceModal'); 
        loadData(); 
    } catch(e) {
        console.error('Błąd saveService:', e);
        showToast('Błąd: ' + e.message);
    }
}
function deleteService() { openConfirmModal("Czy na pewno usuńąć usługę?", async () => { try { await apiFetch(`/Services/${document.getElementById('s-id').value}`, {method:'DELETE'}); showToast('Usługa usunięta'); closeModal('serviceModal'); loadData(); } catch(e) { console.error('Błąd deleteService:', e); showToast('Błąd: ' + e.message); } }); }

function openBlockerModal(dateStr=null, blocker=null) { document.getElementById('blockerModal').style.display='block'; document.getElementById('b-date').value = dateStr; if(blocker) { document.getElementById('b-allday').checked = (blocker.clientId === 'BLOCKER-ALL'); document.getElementById('b-start').value = blocker.time || '12:00'; document.getElementById('b-end').value = blocker.notes ? blocker.notes.split('-')[0] : '13:00'; document.getElementById('b-desc').value = blocker.notes ? blocker.notes.split('-')[1] : ''; document.getElementById('btn-del-blocker').style.display = 'block'; } else { document.getElementById('b-allday').checked = false; document.getElementById('b-start').value = '12:00'; document.getElementById('b-end').value = '13:00'; document.getElementById('b-desc').value = ''; document.getElementById('btn-del-blocker').style.display = 'none'; } toggleBlockerTimeInputs(); }
function toggleBlockerTimeInputs() { const isAllDay = document.getElementById('b-allday').checked; document.getElementById('blocker-times').style.display = isAllDay ? 'none' : 'flex'; }
async function saveBlocker() { 
    try {
        const dateStr = document.getElementById('b-date').value; 
        if(!dateStr) { showToast('Wybierz datę'); return; }
        const isAllDay = document.getElementById('b-allday').checked; 
        const startTime = document.getElementById('b-start').value; 
        const endTime = document.getElementById('b-end').value; 
        const desc = document.getElementById('b-desc').value; 
        const blocker = { 
            date: dateStr, 
            time: isAllDay ? '00:00' : startTime, 
            clientId: isAllDay ? 'BLOCKER-ALL' : 'BLOCKER', 
            price: 0, 
            serviceName: '', 
            notes: isAllDay ? `ALL-${desc}` : `${endTime}-${desc}` 
        }; 
        await apiFetch('/Appointments', { method: 'POST', body: JSON.stringify(blocker) }); 
        showToast('Termin zablokowany!');
        closeModal('blockerModal'); 
        loadData(); 
    } catch(e) {
        console.error('Błąd saveBlocker:', e);
        showToast('Błąd: ' + e.message); 
    }
}
function deleteBlocker() { openConfirmModal("Usuńąć blokadę?", async () => { try { await apiFetch(`/Appointments/${document.getElementById('b-id').value}`, {method:'DELETE'}); showToast('Blokada usunięta'); closeModal('blockerModal'); loadData(); } catch(e) { console.error('Błąd deleteBlocker:', e); showToast('Błąd: ' + e.message); } }); }

function openExpenseModal(e=null) { document.getElementById('expenseModal').style.display='block'; if(e) { document.getElementById('e-title').value = e.title || ''; document.getElementById('e-amount').value = e.amount || ''; document.getElementById('e-date').value = e.date || new Date().toISOString().split('T')[0]; } else { document.getElementById('e-title').value = ''; document.getElementById('e-amount').value = ''; document.getElementById('e-date').value = new Date().toISOString().split('T')[0]; } }
async function saveExpense() { 
    try {
        const title = document.getElementById('e-title').value;
        const amount = parseFloat(document.getElementById('e-amount').value);
        const date = document.getElementById('e-date').value;
        if(!title || !amount || !date) { showToast('Wypełnij wszystkie pola'); return; } 
        const expense = {
            date: date,
            title: title,
            amount: amount
        };
        await apiFetch('/Expenses', { method: 'POST', body: JSON.stringify(expense) });
        showToast('Wydatek dodany!');
        closeModal('expenseModal');
        loadData();
    } catch(e) {
        console.error('Błąd saveExpense:', e);
        showToast('Błąd: ' + e.message);
    }
}

function openInventoryModal(inv=null) { document.getElementById('invModal').style.display='block'; if(inv) { document.getElementById('i-id').value = inv.id || ''; document.getElementById('i-name').value = inv.name || ''; document.getElementById('i-qty').value = inv.quantity || 1; } else { document.getElementById('i-id').value = ''; document.getElementById('i-name').value = ''; document.getElementById('i-qty').value = 1; } }
function triggerOpenInventory() { const id = document.getElementById('i-id').value; if(id) { appData.inventory = appData.inventory || []; const inv = appData.inventory.find(x => x.id === id); if(inv) { inv.opened = (inv.opened || 0) + 1; saveInventory(); } } }
async function saveInventory() { 
    try {
        const id = document.getElementById('i-id').value;
        const name = document.getElementById('i-name').value;
        const qty = parseInt(document.getElementById('i-qty').value);
        if(!name || !qty) { showToast('Wpisz nazwę i ilość'); return; }
        const inventory = {
            name: name,
            quantity: qty,
            opened: 0
        };
        if (id) inventory.id = id;
        const url = id ? `/Inventory/${id}` : '/Inventory';
        await apiFetch(url, { method: id ? 'PUT' : 'POST', body: JSON.stringify(inventory) });
        showToast('Produkt zapisany!');
        closeModal('invModal');
        loadData();
    } catch(e) {
        console.error('Błąd saveInventory:', e);
        showToast('Błąd: ' + e.message);
    }
}
function deleteInventory() { const id = document.getElementById('i-id').value; if(!id) return; openConfirmModal("Usuńąć produkt?", async () => { try { await apiFetch(`/Inventory/${id}`, {method:'DELETE'}); showToast('Produkt usunięty'); closeModal('invModal'); loadData(); } catch(e) { console.error('Błąd deleteInventory:', e); showToast('Błąd: ' + e.message); } }); }

function findFreeSlots() { const duration = parseInt(document.getElementById('fs-duration').value); const period = document.getElementById('fs-period').value; const slots = calculateFreeSlots(duration, period); displaySlots(slots); }
function calculateFreeSlots(durationMin, period) { const now = new Date(); let startDate = new Date(now); let endDate = new Date(now); switch(period) { case 'today': endDate.setDate(startDate.getDate() + 1); break; case 'tomorrow': startDate.setDate(startDate.getDate() + 1); endDate.setDate(startDate.getDate() + 1); break; case '3days': endDate.setDate(startDate.getDate() + 3); break; case 'week': endDate.setDate(startDate.getDate() + 7); break; case 'next_week': startDate.setDate(startDate.getDate() + 7); endDate.setDate(startDate.getDate() + 14); break; } const slots = []; for(let d = new Date(startDate); d < endDate; d.setDate(d.getDate() + 1)) { const dateStr = d.toISOString().split('T')[0]; const dayApps = appData.appointments.filter(a => a.date === dateStr && a.clientId !== 'BLOCKER' && a.clientId !== 'BLOCKER-ALL'); for(let h = 7; h < 22; h++) { for(let m = 0; m < 60; m += 30) { const timeStr = `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`; const endTime = new Date(2000, 0, 1, h, m + durationMin); const endTimeStr = endTime.toLocaleTimeString('pl-PL', {hour:'2-digit', minute:'2-digit'}); let isAvailable = true; dayApps.forEach(app => { const appTimeParts = app.time.split(':'); const appHour = parseInt(appTimeParts[0]); const appMin = parseInt(appTimeParts[1]); if(h === appHour && m < appMin + 120 && m + durationMin > appMin) isAvailable = false; }); if(isAvailable) slots.push({ date: dateStr, time: timeStr, endTime: endTimeStr }); } } } return slots; }
function displaySlots(slots) { const container = document.getElementById('slots-results-container'); const slotsList = document.getElementById('slots-list'); slotsList.innerHTML = ''; if(slots.length === 0) { container.style.display = 'none'; showToast('Brak wolnych terminów w tym okresie'); return; } const grouped = {}; slots.forEach(s => { if(!grouped[s.date]) grouped[s.date] = []; grouped[s.date].push(`${s.time}-${s.endTime}`); }); for(const [date, times] of Object.entries(grouped)) { const div = document.createElement('div'); div.style.marginBottom = '12px'; div.innerHTML = `<strong>${date}</strong><div style="font-size:0.9rem; color:var(--text-muted);">${times.join(', ')}</div>`; slotsList.appendChild(div); } const preview = document.getElementById('copy-preview'); preview.innerHTML = generateSlotMessage(slots.slice(0, 10)); container.style.display = 'block'; }
function generateSlotMessage(slots) { let msg = 'Hej! 💖 Mam wolne terminy:\n\n'; const grouped = {}; slots.forEach(s => { if(!grouped[s.date]) grouped[s.date] = []; grouped[s.date].push(`${s.time}`); }); for(const [date, times] of Object.entries(grouped)) { msg += `📅 ${date}: ${times.join(', ')}\n`; } msg += '\nZainteresowana? 🌸'; return msg.replace(/\n/g, '<br>'); }
function copySlotsToClipboard() { const text = document.getElementById('copy-preview').innerText; navigator.clipboard.writeText(text).then(() => { showToast('Skopiowano do schowka!'); }).catch(() => { showToast('Błąd kopiowania'); }); }

function renderSummary() { const monthVal = document.getElementById('sum-month').value; const yearVal = document.getElementById('sum-year').value; const month = parseInt(monthVal); const year = parseInt(yearVal); let income = 0, expenses = 0, newCount = 0, refillCount = 0, otherCount = 0; appData.appointments.forEach(a => { const d = new Date(a.date); if(d.getMonth() === month && d.getFullYear() === year && a.clientId !== 'BLOCKER' && a.clientId !== 'BLOCKER-ALL') { income += parseFloat(a.price || 0); if(a.serviceName) { const sNames = a.serviceName.split(', '); sNames.forEach(sName => { const serviceDef = appData.services.find(s => s.name === sName); if(serviceDef) { if(serviceDef.category === 'nowe') newCount++; else if(serviceDef.category === 'uzupelnienie') refillCount++; else otherCount++; } }); } } }); if(appData.expenses) { appData.expenses.forEach(e => { const d = new Date(e.date); if(d.getMonth() === month && d.getFullYear() === year) { expenses += parseFloat(e.amount || 0); } }); } const profit = income - expenses; document.getElementById('sum-income').innerText = income.toFixed(2) + ' zł'; document.getElementById('sum-expenses').innerText = expenses.toFixed(2) + ' zł'; document.getElementById('sum-profit').innerText = profit.toFixed(2) + ' zł'; document.getElementById('sum-new').innerText = newCount; document.getElementById('sum-refills').innerText = refillCount; document.getElementById('sum-other').innerText = otherCount; }

function closeModal(id) { document.getElementById(id).style.display='none'; }
window.onclick = function(e) { if(e.target.classList.contains('modal')) e.target.style.display='none'; }