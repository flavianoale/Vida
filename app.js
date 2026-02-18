/* Vida em Missões - PWA simples, offline.
   Dados salvos localmente. */

const STORAGE_KEY = "vem_v1";

const MISSIONS = [
  { id:"espirito", icon:"⚔️", title:"Espírito", desc:"Oração manhã + noite", points:1 },
  { id:"corpo", icon:"💪", title:"Corpo", desc:"Treino ou caminhada forte", points:1 },
  { id:"mente", icon:"🧠", title:"Mente", desc:"1 bloco 50 min de estudo", points:1 },
  { id:"disciplina", icon:"🔥", title:"Disciplina", desc:"Sem pornografia + controlar compulsão", points:1 },
  { id:"controle", icon:"📵", title:"Controle", desc:"Celular dentro do limite", points:1 }
];

const BOSS = {
  limpo7: { label:"7 dias limpo", goal:7, hint:"Conte 1 por dia que você ficou limpo." },
  treino3: { label:"3 treinos na semana", goal:3, hint:"Conte 1 por treino (real, não teatro)." },
  estudo5: { label:"5 blocos de estudo", goal:5, hint:"Conte 1 por bloco de 50 min." },
  dormir5: { label:"Dormir cedo 5 dias", goal:5, hint:"Conte 1 por dia dormindo no horário." }
};

function isoDate(d = new Date()){
  const x = new Date(d);
  x.setHours(0,0,0,0);
  return x.toISOString().slice(0,10);
}

function getWeekKey(d = new Date()){
  // ISO week-ish: use Monday as start; compute year-week number
  const date = new Date(d);
  date.setHours(0,0,0,0);
  // Thursday in current week decides the year.
  date.setDate(date.getDate() + 3 - ((date.getDay() + 6) % 7));
  const week1 = new Date(date.getFullYear(), 0, 4);
  const weekNo = 1 + Math.round(((date - week1) / 86400000 - 3 + ((week1.getDay() + 6) % 7)) / 7);
  return `${date.getFullYear()}-W${String(weekNo).padStart(2,"0")}`;
}

function loadState(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    if(!raw) return null;
    return JSON.parse(raw);
  }catch(e){ return null; }
}

function saveState(s){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
}

function defaultState(){
  const today = isoDate();
  return {
    today,
    weekKey: getWeekKey(),
    done: {}, // done[today][missionId]=true
    weekPoints: {}, // weekPoints[weekKey]=int
    streak: 0,
    lastStreakDay: null,
    bossKey: "limpo7",
    bossProg: {}, // bossProg[weekKey]={limpo7: x, ...}
    settings: { sound:false, haptics:true, phoneLimit:3, trainMin:20 }
  };
}

function ensureMaps(s){
  s.done ||= {};
  s.weekPoints ||= {};
  s.bossProg ||= {};
  s.settings ||= { sound:false, haptics:true, phoneLimit:3, trainMin:20 };
  return s;
}

function haptic(){
  const s = state.settings;
  if(!s.haptics) return;
  if("vibrate" in navigator) navigator.vibrate(15);
}

function play(id){
  if(!state.settings.sound) return;
  const el = document.getElementById(id);
  if(el){
    try{ el.currentTime = 0; el.play(); }catch(e){}
  }
}

function calcTodayScore(){
  const d = state.done[state.today] || {};
  return MISSIONS.reduce((acc,m)=> acc + (d[m.id] ? m.points : 0), 0);
}

function setTodayStatus(score){
  const el = document.getElementById("todayStatus");
  if(score >= 5){
    el.textContent = "Perfeito";
    el.style.color = "var(--ok)";
  }else if(score >= 4){
    el.textContent = "Vitorioso";
    el.style.color = "var(--warn)";
  }else{
    el.textContent = "Perdido";
    el.style.color = "var(--bad)";
  }
}

function updateWeekRank(){
  const wk = state.weekKey;
  const pts = state.weekPoints[wk] || 0;
  const rankEl = document.getElementById("rank");
  let r = "C";
  if(pts >= 30) r = "S";
  else if(pts >= 25) r = "A";
  else if(pts >= 20) r = "B";
  rankEl.textContent = r;
}

function ensureToday(){
  const today = isoDate();
  const wk = getWeekKey();
  if(state.today !== today){
    // roll day
    state.today = today;
  }
  if(state.weekKey !== wk){
    state.weekKey = wk;
  }
  state.done[state.today] ||= {};
  state.weekPoints[state.weekKey] ||= 0;
  state.bossProg[state.weekKey] ||= {};
  for(const k of Object.keys(BOSS)){
    if(typeof state.bossProg[state.weekKey][k] !== "number") state.bossProg[state.weekKey][k] = 0;
  }
}

function updateStreakIfDayCompleted(previousScore, newScore){
  // Only increment streak when you cross from <4 to >=4 on the same day first time
  const dayKey = state.today;
  const completed = newScore >= 4;
  const wasCompleted = previousScore >= 4;

  if(completed && !wasCompleted){
    // Determine if streak continues (yesterday was also completed)
    const last = state.lastStreakDay;
    const yesterday = new Date(dayKey);
    yesterday.setDate(yesterday.getDate()-1);
    const yKey = isoDate(yesterday);

    if(last === yKey){
      state.streak = (state.streak || 0) + 1;
    }else{
      state.streak = 1;
    }
    state.lastStreakDay = dayKey;
    play("sfxLevel");
    haptic();
  }else if(!completed && wasCompleted){
    // If user unchecks and drops below 4, do not auto-decrement streak (avoids frustration).
    // Streak is based on daily completion; you can "lose" it by failing at end-of-day, but we keep it stable.
  }
}

function updateUI(){
  ensureToday();
  const score = calcTodayScore();
  document.getElementById("todayScore").textContent = score;
  document.getElementById("streak").textContent = state.streak || 0;
  document.getElementById("weekPoints").textContent = state.weekPoints[state.weekKey] || 0;
  document.getElementById("bar").style.width = `${(score/5)*100}%`;
  setTodayStatus(score);
  updateWeekRank();
  updateBossUI();
  // toggles
  document.getElementById("soundToggle").checked = !!state.settings.sound;
  document.getElementById("hapticsToggle").checked = !!state.settings.haptics;
  document.getElementById("phoneLimit").value = state.settings.phoneLimit ?? 3;
  document.getElementById("trainMin").value = state.settings.trainMin ?? 20;
}

function renderMissions(){
  const host = document.getElementById("missions");
  host.innerHTML = "";
  const dayDone = state.done[state.today] || {};
  for(const m of MISSIONS){
    const row = document.createElement("div");
    row.className = "mission";
    const left = document.createElement("div");
    left.className = "mleft";
    left.innerHTML = `<div class="icon">${m.icon}</div>
      <div>
        <div class="mtitle">${m.title}</div>
        <div class="mdesc">${m.desc}</div>
      </div>`;
    const btn = document.createElement("button");
    const isDone = !!dayDone[m.id];
    btn.className = "btn" + (isDone ? " done" : "");
    btn.textContent = isDone ? "Concluída ✓" : "Concluir";
    btn.addEventListener("click", ()=>{
      ensureToday();
      const prev = calcTodayScore();
      state.done[state.today] ||= {};
      state.done[state.today][m.id] = !state.done[state.today][m.id];
      const now = calcTodayScore();

      // Week points: add/remove 1 depending on toggle
      const delta = (state.done[state.today][m.id] ? 1 : -1);
      state.weekPoints[state.weekKey] = (state.weekPoints[state.weekKey] || 0) + delta;
      if(state.weekPoints[state.weekKey] < 0) state.weekPoints[state.weekKey] = 0;

      // Boss progression (depends on boss type)
      applyBossDelta(m.id, delta);

      updateStreakIfDayCompleted(prev, now);

      saveState(state);
      renderMissions();
      updateUI();
      play("sfxDone");
      haptic();
    });
    row.appendChild(left);
    row.appendChild(btn);
    host.appendChild(row);
  }
}

function applyBossDelta(missionId, delta){
  const boss = state.bossKey;
  const wk = state.weekKey;
  state.bossProg[wk] ||= {};
  if(typeof state.bossProg[wk][boss] !== "number") state.bossProg[wk][boss] = 0;

  // Map which mission contributes to which boss
  const contributes =
    (boss === "limpo7" && missionId === "disciplina") ||
    (boss === "treino3" && missionId === "corpo") ||
    (boss === "estudo5" && missionId === "mente") ||
    (boss === "dormir5" && missionId === "controle"); // proxy: "controle" includes dormir cedo? user can interpret

  if(contributes){
    state.bossProg[wk][boss] = Math.max(0, state.bossProg[wk][boss] + delta);
  }
}

function updateBossUI(){
  const sel = document.getElementById("bossSelect");
  sel.value = state.bossKey;
  const goal = BOSS[state.bossKey].goal;
  document.getElementById("bossGoal").textContent = goal;
  const wk = state.weekKey;
  const prog = (state.bossProg[wk] && typeof state.bossProg[wk][state.bossKey] === "number") ? state.bossProg[wk][state.bossKey] : 0;
  document.getElementById("bossProg").textContent = prog;
  document.getElementById("bossHint").textContent = BOSS[state.bossKey].hint;
}

function wire(){
  document.getElementById("soundToggle").addEventListener("change", (e)=>{
    state.settings.sound = e.target.checked;
    saveState(state);
  });
  document.getElementById("hapticsToggle").addEventListener("change", (e)=>{
    state.settings.haptics = e.target.checked;
    saveState(state);
  });
  document.getElementById("phoneLimit").addEventListener("change", (e)=>{
    state.settings.phoneLimit = Number(e.target.value || 0);
    saveState(state);
  });
  document.getElementById("trainMin").addEventListener("change", (e)=>{
    state.settings.trainMin = Number(e.target.value || 0);
    saveState(state);
  });

  document.getElementById("bossSelect").addEventListener("change", (e)=>{
    state.bossKey = e.target.value;
    saveState(state);
    updateUI();
  });

  document.getElementById("btnResetDay").addEventListener("click", ()=>{
    // Reset today's completion (and adjust week points & boss accordingly)
    ensureToday();
    const d = state.done[state.today] || {};
    let delta = 0;
    for(const m of MISSIONS){
      if(d[m.id]){ delta -= 1; } // removing completed missions
    }
    state.weekPoints[state.weekKey] = Math.max(0, (state.weekPoints[state.weekKey] || 0) + delta);

    // reset boss contributions by re-evaluating contributions: simplest approach - set today's done to empty and recalc week points would be larger refactor.
    // We'll just clear today's done and not touch boss here (keep it simple).
    state.done[state.today] = {};
    saveState(state);
    renderMissions();
    updateUI();
    haptic();
  });

  document.getElementById("btnNewWeek").addEventListener("click", ()=>{
    // Start a new week manually (useful if user wants to reset on Sunday night)
    const now = new Date();
    state.weekKey = getWeekKey(now) + "-R"; // forced new key
    state.weekPoints[state.weekKey] = 0;
    state.bossProg[state.weekKey] = {};
    for(const k of Object.keys(BOSS)) state.bossProg[state.weekKey][k] = 0;
    saveState(state);
    updateUI();
    haptic();
  });

  // Register SW
  if("serviceWorker" in navigator){
    navigator.serviceWorker.register("sw.js").catch(()=>{});
  }
}

let state = ensureMaps(loadState() || defaultState());
ensureToday();
saveState(state);

wire();
renderMissions();
updateUI();