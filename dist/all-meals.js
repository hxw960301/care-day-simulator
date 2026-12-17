
function sharedMealPanel(round, player, now, roomName) {
  const textures=['正常','剪碎','泥狀'];
  const held=round.people.find(p=>p.carriedBy===player.id);
  return '<section class="panel shared-meals"><h3>備餐、發餐與收盤</h3><p>已送達 '+round.people.filter(p=>p.delivered).length+' / '+round.people.length+' · 已收盤 '+round.people.filter(p=>p.collected).length+' / '+round.people.length+'</p>'+
    (held?'<div class="lunch-carry"><strong>手上餐盤 · '+held.name+'</strong>'+handsPlate(held.texture)+'<span>'+textures[held.texture]+'餐</span><button class="secondary" data-shared-action="meal-return" data-person="'+held.id+'">回備餐區放回餐盤</button></div>':'')+
    '<div class="hands-meal-grid">'+round.people.map(p=>{
      const atKitchen=player.room===round.kitchen;
      const atPerson=player.room===p.room;
      const ready=round.startedAt!==null&&CareMealNeeds.progress(p,round.startedAt,p.duration,now)>=100;
      const actions=!p.delivered?
        (atKitchen&&!p.carriedBy?'<div class="hands-tools">'+textures.map((name,i)=>'<button data-shared-action="meal-prepare" data-person="'+p.id+'" data-texture="'+i+'">'+name+'餐</button>').join('')+'</div>':'')+
        (atKitchen&&p.prepared&&!p.carriedBy&&!held?'<button class="primary" data-shared-action="meal-pick" data-person="'+p.id+'">拿起餐盤</button>':'')+
        (atPerson&&held?'<button class="primary" data-shared-action="meal-deliver" data-person="'+p.id+'">核對並送給 '+p.name+'</button>':''):
        (atPerson&&ready&&!p.collected?'<button class="primary" data-shared-action="meal-collect" data-person="'+p.id+'">收回碗盤</button>':'');
      return '<article class="hands-plate"><strong>'+p.name+'</strong><small>'+roomName(p.room)+' · 個人餐食卡 '+textures[p.need]+'餐</small>'+handsPlate(p.texture)+'<span>'+CareMeals.status(round,p,now)+'</span>'+actions+(p.delivered&&CareMealNeeds.pending(p,round.startedAt,p.duration,now)?'<button class="secondary" data-meal-need="'+p.id+'">✋ 走近了解需求</button>':'')+'</article>';
    }).join('')+'</div></section>';
}

function bindSharedMeals(send) {
  bindMealNeedButtons();
  document.querySelectorAll('[data-shared-action]').forEach(button=>{
    button.onclick=()=>send(button.dataset.sharedAction,{
      person:button.dataset.person,
      ...(button.dataset.texture!==undefined?{texture:Number(button.dataset.texture)}:{})
    });
  });
}

const sharedTeamRenderBefore=teamRender;
teamRender=function() {
  sharedTeamRenderBefore();
  const v=teamSession?.view;
  if(!v?.ends||!v.mealRound) return;
  const me=v.players.find(p=>p.id===v.you);
  let host=document.querySelector('#shared-team-meals');
  if(!host) {host=document.createElement('div');host.id='shared-team-meals';}
  const map=document.querySelector('.team-map');
  if(!map) return;
  map.after(host);
  host.innerHTML=sharedMealPanel(v.mealRound,me,v.now,id=>SKETCH_DAY_ROOMS.find(r=>r.id===id)?.name||id);
  bindSharedMeals((action,input)=>teamSend(action,input));
  if(v.finished) host.querySelectorAll?.('button').forEach(button=>button.disabled=true);
};

const sharedNursingRenderBefore=renderWorkplace;
renderWorkplace=function() {
  const w=shiftWorld;
  if(w?.type==='nursing'&&!w.mealRound) {
    w.mealRound=CareMeals.create(8,'activity',['r1','r1','r2','r2','r3','r3','r4','r4'],Math.floor(Math.random()*12));
    w.tasks.push({id:'nursing-meals',time:'餐食',name:'依個別計畫備餐、發餐與收盤',room:'activity',due:0,kind:'task',done:false});
  }
  sharedNursingRenderBefore();
  if(w?.type==='nursing') {
    const host=document.createElement('div');
    host.id='nursing-meal-panel';
    $('#workmap').after(host);
    renderNursingMeals();
  }
};

function renderNursingMeals() {
  const w=shiftWorld,host=$('#nursing-meal-panel');
  if(w?.type!=='nursing'||!w.mealRound||!host) return;
  const player={id:'nursing-player',room:w.arrived,arriveAt:w.dest?Infinity:0};
  const roomName=id=>w.rooms.find(r=>r.id===id)?.name||id;
  stableHTML('#nursing-meal-panel',sharedMealPanel(w.mealRound,player,w.elapsed*1000,roomName));
  bindSharedMeals((action,input)=>{
    if(w.paused||w.modal||w.ended) return;
    w.mealNotice=CareMeals.act(w.mealRound,player,{action,...input},w.elapsed*1000);
    $('#movehint').textContent=w.mealNotice;
    const task=w.tasks.find(t=>t.id==='nursing-meals');
    if(!task.done&&w.mealRound.people.every(p=>p.collected)) {
      task.done=true;
      w.score+=20;
      w.logs.unshift(clockLabel()+' 已完成本輪個別發餐與收盤。');
    }
    updateWorkplace();
  });
  if(w.ended) host.querySelectorAll?.('button').forEach(button=>button.disabled=true);
}

const sharedNursingUpdateBefore=updateWorkplace;
updateWorkplace=function() {
  sharedNursingUpdateBefore();
  if(shiftWorld?.type==='nursing') renderNursingMeals();
};

const sharedNursingTaskBefore=workTask;
workTask=function(id) {
  const w=shiftWorld;
  if(w?.type==='nursing'&&id==='nursing-meals') {
    renderNursingMeals();
    $('#nursing-meal-panel')?.scrollIntoView({block:'start',behavior:'smooth'});
    return;
  }
  return sharedNursingTaskBefore(id);
};

const sharedTeamMapBefore=teamMap;
teamMap=function(view) {
  const svg=sharedTeamMapBefore(view);
  if(!view.mealRound) return svg;
  const residents=view.mealRound.people.map((person,i)=>{
    const x=485+(i%2)*165,y=240+Math.floor(i/2)*100;
    return '<g data-team-resident="'+person.id+'" role="button" tabindex="0" aria-label="'+person.name+'">'+svgPerson(x,y,'#8392ae',true)+
      '<rect x="'+(x-43)+'" y="'+(y+35)+'" width="86" height="19" rx="5" fill="#fffef5"/>'+
      '<text x="'+x+'" y="'+(y+49)+'" text-anchor="middle" font-size="12">'+person.name+'</text>'+
      (person.delivered&&!person.collected?'<rect x="'+(x-22)+'" y="'+(y+57)+'" width="44" height="17" rx="4" fill="#d6ad72"/>':'')+'</g>';
  }).join('');
  return svg.replace('</svg>',residents+'</svg>');
};
