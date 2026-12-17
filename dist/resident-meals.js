const RESIDENT_REQUESTS = new Set(['toileting','emotion','door','quiet']);
const MEAL_CLASSROOM_TASKS = new Set(['handhygiene','lunch']);
const WASH_STEPS = ['協助長輩用肥皂清潔雙手','協助長輩沖淨雙手','協助長輩擦乾雙手'];

function isResidentRequest(task) {
  return task.kind==='call' && task.subject && RESIDENT_REQUESTS.has(task.reportKey);
}

const nearbyWorkBefore = workTask;
workTask = function(id) {
  const w = shiftWorld;
  const task = w?.care && w.tasks.find(t => t.id===id && !t.done);
  if (!task || !isResidentRequest(task) || task.sceneBriefed) return nearbyWorkBefore(id);
  if (w.modal || w.paused || w.ended || w.dest) return;
  const person = carePerson(task.subject);
  if (!person?.room || person.room==='walking') {
    $('#movehint').textContent = '請等長輩到座位後，再到旁邊點選他。';
    return;
  }
  if (w.arrived!==person.room) moveTo(person.room);
  else careOpenFocus(person.room);
  $('#movehint').textContent = '前往 '+person.name+' 身旁，點選長輩了解需求。';
};

function revealResidentRequest(id) {
  const w = shiftWorld, p = carePerson(id);
  if (!p || w.modal || w.paused || w.ended || w.dest || w.arrived!==p.room) return false;
  const task = w.tasks.find(t=>isResidentRequest(t) && t.subject===id && !t.done && !t.sceneBriefed);
  if (!task) return false;
  const point = carePosition(p);
  const room = w.rooms.find(r=>r.id===p.room);
  w.x = Math.min(room.x+room.w-16,point.x+32);
  w.y = point.y;
  $('#worker')?.setAttribute('transform',`translate(${w.x} ${w.y})`);
  return sceneAsk(task);
}

const nearbyBindBefore = careBindPeople;
careBindPeople = function() {
  nearbyBindBefore();
  document.querySelectorAll('[data-care-person]').forEach(button => {
    const original = button.onclick;
    button.onclick = event => {
      event.stopPropagation();
      const id = button.dataset.carePerson;
      if (revealResidentRequest(id)) return;
      const w = shiftWorld;
      const task = w.tasks.find(t=>t.id===w.care.focus?.taskId && !t.done);
      if (task && MEAL_CLASSROOM_TASKS.has(task.reportKey) && handsAllowed(task)) {
        selectMealResident(task,id);
        return;
      }
      original(event);
    };
  });
};

function seatedForMeal(p) {
  return p.ready && p.room==='classroom' && p.status==='seated';
}

function selectMealResident(task,id) {
  const p = carePerson(id);
  if (!handsAllowed(task) || !p || !seatedForMeal(p)) return;
  task.residentId=id;
  task.notice='';
  careRenderFocus();
}

function assistResidentWash(task,id) {
  const p = carePerson(id);
  if (!p || !seatedForMeal(p) || !handsAllowed(task) || task.residentId!==id || p.mealHandsClean) return false;
  p.mealWashStep=(p.mealWashStep||0)+1;
  if (p.mealWashStep===WASH_STEPS.length) {
    p.mealHandsClean=true;
    task.notice='已協助 '+p.name+' 完成餐前手部清潔。';
  }
  if (shiftWorld.care.people.every(x=>x.status==='left'||x.mealHandsClean)) careFinishTask(task);
  else careRenderFocus();
  return true;
}

function deliverResidentMeal(task,trayId) {
  const w = shiftWorld;
  const p = carePerson(task.residentId);
  if (!p || !seatedForMeal(p) || !handsAllowed(task) || p.lunchDelivered) return false;
  const tray = w.care.meals?.find(x=>x.id===trayId);
  if (!p.mealHandsClean) task.notice='請先協助 '+p.name+' 完成餐前手部清潔。';
  else if (!tray?.done || tray.delivered) task.notice='這份餐盤尚未備妥或已送出。';
  else if (tray.id!==p.id || tray.texture!==tray.need) task.notice='姓名或餐食質地不符，餐盤仍留在送餐車。';
  else {
    tray.delivered=true;
    p.lunchDelivered=true;
    task.notice='已把 '+HAND_TEXTURES[tray.texture]+'餐送給 '+p.name+'。';
    w.care.notes.push(clockLabel()+' '+task.notice);
    if (w.care.people.every(x=>x.status==='left'||x.lunchDelivered)) {
      careFinishTask(task);
      return true;
    }
    careRenderFocus();
    return true;
  }
  careRenderFocus();
  return false;
}

function classroomMealPanel(task) {
  const w=shiftWorld, people=w.care.people;
  const washing=task.reportKey==='handhygiene';
  const done=p=>washing?p.mealHandsClean:p.lunchDelivered;
  const p=carePerson(task.residentId);
  const status=people.filter(done).length+' / '+people.length+' 位已完成';
  let action='<p>先點選一位已入座的長輩。</p>';
  if (p && seatedForMeal(p)) {
    const header='<h3>'+p.name+'</h3>';
    if (done(p)) action=header+'<p>這位長輩已完成。</p>';
    else if (washing) {
      const step=p.mealWashStep||0;
      action=header+'<ol>'+WASH_STEPS.map((s,i)=>'<li>'+(i<step?'✓ ':'')+s+'</li>').join('')+
        '</ol><button class="primary" id="resident-wash-step">'+careIcon('hygiene')+' '+WASH_STEPS[step]+'</button>';
    } else if (!p.mealHandsClean) action=header+'<p>請先協助這位長輩完成餐前手部清潔。</p>';
    else {
      const trays=(w.care.meals||[]).filter(t=>t.done&&!t.delivered);
      const expected=w.care.meals?.find(t=>t.id===p.id);
      action=header+'<p>餐食卡：'+HAND_TEXTURES[expected?.need??p.seat%3]+'餐</p><p>選擇送餐車上姓名與質地都吻合的餐盤。</p>'+
        (trays.length?'<div class="hands-meal-grid">'+trays.map(t=>`<button class="hands-plate" data-deliver-tray="${t.id}"><strong>${carePerson(t.id).name}</strong>${handsPlate(t.texture)}<span>${HAND_TEXTURES[t.texture]}餐</span></button>`).join('')+'</div>':'<p>送餐車還沒有備妥的餐盤，請先到備餐區準備。</p>');
    }
  }
  return `<span class="eyebrow">${status}</span><h3>${washing?'協助長輩清潔雙手':'逐位核對並發餐'}</h3>
    <div class="work-action-buttons">${people.filter(seatedForMeal).map(x=>`<button class="${x.id===p?.id?'primary':'secondary'}" data-meal-resident="${x.id}">${x.name}${done(x)?' ✓':''}</button>`).join('')}</div>
    ${action}<p class="care-notice" role="status">${escapeBank(task.notice||'')}</p>`;
}

const classroomMealRenderBefore = careRenderFocus;
careRenderFocus = function() {
  classroomMealRenderBefore();
  const w=shiftWorld, task=w?.care && w.tasks.find(t=>t.id===w.care.focus?.taskId&&!t.done);
  if (!task || !MEAL_CLASSROOM_TASKS.has(task.reportKey)) return;
  const panel=$('#care-room-host .care-current-task');
  if (!panel) return;
  panel.innerHTML=classroomMealPanel(task);
  document.querySelectorAll('[data-meal-resident]').forEach(button=>button.onclick=()=>selectMealResident(task,button.dataset.mealResident));
  document.querySelectorAll('[data-deliver-tray]').forEach(button=>button.onclick=()=>deliverResidentMeal(task,button.dataset.deliverTray));
  const wash=$('#resident-wash-step');
  if (wash) wash.onclick=()=>assistResidentWash(task,task.residentId);
  const tools=$('#care-room-host .care-tool-tray');
  if (tools) tools.hidden=true;
};

const classroomMealStepBefore = careDoStep;
careDoStep = function(id) {
  const task=shiftWorld?.care && shiftWorld.tasks.find(t=>t.id===id);
  if (task && MEAL_CLASSROOM_TASKS.has(task.reportKey)) return false;
  return classroomMealStepBefore(id);
};
