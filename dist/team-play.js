let teamSession = null;
let teamTimer = null;
let teamBusy = false;
let teamSoloName = '照服員';
const TEAM_COLORS = ['#284564','#936342','#445e91','#9b4e68'];

const teamIntroBefore = careRenderIntro;
careRenderIntro = function() {
  teamIntroBefore();
  const buttons = $('#carestart')?.parentElement;
  if (!buttons) return;
  const form = document.createElement('div');
  form.className = 'team-config';
  form.innerHTML = '<div class="field"><label for="team-name">照服員暱稱</label><input id="team-name" maxlength="16" placeholder="輸入你想顯示的名字"></div>'
    +'<div class="field"><label for="team-limit">合作房間人數</label><select id="team-limit"><option value="2">2 人｜合作</option><option value="3">3 人｜合作</option><option value="4">4 人｜合作</option></select></div>'
    +'<div class="field"><label for="team-code">加入別人的房間</label><input id="team-code" maxlength="7" placeholder="7 碼邀請碼" autocomplete="off" autocapitalize="characters"></div>'
    +'<div class="work-action-buttons"><button class="primary" id="team-create">建立合作房間</button><button class="secondary" id="team-join">用邀請碼加入</button><button class="secondary" id="team-resume" hidden>回到上次房間</button></div><p class="muted" id="team-config-message" role="status"></p>';
  buttons.before(form);
  const start = $('#carestart');
  const solo = start.onclick;
  $('#team-name').value = teamSoloName==='照服員'?'':teamSoloName;
  start.textContent = '開始單人值班 →';
  start.onclick = () => {
    if (teamBusy) return;
    teamSoloName = $('#team-name').value.trim().slice(0,16) || '照服員';
    solo();
  };
  $('#team-create').onclick = () => {
    teamSoloName = $('#team-name').value.trim().slice(0,16) || '照服員';
    const limit = Number($('#team-limit').value);
    if (limit===1) return solo();
    if (teamSoloName==='照服員'&&!$('#team-name').value.trim()) return teamConfigMessage('請先輸入暱稱。');
    teamConnect({action:'create',limit,name:teamSoloName});
  };
  $('#team-join').onclick = () => teamConnect({action:'join',code:$('#team-code').value.trim(),name:$('#team-name').value.trim()});
  const saved = teamSaved();
  if (saved) {
    $('#team-resume').hidden = false;
    $('#team-resume').onclick = () => teamConnect({action:'status',...saved});
  }
};

function teamConfigMessage(message) {
  const target = $('#team-config-message');
  if (target) target.textContent = message;
}

function teamSaved() {
  try { return JSON.parse(sessionStorage.getItem('care-team-room')||'null'); }
  catch { return null; }
}

async function teamRequest(data) {
  const endpoint = globalThis.CARE_TEAM_API_URL;
  if(!endpoint) throw new Error('多人合作服務尚未啟用，請稍後再試。');
  const r = await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const result = await r.json().catch(()=>({}));
  if (!r.ok) throw new Error(result.error || '連不到房間服務。');
  return result;
}

async function teamConnect(data) {
  if (teamBusy) return;
  teamBusy = true;
  teamConfigMessage('正在連線…');
  const form = $('#team-config-message');
  try {
    const {view,token} = await teamRequest(data);
    if (form!==$('#team-config-message')) return;
    teamSession = {code:view.code,token:token||data.token,view,message:''};
    try { sessionStorage.setItem('care-team-room',JSON.stringify({code:teamSession.code,token:teamSession.token})); } catch {}
    teamRender();
    clearInterval(teamTimer);
    teamTimer=setInterval(()=>teamSend('status'),1500);
  } catch(error) {
    teamConfigMessage(error.message);
  } finally {teamBusy=false}
}

async function teamSend(action, fields={}) {
  if (!teamSession||!$('#team-board')) {
    clearInterval(teamTimer);
    teamSession=null;
    return;
  }
  if (teamBusy) return;
  const session=teamSession;
  teamBusy=true;
  try {
    const {view,feedback} = await teamRequest({action,code:session.code,token:session.token,...fields});
    if(teamSession!==session||!$('#team-board')) return;
    session.view=view;
    if(action!=='status') session.message=feedback||'';
    if(session.offline){session.offline=false;if(action==='status')session.message='已恢復連線。'}
    teamRender();
    if(view.finished)clearInterval(teamTimer);
  } catch(error) {
    if(teamSession!==session||!$('#team-board')) return;
    session.offline=action==='status';
    session.message=error.message;
    teamRender();
  } finally {teamBusy=false}
}

function teamSeconds(until,now) {
  const seconds=Math.max(0,Math.ceil((until-now)/1000));
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
}

function teamMap(view) {
  const zones=SKETCH_DAY_ROOMS.filter(room=>room.id!=='rest');
  const players=view.players.map((p,i)=>{
    const room=zones.find(zone=>zone.id===p.room);
    const column=i%2, row=Math.floor(i/2);
    const x=room.x+room.w/2+(column?60:-60);
    const y=room.y+68+row*Math.min(62,room.h-80);
    const fit=[...p.name].length>7?'textLength="100" lengthAdjust="spacingAndGlyphs"':'';
    return `<g transform="translate(${x},${y})" pointer-events="none"><title>${escapeBank(p.name)}</title><rect x="-55" y="-55" width="110" height="23" rx="7" fill="#fffef5"/><text y="-39" text-anchor="middle" font-weight="700" fill="#2a3037" font-size="14" ${fit}>${escapeBank(p.name)}</text><path d="M-13 11Q-15-11 0-11Q15-11 13 11Z" fill="${TEAM_COLORS[i]}"/><circle cy="-20" r="11" fill="#e8bda0"/><path d="M-11-21Q-10-36 3-32Q14-30 11-19L7-24L-8-24Z" fill="#655348"/></g>`;
  }).join('');
  return `<svg class="sketch-map" viewBox="0 0 1120 800" role="group" aria-label="合作日照中心地圖"><rect width="1120" height="800" fill="#eeece6" rx="15"/>${zones.map(r=>{
    const urgent=view.tasks.some(t=>t.room===r.id&&t.event&&['ready','claimed'].includes(t.status));
    return `<g class="sketch-zone ${urgent?'care-red':''}" data-team-room="${r.id}" role="button" tabindex="0" aria-label="前往${r.name}"><rect class="zone-floor" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${r.color}"/><text x="${r.x+18}" y="${r.y+32}" class="zone-title">${r.name}</text>${sketchRoomContents(r)}${sketchWalls(r.id)}<rect class="zone-outline" x="${r.x+3}" y="${r.y+3}" width="${r.w-6}" height="${r.h-6}" rx="4"/></g>`;
  }).join('')}${players}</svg>`;
}

function teamRender() {
  const {view:v,message}=teamSession;
  const me=v.players.find(p=>p.id===v.you);
  const name=id=>escapeBank(v.players.find(p=>p.id===id)?.name||'隊友');
  const roomName=id=>SKETCH_DAY_ROOMS.find(r=>r.id===id)?.name||'';
  const roster=v.players.map((p,i)=>`<span class="team-player"><i style="background:${TEAM_COLORS[i]}"></i>${name(p.id)}${p.id===v.you?'（你）':''}${p.id===v.host?' · 房主':''}${v.ends?' · '+roomName(p.room):''}</span>`).join('');
  const header=`<header class="team-header"><div><span class="eyebrow">日照中心 · 合作值班</span><h2>${v.finished?'共同交班':v.ends?'值班進行中':'等待隊友加入'}</h2></div><button id="team-back" class="secondary">回選班</button></header><div class="team-roster">${roster}</div>`;
  let body;
  if(!v.ends) {
    body=`<section class="panel"><p>已加入 ${v.players.length} / ${v.limit} 人</p><p>邀請碼</p><strong class="team-code">${v.code}</strong><p>請隊友開啟日照中心，輸入暱稱與邀請碼。</p><button class="primary" id="team-start" ${v.host===v.you&&v.players.length===v.limit?'':'disabled'}>開始合作班</button></section>`;
  } else {
    const mine=v.tasks.find(t=>t.claimedBy===v.you&&t.status==='claimed');
    const ready=v.tasks.filter(t=>['ready','claimed'].includes(t.status));
    const imminent=ready.some(t=>t.event&&t.expires-v.now<15000);
    const statuses={done:'已完成',expired:'逾時',scheduled:'稍後出現',claimed:'處理中',ready:'待處理'};
    const rows=v.tasks.map(t=>{
      const status=t.doneBy?'由 '+name(t.doneBy)+' 完成':t.claimedBy?name(t.claimedBy)+' 處理中':statuses[t.status];
      const claim=t.name!=='核對餐盤'&&!v.finished&&!mine&&t.status==='ready'&&me.room===t.room&&me.arriveAt<=v.now;
      return `<article class="team-task ${t.event&&['ready','claimed'].includes(t.status)?'team-alert':''}"><b>${t.event?careIcon('alert')+' ':''}${t.name}</b><small>${roomName(t.room)} · ${status}${t.event&&['ready','claimed'].includes(t.status)?' · '+teamSeconds(t.expires,v.now):''}</small>${claim?`<button class="secondary" data-team-claim="${t.id}">接手</button>`:''}</article>`;
    }).join('');
    const question=mine&&!v.finished?`<section class="panel team-question"><span class="eyebrow">剩下 ${teamSeconds(mine.claimUntil,v.now)}</span><h3>${mine.name}</h3><p>${mine.prompt}</p><div class="case-object-row">${mine.choices.map((option,i)=>`<button data-team-answer="${i}">${option}</button>`).join('')}</div><button class="secondary case-return" id="team-release">交回工作單</button></section>`:'';
    body=`<div class="team-meters ${imminent?'team-alert':''}"><strong>${v.finished?'本班結束':careIcon('timer')+' 班內剩餘 '+teamSeconds(v.ends,v.now)}</strong><span>團隊 ${v.score} 分</span><span>完成 ${v.tasks.filter(t=>t.status==='done').length} / ${v.tasks.length} 件</span></div>${imminent?'<p class="team-alert team-warning" role="status">有突發事件快逾時，請就近的隊友支援。</p>':''}<div class="team-layout"><div><div class="team-map">${teamMap(v)}</div><p class="muted">${v.finished?'交班完成':me.arriveAt>v.now?'正前往 '+roomName(me.room):'你在 '+roomName(me.room)+'。點地圖前往其他區域。'}</p>${question}</div><aside class="panel"><h3>共同工作單</h3>${rows}<h3>交接紀錄</h3><ul class="team-handover-notes">${v.log.map(line=>'<li>'+escapeBank(line)+'</li>').join('')}</ul></aside></div>`;
  }
  stableHTML('#app','<div id="team-board" class="team-board care-playing">'+header+body+'<p class="team-feedback" role="status">'+escapeBank(message)+'</p></div>');
  $('#team-back').onclick=()=>{
    teamSession=null;
    clearInterval(teamTimer);
    app._careHTML=null;
    setupGame('day');
  };
  const start=$('#team-start');
  if(start)start.onclick=()=>teamSend('start');
  document.querySelectorAll('[data-team-room]').forEach(button=>{
    button.onclick=()=>{if(!v.finished)teamSend('move',{room:button.dataset.teamRoom})};
    button.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();button.onclick()}};
  });
  document.querySelectorAll('[data-team-claim]').forEach(button=>button.onclick=()=>teamSend('claim',{task:Number(button.dataset.teamClaim)}));
  const mine=v.tasks.find(t=>t.claimedBy===v.you&&t.status==='claimed');
  document.querySelectorAll('[data-team-answer]').forEach(button=>button.onclick=()=>teamSend('answer',{task:mine.id,answer:Number(button.dataset.teamAnswer)}));
  const release=$('#team-release');
  if(release)release.onclick=()=>teamSend('release',{task:mine.id});
}

const teamRenderBefore=renderWorkplace;
renderWorkplace=function() {
  teamRenderBefore();
  const label=$('#worker text');
  if(shiftWorld?.care&&label) {
    label.textContent=teamSoloName;
    label.setAttribute('y','-42');
  }
};

// The day entry is initially rendered by care-play.js before this script loads.
if (location.hash==='#day' && $('#carestart')) careRenderIntro();
