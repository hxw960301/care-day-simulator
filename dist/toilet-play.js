
let toiletSelection=null;

function toiletPanel(q, player, now, team) {
  const own=!q.owner||q.owner===player.id;
  let controls='';
  if(!own) controls=q.staff===2?'<button data-toilet-action="toilet-support">加入雙人協助</button>':'<p>隊友正在照護這位長輩。</p>';
  else if(q.stage==='request') controls='<button data-toilet-action="toilet-talk">靠近詢問意願、需求與當下感受</button>';
  else if(q.stage==='assessed') controls='<div class="hands-tools">'+['助行器','輪椅','移位設備','陪同步行'].map(tool=>'<button data-toilet-action="toilet-equipment" data-equipment="'+tool+'">'+tool+'</button>').join('')+'</div>';
  else if(q.stage==='equipped') controls=
    (q.staff===2?'<p>'+ (q.buddy?(q.buddy==='npc'&&now<q.readyAt?'同事正在趕來':'已有同事加入協助'):'需要第二位同事加入協助')+'</p>'+(!team?'<button data-toilet-action="toilet-npc">呼叫同事支援</button>':''):'')+
    '<button data-toilet-action="toilet-go">確認人力與輔具，陪同前往廁所</button>';
  else if(q.stage==='escorting') controls=player.room==='toilet'?'<button data-toilet-action="toilet-enter">協助到位，維護隱私</button>':'<button data-toilet-move="toilet">陪同走到廁所</button>';
  else if(q.stage==='privacy') controls='<p>已維護隱私，請在旁等候。'+(now<q.waitUntil?'等待 '+Math.ceil((q.waitUntil-now)/1000)+' 秒':'長輩示意已完成')+'</p><button data-toilet-action="toilet-finish" '+(now<q.waitUntil?'disabled':'')+'>回應長輩，協助接續清潔</button>';
  else if(q.stage==='washing') controls='<div class="toilet-wash-target" data-toilet-wash-target>🚰<br>將清潔用品拖到這裡，協助長輩清潔雙手</div><div class="hands-tools">'+[['soap','肥皂清潔'],['water','清水沖淨'],['towel','擦乾雙手']].map(([tool,label],i)=>'<button draggable="true" data-toilet-action="toilet-wash" data-tool="'+tool+'" '+(i<q.washIndex?'disabled':'')+'>'+label+(i<q.washIndex?' ✓':'')+'</button>').join('')+'</div>';
  else if(q.stage==='returning') controls=player.room===q.origin?'<button data-toilet-action="toilet-return">協助安坐，確認舒適並完成紀錄</button>':'<button data-toilet-move="'+q.origin+'">陪同返回原位</button>';
  else controls='<p>已返回原位，這次照護已完成。</p>';
  const waiting=['privacy','washing'].includes(q.stage);
  return '<div class="toilet-operation"><button class="secondary" id="toilet-hide">收起，查看現場</button><h2>'+escapeBank(q.name)+' · 如廁照護</h2>'+
    '<div class="toilet-illustration">'+(waiting?'<div class="toilet-privacy">廁所使用中<br>保護隱私</div>':
      '<svg viewBox="0 0 300 145" aria-label="照服員陪同長輩">'+svgPerson(110,65,'#8799b1',true)+svgPerson(170,65,'#284564')+
      (q.equipment==='輪椅'?'<circle cx="115" cy="105" r="22" fill="none" stroke="#536d86" stroke-width="5"/>':q.equipment==='助行器'?'<path d="M128 110V75H152V110" fill="none" stroke="#536d86" stroke-width="5"/>':'')+'</svg>')+'</div>'+
    '<p>移動計畫 · '+q.staff+' 人協助 · '+q.equipment+'</p><div class="work-action-buttons">'+controls+'</div><p id="toilet-feedback" role="status"></p></div>';
}

function bindToiletPanel(q, send, move, hide) {
  document.querySelectorAll('[data-toilet-action]').forEach(b=>b.onclick=()=>send({
    action:b.dataset.toiletAction,request:q.id,equipment:b.dataset.equipment,tool:b.dataset.tool
  }));
  document.querySelectorAll('[data-toilet-move]').forEach(b=>b.onclick=()=>move(b.dataset.toiletMove));
  document.querySelectorAll('[draggable="true"][data-toilet-action]').forEach(b=>b.ondragstart=e=>{
    e.dataTransfer.setData('application/json',JSON.stringify({action:b.dataset.toiletAction,request:q.id,tool:b.dataset.tool}));
  });
  const sink=document.querySelector('[data-toilet-wash-target]');
  if(sink) {
    sink.ondragover=e=>e.preventDefault();
    sink.ondrop=e=>{e.preventDefault();try{const input=JSON.parse(e.dataTransfer.getData('application/json'));if(input.action==='toilet-wash'&&input.request===q.id)send(input);}catch{}};
  }
  const close=$('#toilet-hide');if(close) close.onclick=hide;
}

function localToiletRequests() {
  const w=shiftWorld;
  if(!w||w.ended) return [];
  if(!w.toiletRequests) w.toiletRequests=[];
  if(w.type==='nursing'&&w.mealRound&&w.elapsed>=25&&!w.tasks.some(t=>t.id==='nursing-toilet')) {
    const person=w.mealRound.people[1];
    w.tasks.push({id:'nursing-toilet',kind:'call',name:person.name+' 需要如廁協助',room:person.room,due:0,done:false});
    w.toiletRequests.push(CareToilet.create('nursing-toilet',person,1));
  }
  if(w.care) for(const task of w.tasks.filter(t=>t.reportKey==='toileting'&&!t.done)) {
    if(w.toiletRequests.some(q=>q.id===task.id)) continue;
    const person=carePerson(task.subject)||w.care.people.find(p=>p.ready&&p.room!=='walking'&&p.status!=='left');
    if(!person) continue;
    task.subject=person.id;task.deadline=Infinity;
    const q=CareToilet.create(task.id,person,person.seat,casePlan(person));
    q.originalStatus=person.status;
    w.toiletRequests.push(q);
  }
  return w.toiletRequests;
}

function localToiletOpen(q) {
  const w=shiftWorld;
  const current=w.toiletRequests.find(other=>other.id!==q.id&&other.owner==='local'&&other.stage!=='done');
  if(current){$('#movehint').textContent='請先完成 '+current.name+' 的如廁照護，再接手下一位。';return;}
  if(w.dest||w.arrived!==q.room) {moveTo(q.room);$('#movehint').textContent='請到 '+q.name+' 身旁，再點選廁所圖示。';return;}
  toiletSelection={world:w,id:q.id};
  renderLocalToilet();
}

function renderLocalToilet() {
  const w=shiftWorld, requests=localToiletRequests();
  if(!w||w.ended) return;
  let dock=document.querySelector('#toilet-request-dock');
  if(!dock) {dock=document.createElement('div');dock.id='toilet-request-dock';$('#workmap')?.after(dock);}
  stableHTML('#toilet-request-dock',requests.filter(q=>q.stage!=='done').map(q=>
    '<button class="secondary" data-toilet-person="'+q.id+'">🚻 '+escapeBank(q.name)+' · '+(q.owner?'照護進行中':'舉手需要協助')+'</button>').join(''));
  document.querySelectorAll('[data-toilet-person]').forEach(b=>b.onclick=()=>localToiletOpen(requests.find(q=>q.id===b.dataset.toiletPerson)));
  const q=toiletSelection?.world===w&&requests.find(q=>q.id===toiletSelection.id);
  let host=document.querySelector('#toilet-operation-host');
  if(!q){if(host)host.remove();return;}
  if(!host){host=document.createElement('div');host.id='toilet-operation-host';app.append(host);}
  const now=w.elapsed*1000;
  stableHTML('#toilet-operation-host',toiletPanel(q,{id:'local',room:w.arrived},now,false));
  bindToiletPanel(q,input=>{
    if(w.paused||w.modal||w.ended||w.dest)return;
    const player={id:'local',room:w.arrived,arriveAt:0,carryingMeal:!!w.care?.carriedTray||!!w.mealRound?.people.some(p=>p.carriedBy==='nursing-player')};
    const feedback=CareToilet.act(q,player,input,now,[player]);
    if(q.stage==='done') {
      const task=w.tasks.find(t=>t.id===q.id);
      if(task&&!task.done) {task.done=true;w.score+=20;w.logs.unshift(clockLabel()+' '+q.name+' 如廁後已清潔雙手並返回原位。');}
      if(w.care){const p=carePerson(q.person);p.room=q.origin;p.status=q.originalStatus;w.care.notes.push(clockLabel()+' '+q.name+' 如廁照護完成，已返回原位。');}
    }
    if(w.care&&['privacy','washing','returning'].includes(q.stage)) carePerson(q.person).room='toilet';
    renderLocalToilet();$('#toilet-feedback').textContent=feedback;
  },room=>{if(w.paused||w.modal||w.ended||w.dest)return;q.room=room;toiletSelection=null;host.remove();moveTo(room);},()=>{toiletSelection=null;host.remove()});
}

const toiletUpdateBefore=updateWorkplace;
updateWorkplace=function(){toiletUpdateBefore();renderLocalToilet();};

const toiletWorkBefore=workTask;
workTask=function(id){
  const q=localToiletRequests().find(q=>q.id===id&&q.stage!=='done');
  if(q){localToiletOpen(q);return;}
  return toiletWorkBefore(id);
};

const toiletRevealBefore=revealResidentRequest;
revealResidentRequest=function(id){
  const q=localToiletRequests().find(q=>q.person===id&&q.stage!=='done');
  if(q){localToiletOpen(q);return true;}
  return toiletRevealBefore(id);
};

const toiletTeamRenderBefore=teamRender;
teamRender=function(){
  toiletTeamRenderBefore();
  const v=teamSession?.view;
  if(!v?.ends)return;
  const requests=(v.toiletRequests||[]).filter(q=>q.stage!=='done'&&v.tasks.some(t=>String(t.id)===q.id&&t.status!=='scheduled'));
  const map=document.querySelector('.team-map');
  if(!map)return;
  let dock=document.querySelector('#toilet-team-dock');
  if(!dock){dock=document.createElement('section');dock.id='toilet-team-dock';map.after(dock);}
  dock.innerHTML=requests.map(q=>'<button class="secondary" data-team-toilet="'+q.id+'">🚻 '+escapeBank(q.name)+' 需要協助</button>').join('');
  const me=v.players.find(p=>p.id===v.you);
  document.querySelectorAll('[data-team-toilet]').forEach(b=>b.onclick=()=>{
    const q=requests.find(q=>q.id===b.dataset.teamToilet);
    if(me.room!==q.room){teamSend('move',{room:q.room});return;}
    teamSession.toiletSelected=q.id;teamRender();
  });
  const q=(v.toiletRequests||[]).find(q=>q.id===teamSession.toiletSelected);
  if(!q)return;
  let host=document.querySelector('#toilet-team-operation');
  if(!host){host=document.createElement('div');host.id='toilet-team-operation';$('#team-board').append(host);}
  host.innerHTML=toiletPanel(q,me,v.now,true);
  bindToiletPanel(q,input=>teamSend(input.action,input),room=>{teamSession.toiletSelected=null;teamSend('move',{room});},()=>{teamSession.toiletSelected=null;host.remove()});
  $('#toilet-feedback').textContent=teamSession.message||'';
  if(v.finished) host.querySelectorAll('button').forEach(b=>b.disabled=true);
};

const toiletPersonBefore=careResidentSvg;
careResidentSvg=function(person,focus=false) {
  const svg=toiletPersonBefore(person,focus);
  const q=shiftWorld?.toiletRequests?.find(q=>q.person===person.id&&q.stage!=='done');
  if(!q||!svg)return svg;
  return svg.replace('</g>','<text x="0" y="-42" text-anchor="middle" font-size="18">🚻</text></g>');
};

const toiletPositionBefore=carePosition;
carePosition=function(person) {
  const q=shiftWorld?.toiletRequests?.find(q=>q.person===person.id&&['escorting','returning'].includes(q.stage));
  if(q&&shiftWorld.dest) return {x:shiftWorld.x-20,y:shiftWorld.y};
  return toiletPositionBefore(person);
};

const toiletStartTaskBefore=careStartTask;
careStartTask=function(id) {
  const q=localToiletRequests().find(q=>q.id===id&&q.stage!=='done');
  if(q){localToiletOpen(q);return true;}
  return toiletStartTaskBefore(id);
};
const toiletStepBefore=careDoStep;
careDoStep=function(id) {
  if(shiftWorld?.tasks.find(t=>t.id===id)?.reportKey==='toileting') return false;
  return toiletStepBefore(id);
};
const toiletTeamMapBefore=teamMap;
teamMap=function(view) {
  let svg=toiletTeamMapBefore(view);
  for(const q of view.toiletRequests||[]) {
    if(q.stage==='done'||!view.tasks.some(t=>String(t.id)===q.id&&t.status!=='scheduled')) continue;
    svg=svg.replace(q.name+'</text>',q.name+' 🚻</text>');
  }
  return svg;
};
const toiletTeamPeopleBefore=teamRender;
teamRender=function(){
  toiletTeamPeopleBefore();
  const v=teamSession?.view;
  if(!v)return;
  document.querySelectorAll('[data-team-resident]').forEach(b=>{
    b.onclick=e=>{
      e.stopPropagation();
      const q=v.toiletRequests?.find(q=>q.person===b.dataset.teamResident&&q.stage!=='done'&&v.tasks.some(t=>String(t.id)===q.id&&t.status!=='scheduled'));
      if(!q)return;
      const me=v.players.find(p=>p.id===v.you);
      if(me.room!==q.room||me.arriveAt>v.now){if(me.arriveAt<=v.now)teamSend('move',{room:q.room});return;}
      teamSession.toiletSelected=q.id;teamRender();
    };
    b.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();b.onclick(e);}};
  });
};
