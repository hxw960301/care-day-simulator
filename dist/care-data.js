const CARE_PHASES=[{id:'morning',name:'早上班',start:510,end:690,label:'08:30–11:30',brief:'接待長者逐批到站，接著量測、帶活動與準備午餐。'},{id:'noon',name:'中午班',start:630,end:840,label:'10:30–14:00',brief:'長者已在中心，從備餐接手，陪伴用餐、午休與下午喚醒。'},{id:'afternoon',name:'下午班',start:810,end:1050,label:'13:30–17:30',brief:'長者午休後陸續醒來，接手活動、點心、返家及當日討論。'}];
function careRng(seed){let a=seed>>>0;return()=>{a+=0x6D2B79F5;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
function careTime(minutes){return String(Math.floor(minutes/60)%24).padStart(2,'0')+':'+String(Math.floor(minutes)%60).padStart(2,'0')}
function careMakeRound(seed=Math.floor(Math.random()*4294967295)){const rng=careRng(seed);let date=new Date(Date.UTC(2026,0,1+Math.floor(rng()*364)));while(date.getUTCDay()===0||date.getUTCDay()===6)date.setUTCDate(date.getUTCDate()+1);const weekday=['週日','週一','週二','週三','週四','週五','週六'][date.getUTCDay()],phase={...CARE_PHASES[Math.floor(rng()*3)]};return {seed,date:date.toISOString().slice(0,10).replaceAll('-','/'),weekday,monthStart:date.getUTCDate()===1,weather:rng()<.65?'晴天':'雨天',phase,names:careRoundNames(seed)}}
const CARE_PEOPLE=[['林阿嬤','喜歡老歌，說明時請慢慢來。','#b2a0bc'],['陳伯伯','走路較慢，依計畫提供移動協助。','#8fa99c'],['王阿嬤','喜歡花草，有時需要簡單提示。','#c3ae87'],['張伯伯','喜歡下棋，也願意分享生活故事。','#9db3c1'],['李阿嬤','喜歡畫畫，可以用較大的材料。','#c5a0a3'],['周伯伯','偏好小團體活動，請先詢問意願。','#9ba78d']];
const CARE_SURNAMES = ['林','陳','王','張','李','周','許','吳','黃','郭','謝','曾','蔡','洪','鄭','何','葉','徐','楊','劉'];
const CARE_GIVEN_NAMES = [
  ['秀琴','麗珠','美蘭','淑芬','月娥','玉梅','秀蓮','春美','碧霞','素華'],
  ['文雄','明德','國榮','建宏','永福','清海','慶祥','志成','金水','德昌']
];
function careRoundNames(seed) {
  const rng = careRng((seed>>>0)^0x52D7A1C3);
  const surnames = [...CARE_SURNAMES];
  return CARE_PEOPLE.map((_,i)=>{
    const surname = surnames.splice(Math.floor(rng()*surnames.length),1)[0];
    const given = CARE_GIVEN_NAMES[i%2];
    return surname + given[Math.floor(rng()*given.length)];
  });
}
function careRoster(round) {
  const names = round.names || careRoundNames(round.seed);
  return CARE_PEOPLE.map((p,i)=>({id:'elder'+i,name:names[i],hint:p[1],color:p[2],seat:i}));
}
function careNextRound(previous) {
  const previousNames = new Set(previous?.names || []);
  let next = careMakeRound();
  while (next.names.some(name=>previousNames.has(name))) next = careMakeRound();
  return next;
}
const CARE_FAMILY_NOTES=['昨晚沒有睡好，今天請幫忙留意精神狀況。','今天會由已登記的家屬提早接回，請再核對接送安排。','今天早上吃得比較少，已寫在聯絡簿，請交接給團隊。','水壺是新換的，名字標在底部，麻煩幫忙核對。'];
function careMakePeople(round,rng){return careRoster(round).map((p,i)=>({...p,status:round.phase.id==='morning'?'not-arrived':round.phase.id==='afternoon'?'sleeping':'seated',room:round.phase.id==='morning'?null:'classroom',identity:round.phase.id!=='morning',handover:round.phase.id!=='morning',family:round.phase.id==='morning'&&(i===0||rng()<.45),familyNote:CARE_FAMILY_NOTES[Math.floor(rng()*CARE_FAMILY_NOTES.length)],book:round.phase.id!=='morning',water:round.phase.id!=='morning',ready:round.phase.id!=='morning',position:null}))}
function careMakeWaves(people,rng){const waves=[];let index=0,at=510;while(index<people.length){const size=Math.min(people.length-index,1+Math.floor(rng()*3));waves.push({at,ids:people.slice(index,index+size).map(p=>p.id),spawned:false});index+=size;at+=5+Math.floor(rng()*5)}return waves}
const CARE_STEPS={
vitals:[['核對個人與準備用物','確認長者身分、說明目的與手部衛生；量測方式依現場受訓流程。','record'],['查看本次模擬量測','觀察當下精神與不適，查看遊戲提供的虛構量測紀錄。','measure'],['記錄並交接變化','記錄時間、數值與長者原話；有異常交由護理人員評估，不自行診斷或改藥。','record']],
weight:[['確認量測方式與協助','先確認體重機歸零，依能力和照護計畫安排安全量測。','measure'],['完成模擬紀錄','量測期間維護安全，將本次虛構資料記錄並交接。','record']],
orientation:[['向長者問好與點名','看見每一位長者，留時間等待回應。','people'],['一起看現實導向板','用簡短提示介紹今天日期、天氣與活動，不考記憶正確與否。','board'],['確認大家的參與方式','允許回答、觀看或休息；留意沒有回應的人是否需要協助。','people']],
morning:[['檢查活動場地','確認動線、地面、天氣與穩固座椅；先處理看見的風險。','space'],['確認意願與陪同安排','依能力和照護計畫邀請長者參與，確認需要的人力。','people'],['帶領今天的活動','晴天可散步、種菜或輕鬆傳球；雨天改室內、坐姿或簡單動作。','activity'],['觀察舒適並安排休息','留意疲累、不適與如廁需求，適時調整並完成交接。','people']],
mealprep:[['依個別餐食卡準備餐盤','在備餐工作檯選取餐盤、處理質地，核對後放上送餐車。','meal']],

handhygiene:[['協助餐前手部衛生','依當下髒污與機構流程協助清潔，手套不能取代手部衛生。','hygiene'],['核對座位與餐點','確認長者已準備好用餐，保留需要的協助。','meal']],
lunch:[['核對餐食與個人需要','確認餐點對象與既有飲食計畫，不互換或分食不同人的餐點。','meal'],['陪伴進食並觀察','依需求提供協助，詢問吃不下的原因，不催促或強迫吃完。','people'],['記錄與確認額外工作','記錄攝取情形；報告的「裝檢體」種類未詳，向負責人員確認，不自行推測採檢或留樣。','record']],
mealreview:[['回收個人餐具','維持衛生，同時查看餐量和用餐狀態。','meal'],['詢問並記錄攝取情形','以具體觀察交接吃不下或有不適的情況，不只寫「不配合」。','record']],
nap:[['確認如廁與移動需求','依個別計畫安排協助，需兩人或設備時先找足夠支援。','people'],['準備安靜舒適的休息處','整理座位與環境，維護隱私、安全與必要觀察。','space'],['安置並完成交接','確認舒適、需要的物品可取得，讓接續照顧的人知道注意事項。','record']],
wake:[['逐位平穩喚醒並詢問感受','給足反應時間，確認當下狀況再安排移動。','people'],['回應如廁與飲水需要','依照護計畫提供協助及合適選擇，不急拉起身或強迫喝水。','hygiene'],['整理座位準備下午','確認長者已準備好，仍可選擇休息。','space']],
health:[['分享一則簡單小知識','用熟悉生活情境說明，不一次塞入多個術語。','board'],['示範單一步驟動作','依個別能力與計畫，可坐姿參與、觀看或休息。','activity'],['觀察並調整','留意每位長者反應，不要求同樣速度或幅度。','people']],
group:[['準備材料與替代方案','影片先簡介、手作備示範作品，社團先清點器材與分組人力。','supplies'],['邀請長者選擇參與','依喜好和能力安排，留意落單但不強迫。','people'],['陪伴今天的團體活動','一次給一個提示，等候回應，允許不同方式完成。','activity'],['收尾並記錄喜好','詢問感受，記下材料、人力與下次可調整處。','record']],
snackprep:[['核對聯絡簿歸屬','確認個人物品與需要交代的事項。','record'],['依計畫準備點心','兼顧份量偏好與飲食計畫，較早返家者先安排。','meal']],
snack:[['確認點心與返家順序','核對個別份量、飲食需要與接送時間。','meal'],['陪伴進食並回收','觀察進食狀態，回收碗具並維持衛生。','people'],['協調如廁與合適飲水','與同事分工，不讓個別需求因趕時間一直等待。','hygiene']],
cleaning:[['整理桌面與物品','依清消規範處理，避免清潔用品影響長者動線。','space'],['清理地面與垃圾','檢查髒污與垃圾袋，留意疑似未服藥物等異常物品，不自行補給藥物。','hygiene'],['確認環境並交接異常','完成檢查與紀錄，依產品及機構規範使用清潔用品。','record']],
debrief:[['整理今天的照護紀錄','查看長者到站、聯絡簿、飲水與未完成工作。','record'],['回饋事件與追蹤事項','描述具體觀察、採取措施與尚需團隊追蹤的需求。','people'],['準備下一班的交接','將材料、人力、活動與照護調整寫入回饋，不替長者貼標籤。','record']],
spill:[['先看顧現場安全','提醒避開濕滑處、安排看顧，不讓長者自行跨越。','space'],['依流程處理地面','使用適合的用品整理，保留通暢動線。','hygiene'],['確認乾燥與回報','核對風險已處理，再恢復活動。','record']],
toileting:[['了解如廁需求與計畫','確認需要的人力及設備，不自行硬抱。','people'],['協調協助並維護隱私','需兩人協助時先找支援，依計畫處理。','hygiene'],['確認舒適並交接觀察','觀察排泄與需要回報的變化，維護尊嚴。','record']],
emotion:[['靠近並傾聽','先回應不安，了解感受，不爭辯或責罵。','people'],['降低刺激並提供選擇','使用簡短提示、安靜陪伴，必要時調整活動。','space'],['確認需要與追蹤','留意不適或持續改變，交給團隊接續觀察。','record']],
materials:[['清點目前材料','確認缺少什麼、誰正在等待。','supplies'],['安排輪流或備案','用小組輪替、簡化步驟或替代活動保留參與。','activity'],['回饋並補記下次需求','記錄器材數量與長者喜好。','record']],
familycall:[['核對來電者與授權','先確認身分及可以分享的資訊範圍。','phone'],['聽取並記錄交代','寫下原話與時間，不自行承諾醫療處置。','record'],['交接給合適人員','需要專業評估或追蹤的內容交給團隊。','people']],
door:[['陪伴並了解需求','先維護安全，了解長者想去哪裡。','people'],['核對接送與照顧安排','與同事協作，不用責罵或虛構理由代替照護。','record'],['陪同回到合適位置','確認有人接續陪伴並完成交接。','people']]
};
const CARE_INCIDENTS=[{key:'spill',name:'地面有水，需要處理',room:'classroom',priority:2},{key:'toileting',name:'長者提出如廁需求',room:'toilet',priority:2},{key:'emotion',name:'長者有些不安，需要陪伴',room:'classroom',priority:1},{key:'materials',name:'活動器材不足，有人正在等',room:'activity',priority:1},{key:'familycall',name:'家屬來電有事情交代',room:'station',priority:1},{key:'door',name:'長者靠近出口，需要陪伴',room:'gate',priority:2}];
function carePlanIncidents(round,routine,rng,difficulty){const times=[...new Set([round.phase.start,...routine.map(t=>t.minute),round.phase.end])].sort((a,b)=>a-b),plan=[],used=new Set();let previous=null;for(let i=0;i<times.length-1;i++){const gap=times[i+1]-times[i];if(gap<4)continue;const count=difficulty==='困難'?2:difficulty==='中級'&&rng()<.35?2:1;for(let j=0;j<count;j++){const at=times[i]+gap*((j+1)/(count+1))+(rng()-.5)*Math.min(3,gap*.1);const pool=CARE_INCIDENTS.filter(c=>!(c.key==='door'&&at>=960)&&!(c.key==='materials'&&at<600));let available=pool.filter(c=>c.key!==previous&&!used.has(c.key));if(!available.length){used.clear();available=pool.filter(c=>c.key!==previous)}const chosen=available[Math.floor(rng()*available.length)];used.add(chosen.key);previous=chosen.key;plan.push({...chosen,id:'incident-'+i+'-'+j,minute:at,spawned:false})}}return plan.sort((a,b)=>a.minute-b.minute)}
