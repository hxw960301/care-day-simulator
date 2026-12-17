
function familyCallText(task) {
  if(task.familyCallText) return task.familyCallText;
  const w=shiftWorld;
  const person=carePerson(task.subject)||w.care.people.find(p=>p.status!=='left')||w.care.people[0];
  task.subject=person.id;
  const messages=[
    '今天原本由我接，想改成叔叔來接，請問需要先辦什麼確認？',
    '他昨晚睡得比較少，早上也吃得不多，麻煩今天幫忙留意精神和吃飯的情形。',
    '今天想提早半小時來接他，請幫我記下來，再請負責接送的同事跟我確認。'
  ];
  const index=(person.seat+Math.floor(w.care.round.seed))%messages.length;
  task.familyCallText='「您好，我是 '+person.name+' 的女兒。'+messages[index]+'」';
  return task.familyCallText;
}

const familySceneDrawBefore=sceneDrawQuestion;
sceneDrawQuestion=function() {
  const t=sceneQuestion?.task;
  if(t?.reportKey!=='familycall') return familySceneDrawBefore();
  const original=SCENE_QUESTIONS.familycall;
  SCENE_QUESTIONS.familycall={...original,line:familyCallText(t),options:['先核對身分與授權，記下原話並交給負責同事確認與追蹤','未核對身分就透露長輩的個人狀況','直接承諾依來電者要求更動所有安排'],why:'核對身分與授權，具體記錄家屬交代，再交接負責同事確認與追蹤。'};
  try {familySceneDrawBefore();} finally {SCENE_QUESTIONS.familycall=original;}
};

const familyOptionsBefore=caseOptions;
caseOptions=function(task,person) {
  if(task.reportKey!=='familycall') return familyOptionsBefore(task,person);
  const index=task.progress||0;
  const steps=[
    ['核對來電身分','先核對來電者身分與授權，再確認可提供的資訊','未核對就說出長輩的個人狀況','直接依電話要求修改接送安排'],
    ['記錄家屬原話','記下來電時間、家屬交代與需要確認的事項','只寫「家屬打電話」','聽完就掛斷，不留下紀錄'],
    ['交接並確認後續','交由負責同事確認接送安排或追蹤照護狀況','自行承諾已完成所有變更','等下一班自己發現']
  ];
  const step=steps[Math.min(index,steps.length-1)];
  return {title:step[0],prompt:familyCallText(task)+' 接下來你會怎麼回應？',
    choices:step.slice(1).map((label,i)=>({icon:i===0?'📞':'💬',label,right:i===0})),
    why:'先核對身分與授權，具體記錄家屬交代，交接給負責同事確認與追蹤。'};
};

const familyFocusBefore=careRenderFocus;
careRenderFocus=function() {
  familyFocusBefore();
  const w=shiftWorld,task=w?.care&&w.tasks.find(t=>t.id===w.care.focus?.taskId&&!t.done&&t.reportKey==='familycall');
  const panel=task&&$('#care-room-host .care-current-task');
  if(panel) {
    const content=panel.innerHTML.replace(/^<blockquote\b[^>]*data-family-call[^>]*>[\s\S]*?<\/blockquote>/,'');
    panel.innerHTML='<blockquote class="scene-quote" data-family-call>'+escapeBank(familyCallText(task))+'</blockquote>'+content;
  }
};

const familyCommitBefore=caseCommitOperation;
caseCommitOperation=function() {
  const op=caseOperation,w=shiftWorld;
  const task=op&&w.tasks.find(t=>t.id===op.id&&t.reportKey==='familycall');
  const result=familyCommitBefore();
  if(result&&task&&task.done&&!task.familyCallRecorded) {
    task.familyCallRecorded=true;
    w.care.notes.push(clockLabel()+' 家屬來電原話 '+familyCallText(task)+' 已交接負責同事追蹤確認。');
  }
  return result;
};
