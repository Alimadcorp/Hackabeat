let cfg = { username: '', authToken: '', targetHours: 2.0 };
let startTimestamp = null, actualTotalSeconds = 0, lastHeartbeatTime = null;

const locks = { actual: false, streak: false, heartbeat: false, potential: false, lb: false, hourly: false, projects: false };
let lastHr = new Date().getHours();
let lastDay = new Date().getDate();
let alertEnabled = false;
let timeModeLost = false;
let audio = new Audio();

const hackatime = "https://hackatime.hackclub.com";

let alarming_situation = false;

const getCoding = ["Get coding vro -_-", "BROOOO GET CODING", "Stop procrastinating", "Be like Sabio Tang, your code shall exist more than you do", "Nah bro dont give up already :<", "That's what she said", "RRRRRRRAAAAAAHHHHHHHH GET U SELF CODING OR ELSE :rick-astley-gun:", "Uhhhh get coding :P", "If u code for 30 more minutes I'll ask you to code for another 30"];

const el = (id) => document.getElementById(id);
const selectors = [
    'setupModal', 'saveconfigBtn',
    'alertSettingsModal', 'alertSettingsBtn', 'closeAlertSettingsBtn', 'alertToggleBtn',
    'userProfile', 'userDisplayName', 'streakDisplay', 'logoutBtn', 'localClock',
    'themeToggle', 'flashContainer', 'alertBanner', 'reminderMinutes', 'audioUrlInput',
    'timeAgoDisplay', 'actualTimeDisplay', 'potentialTimeDisplay', 'progressBar', 'progressText', 'sessionStartDisplay', 'infoModal', 'closeInfoBtn', 'infoOpenBtn', 'potential', 'potentialH', 'hacking', 'global_rank', 'local_rank', 'userPfp',
    'dismiss', 'alertText', "live"
];
const d = {};
selectors.forEach(s => d[s] = el(s));

const projColors = ['#22d3ee', '#34d399', '#facc15', '#fb923c', '#f472b6', '#a78bfa', '#f87171'];
let calProjects = [];
let calHackatimeHours = {};
let calWeightMode = 'project';
let calCursor = new Date();
calCursor.setDate(1);
let editingProjId = null;
let selectedColor = projColors[0];
let calRenderToken = 0;
let wpRenderToken = 0;
let cachedSchedule = null;
let cachedScheduleKey = '';

const sleep = (ms = 20) => new Promise(r => setTimeout(r, ms));

document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    handleOauth();
    loadCfg();
    initAlert();
    initCalendar();
    lucide.createIcons();
    localStorage.setItem("dismissed", false);
    setInterval(updateClock, 100);
    setInterval(calc, 250);
    setInterval(() => sync(['heartbeat', 'actual']), 60000);
    setInterval(fillHourly, 5 * 60 * 1000);

    document.querySelectorAll('[data-refresh]').forEach(card => {
        card.addEventListener('click', () => {
            const refreshType = card.dataset.refresh;
            if (refreshType === 'hourly') {
                fillHourly();
            } else {
                sync([refreshType]);
            }
        });
    });
});

async function handleOauth() {
    const hash = window.location.hash.substring(1);
    if (!hash) return;

    const params = new URLSearchParams(hash);
    const accessToken = params.get('access_token');
    let key = "";
    if (accessToken) {
        const apiKeyRes = await fetch(hackatime + '/api/v1/authenticated/api_keys', {
            headers: { 'Authorization': `Bearer ${accessToken}` }
        });

        if (!apiKeyRes.ok) throw new Error('Failed to retrieve operational api key');
        key = (await apiKeyRes.json()).token;
    } else { return; }
    const usnm = params.get('username');
    const uid = params.get('uid');

    if (!accessToken || !usnm || !key) {
        cfg = { username: '', authToken: '', targetHours: 2.0 };
        localStorage.setItem("h_cfg", JSON.stringify(cfg));
        return;
    }

    try {
        cfg = {
            username: usnm,
            authToken: accessToken,
            uid,
            oauthToken: key,
            targetHours: 2.0,
            meta: null
        };

        localStorage.setItem('h_cfg', JSON.stringify(cfg));
        d.setupModal.classList.add('hidden');

        history.replaceState(null, document.title, window.location.pathname);
        loadCfg();
    } catch (err) {
        console.error('Authentication configuration cycle error:', err);
    }
}

function initTheme() {
    if (localStorage.getItem('theme') === 'light') document.documentElement.classList.remove('dark');
    d.themeToggle.addEventListener('click', () => {
        const isDark = document.documentElement.classList.toggle('dark');
        localStorage.setItem('theme', isDark ? 'dark' : 'light');
    });
}

function initAlert() {
    alertEnabled = localStorage.getItem('alert_on') === 'true';
    d.reminderMinutes.value = localStorage.getItem('alert_mins') || '3';
    d.audioUrlInput.value = localStorage.getItem('alert_audio') || 'https://www.myinstants.com/media/sounds/epic.mp3';
    timeModeLost = localStorage.getItem('time_mode') === 'true';

    preloadAudio(d.audioUrlInput.value);
    updateToggleUI();

    d.alertToggleBtn.addEventListener('click', () => {
        alertEnabled = !alertEnabled;
        updateToggleUI();
    });

    d.infoOpenBtn.addEventListener('click', () => d.infoModal.classList.remove('hidden'));
    d.alertSettingsBtn.addEventListener('click', () => d.alertSettingsModal.classList.remove('hidden'));
    d.reminderMinutes.addEventListener('input', (e) => e.target.value = e.target.value.replace(/\D/g, ''));

    d.closeAlertSettingsBtn.addEventListener('click', () => {
        let mins = parseInt(d.reminderMinutes.value) || 3;
        mins = Math.max(1, Math.min(30, mins));
        d.reminderMinutes.value = mins;

        localStorage.setItem('alert_on', alertEnabled);
        localStorage.setItem('alert_mins', mins);
        localStorage.setItem('alert_audio', d.audioUrlInput.value);

        preloadAudio(d.audioUrlInput.value);
        d.alertSettingsModal.classList.add('hidden');
    });

    d.dismiss.addEventListener("click", () => {
        localStorage.setItem("dismissed", true);
        d.alertBanner.classList.add('hidden');
        audio.pause();
    });

    d.closeInfoBtn.addEventListener('click', () => d.infoModal.classList.add('hidden'));

    d.potential.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        timeModeLost = !timeModeLost;
        localStorage.setItem("time_mode", timeModeLost);
    });
    if (localStorage.getItem("alert_on") !== "true") return;
    const alertEl = el("interaction-alert");
    alertEl.classList.remove("hidden");
    alertEl.classList.add("flex");

    const dismiss = () => {
        alertEl.style.opacity = "0";
        setTimeout(() => alertEl.remove(), 300);
        window.removeEventListener("click", dismiss, true);
        window.removeEventListener("keydown", dismiss, true);
        window.removeEventListener("touchstart", dismiss, true);
    };
    window.addEventListener("click", dismiss, true);
    window.addEventListener("keydown", dismiss, true);
    window.addEventListener("touchstart", dismiss, true);

    el("enable-sound")?.addEventListener("click", (e) => {
        e.stopPropagation();
        dismiss();
    });
}

function preloadAudio(url) {
    audio.pause();
    audio = new Audio(url);
    audio.preload = 'auto';
    audio.load();
}

function updateToggleUI() {
    d.alertToggleBtn.textContent = alertEnabled ? 'Enabled' : 'Disabled';
    d.alertToggleBtn.className = `font-mono text-xs px-4 py-2 rounded font-bold tracking-widest transition-colors ${alertEnabled ? 'bg-white text-black' : 'bg-zinc-800 text-zinc-500'}`;
}

function syncHackers() {
    fetch(hackatime + "/api/v1/currently_hacking").then(r => r.json()).then(data => { d.hacking.textContent = data.count; });
}

function syncLive() {
    fetch("https://live.alimad.co/ping?app=beat.alimad.co").then(r => r.text()).then(n => d.live.textContent = n);
}

async function fillHourly() {
    if (locks.hourly) return;
    locks.hourly = true;

    const now = new Date();
    const start = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const storeK = 'h_hourly_cache';
    let final;

    const bucke = {};
    for (let i = 23; i >= 0; i--) {
        const h = new Date(now.getTime() - i * 60 * 60 * 1000);
        h.setMinutes(0, 0, 0, 0);
        bucke[h.toISOString()] = 0;
    }

    try {
        const r = await fetch(`${hackatime}/api/v1/my/heartbeats?start_time=${start.toISOString()}&end_time=${now.toISOString()}`, {
            headers: { Authorization: `Bearer ${cfg.oauthToken || cfg.authToken}` }
        });

        if (r.ok) {
            const dData = await r.json();
            const beats = dData.heartbeats || [];
            const timeout = 120;
            const startSec = start.getTime() / 1000;

            for (let i = 1; i < beats.length; i++) {
                const prev = beats[i - 1].time;
                const curr = beats[i].time;
                if (curr < startSec) continue;

                const effectivePrev = Math.max(prev, startSec);
                const delta = Math.min(curr - effectivePrev, timeout);

                if (delta > 0) {
                    const dt = new Date(curr * 1000);
                    dt.setMinutes(0, 0, 0, 0);
                    const key = dt.toISOString();
                    if (key in bucke) bucke[key] += delta;
                }
                if (i % 150 === 0) await sleep(10);
            }

            localStorage.setItem(storeK, JSON.stringify(bucke));

            final = Object.entries(bucke).map(([timestamp, seconds]) => {
                const dt = new Date(timestamp);
                const hour = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
                return { timestamp, hour, seconds, formatted: fmtDur(seconds) };
            });
        }
    } catch (e) {
        console.error("Error fetching hourly heartbeats:", e);
    } finally {
        locks.hourly = false;
    }

    const g = el('barGraph');
    const td = el('hourlyTotalDisplay');
    if (!final || final.length === 0 || !g) return;

    const frag = document.createDocumentFragment();
    g.style.gridTemplateColumns = 'repeat(24, minmax(0, 1fr))';
    const maxSec = Math.max(...final.map(item => item.seconds), 1);
    const totSec = final.reduce((acc, curr) => acc + curr.seconds, 0);
    if (td) td.textContent = fmtDur(totSec);

    final.forEach((item) => {
        const dt = new Date(item.timestamp);
        const hour12 = dt.toLocaleTimeString([], { hour: 'numeric', hour12: true }).replace(/\s+/g, '');
        const titleText = `${item.formatted} @ ${hour12}`;

        const track = document.createElement('div');
        track.className = 'w-full h-full bg-zinc-200 dark:bg-zinc-800/50 flex items-end cursor-pointer group transition-colors hover:bg-zinc-300 dark:hover:bg-zinc-800';
        track.title = titleText;

        const bar = document.createElement('div');
        const ht = item.seconds > 0 ? Math.max(4, Math.round((item.seconds / maxSec) * 100)) : 0;
        const bC = item.seconds > 0
            ? 'bg-green-500 dark:bg-green-400 group-hover:bg-green-400 dark:group-hover:bg-green-300'
            : 'bg-transparent';

        bar.className = `w-full transition-all duration-300 ${bC}`;
        bar.style.height = `${ht}%`;

        track.appendChild(bar);
        frag.appendChild(track);
    });

    g.innerHTML = '';
    g.appendChild(frag);
}

function loadCfg() {
    const saved = localStorage.getItem('h_cfg');
    if (saved) {
        cfg = JSON.parse(saved);
        d.userDisplayName.textContent = cfg.meta?.name || cfg.username;
        d.userDisplayName.href = cfg.meta?.url || "#";
        d.userProfile.classList.remove('opacity-40');
        if (cfg.username.trim() !== "") {
            d.setupModal.classList.add('hidden');
            sync(['actual', 'streak', 'heartbeat', 'potential', 'lb']);
            syncHackatimeProjects();
            loadCalFromKV();
            connectKvSocket();
            syncLive();
            syncHackers();
            setTimeout(() => sync(['lb']), 2 * 60 * 1000);
            setTimeout(syncHackers, 30 * 1000);
            setTimeout(syncLive, 15 * 1000);
            fillHourly();
        }
    } else {
        d.setupModal.classList.remove('hidden');
    }
}

d.saveconfigBtn.addEventListener('click', () => {
    if (cfg.authToken && cfg.username) {
        d.setupModal.classList.add('hidden');
        return;
    }
    const CLIENT_ID = 'XeZSxRcmM3D5SR_437caoQUvmPFc2xkg18ce6Wk9Y7E';
    const REDIRECT_URI = encodeURIComponent('https://api.alimad.co/auth/hackatime/callback');
    localStorage.setItem('h_cfg', JSON.stringify({ username: '', authToken: '', targetHours: 2.0 }));
    window.location.href = `${hackatime}/oauth/authorize?client_id=${CLIENT_ID}&redirect_uri=${REDIRECT_URI}&response_type=code&scope=profile+read`;
});

d.logoutBtn.addEventListener('click', () => {
    localStorage.removeItem('h_cfg');
    window.location.reload();
});

function updateClock() {
    const now = new Date();
    d.localClock.textContent = now.toLocaleTimeString([], { hour12: false });
    const curHr = now.getHours();
    const curDay = now.getDate();
    if (curDay !== lastDay) {
        startTimestamp = null;
        invalidateScheduleCache();
        d.sessionStartDisplay.textContent = "--:--:--";
        fillHourly();
        sync(['actual', 'streak', 'heartbeat', 'potential', 'lb']);
        syncHackatimeProjects();
    }

    lastHr = curHr;
    lastDay = curDay;
}

async function sync(types) {
    if (!cfg.authToken || !cfg.username) return;
    const standardHeaders = { 'Authorization': `Bearer ${cfg.authToken}` };
    const operationalHeaders = cfg.oauthToken ? { 'Authorization': `Bearer ${cfg.oauthToken}` } : standardHeaders;
    const localMidnight = new Date();
    localMidnight.setHours(0, 0, 0, 0);

    const routes = {
        actual: {
            url: `${hackatime}/api/hackatime/v1/users/current/statusbar/today`,
            el: d.actualTimeDisplay,
            headers: operationalHeaders,
            fn: (json) => {
                actualTotalSeconds = json?.data?.grand_total?.total_seconds || 0;

                const textStr = json?.data?.grand_total?.text || "";
                const match = textStr.match(/(\d+(?:\.\d+)?)\s*h\s+goal/i);
                if (match && match[1]) {
                    cfg.targetHours = parseFloat(match[1]);
                    localStorage.setItem('h_cfg', JSON.stringify(cfg));
                } else if (json?.data?.goal?.target_seconds) {
                    cfg.targetHours = json.data.goal.target_seconds / 3600;
                    localStorage.setItem('h_cfg', JSON.stringify(cfg));
                }
            }
        },
        streak: {
            url: `${hackatime}/api/v1/authenticated/streak`,
            el: d.streakDisplay,
            headers: standardHeaders,
            fn: (json) => {
                const s = json?.streak_days || 0;
                d.streakDisplay.textContent = `${s}`;
                el("st-s").textContent = s === 1 ? '' : 's';
            }
        },
        heartbeat: {
            url: hackatime + '/api/v1/authenticated/heartbeats/latest',
            el: d.timeAgoDisplay,
            headers: standardHeaders,
            fn: (json) => {
                if (json?.time) {
                    const incoming = json.time;
                    if (lastHeartbeatTime && incoming > lastHeartbeatTime) {
                        lastHeartbeatTime = incoming;
                        localStorage.setItem("dismissed", false);
                        sync(['actual']);
                    } else {
                        lastHeartbeatTime = incoming;
                    }
                }
            }
        },
        potential: {
            url: `${hackatime}/api/v1/my/heartbeats?start_time=${localMidnight.toISOString()}`,
            el: d.potentialTimeDisplay,
            headers: operationalHeaders,
            fn: (json) => {
                if (startTimestamp === null && json.heartbeats?.length > 0) {
                    const localMidnightSec = localMidnight.getTime() / 1000;
                    const firstToday = json.heartbeats.find(hb => hb.time >= localMidnightSec) || json.heartbeats[0];

                    startTimestamp = firstToday.time;
                    const dateObj = new Date(startTimestamp * 1000);
                    d.sessionStartDisplay.textContent = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
                }
            }
        },
        lb: {
            url: "https://api.alimad.co/beat/leaderboard?uid=" + cfg.uid,
            el: d.global_rank,
            headers: {},
            fn: (dats) => {
                d.local_rank.classList.add('opacity-30');
                d.local_rank.classList.remove('opacity-100');

                d.global_rank.textContent = "#" + dats.global_rank;
                d.local_rank.textContent = "#" + dats.local_rank;
                cfg.meta = {
                    name: dats.name,
                    pfp: dats.pfp,
                    url: dats.link
                };
                d.userDisplayName.textContent = cfg.meta?.name || cfg.username;
                d.userDisplayName.href = cfg.meta?.url || "#";
                if (dats.pfp && dats.pfp.startsWith("https://")) {
                    d.userPfp.src = dats.pfp;
                    d.userPfp.classList.toggle("hidden", false);
                }
                function styleRank(element, rank, isGlobal) {
                    const r = parseInt(rank);
                    element.className = isGlobal ? "text-2xl sm:text-3xl font-bold mt-1" : "text-zinc-900 dark:text-zinc-100";
                    element.style.cssText = "";
                    if (r === 1) { element.style.cssText = "color: #facc15;"; }
                    else if (r <= 10) { element.style.cssText = "color: #22d3ee;"; }
                    else if (r <= 50) { element.style.cssText = "color: #34d399;"; }
                    else { element.classList.add(isGlobal ? 'text-zinc-800' : 'text-zinc-900', 'dark:text-zinc-200'); }
                }
                styleRank(d.global_rank, dats.global_rank, true);
                styleRank(d.local_rank, dats.local_rank, false);
                d.local_rank.classList.add('opacity-100');
                d.local_rank.classList.remove('opacity-30');
            }
        }
    };

    types.forEach(async (t) => {
        if (t === 'potential' && startTimestamp !== null) return;

        const r = routes[t];
        if (!r || locks[t]) return;

        locks[t] = true;
        r.el.classList.add('opacity-30');
        r.el.classList.remove('opacity-100');

        try {
            const fetchUrl = typeof r.url === 'function' ? r.url() : r.url;
            const res = await fetch(fetchUrl, { headers: r.headers });
            if (res.ok) r.fn(await res.json());
        } catch (e) {
            console.error(e);
        } finally {
            r.el.classList.add('opacity-100');
            r.el.classList.remove('opacity-30');
            setTimeout(() => locks[t] = false, 2000);
        }
    });
}

function invalidateScheduleCache() {
    cachedSchedule = null;
    cachedScheduleKey = '';
}

function getScheduleSync() {
    const key = `${todayStr()}_${calUpdatedAt}_${calProjects.length}_${calWeightMode}`;
    if (cachedSchedule && cachedScheduleKey === key) return cachedSchedule;
    const t = todayStr();
    const raw = {};
    const activeDaySet = new Set();
    let maxEnd = '';
    calProjects.forEach(p => {
        if (p.end > maxEnd) maxEnd = p.end;
        getActiveDays(p, true).forEach(ds => activeDaySet.add(ds));
    });
    if (!maxEnd || maxEnd < t) {
        cachedSchedule = raw;
        cachedScheduleKey = key;
        return raw;
    }
    const sortedDays = [...activeDaySet].sort();
    sortedDays.forEach(ds => {
        raw[ds] = { total: 0, byProj: {} };
        calProjects.forEach(p => {
            if (ds >= p.start && ds <= p.end && !p.excludedDates.includes(ds)) {
                const rate = getDailyRate(p, ds);
                if (rate > 0) {
                    raw[ds].byProj[p.id] = rate;
                    raw[ds].total += rate;
                }
            }
        });
    });
    const allDates = [];
    const cur = new Date(t + 'T00:00:00');
    const end = new Date(maxEnd + 'T00:00:00');
    while (cur <= end) {
        allDates.push(toDateStr(cur));
        cur.setDate(cur.getDate() + 1);
    }
    for (let i = 0; i < allDates.length; i++) {
        const ds = allDates[i];
        if (!raw[ds] || raw[ds].total <= 24) continue;
        const overflow = raw[ds].total - 24;
        const scale = 24 / raw[ds].total;
        const carryByProj = {};
        Object.keys(raw[ds].byProj).forEach(pid => {
            const orig = raw[ds].byProj[pid];
            const kept = orig * scale;
            carryByProj[pid] = orig - kept;
            raw[ds].byProj[pid] = kept;
        });
        raw[ds].total = 24;
        const nextDs = allDates[i + 1];
        if (nextDs) {
            if (!raw[nextDs]) raw[nextDs] = { total: 0, byProj: {} };
            Object.keys(carryByProj).forEach(pid => {
                raw[nextDs].byProj[pid] = (raw[nextDs].byProj[pid] || 0) + carryByProj[pid];
            });
            raw[nextDs].total += overflow;
        }
    }
    cachedSchedule = raw;
    cachedScheduleKey = key;
    return raw;
}

function calc() {
    const now = Date.now() / 1000;
    if (lastHeartbeatTime) {
        const diff = Math.max(0, now - lastHeartbeatTime);
        d.timeAgoDisplay.textContent = fmtAgo(diff);

        const limit = (parseInt(d.reminderMinutes.value) || 3) * 60;
        if (alertEnabled && diff > limit && localStorage.getItem("dismissed") !== "true") {
            if (!alarming_situation) {
                d.alertText.textContent = getCoding[Math.floor(Math.random() * getCoding.length)];
                alarming_situation = true;
            }
            d.alertBanner.classList.remove('hidden');
            d.flashContainer.classList.toggle('bg-red-500/50', Math.floor(Date.now() / 500) % 2 === 0);
            audio.play().catch(() => { });
        } else {
            alarming_situation = false;
            d.alertBanner.classList.add('hidden');
            d.flashContainer.classList.remove('bg-red-500/50');
            audio.pause();
            audio.currentTime = 0;
        }
    } else {
        d.timeAgoDisplay.textContent = 'never';
    }

    d.actualTimeDisplay.textContent = fmtDur(actualTotalSeconds);

    if (startTimestamp) {
        const totalPossibleSeconds = Math.max(0, now - startTimestamp);
        if (timeModeLost) {
            const lostSeconds = Math.max(0, totalPossibleSeconds - actualTotalSeconds);
            d.potentialTimeDisplay.textContent = fmtDur(lostSeconds);
            d.potential.title = "amount of time spent not coding since you started coding today";
            d.potentialH.textContent = "Time Lost";
        } else {
            d.potentialTimeDisplay.textContent = fmtDur(totalPossibleSeconds);
            d.potential.title = "amount of time you could have tracked if you had been coding continuously since you started, today. right click to change mode";
            d.potentialH.textContent = "Since Started";
        }
    } else {
        d.potentialTimeDisplay.textContent = fmtDur(0);
    }

    const tStr = todayStr();
    const sched = getScheduleSync();
    const todaySched = sched[tStr];
    const todayActive = calProjects.filter(p => tStr >= p.start && tStr <= p.end && !p.excludedDates.includes(tStr) && (todaySched?.byProj[p.id] ?? getDailyRate(p, tStr)) > 0);

    const singleWrap = el('singleProgressWrap');
    const multiWrap = el('multiProgressWrap');
    const progLabel = el('progressLabel');

    if (todayActive.length > 0 && calWeightMode === 'project') {
        if (singleWrap) singleWrap.classList.add('hidden');
        if (multiWrap) multiWrap.classList.remove('hidden');

        const totalTargetHrs = todaySched?.total || todayActive.reduce((acc, p) => acc + getDailyRate(p, tStr), 0);
        const totalDoneHrs = todayActive.reduce((acc, p) => acc + getTodayDoneHours(p), 0);
        const overallPct = totalTargetHrs > 0 ? (totalDoneHrs / totalTargetHrs) * 100 : 0;

        if (progLabel) progLabel.textContent = `Today's Goal`;
        d.progressText.textContent = `${overallPct.toFixed(1)}% (${fmtHrs(totalDoneHrs)} / ${fmtHrs(totalTargetHrs)} Target)`;
        checkCelebrations(totalDoneHrs * 3600, totalTargetHrs * 3600);

        if (multiWrap) {
            const frag = document.createDocumentFragment();
            todayActive.forEach(p => {
                const rate = todaySched?.byProj[p.id] ?? getDailyRate(p, tStr);
                const done = getTodayDoneHours(p);
                const pct = rate > 0 ? Math.min(100, (done / rate) * 100) : 0;

                const row = document.createElement('div');
                row.className = 'space-y-0.5';
                row.innerHTML = `
                    <div class="flex justify-between text-[11px] font-medium">
                        <span class="flex items-center gap-1.5 text-zinc-300 truncate">
                            <span class="w-2 h-2 rounded-full flex-shrink-0" style="background:${p.color}"></span>
                            ${p.name}
                        </span>
                        <span class="text-zinc-400">${fmtHrs(done)} / ${fmtHrs(rate)} (${pct.toFixed(0)}%)</span>
                    </div>
                    <div class="h-1.5 w-full bg-zinc-200 dark:bg-zinc-950 overflow-hidden rounded-full border border-zinc-300/20 dark:border-zinc-900/55">
                        <div class="h-full transition-all duration-300" style="width:${pct}%; background:${p.color}"></div>
                    </div>
                `;
                frag.appendChild(row);
            });
            multiWrap.innerHTML = '';
            multiWrap.appendChild(frag);
        }
    } else {
        if (singleWrap) singleWrap.classList.remove('hidden');
        if (multiWrap) multiWrap.classList.add('hidden');

        let target = cfg.targetHours * 3600;
        let label = '';

        if (todayActive.length > 0 && calWeightMode === 'total') {
            const totalDailyHrs = todaySched?.total || 0;
            if (totalDailyHrs > 0) {
                target = totalDailyHrs * 3600;
                label = 'Today\'s Goal';
            }
        }

        if (progLabel) progLabel.textContent = label;
        const pct = target > 0 ? Math.min(99999999, (actualTotalSeconds / target) * 100) : 0;
        d.progressBar.style.width = `${Math.min(100, pct)}%`;
        d.progressText.textContent = `${pct.toFixed(1)}% (${fmtDur(actualTotalSeconds)} / ${(target / 3600).toFixed(2).replace(/\.00$/, '')}h Target)`;
        checkCelebrations(actualTotalSeconds, target);
    }
}

function fmtAgo(s) {
    if (s < 5) return '0s';
    return fmtDur(s);
}

function fmtDur(s) {
    if (!s || s <= 0) return '0s';
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = Math.floor(s % 60);
    const parts = [];
    if (h > 0) parts.push(`${h}h`);
    if (m > 0 || h > 0) parts.push(`${m}m`);
    parts.push(`${sec}s`);
    let r = parts.join(' ');
    if (!window.matchMedia('(min-width: 768px)').matches) r = r.replace(/ \d+s/, "");
    if (!window.matchMedia('(min-width: 282px)').matches) r = r.replace(/ \d+m/, "");
    return r;
}

function toDateStr(dt) {
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const day = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

function todayStr() {
    return toDateStr(new Date());
}

function fmtHrs(h) {
    if (!h || h <= 0) return '0m';
    if (h < 1) return `${Math.round(h * 60)}m`;
    const whole = Math.floor(h);
    const mins = Math.round((h - whole) * 60);
    return mins > 0 ? `${whole}h ${mins}m` : `${whole}h`;
}

let celebrated = {};
try { celebrated = JSON.parse(localStorage.getItem('h_celebrated') || '{}') || {}; } catch { celebrated = {}; }

function saveCelebrated() {
    localStorage.setItem('h_celebrated', JSON.stringify(celebrated));
}

function showCelebrate(msg, color = '#34d399') {
    let wrap = el('toastWrap');
    if (!wrap) {
        wrap = document.createElement('div');
        wrap.id = 'toastWrap';
        wrap.className = 'fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] flex flex-col gap-2 pointer-events-none';
        document.body.appendChild(wrap);
    }

    const t = document.createElement('div');
    t.className = 'px-4 py-2.5 rounded-lg bg-zinc-950 text-zinc-100 border text-xs font-bold shadow-lg transition-all duration-300 opacity-0 translate-y-2 flex items-center gap-2';
    t.style.borderColor = color;
    t.innerHTML = `<span class="w-2 h-2 rounded-full" style="background:${color}"></span><span>${msg}</span>`;
    wrap.appendChild(t);

    requestAnimationFrame(() => {
        t.classList.remove('opacity-0', 'translate-y-2');
    });

    setTimeout(() => {
        t.classList.add('opacity-0', 'translate-y-2');
        setTimeout(() => t.remove(), 300);
    }, 4500);
}

function checkCelebrations(dailyDoneSec, dailyTargetSec) {
    const t = todayStr();

    const dailyKey = `daily_${t}`;
    if (dailyTargetSec > 0 && dailyDoneSec >= dailyTargetSec && !celebrated[dailyKey]) {
        celebrated[dailyKey] = true;
        saveCelebrated();
        showCelebrate(`daily goal hit! (${fmtHrs(dailyTargetSec / 3600)})`, '#34d399');
    }

    calProjects.forEach(p => {
        if (p.goalHours <= 0) return;
        const projKey = `proj_${p.id}`;
        const worked = getWorkedHours(p);
        if (worked >= p.goalHours && !celebrated[projKey]) {
            celebrated[projKey] = true;
            saveCelebrated();
            showCelebrate(`${p.name} goal reached! (${fmtHrs(p.goalHours)})`, p.color);
        } else if (worked < p.goalHours && celebrated[projKey]) {
            delete celebrated[projKey];
            saveCelebrated();
        }
    });
}

let calTodayProjectSec = {};
let calHackatimeRangeHours = {};

const KV_URL = 'https://kv.alimad.co';
const KV_KEY = 'hackabeat';
let kvSaveTimer = null;

function getKvPath() {
    const id = String(cfg.uid || cfg.username || '').replace(/[^A-Za-z0-9_-]/g, '_');
    return id ? `/calendars/${id}` : null;
}

function setKvStatus(text) {
    const s = el('calSyncStatus');
    if (s) s.textContent = text;
}

async function ensureKvKey() {
    try {
        await fetch(`${KV_URL}/create`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ key: KV_KEY, master: 'hackabeat-master-change-me', read: '', write: '', depth: 5 })
        });
    } catch { }
}

let kvSocket = null;
let kvReconnectTimer = null;
let calUpdatedAt = 0;

function applyRemoteCalendar(data) {
    if (!data || !Array.isArray(data.projects)) return false;

    const remoteTs = Number(data.ts) || 0;
    const remoteEmpty = data.projects.length === 0;
    const localEmpty = calProjects.length === 0;

    if (remoteEmpty && !localEmpty) {
        pushCalToKV();
        return false;
    }

    if (remoteTs < calUpdatedAt) {
        pushCalToKV();
        return false;
    }

    if (remoteTs > calUpdatedAt || (localEmpty && !remoteEmpty)) {
        calProjects = data.projects.map(p => ({
            ...p,
            mapped: Array.isArray(p.mapped) && p.mapped.length ? p.mapped : [p.name],
            excludedDates: Array.isArray(p.excludedDates) ? p.excludedDates : [],
            weights: p.weights && typeof p.weights === 'object' ? p.weights : {},
            countFrom: p.countFrom || ''
        }));
        if (data.mode === 'project' || data.mode === 'total') calWeightMode = data.mode;
        calUpdatedAt = remoteTs || Date.now();
        invalidateScheduleCache();

        localStorage.setItem('h_cal_projects', JSON.stringify(calProjects));
        localStorage.setItem('h_cal_mode', calWeightMode);
        localStorage.setItem('h_cal_ts', String(calUpdatedAt));

        if (el('calendarView')?.style.display === 'flex') renderCalendar();
        if (!el('weightModal')?.classList.contains('hidden')) renderWeightPainter();
        setKvStatus('synced');
        return true;
    }

    setKvStatus('synced');
    return false;
}

function loadCalState() {
    try {
        const rawProj = JSON.parse(localStorage.getItem('h_cal_projects') || '[]');
        calProjects = Array.isArray(rawProj) ? rawProj.map(p => ({
            ...p,
            mapped: Array.isArray(p.mapped) && p.mapped.length ? p.mapped : [p.name],
            excludedDates: Array.isArray(p.excludedDates) ? p.excludedDates : [],
            weights: p.weights && typeof p.weights === 'object' ? p.weights : {},
            countFrom: p.countFrom || ''
        })) : [];
        calHackatimeHours = JSON.parse(localStorage.getItem('h_cal_ht_hours') || '{}') || {};
        calHackatimeRangeHours = JSON.parse(localStorage.getItem('h_cal_ht_range') || '{}') || {};
        calWeightMode = localStorage.getItem('h_cal_mode') || 'project';
        calUpdatedAt = Number(localStorage.getItem('h_cal_ts')) || (calProjects.length ? Date.now() : 0);
        invalidateScheduleCache();
    } catch {
        calProjects = [];
        calHackatimeHours = {};
        calHackatimeRangeHours = {};
        calWeightMode = 'project';
        calUpdatedAt = 0;
        invalidateScheduleCache();
    }
}

function saveCalState() {
    calUpdatedAt = Date.now();
    invalidateScheduleCache();
    localStorage.setItem('h_cal_projects', JSON.stringify(calProjects));
    localStorage.setItem('h_cal_ht_hours', JSON.stringify(calHackatimeHours));
    localStorage.setItem('h_cal_ht_range', JSON.stringify(calHackatimeRangeHours));
    localStorage.setItem('h_cal_mode', calWeightMode);
    localStorage.setItem('h_cal_ts', String(calUpdatedAt));
    pushCalToKV();
}

async function loadCalFromKV() {
    const path = getKvPath();
    if (!path) return;
    setKvStatus('syncing...');
    try {
        const res = await fetch(`${KV_URL}/get?key=${encodeURIComponent(KV_KEY)}&path=${encodeURIComponent(path)}`);
        if (res.status === 404) {
            if (calProjects.length > 0) pushCalToKV();
            else setKvStatus('new');
            return;
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        const data = json?.data ?? json?.value ?? json;
        if (!data || !Array.isArray(data.projects) || data.projects.length === 0) {
            if (calProjects.length > 0) pushCalToKV();
            else setKvStatus('synced');
            return;
        }
        applyRemoteCalendar(data);
    } catch (e) {
        console.warn('kv load failed:', e);
        setKvStatus('offline');
    }
}

function connectKvSocket() {
    const path = getKvPath();
    if (!path) return;
    if (kvSocket && (kvSocket.readyState === WebSocket.OPEN || kvSocket.readyState === WebSocket.CONNECTING)) return;

    try {
        kvSocket = new WebSocket('wss://kv.alimad.co/socket');
    } catch (e) {
        console.warn('kv ws init failed:', e);
        return;
    }

    kvSocket.onopen = () => {
        setKvStatus('ws live');
        kvSocket.send(JSON.stringify({
            type: 'subscribe',
            body: { keys: [{ key: KV_KEY, path }] }
        }));
    };

    kvSocket.onmessage = (ev) => {
        try {
            const msg = JSON.parse(ev.data);
            if (msg.type === 'update') {
                applyRemoteCalendar(msg.data);
            }
        } catch { }
    };

    kvSocket.onclose = () => {
        setKvStatus('offline');
        clearTimeout(kvReconnectTimer);
        kvReconnectTimer = setTimeout(connectKvSocket, 5000);
    };
}

function pushCalToKV() {
    const path = getKvPath();
    if (!path) return;
    clearTimeout(kvSaveTimer);
    setKvStatus('saving...');
    kvSaveTimer = setTimeout(async () => {
        const ts = calUpdatedAt || Date.now();
        const body = {
            key: KV_KEY,
            path,
            ts,
            value: {
                ts,
                mode: calWeightMode,
                projects: calProjects
            }
        };

        if (kvSocket && kvSocket.readyState === WebSocket.OPEN) {
            kvSocket.send(JSON.stringify({ type: 'set', ts, body }));
            setKvStatus('synced');
            return;
        }

        try {
            let res = await fetch(`${KV_URL}/set`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });
            if (res.status === 404) {
                await ensureKvKey();
                res = await fetch(`${KV_URL}/set`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(body)
                });
            }
            setKvStatus(res.ok ? 'synced' : `err ${res.status}`);
        } catch (e) {
            console.warn('kv save failed:', e);
            setKvStatus('offline');
        }
    }, 300);
}

function exportCalConfig() {
    const payload = {
        version: 2,
        exportedAt: new Date().toISOString(),
        mode: calWeightMode,
        projects: calProjects
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hackabeat-calendar-${todayStr()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
}

function importCalConfig(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
        try {
            const data = JSON.parse(reader.result);
            const list = Array.isArray(data) ? data : data.projects;
            if (!Array.isArray(list)) return alert('invalid calendar config file');
            calProjects = list.map(p => ({
                id: p.id || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random())),
                name: String(p.name || 'untitled'),
                mapped: Array.isArray(p.mapped) && p.mapped.length ? p.mapped : [String(p.name || 'untitled')],
                start: p.start || todayStr(),
                end: p.end || todayStr(),
                countFrom: p.countFrom || '',
                goalHours: parseFloat(p.goalHours) || 0,
                excludedDates: Array.isArray(p.excludedDates) ? p.excludedDates : [],
                weights: p.weights && typeof p.weights === 'object' ? p.weights : {},
                color: p.color || projColors[0]
            }));
            if (data.mode === 'project' || data.mode === 'total') calWeightMode = data.mode;
            saveCalState();
            renderCalendar();
        } catch (e) {
            alert('failed to parse json config');
            console.error(e);
        }
    };
    reader.readAsText(file);
}

async function switchTab(tab) {
    const isCal = tab === 'calendar';
    const statsView = el('statsView');
    const calView = el('calendarView');
    const statsFooter = el('statsFooter');
    const tabStats = el('tabStatsBtn');
    const tabCal = el('tabCalendarBtn');

    if (statsView) statsView.style.display = isCal ? 'none' : 'flex';
    if (statsFooter) statsFooter.style.display = isCal ? 'none' : 'block';
    if (calView) calView.style.display = isCal ? 'flex' : 'none';

    if (tabStats) {
        tabStats.className = isCal
            ? 'px-2.5 py-1 h-7 rounded text-xs font-bold bg-zinc-100 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors'
            : 'px-2.5 py-1 h-7 rounded text-xs font-bold bg-zinc-900 text-white dark:bg-white dark:text-black transition-colors';
    }
    if (tabCal) {
        tabCal.className = isCal
            ? 'px-2.5 py-1 h-7 rounded text-xs font-bold bg-zinc-900 text-white dark:bg-white dark:text-black transition-colors flex items-center gap-1'
            : 'px-2.5 py-1 h-7 rounded text-xs font-bold bg-zinc-100 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors flex items-center gap-1';
    }

    if (isCal) {
        await sleep(20);
        syncTodayProjectHours();
        await renderCalendar();
    }
}

function initCalendar() {
    loadCalState();

    el('tabStatsBtn')?.addEventListener('click', () => switchTab('stats'));
    el('tabCalendarBtn')?.addEventListener('click', () => switchTab('calendar'));
    el('calBackToStatsBtn')?.addEventListener('click', () => switchTab('stats'));

    el('calPrevMonth')?.addEventListener('click', () => {
        calCursor.setMonth(calCursor.getMonth() - 1);
        renderCalendar();
    });
    el('calNextMonth')?.addEventListener('click', () => {
        calCursor.setMonth(calCursor.getMonth() + 1);
        renderCalendar();
    });
    el('calSyncProjectsBtn')?.addEventListener('click', async () => {
        await Promise.all([syncHackatimeProjects(), syncTodayProjectHours()]);
        await renderCalendar();
    });

    el('weightModeBtn')?.addEventListener('click', () => {
        calWeightMode = calWeightMode === 'project' ? 'total' : 'project';
        saveCalState();
        renderCalendar();
    });

    el('addProjectBtn')?.addEventListener('click', () => openProjectModal(null));
    el('closeProjModalBtn')?.addEventListener('click', () => el('projectModal').classList.add('hidden'));
    el('closeDayModalBtn')?.addEventListener('click', () => el('dayModal').classList.add('hidden'));

    const onRangeChange = () => {
        const s = el('projCountFromInput').value || el('projStartInput').value;
        const e = el('projEndInput').value;
        if (s && e && e >= s) loadProjectsForRange(s, e);
    };
    el('projStartInput')?.addEventListener('change', onRangeChange);
    el('projEndInput')?.addEventListener('change', onRangeChange);
    el('projCountFromInput')?.addEventListener('change', onRangeChange);

    el('projAddMappedBtn')?.addEventListener('click', () => {
        const val = el('projHackatimeSelect').value;
        if (!val) return;
        const input = el('projMappedInput');
        const list = input.value.split(',').map(s => s.trim()).filter(Boolean);
        if (!list.includes(val)) list.push(val);
        input.value = list.join(', ');
    });

    const picker = el('projColorPicker');
    if (picker) {
        picker.innerHTML = '';
        projColors.forEach(c => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'w-6 h-6 rounded-full border-2 border-transparent transition-transform';
            btn.style.backgroundColor = c;
            btn.dataset.color = c;
            btn.addEventListener('click', () => {
                selectedColor = c;
                updateColorPickerUI();
            });
            picker.appendChild(btn);
        });
    }

    el('saveProjBtn')?.addEventListener('click', saveProjectFromModal);
    el('deleteProjBtn')?.addEventListener('click', () => {
        if (!editingProjId) return;
        calProjects = calProjects.filter(p => p.id !== editingProjId);
        saveCalState();
        el('projectModal').classList.add('hidden');
        renderCalendar();
    });

    initWeightPainter();
}

function updateColorPickerUI() {
    el('projColorPicker').querySelectorAll('button').forEach(btn => {
        const active = btn.dataset.color === selectedColor;
        btn.style.borderColor = active ? '#fff' : 'transparent';
        btn.style.transform = active ? 'scale(1.15)' : 'scale(1)';
    });
}

function openProjectModal(projId) {
    editingProjId = projId;
    const p = projId ? calProjects.find(x => x.id === projId) : null;
    el('projModalTitle').textContent = p ? 'Edit Project' : 'Add Project';
    el('projNameInput').value = p ? p.name : '';
    el('projMappedInput').value = p ? p.mapped.join(', ') : '';
    el('openWeightPainterBtn')?.classList.toggle('hidden', !p);
    const startVal = p ? p.start : todayStr();
    const defEnd = new Date();
    defEnd.setDate(defEnd.getDate() + 14);
    const endVal = p ? p.end : toDateStr(defEnd);
    const countFromVal = p ? (p.countFrom || '') : '';
    el('projStartInput').value = startVal;
    el('projEndInput').value = endVal;
    el('projCountFromInput').value = countFromVal;
    el('projGoalInput').value = p ? p.goalHours : '';
    selectedColor = p ? p.color : projColors[calProjects.length % projColors.length];
    updateColorPickerUI();
    el('deleteProjBtn').classList.toggle('hidden', !p);
    el('projectModal').classList.remove('hidden');
    loadProjectsForRange(countFromVal || startVal, endVal);
}

function saveProjectFromModal() {
    const name = el('projNameInput').value.trim();
    const start = el('projStartInput').value;
    const end = el('projEndInput').value;
    const countFrom = el('projCountFromInput').value || '';
    const goalHours = parseFloat(el('projGoalInput').value) || 0;
    if (!name || !start || !end || end < start) return;

    const mappedRaw = el('projMappedInput').value.split(',').map(s => s.trim()).filter(Boolean);
    const mapped = mappedRaw.length > 0 ? mappedRaw : [name];

    if (editingProjId) {
        const idx = calProjects.findIndex(x => x.id === editingProjId);
        if (idx !== -1) {
            calProjects[idx] = { ...calProjects[idx], name, mapped, start, end, countFrom, goalHours, color: selectedColor };
        }
    } else {
        calProjects.push({
            id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
            name,
            mapped,
            start,
            end,
            countFrom,
            goalHours,
            excludedDates: [],
            weights: {},
            color: selectedColor
        });
    }

    saveCalState();
    syncHackatimeProjects().then(renderCalendar);
    el('projectModal').classList.add('hidden');
    renderCalendar();
}

async function loadProjectsForRange(startDate, endDate) {
    const sel = el('projHackatimeSelect');
    if (!sel) return;
    sel.innerHTML = '<option value="">loading projects in range...</option>';

    const token = cfg.oauthToken || cfg.authToken;
    const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
    const uidOrName = encodeURIComponent(cfg.uid || cfg.username);
    const qs = `features=projects&start_date=${encodeURIComponent(startDate)}&end_date=${encodeURIComponent(endDate)}`;

    try {
        const res = await fetch(`${hackatime}/api/v1/users/${uidOrName}/stats?${qs}`, { headers });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        const list = (json?.data?.projects || json?.projects || [])
            .filter(p => p.name && (p.total_seconds || p.seconds || 0) > 0)
            .sort((a, b) => (b.total_seconds || b.seconds || 0) - (a.total_seconds || a.seconds || 0));

        const rangeKey = `${startDate}_${endDate}`;
        const rangeMap = {};
        list.forEach(p => {
            const sec = p.total_seconds || p.seconds || 0;
            calHackatimeHours[p.name] = sec;
            rangeMap[p.name.toLowerCase()] = sec;
        });
        calHackatimeRangeHours[rangeKey] = rangeMap;
        saveCalState();

        const frag = document.createDocumentFragment();
        const def = document.createElement('option');
        def.value = '';
        def.textContent = list.length ? 'pick from hackatime...' : 'no projects found in this date range';
        frag.appendChild(def);

        list.forEach(p => {
            const sec = p.total_seconds || p.seconds || 0;
            const opt = document.createElement('option');
            opt.value = p.name;
            opt.textContent = `${p.name} (${fmtHrs(sec / 3600)})`;
            frag.appendChild(opt);
        });

        sel.innerHTML = '';
        sel.appendChild(frag);
    } catch (e) {
        console.warn('range project fetch failed:', e);
        sel.innerHTML = '<option value="">failed to load projects for range</option>';
    }
}

async function syncHackatimeProjects() {
    if (!cfg.username && !cfg.uid) return;
    if (locks.projects) return;
    locks.projects = true;

    const btn = el('calSyncProjectsBtn');
    btn?.classList.add('opacity-50');
    const token = cfg.oauthToken || cfg.authToken;
    const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
    const uidOrName = encodeURIComponent(cfg.uid || cfg.username);

    try {
        const res = await fetch(`${hackatime}/api/v1/users/${uidOrName}/stats?features=projects`, { headers });
        if (res.ok) {
            const json = await res.json();
            const list = json?.data?.projects || json?.projects || [];
            const map = { ...calHackatimeHours };
            list.forEach(p => {
                if (p.name) map[p.name] = p.total_seconds || p.seconds || 0;
            });
            calHackatimeHours = map;
        }

        const ranges = new Set(calProjects.map(p => `${p.countFrom || p.start}_${p.end}`));
        await Promise.all([...ranges].map(async (rk) => {
            const [s, e] = rk.split('_');
            if (!s || !e || e < s) return;
            const qs = `features=projects&start_date=${encodeURIComponent(s)}&end_date=${encodeURIComponent(e)}`;
            const r = await fetch(`${hackatime}/api/v1/users/${uidOrName}/stats?${qs}`, { headers });
            if (!r.ok) return;
            const j = await r.json();
            const list = j?.data?.projects || j?.projects || [];
            const rMap = {};
            list.forEach(p => {
                if (p.name) rMap[p.name.toLowerCase()] = p.total_seconds || p.seconds || 0;
            });
            calHackatimeRangeHours[rk] = rMap;
        }));

        saveCalState();
    } catch (e) {
        console.error('failed syncing hackatime projects:', e);
    } finally {
        locks.projects = false;
        btn?.classList.remove('opacity-50');
    }
}

function getWorkedHours(proj) {
    const rk = `${proj.countFrom || proj.start}_${proj.end}`;
    const rangeMap = calHackatimeRangeHours[rk];
    let sec = 0;

    if (rangeMap) {
        proj.mapped.forEach(m => {
            const ml = m.toLowerCase();
            if (rangeMap[ml]) sec += rangeMap[ml];
        });
    } else {
        const keys = Object.keys(calHackatimeHours);
        proj.mapped.forEach(m => {
            const ml = m.toLowerCase();
            keys.forEach(k => {
                if (k.toLowerCase() === ml) sec += calHackatimeHours[k];
            });
        });
    }
    return sec / 3600;
}

async function syncTodayProjectHours() {
    if (!cfg.authToken && !cfg.oauthToken) return;
    const token = cfg.oauthToken || cfg.authToken;
    try {
        const res = await fetch(`${hackatime}/api/hackatime/v1/users/current/statusbar/today`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (!res.ok) return;
        const json = await res.json();
        const list = json?.data?.projects || [];
        const map = {};
        list.forEach(p => {
            if (p.name) map[p.name.toLowerCase()] = p.total_seconds || 0;
        });
        calTodayProjectSec = map;
    } catch (e) {
        console.warn('failed syncing today project hours:', e);
    }
}

function getTodayDoneHours(proj) {
    let sec = 0;
    proj.mapped.forEach(m => {
        const ml = m.toLowerCase();
        if (calTodayProjectSec[ml]) sec += calTodayProjectSec[ml];
    });
    return sec / 3600;
}

function getActiveDays(proj, fromToday = false) {
    const t = todayStr();
    const startStr = fromToday && proj.start < t ? t : proj.start;
    if (startStr > proj.end) return [];
    const days = [];
    const cur = new Date(startStr + 'T00:00:00');
    const end = new Date(proj.end + 'T00:00:00');
    while (cur <= end) {
        const ds = toDateStr(cur);
        if (!proj.excludedDates.includes(ds)) days.push(ds);
        cur.setDate(cur.getDate() + 1);
    }
    return days;
}

function getProjectWeight(proj, ds) {
    if (proj.excludedDates.includes(ds)) return 0;
    const w = proj.weights?.[ds];
    return typeof w === 'number' && w >= 0 ? w : 1.0;
}

function getDailyRate(proj, ds = todayStr()) {
    if (proj.excludedDates.includes(ds)) return 0;
    const worked = getWorkedHours(proj);
    const rem = Math.max(0, proj.goalHours - worked);
    const days = getActiveDays(proj, true);
    if (days.length === 0) return 0;

    const totalWeight = days.reduce((acc, dStr) => acc + getProjectWeight(proj, dStr), 0);
    if (totalWeight <= 0) return rem / days.length;

    if (!days.includes(ds)) return 0;
    return rem * (getProjectWeight(proj, ds) / totalWeight);
}

async function buildDayScheduleAsync(token) {
    const t = todayStr();
    const raw = {};
    const activeDaySet = new Set();
    let maxEnd = '';

    for (let i = 0; i < calProjects.length; i++) {
        const p = calProjects[i];
        if (p.end > maxEnd) maxEnd = p.end;
        getActiveDays(p, true).forEach(ds => activeDaySet.add(ds));
        if ((i + 1) % 20 === 0) {
            await sleep(20);
            if (token !== undefined && token !== calRenderToken) return null;
        }
    }

    if (!maxEnd || maxEnd < t) return raw;

    const sortedDays = [...activeDaySet].sort();
    for (let i = 0; i < sortedDays.length; i++) {
        const ds = sortedDays[i];
        raw[ds] = { total: 0, byProj: {} };
        for (let j = 0; j < calProjects.length; j++) {
            const p = calProjects[j];
            if (ds >= p.start && ds <= p.end && !p.excludedDates.includes(ds)) {
                const rate = getDailyRate(p, ds);
                if (rate > 0) {
                    raw[ds].byProj[p.id] = rate;
                    raw[ds].total += rate;
                }
            }
        }
        if ((i + 1) % 20 === 0) {
            await sleep(20);
            if (token !== undefined && token !== calRenderToken) return null;
        }
    }

    const allDates = [];
    const cur = new Date(t + 'T00:00:00');
    const end = new Date(maxEnd + 'T00:00:00');
    while (cur <= end) {
        allDates.push(toDateStr(cur));
        cur.setDate(cur.getDate() + 1);
    }

    for (let i = 0; i < allDates.length; i++) {
        const ds = allDates[i];
        if (raw[ds] && raw[ds].total > 24) {
            const overflow = raw[ds].total - 24;
            const scale = 24 / raw[ds].total;
            const carryByProj = {};
            Object.keys(raw[ds].byProj).forEach(pid => {
                const orig = raw[ds].byProj[pid];
                const kept = orig * scale;
                carryByProj[pid] = orig - kept;
                raw[ds].byProj[pid] = kept;
            });
            raw[ds].total = 24;
            const nextDs = allDates[i + 1];
            if (nextDs) {
                if (!raw[nextDs]) raw[nextDs] = { total: 0, byProj: {} };
                Object.keys(carryByProj).forEach(pid => {
                    raw[nextDs].byProj[pid] = (raw[nextDs].byProj[pid] || 0) + carryByProj[pid];
                });
                raw[nextDs].total += overflow;
            }
        }
        if ((i + 1) % 20 === 0) {
            await sleep(20);
            if (token !== undefined && token !== calRenderToken) return null;
        }
    }

    cachedSchedule = raw;
    cachedScheduleKey = `${t}_${calUpdatedAt}_${calProjects.length}_${calWeightMode}`;
    return raw;
}

async function renderCalendar() {
    const token = ++calRenderToken;
    el('weightModeBtn').textContent = calWeightMode === 'project' ? 'Per-Project' : 'Total';

    const listEl = el('calProjectList');
    const grid = el('calGrid');
    if (!listEl || !grid) return;

    const schedule = await buildDayScheduleAsync(token);
    if (!schedule || token !== calRenderToken) return;

    const tStr = todayStr();
    const listFrag = document.createDocumentFragment();
    let opCount = 0;

    for (let i = 0; i < calProjects.length; i++) {
        const p = calProjects[i];
        const worked = getWorkedHours(p);
        const rem = Math.max(0, p.goalHours - worked);
        const daysLeft = getActiveDays(p, true);
        const doneToday = getTodayDoneHours(p);
        const todayInRange = tStr >= p.start && tStr <= p.end && !p.excludedDates.includes(tStr);
        const cardRate = todayInRange
            ? (schedule[tStr]?.byProj[p.id] ?? getDailyRate(p, tStr))
            : (daysLeft.length > 0 ? rem / daysLeft.length : 0);
        const cardRateLabel = todayInRange
            ? `${fmtHrs(doneToday)} / ${fmtHrs(cardRate)} today`
            : `~${fmtHrs(cardRate)}/day avg`;

        const card = document.createElement('div');
        card.className = 'p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 flex flex-col gap-1 cursor-pointer hover:border-zinc-400 dark:hover:border-zinc-600 transition-colors';
        card.addEventListener('click', () => openProjectModal(p.id));

        const pct = p.goalHours > 0 ? Math.min(100, (worked / p.goalHours) * 100) : 0;
        card.innerHTML = `
            <div class="flex items-center justify-between text-xs font-bold">
                <span class="flex items-center gap-1.5 truncate">
                    <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" style="background:${p.color}"></span>
                    ${p.name}
                </span>
                <span class="text-zinc-500 font-normal">${cardRateLabel}</span>
            </div>
            <div class="flex justify-between text-[11px] text-zinc-500">
                <span>${fmtHrs(worked)} / ${fmtHrs(p.goalHours)}</span>
                <span>${daysLeft.length}d left</span>
            </div>
            <div class="h-1 w-full bg-zinc-200 dark:bg-zinc-900 rounded-full overflow-hidden">
                <div class="h-full" style="width:${pct}%; background:${p.color}"></div>
            </div>
        `;
        listFrag.appendChild(card);

        if (++opCount % 20 === 0) {
            await sleep(20);
            if (token !== calRenderToken) return;
        }
    }

    listEl.innerHTML = '';
    listEl.appendChild(listFrag);

    const totalDoneToday = actualTotalSeconds / 3600;
    const y = calCursor.getFullYear();
    const m = calCursor.getMonth();
    el('calMonthLabel').textContent = calCursor.toLocaleDateString([], { month: 'long', year: 'numeric' });

    const gridFrag = document.createDocumentFragment();
    const firstDay = new Date(y, m, 1).getDay();
    const daysInMonth = new Date(y, m + 1, 0).getDate();

    for (let i = 0; i < firstDay; i++) {
        const blank = document.createElement('div');
        blank.className = 'min-h-[68px] sm:min-h-[82px] rounded bg-zinc-100/40 dark:bg-zinc-950/40 border border-transparent';
        gridFrag.appendChild(blank);
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const ds = toDateStr(new Date(y, m, day));
        const isToday = ds === tStr;
        const isPast = ds < tStr;

        const cell = document.createElement('div');
        cell.className = `min-h-[68px] sm:min-h-[82px] p-1.5 rounded border text-[11px] flex flex-col gap-1 cursor-pointer transition-colors ${
            isToday
                ? 'border-cyan-500 bg-cyan-500/5'
                : 'border-zinc-200 dark:border-zinc-900 bg-zinc-50 dark:bg-zinc-950 hover:border-zinc-400 dark:hover:border-zinc-700'
        } ${isPast ? 'opacity-50' : ''}`;
        cell.addEventListener('click', () => openDayModal(ds));

        const sched = schedule[ds];
        const showTotal = sched ? sched.total : 0;
        const items = [];

        calProjects.forEach(p => {
            if (ds >= p.start && ds <= p.end) {
                const excluded = p.excludedDates.includes(ds);
                const rate = excluded ? 0 : (sched?.byProj[p.id] ?? 0);
                const done = isToday ? getTodayDoneHours(p) : 0;
                items.push({ p, excluded, rate, done });
            }
        });

        const top = document.createElement('div');
        top.className = 'flex items-center justify-between font-bold';
        const totalText = isToday && showTotal > 0
            ? `${fmtHrs(totalDoneToday)}/${fmtHrs(showTotal)}`
            : (showTotal > 0 ? fmtHrs(showTotal) : '');
        top.innerHTML = `<span class="${isToday ? 'text-cyan-400' : 'text-zinc-400'}">${day}</span>${totalText ? `<span class="text-[10px] text-zinc-600 dark:text-zinc-200">${totalText}</span>` : ''}`;
        cell.appendChild(top);

        if (calWeightMode === 'project') {
            items.forEach(({ p, excluded, rate, done }) => {
                const row = document.createElement('div');
                row.className = `truncate px-1 py-0.5 rounded text-[10px] flex justify-between gap-1 ${excluded ? 'line-through opacity-50' : ''}`;
                row.style.backgroundColor = excluded ? 'transparent' : `${p.color}22`;
                row.style.color = excluded ? '#71717a' : p.color;
                const label = excluded ? 'off' : (isToday ? `${fmtHrs(done)}/${fmtHrs(rate)}` : fmtHrs(rate));
                row.innerHTML = `<span class="truncate">${p.name}</span><span>${label}</span>`;
                cell.appendChild(row);
            });
        } else if (!isPast && showTotal > 0) {
            const activeItems = items.filter(x => !x.excluded && x.rate > 0);
            const sumRates = activeItems.reduce((acc, x) => acc + x.rate, 0);
            const barWrap = document.createElement('div');
            barWrap.className = 'w-full h-2 rounded-full overflow-hidden flex bg-zinc-200 dark:bg-zinc-900 mt-auto';
            activeItems.forEach(({ p, rate }) => {
                const seg = document.createElement('div');
                const w = sumRates > 0 ? (rate / sumRates) * 100 : 100 / Math.max(1, activeItems.length);
                seg.style.width = `${w}%`;
                seg.style.backgroundColor = p.color;
                seg.title = `${p.name}: ${fmtHrs(rate)}`;
                barWrap.appendChild(seg);
            });
            cell.appendChild(barWrap);

            const pill = document.createElement('div');
            pill.className = 'px-1 py-0.5 rounded text-[10px] bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 text-center font-medium';
            pill.textContent = isToday
                ? `${fmtHrs(totalDoneToday)} / ${fmtHrs(showTotal)}`
                : `${activeItems.length} project(s)`;
            cell.appendChild(pill);
        }

        gridFrag.appendChild(cell);

        if (day % 12 === 0) {
            await sleep(20);
            if (token !== calRenderToken) return;
        }
    }

    grid.innerHTML = '';
    grid.appendChild(gridFrag);
}

function openDayModal(ds) {
    el('dayModalTitle').textContent = ds;
    const body = el('dayModalBody');
    body.innerHTML = '';

    const active = calProjects.filter(p => ds >= p.start && ds <= p.end);
    if (active.length === 0) {
        body.innerHTML = '<p class="text-xs text-zinc-500">No projects scheduled on this day.</p>';
    } else {
        const frag = document.createDocumentFragment();
        active.forEach(p => {
            const excluded = p.excludedDates.includes(ds);
            const row = document.createElement('div');
            row.className = 'flex items-center justify-between gap-2 p-2 rounded border border-zinc-200 dark:border-zinc-800';
            row.innerHTML = `
                <div class="flex items-center gap-2 text-xs font-bold min-w-0">
                    <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" style="background:${p.color}"></span>
                    <span class="truncate ${excluded ? 'line-through text-zinc-500' : ''}">${p.name}</span>
                </div>
                <button data-act="excl" type="button" class="px-2 py-1 rounded text-[11px] font-bold flex-shrink-0 ${excluded ? 'bg-zinc-800 text-zinc-400' : 'bg-cyan-500/20 text-cyan-400'}">
                    ${excluded ? 'Excluded' : 'Exclude'}
                </button>
            `;
            row.querySelector('[data-act="excl"]').addEventListener('click', () => {
                if (excluded) p.excludedDates = p.excludedDates.filter(dStr => dStr !== ds);
                else p.excludedDates.push(ds);
                saveCalState();
                renderCalendar();
                openDayModal(ds);
            });
            frag.appendChild(row);
        });
        body.appendChild(frag);
    }

    el('dayModal').classList.remove('hidden');
}

let wpProjId = null;
let wpMode = 'add';
let wpProp = false;
let wpPainting = false;
let wpCursor = null;

function initWeightPainter() {
    el('openWeightPainterBtn')?.addEventListener('click', () => {
        if (!editingProjId) return;
        el('projectModal').classList.add('hidden');
        openWeightPainter(editingProjId);
    });

    el('closeWeightModalBtn')?.addEventListener('click', () => {
        el('weightModal').classList.add('hidden');
        renderCalendar();
    });

    el('wpPrevMonthBtn')?.addEventListener('click', () => {
        if (!wpCursor) return;
        wpCursor.setMonth(wpCursor.getMonth() - 1);
        renderWeightPainter();
    });

    el('wpNextMonthBtn')?.addEventListener('click', () => {
        if (!wpCursor) return;
        wpCursor.setMonth(wpCursor.getMonth() + 1);
        renderWeightPainter();
    });

    el('wpModeBtns')?.querySelectorAll('button').forEach(btn => {
        btn.addEventListener('click', () => {
            wpMode = btn.dataset.wpMode;
            el('wpModeBtns').querySelectorAll('button').forEach(b => {
                const active = b.dataset.wpMode === wpMode;
                b.className = active
                    ? 'px-2.5 py-1 rounded font-bold bg-zinc-900 text-white dark:bg-white dark:text-black'
                    : 'px-2.5 py-1 rounded font-bold bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400';
            });
        });
    });

    el('wpPropToggle')?.addEventListener('click', () => {
        wpProp = !wpProp;
        const b = el('wpPropToggle');
        b.textContent = `Proportional: ${wpProp ? 'On' : 'Off'}`;
        b.className = wpProp
            ? 'px-2.5 py-1 rounded font-bold border border-cyan-500 text-cyan-400 bg-cyan-500/10'
            : 'px-2.5 py-1 rounded font-bold border border-zinc-300 dark:border-zinc-700 text-zinc-500';
    });

    el('wpRadiusInput')?.addEventListener('input', (e) => {
        el('wpRadiusVal').textContent = e.target.value;
    });

    el('wpResetBtn')?.addEventListener('click', () => {
        const p = calProjects.find(x => x.id === wpProjId);
        if (!p) return;
        p.weights = {};
        saveCalState();
        renderWeightPainter();
    });

    window.addEventListener('pointerup', () => { wpPainting = false; });
}

function openWeightPainter(projId) {
    wpProjId = projId;
    const p = calProjects.find(x => x.id === projId);
    if (!p) return;
    if (!p.weights) p.weights = {};
    const start = new Date(p.start + 'T00:00:00');
    const now = new Date();
    const initDate = (now >= start && now <= new Date(p.end + 'T00:00:00')) ? now : start;
    wpCursor = new Date(initDate.getFullYear(), initDate.getMonth(), 1);
    el('weightModalTitle').textContent = `Weight Painter — ${p.name}`;
    el('weightModal').classList.remove('hidden');
    renderWeightPainter();
}

function applyWeightBrush(proj, targetDs) {
    if (!proj.weights) proj.weights = {};
    const val = Math.max(0, parseFloat(el('wpValueInput').value) || 0);
    const radius = parseInt(el('wpRadiusInput').value) || 3;
    const targetTime = new Date(targetDs + 'T00:00:00').getTime();

    const applyTo = (ds, factor) => {
        if (proj.excludedDates.includes(ds)) return;
        const cur = getProjectWeight(proj, ds);
        let next = cur;
        if (wpMode === 'add') next = cur + val * factor;
        else if (wpMode === 'sub') next = Math.max(0, cur - val * factor);
        else if (wpMode === 'set') next = val;
        proj.weights[ds] = Math.round(next * 100) / 100;
    };

    if (!wpProp) {
        applyTo(targetDs, 1);
    } else {
        const startT = new Date(proj.start + 'T00:00:00');
        const endT = new Date(proj.end + 'T00:00:00');
        for (let cur = new Date(startT); cur <= endT; cur.setDate(cur.getDate() + 1)) {
            const ds = toDateStr(cur);
            const distDays = Math.abs((cur.getTime() - targetTime) / 86400000);
            if (distDays <= radius) {
                const factor = 1 - Math.pow(distDays / (radius + 1), 2);
                applyTo(ds, factor);
            }
        }
    }

    saveCalState();
    renderWeightPainter();
}

async function renderWeightPainter() {
    const token = ++wpRenderToken;
    const p = calProjects.find(x => x.id === wpProjId);
    const wrap = el('wpMonthsContainer');
    if (!p || !wrap) return;

    const rem = Math.max(0, p.goalHours - getWorkedHours(p));
    el('weightModalSub').textContent = `Remaining: ${fmtHrs(rem)} · Drag dots to paint weights (excluded days stay off).`;

    const start = new Date(p.start + 'T00:00:00');
    const end = new Date(p.end + 'T00:00:00');
    const minMonth = new Date(start.getFullYear(), start.getMonth(), 1);
    const maxMonth = new Date(end.getFullYear(), end.getMonth(), 1);

    if (!wpCursor || wpCursor < minMonth) wpCursor = new Date(minMonth);
    if (wpCursor > maxMonth) wpCursor = new Date(maxMonth);

    const months = [];
    for (let i = 0; i < 2; i++) {
        const mDate = new Date(wpCursor.getFullYear(), wpCursor.getMonth() + i, 1);
        if (mDate <= maxMonth) months.push(mDate);
    }

    const prevBtn = el('wpPrevMonthBtn');
    const nextBtn = el('wpNextMonthBtn');
    if (prevBtn) prevBtn.disabled = wpCursor <= minMonth;
    if (nextBtn) {
        const nextFirst = new Date(wpCursor.getFullYear(), wpCursor.getMonth() + 1, 1);
        nextBtn.disabled = nextFirst > maxMonth;
    }

    const fmtM = (dt) => dt.toLocaleDateString([], { month: 'short', year: 'numeric' });
    const rangeLabel = el('wpRangeLabel');
    if (rangeLabel) {
        rangeLabel.textContent = months.length === 2
            ? `${fmtM(months[0])} – ${fmtM(months[1])}`
            : fmtM(months[0]);
    }

    const activeDays = getActiveDays(p, false);
    const maxW = Math.max(1, ...activeDays.map(ds => getProjectWeight(p, ds)));
    const hoverInfo = el('wpHoverInfo');
    const wrapFrag = document.createDocumentFragment();

    let opCount = 0;
    for (let mi = 0; mi < months.length; mi++) {
        const mCursor = months[mi];
        const y = mCursor.getFullYear();
        const m = mCursor.getMonth();

        const monthBox = document.createElement('div');
        monthBox.className = 'p-3 rounded-lg border border-zinc-200 dark:border-zinc-900 bg-zinc-100/30 dark:bg-zinc-950 space-y-2';

        const title = document.createElement('div');
        title.className = 'text-xs font-bold text-zinc-400 text-center';
        title.textContent = mCursor.toLocaleDateString([], { month: 'long', year: 'numeric' });
        monthBox.appendChild(title);

        const grid = document.createElement('div');
        grid.className = 'grid grid-cols-7 gap-1.5 w-fit mx-auto select-none touch-none';

        const firstDay = new Date(y, m, 1).getDay();
        const daysInMonth = new Date(y, m + 1, 0).getDate();

        for (let i = 0; i < firstDay; i++) {
            const b = document.createElement('div');
            b.className = 'w-6 h-6';
            grid.appendChild(b);
        }

        for (let day = 1; day <= daysInMonth; day++) {
            const ds = toDateStr(new Date(y, m, day));
            const inSpan = ds >= p.start && ds <= p.end;
            const excluded = p.excludedDates.includes(ds);
            const w = inSpan ? getProjectWeight(p, ds) : 0;
            const hrs = inSpan ? getDailyRate(p, ds) : 0;
            const alpha = inSpan && !excluded && maxW > 0 ? Math.max(0.12, Math.min(1, w / maxW)) : 0;

            const dot = document.createElement('div');
            dot.className = `w-6 h-6 rounded-md transition-transform ${
                inSpan
                    ? (excluded
                        ? 'bg-zinc-700/60 border border-dashed border-zinc-400/80'
                        : 'border border-zinc-700/40 cursor-crosshair hover:scale-110')
                    : 'bg-zinc-900/20 opacity-25 pointer-events-none'
            }`;

            if (inSpan && !excluded) {
                dot.style.backgroundColor = `${p.color}${Math.round(alpha * 255).toString(16).padStart(2, '0')}`;
            }

            if (inSpan) {
                const info = `${ds} · w=${w.toFixed(2)} · ${excluded ? 'off' : fmtHrs(hrs)}`;
                dot.title = info;
                dot.addEventListener('pointerenter', () => {
                    if (hoverInfo) hoverInfo.textContent = info;
                    if (wpPainting && !excluded) applyWeightBrush(p, ds);
                });
                if (!excluded) {
                    dot.addEventListener('pointerdown', (e) => {
                        e.preventDefault();
                        wpPainting = true;
                        if (hoverInfo) hoverInfo.textContent = info;
                        applyWeightBrush(p, ds);
                    });
                }
            }

            grid.appendChild(dot);

            if (++opCount % 20 === 0) {
                await sleep(20);
                if (token !== wpRenderToken) return;
            }
        }

        monthBox.appendChild(grid);
        wrapFrag.appendChild(monthBox);
    }

    wrap.innerHTML = '';
    wrap.appendChild(wrapFrag);
}
