(function kiln(){
const root=document.querySelector('#board');
const assets='../../system-app/assets/system/';
const tabs=['Home','Workouts','Splits','Progress','Settings'];
const weekdays=['M','T','W','T','F','S','S'];
const names=['Bench press','Incline dumbbell press','Push-up'];
const baseline=[0,9,0,9,0,0,0, 9,0,0,12,0,0,0, 6,0,12,0,9,0,0, 9,0,9,0,0,0,0];
const pip=(pose,cls='pip')=>`<img class="${cls}" src="${assets}mascot/${pose}.png" alt="Pip">`;
const button=(label,action,cls='primary')=>`<button class="${cls}" data-action="${action}">${label}</button>`;
const label=t=>`<small class="mono">${t}</small>`;
const title=(k,t)=>`${label(k)}<h1>${t}</h1>`;
const item=(name,info)=>`<div class="item"><h3>${name}</h3><small>${info}</small></div>`;
const spread=(name,info='')=>`<div class="spread"><h2>${name}</h2><small>${info}</small></div>`;
const number=n=>n.toLocaleString('en-US');
const clock=n=>`${Math.floor(n/60)}:${String(n%60).padStart(2,'0')}`;
const block=(label,value)=>`<div><small>${label}</small><b>${value}</b></div>`;
const bar=(n,max)=>`<div class="signal" role="img" aria-label="${n} of ${max}">${Array.from({length:max},(_,i)=>`<i class="${i<n?'on':''}"></i>`).join('')}</div>`;
function totals(s){const done=s.log.flat().filter(set=>set.done);return {sets:done.length,kg:done.reduce((v,x)=>v+x.reps*x.kg,0)}}
function home(s){const t=totals(s);return title('Thu, 10 December','Good morning, Mika.')+`<section class="poster"><div class="photo"><div>${label('Today’s workout')}<h2>Upper<br>body</h2></div></div><footer><div><h3>${s.saved?'Session saved':'Strength training'}</h3><small>3 exercises · 9 sets</small></div>${button(s.saved?'View log ↗':s.started?'Resume →':'Start →',s.saved?'Reward':'Session')}</footer></section>`+spread('Your week','07—13 DEC')+`<div class="week">${weekdays.map((d,i)=>`<div class="${i===3?'today':[0,2].includes(i)?'hit':''}"><small>${d}</small><b>${7+i}</b></div>`).join('')}</div><div class="summary">${block('Workouts',(s.saved?3:2)+' / 4')+block('Volume',number(4280+(s.saved?t.kg:0))+' kg')}</div>`}
function session(s){const t=totals(s),rows=s.log[s.exercise],rest=Math.max(0,Math.ceil((s.restUntil-Date.now())/1000));
return title('Upper body','Live session')+`<div class="meter"><div class="toolbar">${label('Elapsed')}<small>${t.sets} sets · ${number(t.kg)} kg</small></div><b class="timer" data-clock>${clock(Math.floor((Date.now()-s.start)/1000))}</b>${bar(t.sets,9)}</div>`+spread(names[s.exercise],`${s.exercise+1} / 3`)+`<div class="sets mono"><span>Set</span><span>Kg</span><span>Reps</span><span>Done</span></div>${rows.map((set,i)=>`<div class="sets"><small>${i+1}</small>${['kg','reps'].map(k=>`<input aria-label="Set ${i+1} ${k}" data-row="${i}" data-key="${k}" type="number" min="0" value="${set[k]}">`).join('')}<button aria-label="Set ${i+1} done" aria-pressed="${set.done}" class="${set.done?'on':''}" data-action="set/${i}">${set.done?'✓':'○'}</button></div>`).join('')}<div class="toolbar">${button('← Prev','prev','secondary')}${button('Next →','next','secondary')}</div>${s.restUntil?`<div class="rest">${pip('rest')}<div>${label('Rest timer')}<h2 data-rest>${clock(rest)}</h2></div>${button('Skip','skip','secondary')}</div>`:''}${t.sets?button('Finish workout →','save','primary wide'):'<p>Complete one set to finish.</p>'}`}
function progress(s){const t=totals(s),xp=360+(s.saved?50+t.sets*10:0),history=baseline.slice();if(s.saved)history[24]=t.sets;
return title('Training record','Progress')+`<section class="level"><div class="toolbar"><div>${label('Current level')}<div class="num">04</div></div>${pip('celebrate')}</div><div class="toolbar"><small>${xp} / 800 XP</small><small>${800-xp} to level 5</small></div>${bar(Math.round(xp/800*20),20)}</section>`+spread('Training activity','16 NOV—13 DEC')+`<div class="daylabels">${weekdays.map(d=>`<small>${d}</small>`).join('')}</div><div class="heat" role="img" aria-label="Completed sets across four weeks. ${history.filter(x=>x>0).length} days trained.">${history.map((n,i)=>`<i title="Day ${i+1}: ${n} completed sets" class="${n>=12?'high':n>=9?'mid':n>0?'low':''}"></i>`).join('')}</div><div class="legend"><small>Fewer sets</small><i class="low"></i><i class="mid"></i><i class="high"></i><small>More</small></div>`+spread('Weekly quest')+item('Complete 40 sets',`${18+(s.saved?t.sets:0)} / 40 sets`)}
function workouts(s){return title('Thursday, 10 December','Workout plan')+`<div class="gridtwo"><img class="thumb" src="../../design/anatomy/front.svg" alt="Chest, deltoids and triceps highlighted"><div>${label('Muscle focus')}<h2>Upper body</h2><p>Chest · Deltoids · Triceps</p></div></div>`+names.map((n,i)=>item(n,['3 × 8 · 40 kg','3 × 8 · 12 kg','3 × 10 · Bodyweight'][i])).join('')+button(s.saved?'View saved session':'Open session →',s.saved?'Reward':'Session','primary wide')}
function reward(s){const t=totals(s);return `<div class="reward">${pip('celebrate')}${title('Workout saved',`+${50+t.sets*10} XP`)}<p>Upper body · ${t.sets} completed sets</p><div class="summary">${block('Volume',number(t.kg)+' kg')+block('Elapsed',clock(s.duration))}</div></div>`+button('View progress →','Progress','primary wide')}
const screens={Home:home,Session:session,Progress:progress,Workouts:workouts,Reward:reward,Splits:()=>title('Training library','Splits')+['Upper / Lower','Push / Pull / Legs','Full body'].map((n,i)=>item(n,['4 days per week','6 days per week','3 days per week'][i])).join(''),Settings:()=>title('Preferences','Settings')+item('Profile','Mika')+item('Workout reminders','Planned days · 07:00')+item('Weight unit','Kilograms')};
function render(phone,reset=false){const s=phone.state,old=phone.querySelector('.scroll')?.scrollTop||0;
phone.classList.toggle('dark',s.page==='Session');
const selected=['Session','Reward'].includes(s.page)?'Workouts':s.page;
phone.innerHTML=`<div class="status"><span>9:41</span><i class="battery" aria-hidden="true"></i></div><div class="scroll"><div class="top"><div class="brand">System<span aria-hidden="true" style="color:#e9663b">.</span></div>${pip('portrait','avatar')}</div>${screens[s.page](s)}</div><nav class="nav" aria-label="Main navigation">${tabs.map(t=>`<button data-action="${t}" ${selected===t?'class="selected" aria-current="page"':''}><img src="${assets}navigation/${t.toLowerCase()}.png" alt="">${t}</button>`).join('')}</nav>`;
phone.querySelector('.scroll').scrollTop=reset?0:old}
function setup(){root.replaceChildren();for(const page of ['Home','Session','Progress']){const phone=document.createElement('article');phone.className='phone';phone.setAttribute('aria-label',page+' concept');phone.state={page,started:page==='Session',exercise:0,saved:false,start:Date.now()-(page==='Session'?522000:0),restUntil:page==='Session'?Date.now()+90000:0,log:names.map((_,i)=>Array.from({length:3},(_,j)=>({kg:[40,12,0][i],reps:[8,8,10][i],done:page==='Session'&&i===0&&j===0})))};root.append(phone);render(phone)}}
root.addEventListener('change',event=>{const input=event.target;if(!input.dataset.key)return;const s=input.closest('.phone').state;const value=Number(input.value);s.log[s.exercise][Number(input.dataset.row)][input.dataset.key]=Number.isFinite(value)?Math.max(0,value):0;render(input.closest('.phone'))});
root.addEventListener('click',event=>{const button=event.target.closest('[data-action]');if(!button)return;const phone=button.closest('.phone'),s=phone.state;const [action,index]=button.dataset.action.split('/');let reset=false;
if(Object.hasOwn(screens,action)){s.page=action;reset=true;if(action==='Session'&&!s.started){s.started=true;s.start=Date.now()}}
else if(action==='next'||action==='prev'){s.exercise=(s.exercise+(action==='next'?1:2))%3}
else if(action==='set'){const set=s.log[s.exercise][Number(index)];set.done=!set.done;if(set.done)s.restUntil=Date.now()+90000}
else if(action==='skip'){s.restUntil=0}
else if(action==='save'){s.saved=true;s.duration=Math.floor((Date.now()-s.start)/1000);s.page='Reward';reset=true}
render(phone,reset)});
setInterval(()=>{for(const p of root.children){if(p.state.page!=='Session')continue;const s=p.state;p.querySelector('[data-clock]').textContent=clock(Math.floor((Date.now()-s.start)/1000));const r=p.querySelector('[data-rest]');if(r)r.textContent=clock(Math.max(0,Math.ceil((s.restUntil-Date.now())/1000)))}},1000);
document.querySelector('#reset').addEventListener('click',setup);setup();
})();
