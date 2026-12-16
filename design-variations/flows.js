(function preview(){
const assets="../system-app/assets/system/";
const tabs=["Home","Workouts","Splits","Progress","Settings"];
const iconNames=["home","workouts","splits","progress","settings"];
const days=["M","T","W","T","F","S","S"];
const board=document.querySelector("#board");
const concept=document.body.className;

const pet=(name,cls="pet")=>`<img class="${cls}" src="${assets}mascot/${name}.png" alt="Pip ${name==='rest'?'resting':name==='celebrate'?'celebrating':name==='ready'?'ready to train':'the plate beetle'}">`;
const btn=(label,action,cls="")=>`<button class="btn ${cls}" data-action="${action}">${label}</button>`;
const heading=(label,title)=>`<div class="kicker">${label}</div><h1>${title}</h1>`;
const bar=percent=>`<div class="bar"><i style="width:${percent}%"></i></div>`;
const metric=(label,value)=>`<div class="metric"><small>${label}</small><b>${value}</b></div>`;
const entry=(title,sub,end="")=>`<div class="line split"><div><h3>${title}</h3><p>${sub}</p></div>${end}</div>`;
const segment=(options,selected,group)=>`<div class="seg">${options.map(o=>`<button class="${o===selected?'on':''}" aria-pressed="${o===selected}" data-action="${group}/${o}">${o}</button>`).join("")}</div>`;
function xp(){return `<section class="card"><div class="split"><strong>Level 4</strong><span class="sub">360 / 800 XP</span></div>${bar(45)}</section>`}
function home(s) {
  const stats = metric('Workouts','2 / 4') + metric('Volume','4,280 kg') + metric('Sets','18') + metric('Time trained','1h 12m');
  const today = '<div class="kicker">Today’s workout</div><h2>Upper body</h2><p>3 exercises · 9 sets</p>';
  const start = btn(s.finished?'View workout':'Start workout →',s.finished?'Summary':'Session','primary');
  const week = '<div class="statshead"><h2>This week</h2><span>7–13 Dec</span></div>';
  const mast = label => '<div class="edition"><b>'+label+'</b><span class="kicker">Thu · 10 Dec</span></div>';
  if (concept === 'paper') return mast('System / Field Notes')+'<h1>Morning, Mika.</h1><section class="cover">'+pet('ready')+today+start+'</section>'+week+'<div class="ledger">'+stats+'</div>'+xp();
  if (concept === 'track') return mast('SYSTEM / TRACK CLUB')+'<h1>Morning, Mika.</h1><section class="cover">'+today+pet('ready')+start+'</section>'+week+'<div class="grid">'+stats+'</div>'+xp();
  return mast('System • Pocket Pal')+'<h1>Morning, Mika.</h1><section class="cover">'+pet('ready')+today+start+'</section>'+xp()+week+'<div class="grid">'+stats+'</div>';
}
function workouts(s){const weekly=s.mode==="This week";return heading("Training plan","Workouts")+segment(["Day","This week"],s.mode,"mode")+`<div class="week">${days.map((d,i)=>`<span class="${i===3?'on':''}">${d}</span>`).join('')}</div><section class="card"><div class="kicker">${weekly?'Weekly frequency':'Thursday · Muscle focus'}</div><h2>${weekly?'Weekly coverage':'Upper body'}</h2><div class="diagram"><img src="../design/anatomy/${s.side.toLowerCase()}${weekly?'-week':''}.svg" alt="${s.side} muscle map"><div class="key">${weekly?'<small>Training days</small><b>Chest × 2<br>Deltoids × 2<br>Triceps × 1</b>':'<small><i class="dot" style="background:#ff9a3d"></i>Primary</small><b>Chest</b><small><i class="dot" style="background:#7cc4ff"></i>Secondary</small><b>Deltoids<br>Triceps</b>'}</div></div>${segment(["Front","Back"],s.side,"side")}</section><h2>${weekly?'Coverage':'Exercises'}</h2>${weekly?entry('Untrained','Calves · Hamstrings'):entry('Bench press','3 × 8 · 40 kg')+entry('Incline dumbbell press','3 × 8 · 12 kg')+entry('Push-up','3 × 10 · Bodyweight')+btn('Start workout →','Session','primary')}`}
function totals(s){return {sets:s.sets.filter(x=>x.done).length,volume:s.sets.reduce((sum,x)=>sum+(x.done?x.reps*x.kg:0),0)}}
function session(s){const t=totals(s);return heading('Workout in progress','Upper body')+`<div class="row"><span class="pill">08:42 elapsed</span><span class="sub">${t.sets} ${t.sets===1?"set":"sets"} · ${t.volume} kg</span></div><section class="card"><div class="kicker">Exercise 1 of 3</div><h2>Bench press</h2><div class="set kicker"><span>Set</span><span>kg</span><span>Reps</span><span>Done</span></div>${s.sets.map((x,i)=>`<div class="set"><b>${i+1}</b>${["kg","reps"].map(k=>`<input type="number" min="0" aria-label="Set ${i+1} ${k}" data-index="${i}" data-key="${k}" value="${x[k]}">`).join('')}<button class="btn ${x.done?'done':''}" aria-label="Complete set ${i+1}" aria-pressed="${x.done}" data-action="set/${i}">${x.done?'✓':'○'}</button></div>`).join('')}</section>${s.rest!==null?`<section class="card"><div class="split"><div><div class="kicker">Rest timer</div><h2>${Math.floor(s.rest/60)}:${String(s.rest%60).padStart(2,'0')}</h2></div>${pet('rest')}</div><div class="row">${btn('−15s','minus')+btn('+15s','plus')+btn('Skip','skip')}</div></section>`:''}${entry('Incline dumbbell press','3 × 8 · 12 kg')+entry('Push-up','3 × 10 · Bodyweight')}${t.sets?btn('Finish workout','Finish','primary'):'<p>Complete a set to finish.</p>'}`}
function summary(s){const t=totals(s);const award=50+10*t.sets;return heading('Workout saved','Upper body')+`<section class="feature">${pet('celebrate','largepet')}<h2>+${award} XP</h2><p>50 for finishing · ${10*t.sets} for completed sets</p></section><div class="grid">${metric('Sets',t.sets)+metric('Volume',t.volume+' kg')}</div>`+btn('Back to Home','Home','primary')}
function progress(){return heading('Training record','Progress')+`<section class="feature"><div class="hero"><div><div class="kicker">Current level</div><h2>Level 4</h2><p>440 XP to Level 5</p></div>${pet('celebrate')}</div></section>${xp()}<div class="grid">${metric('Strength','26')+metric('Endurance','14')+metric('Consistency','19')}</div><div class="card"><h3>Weekly quests</h3>${entry('Complete 40 sets','18 / 40 completed')}${bar(45)}</div><h2>Achievements</h2><div class="card glyphs">${['workouts','streak','plan'].map(n=>`<img src="${assets}achievements/${n}.png" alt="${n} badge">`).join('')}</div>`}
function splits(s){const data={Presets:[['Push / Pull / Legs','Six training days'],['Upper / Lower','Four training days'],['Full Body 3x','Three training days']],Community:[['Three-day strength','By Mika · Score 12'],['Weekend training','By Lee · Score 7']],Mine:[['Upper body routine','Private · 4 days']]};return heading('Training library','Splits')+segment(Object.keys(data),s.scope,'scope')+data[s.scope].map(([title,info])=>`<section class="card"><div class="kicker">${s.scope}</div><h2>${title}</h2><p>${info}</p></section>`).join('')}
function settings(){return heading('Preferences','Settings')+`<div class="card">${entry('Profile','Mika')+entry('Appearance',concept==='track'?'Dark':'Light')+entry('Workout reminders','Planned days · 07:00')}</div><div class="card">${entry('Privacy policy','Account and training data')+entry('Terms of service','Using System')}</div>`}
function login(){return `<div class="feature">${pet('ready','largepet')}</div>${heading('System','Log in')}<p>Continue your training with Pip.</p><section class="card">Username or email<div class="field"></div>Password<div class="field"></div><p>Forgot password?</p>${btn('Log in','Home','primary')}</section>`}
const screens={Home:home,Workouts:workouts,Session:session,Summary:summary,Progress:progress,Splits:splits,Settings:settings,Login:login,Finish:s=>heading('Session summary','Finish workout?')+`<div class="card"><h2>${totals(s).sets} completed sets</h2><p>${totals(s).volume} kg · 08:42 elapsed</p></div>`+btn('Finish and save','save','primary')+btn('Keep going','Session')};
function navigation(page) {
  if (page === 'Login') return '';
  const selected = ['Session', 'Summary', 'Finish'].includes(page) ? 'Workouts' : page;
  const buttons = tabs.map((tab, index) => {
    const state = tab === selected ? 'class="active" aria-current="page"' : '';
    return `<button data-action="${tab}" ${state}><img class="tab-icon" src="${assets}navigation/${iconNames[index]}.png" alt="">${tab}</button>`;
  });
  return `<nav class="dock" aria-label="Main navigation">${buttons.join('')}</nav>`;
}
function render(phone, reset = false) {
  const state = phone.state;
  const scroll = phone.querySelector('.content')?.scrollTop || 0;
  const focusedTab = phone.querySelector('.dock button:focus')?.dataset.action;
  phone.innerHTML = `<div class="status"><span>9:41</span><i aria-hidden="true"></i></div><div class="content">${screens[state.page](state)}</div>${navigation(state.page)}`;
  phone.querySelector('.content').scrollTop = reset ? 0 : scroll;
  if (focusedTab) phone.querySelector(`.dock [data-action="${focusedTab}"]`)?.focus({preventScroll: true});
}
function show(){
const requested = new URLSearchParams(location.search).get("screen");
const page = Object.hasOwn(screens, requested) ? requested : "Home";
const phone=document.createElement('article');phone.className='device';phone.state={page,scope:'Presets',side:'Front',mode:'Day',rest:90,finished:false,sets:[{kg:40,reps:8,done:true},{kg:40,reps:8,done:false},{kg:40,reps:8,done:false}]};board.append(phone);render(phone)}
board.addEventListener('change',event=>{const input=event.target;if(!input.dataset.key)return;const phone=input.closest('.device');phone.state.sets[Number(input.dataset.index)][input.dataset.key]=Math.max(0,Number(input.value));render(phone)});
board.addEventListener('click',event=>{const button=event.target.closest('[data-action]');if(!button)return;const phone=button.closest('.device'),s=phone.state;const [action,value]=button.dataset.action.split('/');let reset=false;
if(action in screens){s.page=action;reset=true}else if(action==='save'){s.finished=true;s.page='Summary';reset=true}else if(['mode','scope','side'].includes(action)){s[action]=value}else if(action==='set'){const set=s.sets[Number(value)];set.done=!set.done;if(set.done)s.rest=90}else if(action==='skip'){s.rest=null}else if(action==='plus'||action==='minus'){s.rest=Math.max(0,s.rest+(action==='plus'?15:-15))}render(phone,reset)});
show();
})();
