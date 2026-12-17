
globalThis.CareMealNeeds = {
  details(person) {
    return [
      {key:'cup',icon:'🥤',label:'個人水杯',quote:'我想喝一點水，可以幫我拿水杯嗎？',action:'核對個別飲水計畫，拿取個人水杯並協助飲用',result:'已依飲水計畫協助使用個人水杯，長輩繼續用餐。'},
      {key:'tray',icon:'🍽️',label:'餐盤位置',quote:'餐盤有點遠，我不太好拿得到。',action:'先詢問意願，將餐盤調整到長輩方便取用的位置',result:'已確認舒適並調整餐盤位置，長輩繼續用餐。'},
      {key:'record',icon:'📋',label:'觀察紀錄板',quote:'我今天吃不太下，想先休息一下。',action:'詢問感受與不適，記錄攝取情形並回報同事追蹤',result:'已尊重休息意願、記錄攝取情形並交接同事追蹤。'}
    ][(person.seat??person.need??0)%3];
  },
  pending(person,start,duration,now) {
    if(start===null||start===undefined||person.collected||person.mealCollected||person.mealHelpDone)return false;
    const ratio=.3+((person.seat??person.need??0)%3)*.12;
    return now>=start+duration*ratio;
  },
  progress(person,start,duration,now) {
    if(start===null||start===undefined)return 0;
    const elapsed=now-start-(person.mealHelpDelay||0);
    const ratio=.3+((person.seat??person.need??0)%3)*.12;
    return Math.max(0,Math.floor(Math.min(this.pending(person,start,duration,now)?ratio:1,elapsed/duration)*100));
  },
  assist(person,start,duration,now,tool) {
    if(!this.pending(person,start,duration,now))return {okay:false,message:person.mealHelpDone?'這項協助已完成。':'目前沒有需要處理的用餐需求。'};
    const spec=this.details(person);
    if(tool!==spec.key)return {okay:false,message:'這位長輩需要 '+spec.label+'。'+spec.action+'。'};
    const ratio=.3+((person.seat??person.need??0)%3)*.12;
    person.mealHelpDelay=Math.max(0,now-start-duration*ratio);
    person.mealHelpDone=true;
    person.mealHelpNote=spec.result;
    return {okay:true,message:spec.result};
  }
};
