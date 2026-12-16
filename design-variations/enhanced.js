(function preview(){
const assets="../system-app/assets/system/";
const tabs=["Home","Workouts","Splits","Progress","Settings"];
const iconNames=["home","workouts","splits","progress","settings"];
const days=["M","T","W","T","F","S","S"];
const board=document.querySelector("#board");
const view=document.querySelector("#view");
const theme=document.querySelector("#theme");
const pet=(name,cls="pet")=>`<img class="${cls}" src="${assets}mascot/${name}.png" alt="Pip ${name==='rest'?'resting':name==='celebrate'?'celebrating':name==='ready'?'ready to train':'the plate beetle'}">`;
const btn=(label,action,cls="")=>`<button class="btn ${cls}" data-action="${action}">${label}</button>`;
const heading=(label,title)=>`<div class="kicker">${label}</div><h1>${title}</h1>`;
const bar=percent=>`<div class="bar"><i style="width:${percent}%"></i></div>`;
const metric=(label,value)=>`<div class="metric"><small>${label}</small><b>${value}</b></div>`;
const entry=(title,sub,end="")=>`<div class="line split"><div><h3>${title}</h3><p>${sub}</p></div>${end}</div>`;
const segment=(options,selected,group)=>`<div class="seg">${options.map(o=>`<button class="${o===selected?'on':''}" aria-pressed="${o===selected}" data-action="${group}/${o}">${o}</button>`).join("")}</div>`;
function xp(){return `<section class="card"><div class="split"><strong>Level 4</strong><span class="sub">360 / 800 XP</span></div>${bar(45)}</section>`}
function home(s){return heading("Thursday · 10 December","Morning, Mika.")+xp()+`<section class="feature"><div class="hero"><div><div class="kicker">Today's workout</div><h2>Upper body</h2><p>3 exercises · 9 sets</p></div>${pet('ready')}</div>${btn(s.finished?"View workout":"Start workout →",s.finished?"Summary":"Session","primary")}</section><h2>This week</h2><div class="grid">${metric('Workouts','2 / 4')+metric('Volume','4,280 kg')+metric('Sets','18')+metric('Time trained','1h 12m')}</div><div class="card"><h3>Volume by day</h3><div class="bars" aria-label="Monday 2180 kilograms, Wednesday 2100 kilograms, other days zero">${[78,0,75,0,0,0,0].map(h=>`<i style="height:${h}%"></i>`).join('')}</div><div class="split">${days.map(d=>`<small>${d}</small>`).join('')}</div></div>`}
function workouts(s){const weekly=s.mode==="This week";return heading("Training plan","Workouts")+segment(["Day","This week"],s.mode,"mode")+`<div class="week">${days.map((d,i)=>`<span class="${i===3?'on':''}">${d}</span>`).join('')}</div><section class="card"><div class="kicker">${weekly?'Weekly frequency':'Thursday · Muscle focus'}</div><h2>${weekly?'Weekly coverage':'Upper body'}</h2><div class="diagram"><img src="../design/anatomy/${s.side.toLowerCase()}${weekly?'-week':''}.svg" alt="${s.side} muscle map"><div class="key">${weekly?'<small>Training days</small><b>Chest × 2<br>Deltoids × 2<br>Triceps × 1</b>':'<small><i class="dot" style="background:#ff9a3d"></i>Primary</small><b>Chest</b><small><i class="dot" style="background:#7cc4ff"></i>Secondary</small><b>Deltoids<br>Triceps</b>'}</div></div>${segment(["Front","Back"],s.side,"side")}</section><h2>${weekly?'Coverage':'Exercises'}</h2>${weekly?entry('Untrained','Calves · Hamstrings'):entry('Bench press','3 × 8 · 40 kg')+entry('Incline dumbbell press','3 × 8 · 12 kg')+entry('Push-up','3 × 10 · Bodyweight')+btn('Start workout →','Session','primary')}`}
function totals(s){return {sets:s.sets.filter(x=>x.done).length,volume:s.sets.reduce((sum,x)=>sum+(x.done?x.reps*x.kg:0),0)}}
function session(s){const t=totals(s);return heading('Workout in progress','Upper body')+`<div class="row"><span class="pill">08:42 elapsed</span><span class="sub">${t.sets} ${t.sets===1?"set":"sets"} · ${t.volume} kg</span></div><section class="card"><div class="kicker">Exercise 1 of 3</div><h2>Bench press</h2><div class="set kicker"><span>Set</span><span>kg</span><span>Reps</span><span>Done</span></div>${s.sets.map((x,i)=>`<div class="set"><b>${i+1}</b>${["kg","reps"].map(k=>`<input type="number" min="0" aria-label="Set ${i+1} ${k}" data-index="${i}" data-key="${k}" value="${x[k]}">`).join('')}<button class="btn ${x.done?'done':''}" aria-label="Complete set ${i+1}" aria-pressed="${x.done}" data-action="set/${i}">${x.done?'✓':'○'}</button></div>`).join('')}</section>${s.rest!==null?`<section class="card"><div class="split"><div><div class="kicker">Rest timer</div><h2>${Math.floor(s.rest/60)}:${String(s.rest%60).padStart(2,'0')}</h2></div>${pet('rest')}</div><div class="row">${btn('−15s','minus')+btn('+15s','plus')+btn('Skip','skip')}</div></section>`:''}${entry('Incline dumbbell press','3 × 8 · 12 kg')+entry('Push-up','3 × 10 · Bodyweight')}${t.sets?btn('Finish workout','Finish','primary'):'<p>Complete a set to finish.</p>'}`}
function summary(s){const t=totals(s);const award=50+10*t.sets;return heading('Workout saved','Upper body')+`<section class="feature">${pet('celebrate','largepet')}<h2>+${award} XP</h2><p>50 for finishing · ${10*t.sets} for completed sets</p></section><div class="grid">${metric('Sets',t.sets)+metric('Volume',t.volume+' kg')}</div>`+btn('Back to Home','Home','primary')}
function progress(){return heading('Training record','Progress')+`<section class="feature"><div class="hero"><div><div class="kicker">Current level</div><h2>Level 4</h2><p>440 XP to Level 5</p></div>${pet('celebrate')}</div></section>${xp()}<div class="grid">${metric('Strength','26')+metric('Endurance','14')+metric('Consistency','19')}</div><div class="card"><h3>Weekly quests</h3>${entry('Complete 40 sets','18 / 40 completed')}${bar(45)}</div><h2>Achievements</h2><div class="card glyphs">${['workouts','streak','plan'].map(n=>`<img src="${assets}achievements/${n}.png" alt="${n} badge">`).join('')}</div>`}
function splits(s){const data={Presets:[['Push / Pull / Legs','Six training days'],['Upper / Lower','Four training days'],['Full Body 3x','Three training days']],Community:[['Three-day strength','By Mika · Score 12'],['Weekend training','By Lee · Score 7']],Mine:[['Upper body routine','Private · 4 days']]};return heading('Training library','Splits')+segment(Object.keys(data),s.scope,'scope')+data[s.scope].map(([title,info])=>`<section class="card"><div class="kicker">${s.scope}</div><h2>${title}</h2><p>${info}</p></section>`).join('')}
function settings(){return heading('Preferences','Settings')+`<div class="card">${entry('Profile','Mika')+entry('Appearance',document.body.classList.contains('light')?'Light':'Dark',btn('Change','theme'))+entry('Workout reminders','Planned days · 07:00')}</div><div class="card">${entry('Privacy policy','Account and training data')+entry('Terms of service','Using System')}</div>`}
function login(){return `<div class="feature">${pet('ready','largepet')}</div>${heading('System','Log in')}<p>Continue your training with Pip.</p><section class="card">Username or email<div class="field"></div>Password<div class="field"></div><p>Forgot password?</p>${btn('Log in','Home','primary')}</section>`}
function gallery(){return `<div class="gallery">${[['App icon','app-icon.png'],['Android foreground','android-foreground.png'],['Themed icon','android-monochrome.png'],['Splash','splash-mark.png'],['Pip · Portrait','mascot/portrait.png'],['Pip · Ready','mascot/ready.png'],['Pip · Rest','mascot/rest.png'],['Pip · Celebrate','mascot/celebrate.png'],['Achievements','achievement-icons.png']].map(([label,name])=>`<a href="${assets+name}"><img src="${assets+name}" alt="">${label}</a>`).join('')}</div>`}

const treatment = document.querySelector('#treatment');
const enhanced = () => treatment.value === 'Enhanced';
const volumeByDay = [2180, 0, 2100, 0, 0, 0, 0];
const weeklyVolume = volumeByDay.reduce((sum, kg) => sum + kg, 0);
const number = value => value.toLocaleString('en-US');

function segments(completed, total) {
  return '<div class="segments" aria-hidden="true">' +
    Array.from({length: total}, (_, i) => '<i class="' + (i < completed ? 'filled' : '') + '"></i>').join('') + '</div>';
}
function weeklyCards() {
  const dayNames = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
  const columns = volumeByDay.map((kg, day) =>
    `<div title="${dayNames[day]} · ${number(kg)} kg"><i style="--bar-ratio:${kg / Math.max(...volumeByDay)}"></i><span>${days[day]}</span></div>`).join('');
  const chartLabel = volumeByDay.map((kg, day) => dayNames[day] + ' ' + number(kg) + ' kg').join(', ');
  return `<section class="volume-card"><div class="kicker">Weekly volume</div>
    <strong class="big-number">${number(weeklyVolume)} <small>kg</small></strong>
    <div class="volume-plot" role="img" aria-label="${chartLabel}">${columns}</div></section>
    <div class="grid paired"><div class="metric"><small>Workouts</small><b>2 / 4</b>${segments(2,4)}</div>
    <div class="metric"><small>Sets logged</small><b>18</b><span class="metric-note">Across 2 workouts</span></div></div>
    <div class="duration-strip"><span>Time trained</span><b>1h 12m</b></div>`;
}
function enhancedHome(s) {
  return heading('Thursday · 10 December','Morning, Mika.') + xp() +
    `<section class="feature plate-card"><div class="hero"><div><div class="kicker">Today's workout</div><h2>Upper body</h2><p>3 exercises · 9 sets</p></div>${pet('ready')}</div>
    ${btn(s.finished?'View workout':'Start workout →',s.finished?'Summary':'Session','primary')}</section>
    <h2>This week</h2>` + weeklyCards();
}
function enhancedProgress() {
  const earned = 360, goal = 800;
  return heading('Training record','Progress') +
    `<section class="level-card"><div class="level-ring" style="--progress:${earned / goal * 100}%" aria-hidden="true"><strong>4</strong></div>
    <div><div class="kicker">Current level</div><h2>Level 4</h2><p>${earned} / ${goal} XP</p></div>${pet('celebrate')}</section>
    <p class="next-level">${goal-earned} XP to Level 5</p>
    <div class="stat-band">${metric('Strength','26')+metric('Endurance','14')+metric('Consistency','19')}</div>
    <section class="card quest"><div class="kicker">Weekly quest</div><h2>Complete 40 sets</h2><p>18 / 40 completed</p>${bar(18/40*100)}</section>
    <h2>Achievements</h2><div class="card glyphs">${['workouts','streak','plan'].map(n=>`<img src="${assets}achievements/${n}.png" alt="${n} badge">`).join('')}</div>`;
}
function enhancedSession(s) {
  const live = totals(s);
  const measures = '<div class="live-measures">' + metric('Elapsed','08:42') + metric('Sets',live.sets) + metric('Volume',number(live.volume)+' kg') + '</div>';
  const template = document.createElement('template');
  template.innerHTML = session(s);
  template.content.querySelector('.row').outerHTML = measures;
  const exercise = template.content.querySelector('.card');
  exercise.classList.add('logging-card');
  exercise.querySelector('h2').insertAdjacentHTML('afterend', segments(live.sets,s.sets.length));
  return template.innerHTML;
}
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
  phone.innerHTML = `<div class="status"><span>9:41</span><i aria-hidden="true"></i></div><div class="content">${(enhanced() && enhancedScreens[state.page] || screens[state.page])(state)}</div>${navigation(state.page)}`;
  phone.querySelector('.content').scrollTop = reset ? 0 : scroll;
  if (focusedTab) phone.querySelector(`.dock [data-action="${focusedTab}"]`)?.focus({preventScroll: true});
}
const enhancedScreens = {Home: enhancedHome, Progress: enhancedProgress, Session: enhancedSession};
function show(){board.replaceChildren();if(view.value==='Assets'){board.innerHTML=gallery();return}
const pages=view.value==='Overview'?['Home','Progress','Session']:[view.value];
for(const page of pages){const phone=document.createElement('article');phone.className='device';phone.state={page,scope:'Presets',side:'Front',mode:'Day',rest:90,finished:false,sets:[{kg:40,reps:8,done:true},{kg:40,reps:8,done:false},{kg:40,reps:8,done:false}]};board.append(phone);render(phone)}}
function switchTheme(){document.body.classList.toggle('light');theme.textContent=document.body.classList.contains('light')?'Dark mode':'Light mode';board.querySelectorAll('.device').forEach(p=>render(p))}
board.addEventListener('change',event=>{const input=event.target;if(!input.dataset.key)return;const phone=input.closest('.device');phone.state.sets[Number(input.dataset.index)][input.dataset.key]=Math.max(0,Number(input.value));render(phone)});
board.addEventListener('click',event=>{const button=event.target.closest('[data-action]');if(!button)return;const phone=button.closest('.device'),s=phone.state;const [action,value]=button.dataset.action.split('/');let reset=false;
if(action==='theme'){switchTheme();return}if(action in screens){s.page=action;reset=true}else if(action==='save'){s.finished=true;s.page='Summary';reset=true}else if(['mode','scope','side'].includes(action)){s[action]=value}else if(action==='set'){const set=s.sets[Number(value)];set.done=!set.done;if(set.done)s.rest=90}else if(action==='skip'){s.rest=null}else if(action==='plus'||action==='minus'){s.rest=Math.max(0,s.rest+(action==='plus'?15:-15))}render(phone,reset)});
treatment.addEventListener('change', () => { document.body.classList.toggle('enhanced', enhanced()); board.querySelectorAll('.device').forEach(phone => render(phone)); });
view.addEventListener('change',show);theme.addEventListener('click',switchTheme);show();
})();
