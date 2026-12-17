
globalThis.CareMeals = {
  create(count, kitchen, destinations, seed=0) {
    const names=['陳秀英','林國榮','黃美玉','張志明','李淑芬','王建成','吳麗華','蔡文雄','許秀蘭','劉金福','楊月娥','鄭明德'];
    return {
      kitchen, startedAt:null,
      people:Array.from({length:count},(_,i)=>({
        id:'meal-person-'+i, name:names[(i+seed)%names.length],
        room:destinations[i%destinations.length], need:i%3, texture:0,
        prepared:false, carriedBy:null, delivered:false, collected:false,
        duration:40000+i*7000+((seed+i*13)%20)*1000
      }))
    };
  },
  act(round, player, input, now) {
    const person=round.people.find(p=>p.id===input.person);
    if(!person) return '找不到這位長輩。';
    const held=round.people.find(p=>p.carriedBy===player.id);
    if(player.arriveAt>now) return '請等照服員抵達。';
    if(input.action==='meal-prepare') {
      if(player.room!==round.kitchen) return '請先到備餐區。';
      if(person.delivered||person.carriedBy) return '餐盤已取走。';
      if(!Number.isInteger(input.texture)||input.texture<0||input.texture>2) return '請選擇餐食種類。';
      person.texture=input.texture;
      person.prepared=person.texture===person.need;
      return person.prepared?'餐盤已備妥，可以拿取。':'餐食卡要求'+['正常','剪碎','泥狀'][person.need]+'餐，請重新準備。';
    }
    if(input.action==='meal-pick') {
      if(player.room!==round.kitchen) return '請先到備餐區拿餐盤。';
      if(held) return '手上已有一份餐盤。';
      if(!person.prepared||person.delivered||person.carriedBy) return '餐盤尚未備妥，或已由隊友拿走。';
      person.carriedBy=player.id;
      return '已拿起 '+person.name+' 的餐盤。';
    }
    if(input.action==='meal-return') {
      if(player.room!==round.kitchen||person.carriedBy!==player.id) return '請帶餐盤回備餐區。';
      person.carriedBy=null;
      return '餐盤已放回。';
    }
    if(input.action==='meal-deliver') {
      if(player.room!==person.room) return '請先到這位長輩所在的位置。';
      if(person.delivered) return '這位長輩已收到餐盤。';
      if(!held) return '請先拿取一份餐盤。';
      if(held.id!==person.id||held.texture!==person.need) return '核對不符。'+person.name+' 需要自己的'+['正常','剪碎','泥狀'][person.need]+'餐。';
      held.carriedBy=null;
      person.delivered=true;
      if(round.people.every(p=>p.delivered)) round.startedAt=now;
      return round.startedAt!==null?'全員已收到餐點，開始用餐。':'已把餐盤送給 '+person.name+'。';
    }
    if(input.action==='meal-assist') {
      if(player.room!==person.room) return '請先走到這位長輩身旁。';
      if(held) return '請先送出餐盤或放回送餐車，再協助長輩。';
      if(!person.delivered) return '請先完成發餐。';
      return CareMealNeeds.assist(person,round.startedAt,person.duration,now,input.tool).message;
    }
    if(input.action==='meal-collect') {
      if(player.room!==person.room) return '請先到長輩身旁收盤。';
      if(held) return '請先送出手上的餐盤。';
      if(person.collected) return '這份碗盤已收回。';
      if(round.startedAt===null||CareMealNeeds.progress(person,round.startedAt,person.duration,now)<100) return '長輩還在用餐，請給他時間。';
      person.collected=true;
      return '已收回 '+person.name+' 的碗盤。';
    }
    return '請選擇餐食操作。';
  },
  status(round, person, now) {
    if(person.collected) return '碗盤已收回';
    if(!person.delivered) return person.carriedBy?'送餐途中':person.prepared?'餐盤已備妥':'待備餐';
    if(round.startedAt===null) return '等候全員發餐';
    if(CareMealNeeds.pending(person,round.startedAt,person.duration,now)) return '✋ 招手，需要協助';
    const progress=CareMealNeeds.progress(person,round.startedAt,person.duration,now);
    return progress===100?'已吃完，可以收盤':'正在用餐 '+progress+'%';
  }
};
