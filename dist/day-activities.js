const DAY_ACTIVITY_CHOICES = [
  {name:'陪長輩畫畫', icon:'🎨', prep:'準備大張畫紙與好握的色筆，讓長者選顏色', lead:'示範簡單線條，讓長者自由畫或觀看', note:'可記下選色、握筆或觀看時的反應'},
  {name:'一起做手作', icon:'✂️', prep:'準備大張色紙與安全材料，依需要先裁好', lead:'分段示範拼貼，讓長者選擇自己能做的步驟', note:'可記下選材料、拼貼或需要協助的步驟'},
  {name:'老歌欣賞與節奏', icon:'🎵', prep:'準備熟悉的歌曲，先確認音量舒適', lead:'邀請跟唱、拍節奏或安靜聆聽', note:'可記下對歌曲的反應、跟唱或聆聽情形'}
];

const activityFlowBefore = careFlow;
careFlow = function(task) {
  const flow = activityFlowBefore(task);
  const activity = task.selectedActivity;
  if (!activity) return flow;
  return [
    ['準備活動材料', activity.prep, 'supplies'],
    flow[1],
    ['帶領'+activity.name, activity.lead, 'activity'],
    ['收尾並觀察參與情形', activity.note, 'record']
  ];
};

const activityOperationBefore = caseOpenOperation;
caseOpenOperation = function(id) {
  const w = shiftWorld, task = w?.tasks.find(t => t.id === id);
  if (!w?.care || task?.reportKey !== 'group' || task.selectedActivity) return activityOperationBefore(id);
  if (task.done || w.modal || w.paused || w.ended || w.dest || w.arrived !== task.room) return false;
  sceneMount('<h2>選擇今天的團體活動</h2><div class="case-object-row">'+DAY_ACTIVITY_CHOICES.map((a,i) =>
    '<button data-day-activity="'+i+'"><span class="case-object-icon">'+careIcon(a.icon)+'</span><b>'+a.name+'<br><small style="display:inline;border:0">'+a.prep+'</small></b></button>'
  ).join('')+'</div><button class="secondary case-return" id="day-activity-back">稍後選擇</button>');
  document.querySelectorAll('[data-day-activity]').forEach(button => {
    button.onclick = () => {
      if (task.selectedActivity) return;
      task.selectedActivity = DAY_ACTIVITY_CHOICES[Number(button.dataset.dayActivity)];
      task.name = task.selectedActivity.name;
      w.modal = false;
      $('#workoverlay').innerHTML = '';
      careRefresh(true);
      activityOperationBefore(id);
    };
  });
  $('#day-activity-back').onclick = closeWorkPopup;
  return true;
};

const activityRoutineBefore = careBuildRoutine;
careBuildRoutine = function(round) {
  const tasks = activityRoutineBefore(round);
  if (round.phase.id === 'afternoon') {
    tasks.unshift({id:'care-journal', reportKey:'journal', room:'station', kind:'task',
      time:'自選時間', minute:round.phase.start, due:0, done:false, progress:0,
      name:'填寫下午聯絡簿', detail:'可自行安排到辦公區填寫，活動後可補記。'});
  }
  return tasks;
};

function activityJournal(task, personId) {
  const w = shiftWorld, c = w.care;
  if (w.ended || w.paused || w.dest || w.arrived !== task.room) return;
  const entries = task.entries ||= {};
  const group = w.tasks.find(t => t.reportKey === 'group');
  const activity = group?.done ? group.selectedActivity : null;
  const revision = activity?.name || '';
  const person = carePerson(personId) || c.people.find(p => entries[p.id]?.activity !== revision) || c.people[0];
  const current = entries[person.id];
  const suggestion = activity ? '今日團體活動：'+activity.name+'。'+activity.note+'。' : '團體活動尚未完成。可先寫下其他觀察，活動後再補記。';
  const reviewed = Object.values(entries).filter(entry => entry.activity === revision).length;
  sceneMount(`<h2>下午聯絡簿</h2><p>已核對 ${reviewed} / ${c.people.length} 位</p>
    <div class="work-action-buttons">${c.people.map(p=>`<button class="secondary" data-journal-person="${p.id}">${p.name}${entries[p.id]?.activity===revision?' ✓':''}</button>`).join('')}</div>
    <h3>${person.name}</h3><p>${suggestion}</p>
    <label for="day-journal-text">給家屬的活動與照護觀察</label>
    <textarea id="day-journal-text" rows="5" maxlength="400" style="display:block;width:100%">${escapeBank(current?.text || (activity?'今日團體活動：'+activity.name+'。':''))}</textarea>
    <p id="day-journal-message" role="status"></p>
    <div class="work-action-buttons"><button class="primary" id="day-journal-save">儲存這位長者的紀錄</button><button class="secondary" id="day-journal-close">返回現場</button></div>`);
  document.querySelectorAll('[data-journal-person]').forEach(button => {
    button.onclick = () => activityJournal(task, button.dataset.journalPerson);
  });
  $('#day-journal-save').onclick = () => {
    const value = $('#day-journal-text').value.trim();
    if (!value) {
      $('#day-journal-message').textContent = '請先填寫觀察。';
      return;
    }
    entries[person.id] = {text:value, activity:revision};
    c.notes.push(clockLabel()+' '+person.name+' 聯絡簿：'+value);
    if (c.people.every(p => entries[p.id]?.activity === revision)) {
      w.modal = false;
      $('#workoverlay').innerHTML = '';
      careFinishTask(task);
      return;
    }
    activityJournal(task);
  };
  $('#day-journal-close').onclick = closeWorkPopup;
}

const activityFocusBefore = careOpenFocus;
careOpenFocus = function(room, id = null) {
  const result = activityFocusBefore(room, id);
  const w = shiftWorld;
  const task = w?.care && w.tasks.find(t => t.id === id && t.reportKey === 'journal' && !t.done);
  if (task && !w.modal && w.arrived === room) activityJournal(task);
  return result;
};

const activityStartBefore = careStartTask;
careStartTask = function(id) {
  const task = shiftWorld?.care && shiftWorld.tasks.find(t => t.id === id && t.reportKey === 'journal' && !t.done);
  if (task) {
    if (!shiftWorld.modal) activityJournal(task);
    return true;
  }
  return activityStartBefore(id);
};

const activityFinishBefore = careFinishTask;
careFinishTask = function(task, returned = false) {
  const wasDone = task.done;
  activityFinishBefore(task, returned);
  if (wasDone || !task.done || !task.selectedActivity) return;
  const journal = shiftWorld.tasks.find(t => t.reportKey === 'journal');
  if (journal?.done) {
    journal.done = false;
    journal.completedAt = null;
    shiftWorld.logs.unshift(clockLabel()+' 團體活動已完成，請補記下午聯絡簿。');
    careRefresh(true);
  }
};

const DAY_EXTRA_INCIDENTS = [
  {key:'obstruction',name:'走道有物品阻擋',room:'activity',line:'走道上放著一個材料箱，通行變窄了。',good:'暫時引導改道，請同事一起移開障礙',bad:'請大家直接跨過材料箱',finish:'確認走道淨空後再恢復通行'},
  {key:'lighting',name:'活動區照明異常',room:'activity',line:'活動區燈光突然閃爍，有人正在附近走動。',good:'暫停使用受影響區域，安排安全動線並通報',bad:'繼續活動，請長者自行留意',finish:'確認替代空間和後續維修安排'},
  {key:'supplies',name:'備餐標籤脫落',room:'kitchen',line:'有一份餐盤的姓名標籤掉了，現在無法確認是誰的。',good:'先將這份餐盤分開，請同事核對備餐紀錄',bad:'憑外觀猜餐盤是誰的並送出',finish:'確認姓名和餐食質地再上送餐車'},
  {key:'quiet',name:'長者覺得活動太吵',room:'activity',line:'這裡有點吵，我想休息一下。',good:'先聽需求，提供安靜休息或改變參與方式的選擇',bad:'請長者繼續留在原位參加',finish:'詢問調整後的感受並交接'}
];
for (const event of DAY_EXTRA_INCIDENTS) {
  CARE_INCIDENTS.push({key:event.key, name:event.name, room:event.room, priority:1});
  CARE_STEPS[event.key] = [[event.good, event.line, 'space'], [event.finish, '確認處理結果並留下一筆紀錄。', 'record']];
  SCENE_QUESTIONS[event.key] = {who:event.key==='quiet'?'長者':'同事', badge:event.key==='quiet'?'長':'同',
    line:'「'+event.line+'」', options:[event.bad,event.good,'等下班時再處理'], answer:1, why:event.finish+'。'};
}
