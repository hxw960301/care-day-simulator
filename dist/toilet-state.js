
globalThis.CareToilet = {
  create(id, person, index, plan) {
    const options=[
      {equipment:'助行器',staff:1},{equipment:'移位設備',staff:2},
      {equipment:'輪椅',staff:1},{equipment:'陪同步行',staff:1}
    ];
    const support=plan||options[index%options.length];
    return {id,person:person.id,name:person.name,origin:person.room,room:person.room,
      equipment:support.equipment,staff:support.staff,stage:'request',owner:null,
      buddy:null,readyAt:null,waitUntil:null,washIndex:0};
  },
  act(q, player, input, now, players) {
    if(q.stage==='done') return '這次如廁照護已完成。';
    const expected=input.action==='toilet-enter'?'toilet':input.action==='toilet-return'?q.origin:q.room;
    if(player.arriveAt>now||player.room!==expected) return '請先走到長輩身旁。';
    if(input.action==='toilet-support') {
      if(q.owner===player.id||q.staff!==2||!q.owner) return '請由另一位同事加入協助。';
      if(q.buddy&&q.buddy!==player.id) return '已有同事加入。';
      q.buddy=player.id;
      return '已加入雙人協助，請留在長輩身旁。';
    }
    if(q.owner&&q.owner!==player.id) return '這位長輩由隊友照護，你可以加入雙人協助。';
    if(input.action==='toilet-talk'&&q.stage==='request') {
      q.owner=player.id;
      q.stage='assessed';
      return '長輩表示想如廁，目前沒有不適，願意接受協助。請核對移動計畫。';
    }
    if(input.action==='toilet-equipment'&&['assessed','equipped'].includes(q.stage)) {
      if(input.equipment!==q.equipment) return '依 '+q.name+' 的計畫，應準備 '+q.equipment+'，需要 '+q.staff+' 人協助。';
      q.stage='equipped';
      return '已備妥 '+q.equipment+'。';
    }
    if(input.action==='toilet-npc'&&q.stage==='equipped'&&q.staff===2&&players.length===1) {
      if(q.buddy==='npc') return '已通知同事，請等候支援。';
      q.buddy='npc';q.readyAt=now+3000;
      return '已呼叫同事，請等候支援到場。';
    }
    if(input.action==='toilet-go'&&q.stage==='equipped') {
      const buddy=players.find(p=>p.id===q.buddy&&p.room===q.room&&p.arriveAt<=now);
      if(q.staff===2&&!(q.buddy==='npc'&&now>=q.readyAt)&&!buddy) return '請等第二位同事到場並加入協助。';
      if(players.some(p=>p.id===player.id&&p.carryingMeal)) return '請先妥善放好餐盤。';
      q.stage='escorting';
      return '請沿動線陪同前往廁所。';
    }
    if(input.action==='toilet-enter'&&q.stage==='escorting') {
      q.room='toilet';q.stage='privacy';q.waitUntil=now+6000;
      return '已協助到位並維護隱私，請等候並留意長輩呼叫。';
    }
    if(input.action==='toilet-finish'&&q.stage==='privacy') {
      if(now<q.waitUntil) return '長輩仍在如廁，請在旁等候。';
      q.stage='washing';
      return '長輩已完成如廁，接著協助清潔雙手。';
    }
    if(input.action==='toilet-wash'&&q.stage==='washing') {
      const tools=['soap','water','towel'];
      if(input.tool!==tools[q.washIndex]) return '請依序使用肥皂清潔、沖淨，再擦乾長輩雙手。';
      q.washIndex++;
      if(q.washIndex===3) q.stage='returning';
      return q.stage==='returning'?'雙手已清潔，請陪同返回原位。':'已協助清潔，請繼續下一步。';
    }
    if(input.action==='toilet-return'&&q.stage==='returning') {
      q.room=q.origin;q.stage='done';
      return '已返回原位並確認舒適，照護紀錄已完成。';
    }
    return '請依照目前的照護階段操作。';
  }
};
