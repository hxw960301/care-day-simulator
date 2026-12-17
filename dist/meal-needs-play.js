
let mealNeedSelection=null;
let mealNeedFeedback='';

function mealNeedContext() {
  if(teamSession?.view&&document.querySelector('#team-board')) {
    const v=teamSession.view;
    return {world:teamSession,round:v.mealRound,player:v.players.find(p=>p.id===v.you),now:v.now,ended:v.finished,team:true};
  }
  const w=shiftWorld;
  if(!w||w.ended)return null;
  if(w.care)return {world:w,people:w.care.people,player:{id:'local',room:w.arrived,arriveAt:w.dest?Infinity:0},now:w.elapsed*1000,day:true};
  if(w.mealRound)return {world:w,round:w.mealRound,player:{id:'nursing-player',room:w.arrived,arriveAt:w.dest?Infinity:0},now:w.elapsed*1000};
  return null;
}

function mealNeedTiming(ctx,p) {
  return ctx.day?{start:p.mealStarted===undefined?null:p.mealStarted*1000,duration:(p.mealDuration||60)*1000}:
    {start:ctx.round.startedAt,duration:p.duration};
}

function openMealNeed(id) {
  const ctx=mealNeedContext();
  const p=(ctx?.day?ctx.people:ctx?.round?.people)?.find(p=>p.id===id);
  if(!p||ctx.ended)return;
  const timing=mealNeedTiming(ctx,p);
  if(!CareMealNeeds.pending(p,timing.start,timing.duration,ctx.now))return;
  if(ctx.player.room!==p.room||ctx.player.arriveAt>ctx.now) {
    if(ctx.player.arriveAt<=ctx.now) {
      if(ctx.team)teamSend('move',{room:p.room});else moveTo(p.room);
    }
    return;
  }
  if(!ctx.team&&(shiftWorld.paused||shiftWorld.modal||shiftWorld.dest))return;
  if(!ctx.team&&ctx.day) {
    const position=carePosition(p);
    shiftWorld.x=position.x+28;shiftWorld.y=position.y;
    $('#worker')?.setAttribute('transform','translate('+shiftWorld.x+' '+shiftWorld.y+')');
  }
  mealNeedSelection={world:ctx.world,person:id};
  mealNeedFeedback='';
  renderMealNeed();
}

function renderMealNeed() {
  const ctx=mealNeedContext();
  const p=ctx&&mealNeedSelection?.world===ctx.world&&
    (ctx.day?ctx.people:ctx.round.people).find(p=>p.id===mealNeedSelection.person);
  let host=document.querySelector('#meal-need-operation');
  if(!p){if(host)host.remove();return;}
  if(!host){host=document.createElement('section');host.id='meal-need-operation';app.append(host);}
  const timing=mealNeedTiming(ctx,p),spec=CareMealNeeds.details(p);
  host.innerHTML='<div class="toilet-operation meal-need-operation" role="dialog" aria-label="用餐協助">'+
    '<button class="secondary" id="meal-need-close">收起，返回現場</button><h2>'+escapeBank(p.name)+' · 用餐協助</h2>'+
    '<div class="meal-help-target" data-meal-help-target><span style="font-size:52px">👵 🍽️</span><p>「'+escapeBank(spec.quote)+'」</p><small>把用品拖到長輩面前，或點選用品協助</small></div>'+
    (p.mealHelpDone?'<p>'+escapeBank(p.mealHelpNote)+'</p>':'<div class="hands-tools">'+
      [['cup','🥤','個人水杯'],['tray','🍽️','調整餐盤'],['record','📋','觀察並回報']].map(([tool,icon,label])=>
        '<button draggable="true" data-meal-help="'+tool+'" '+(ctx.ended?'disabled':'')+'><span style="font-size:32px">'+icon+'</span><br>'+label+'</button>').join('')+'</div>')+
    '<p role="status">'+escapeBank(mealNeedFeedback||'請先了解長輩的需要，再使用合適的用品。')+'</p></div>';
  $('#meal-need-close').onclick=()=>{mealNeedSelection=null;host.remove();};
  const send=async tool=>{
    const current=mealNeedContext();
    if(!current||current.world!==ctx.world||current.ended)return;
    if(ctx.team) {
      await teamSend('meal-assist',{person:p.id,tool});
      if(mealNeedSelection?.world===ctx.world){mealNeedFeedback=teamSession.message||'';renderMealNeed();}
      return;
    }
    const w=shiftWorld;
    if(w.paused||w.modal||w.dest||w.arrived!==p.room)return;
    const held=ctx.day?w.care.carriedTray:w.mealRound.people.some(x=>x.carriedBy==='nursing-player');
    if(held){mealNeedFeedback='請先送出餐盤或放回送餐車，再協助長輩。';renderMealNeed();return;}
    const result=CareMealNeeds.assist(p,timing.start,timing.duration,w.elapsed*1000,tool);
    mealNeedFeedback=result.message;
    if(result.okay) {
      const note=clockLabel()+' '+p.name+' · '+result.message;
      if(ctx.day)w.care.notes.push(note);else w.logs.unshift(note);
    }
    updateWorkplace();renderMealNeed();
  };
  document.querySelectorAll('[data-meal-help]').forEach(b=>{
    b.onclick=()=>send(b.dataset.mealHelp);
    b.ondragstart=e=>e.dataTransfer.setData('text/plain',b.dataset.mealHelp);
  });
  const target=document.querySelector('[data-meal-help-target]');
  if(target){target.ondragover=e=>e.preventDefault();target.ondrop=e=>{e.preventDefault();send(e.dataTransfer.getData('text/plain'));};}
}

function bindMealNeedButtons() {
  document.querySelectorAll('[data-meal-need]').forEach(b=>b.onclick=()=>openMealNeed(b.dataset.mealNeed));
}

const mealNeedCollectBefore=lunchCollect;
lunchCollect=function(task,p) {
  const w=shiftWorld;
  if(p.mealStarted!==undefined&&!p.mealCollected) {
    if(CareMealNeeds.pending(p,p.mealStarted*1000,p.mealDuration*1000,w.elapsed*1000)) {openMealNeed(p.id);return;}
    if(CareMealNeeds.progress(p,p.mealStarted*1000,p.mealDuration*1000,w.elapsed*1000)<100) {
      task.notice=p.name+' 還在用餐，請留給他時間。';careRenderFocus();return;
    }
  }
  return mealNeedCollectBefore(task,p);
};

const mealNeedBindBefore=careBindPeople;
careBindPeople=function() {
  mealNeedBindBefore();
  document.querySelectorAll('[data-care-person]').forEach(b=>{
    const previous=b.onclick;
    b.onclick=e=>{
      const w=shiftWorld,p=w?.care&&carePerson(b.dataset.carePerson);
      if(p?.lunchDelivered&&CareMealNeeds.pending(p,p.mealStarted===undefined?null:p.mealStarted*1000,p.mealDuration*1000,w.elapsed*1000)) {
        e.stopPropagation();openMealNeed(p.id);return;
      }
      previous?.(e);
    };
  });
};

const mealNeedResidentBefore=careResidentSvg;
careResidentSvg=function(p,focus=false) {
  const svg=mealNeedResidentBefore(p,focus),w=shiftWorld;
  if(!p.lunchDelivered||!CareMealNeeds.pending(p,p.mealStarted===undefined?null:p.mealStarted*1000,p.mealDuration*1000,w.elapsed*1000))return svg;
  return svg.replace('</g>','<text x="0" y="-42" text-anchor="middle" font-size="20">✋</text></g>');
};

const mealNeedFocusBefore=careRenderFocus;
careRenderFocus=function() {
  mealNeedFocusBefore();
  const w=shiftWorld;
  if(w?.care) {
    const panel=$('#care-room-host .care-current-task');
    if(panel&&['lunch','mealreview'].includes(w.tasks.find(t=>t.id===w.care.focus?.taskId)?.reportKey)) {
      const needs=w.care.people.filter(p=>p.lunchDelivered&&CareMealNeeds.pending(p,p.mealStarted===undefined?null:p.mealStarted*1000,p.mealDuration*1000,w.elapsed*1000));
      const old=panel.querySelector?.('[data-meal-reminders]');old?.remove();
      panel.insertAdjacentHTML?.('beforeend','<div data-meal-reminders>'+needs.map(p=>'<button class="secondary" data-meal-need="'+p.id+'">✋ '+p.name+' 招手</button>').join('')+'</div>');
      bindMealNeedButtons();
    }
  }
};

const mealNeedPulseBefore=shiftPulse;
shiftPulse=function() {
  mealNeedPulseBefore();
  const w=shiftWorld;
  if(!w?.care||w.paused||w.modal||w.ended)return;
  for(const p of w.care.people.filter(p=>p.lunchDelivered&&p.mealStarted!==undefined&&!p.mealCollected)) {
    const pending=CareMealNeeds.pending(p,p.mealStarted*1000,p.mealDuration*1000,w.elapsed*1000);
    const progress=CareMealNeeds.progress(p,p.mealStarted*1000,p.mealDuration*1000,w.elapsed*1000);
    p.mealReaction=pending?'✋ 招手，需要協助':progress>=100?'已吃完，可以收盤':'正在用餐 · '+progress+'%';
  }
  if(['lunch','mealreview'].includes(w.tasks.find(t=>t.id===w.care.focus?.taskId)?.reportKey))careRenderFocus();
};

const mealNeedTeamBefore=teamRender;
teamRender=function(){
  mealNeedTeamBefore();
  bindMealNeedButtons();
  renderMealNeed();
  const v=teamSession?.view;if(!v?.mealRound)return;
  document.querySelectorAll('[data-team-resident]').forEach(b=>{
    const previous=b.onclick;
    b.onclick=e=>{
      const p=v.mealRound.people.find(p=>p.id===b.dataset.teamResident);
      if(p?.delivered&&CareMealNeeds.pending(p,v.mealRound.startedAt,p.duration,v.now)){e.stopPropagation();openMealNeed(p.id);return;}
      previous?.(e);
    };
  });
};

const mealNeedMapBefore=teamMap;
teamMap=function(v){
  let svg=mealNeedMapBefore(v);
  for(const p of v.mealRound?.people||[])if(p.delivered&&CareMealNeeds.pending(p,v.mealRound.startedAt,p.duration,v.now))
    svg=svg.replace(p.name+'</text>',p.name+' ✋</text>');
  return svg;
};
