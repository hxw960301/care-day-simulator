
let lunchCheck = null;
MEAL_CLASSROOM_TASKS.add('mealreview');

function lunchPickTray(task, id) {
  const w=shiftWorld, tray=w.care.meals.find(x=>x.id===id);
  if (!handsAllowed(task) || !tray?.done || tray.delivered || w.care.carriedTray) return;
  w.care.carriedTray=id;
  task.notice='已拿起 '+carePerson(id).name+' 的餐盤，請點選要送達的長輩。';
  careRenderFocus();
}

function lunchApproach(task, id) {
  const w=shiftWorld, person=carePerson(id);
  if (!handsAllowed(task) || !seatedForMeal(person)) return;
  if (person.lunchDelivered) { lunchCollect(task,person); return; }
  task.residentId=id;
  const position=carePosition(person);
  w.x=position.x+28;
  w.y=position.y;
  if (!w.care.carriedTray) { task.notice='請先從送餐車拿起一份餐盤。'; careRenderFocus(); return; }
  lunchCheck={world:w,task:task.id,person:id,tray:w.care.carriedTray};
  careRenderFocus();
}

function lunchServeChecked(task) {
  const w=shiftWorld, check=lunchCheck;
  if (!check || check.world!==w || check.task!==task.id || !handsAllowed(task) || w.care.carriedTray!==check.tray) return;
  const person=carePerson(check.person), tray=w.care.meals.find(x=>x.id===check.tray);
  task.residentId=check.person;
  if (!person.mealHandsClean || tray.id!==person.id || tray.texture!==tray.need) {
    task.notice=!person.mealHandsClean?'請先協助 '+person.name+' 清潔雙手。':'核對未通過。正確餐盤應為 '+person.name+' 的 '+HAND_TEXTURES[w.care.meals.find(x=>x.id===person.id).need]+'餐。請把手上的餐盤送給對應長輩。';
    lunchCheck=null;
    careRenderFocus();
    return;
  }
  lunchCheck=null;
  if (deliverResidentMeal(task,tray.id)) {
    w.care.carriedTray=null;
    person.mealReaction='等候全員發餐';
    careRenderFocus();
  }
}

const lunchSelectBefore=selectMealResident;
selectMealResident=function(task,id) {
  if(['lunch','mealreview'].includes(task.reportKey)) return lunchApproach(task,id);
  return lunchSelectBefore(task,id);
};

const lunchRenderBefore=careRenderFocus;
careRenderFocus=function() {
  lunchRenderBefore();
  const w=shiftWorld, task=w?.care&&w.tasks.find(t=>t.id===w.care.focus?.taskId&&!t.done);
  if(!task || !['lunch','mealreview'].includes(task.reportKey)) return;
  handsInit();
  const panel=$('#care-room-host .care-current-task');
  if(!panel) return;
  const tray=w.care.meals.find(x=>x.id===w.care.carriedTray);
  const check=lunchCheck?.world===w&&lunchCheck.task===task.id?lunchCheck:null;
  const person=check&&carePerson(check.person);
  panel.innerHTML='<h3>午餐發餐</h3><p>'+w.care.people.filter(p=>p.lunchDelivered).length+' / '+w.care.people.length+' 位已送達</p>'+
    (tray?'<div class="lunch-carry"><strong>手上的餐盤 · '+carePerson(tray.id).name+'</strong>'+handsPlate(tray.texture)+'<span>'+HAND_TEXTURES[tray.texture]+'餐</span><button class="secondary" id="lunch-return">放回送餐車</button></div>':
    '<h4>送餐車</h4><div class="hands-meal-grid">'+w.care.meals.filter(x=>x.done&&!x.delivered).map(x=>'<button class="hands-plate" data-lunch-pick="'+x.id+'"><strong>'+carePerson(x.id).name+'</strong>'+handsPlate(x.texture)+'<span>'+HAND_TEXTURES[x.texture]+'餐 · 拿起</span></button>').join('')+'</div>')+
    '<p class="care-notice" role="status">'+escapeBank(task.notice||'拿起餐盤，再點畫面中的長輩送餐。')+'</p>'+
    (person?'<div class="lunch-check"><h4>桌前核對</h4><p>座位姓名 · '+person.name+'</p><p>個人餐食卡 · '+HAND_TEXTURES[w.care.meals.find(x=>x.id===person.id).need]+'餐</p><button class="primary" id="lunch-confirm">核對姓名與餐食，放上桌</button></div>':'')+
    '<div class="lunch-reactions">'+w.care.people.filter(p=>p.lunchDelivered).map(p=>'<div><strong>'+p.name+'</strong><span>'+escapeBank(p.mealReaction||'已開始用餐')+'</span></div>').join('')+'</div>';
  document.querySelectorAll('[data-lunch-pick]').forEach(b=>b.onclick=()=>lunchPickTray(task,b.dataset.lunchPick));
  const back=$('#lunch-return');
  if(back) back.onclick=()=>{w.care.carriedTray=null;lunchCheck=null;task.notice='餐盤已放回送餐車。';careRenderFocus()};
  const confirm=$('#lunch-confirm');
  if(confirm) confirm.onclick=()=>lunchServeChecked(task);
  const layer=$('#care-focus-residents');
  if(layer) layer.innerHTML=w.care.people.filter(p=>p.room==='classroom').map(p=>{
    const point=carePosition(p);
    return careResidentSvg(p,true)+(p.lunchDelivered&&!p.mealCollected?'<g transform="translate('+point.x+' '+(point.y+44)+')" pointer-events="none"><rect x="-26" width="52" height="25" rx="5" fill="#f8f3e5" stroke="#8c9aac"/><ellipse cy="12" rx="15" ry="8" fill="#d6ad72"/></g>':'');
  }).join('')+'<g transform="translate('+w.x+' '+w.y+')" pointer-events="none"><circle cy="-16" r="9" fill="#e8bda0"/><path d="M-12 10V-5Q0-15 12-5V10" fill="#284564"/>'+(tray?'<rect x="6" y="-3" width="24" height="13" rx="3" fill="#d6ad72"/>':'')+'</g>';
  careBindPeople();
};

const lunchFinishBefore=careFinishTask;
careFinishTask=function(task) {
  const w=shiftWorld;
  if(w?.care && ['lunch','mealreview'].includes(task.reportKey) &&
      !w.care.people.every(p=>p.status==='left'||p.mealCollected)) {
    if(task.reportKey==='lunch' && w.care.people.every(p=>p.status==='left'||p.lunchDelivered)) {
      for(const p of w.care.people.filter(p=>p.status!=='left')) {
        if(p.mealStarted===undefined) {
          p.mealStarted=w.elapsed;
          p.mealDuration=40+p.seat*7+Math.floor(Math.random()*25);
          p.mealReaction='正在用餐';
        }
      }
      task.notice='已全員發餐。請觀察各自用餐進度，吃完後點選長輩收盤。';
    }
    careRenderFocus();
    return;
  }
  return lunchFinishBefore(task);
};

function lunchCollect(task,person) {
  const w=shiftWorld;
  if(w.care.carriedTray) task.notice='請先送出手上的餐盤或放回送餐車。';
  else if(person.mealCollected) task.notice=person.name+' 的碗盤已收回。';
  else if(person.mealStarted===undefined || w.elapsed-person.mealStarted<person.mealDuration)
    task.notice=person.name+' 還在用餐，請留給他時間。';
  else {
    person.mealCollected=true;
    person.mealReaction='碗盤已收回';
    w.care.notes.push(clockLabel()+' '+person.name+' 用餐結束，已收回個人碗盤。');
    task.notice='已收回 '+person.name+' 的碗盤。';
    if(w.care.people.every(p=>p.status==='left'||p.mealCollected)) {
      for(const pending of w.tasks.filter(t=>['lunch','mealreview'].includes(t.reportKey)&&!t.done)) lunchFinishBefore(pending);
    }
  }
  careRenderFocus();
}

const lunchPulseBefore=shiftPulse;
shiftPulse=function() {
  lunchPulseBefore();
  const w=shiftWorld;
  if(!w?.care || w.paused || w.modal || w.ended) return;
  const eating=w.care.people.filter(p=>p.mealStarted!==undefined&&!p.mealCollected);
  for(const p of eating) {
    const progress=Math.min(100,Math.floor((w.elapsed-p.mealStarted)/p.mealDuration*100));
    p.mealReaction=progress>=100?'已用餐完畢，可以收盤':'正在用餐 · '+progress+'%';
  }
  if(eating.length && ['lunch','mealreview'].includes(w.tasks.find(t=>t.id===w.care.focus?.taskId)?.reportKey)) careRenderFocus();
};

const lunchStepBefore=careDoStep;
careDoStep=function(id) {
  if(shiftWorld?.care&&shiftWorld.tasks.find(t=>t.id===id)?.reportKey==='mealreview') return false;
  return lunchStepBefore(id);
};
