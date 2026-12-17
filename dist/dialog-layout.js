
function arrangeCareDialog(root) {
  if(!root?.children||root.classList.contains('care-dialog-layout'))return;
  const title=root.querySelector('h2');
  const close=root.querySelector('#case-op-close,#bookclose,#sceneback,#case-chat-back,#toilet-hide,#meal-need-close');
  const actions=[...root.querySelectorAll('#case-step-confirm,#case-op-close,#scenecontinue,#bookconfirm,#bookclose,#sceneback,#case-chat-back,#toilet-hide,#meal-need-close')];
  const header=document.createElement('div');
  header.className='care-dialog-header';
  if(title)header.append(title);
  else {const label=document.createElement('h2');label.textContent='照護操作';header.append(label);}
  const dismiss=()=>{
    if(close)close.click();
    else closeWorkPopup();
  };
  const cross=document.createElement('button');
  cross.className='care-dialog-close';
  cross.type='button';cross.textContent='×';cross.setAttribute('aria-label','關閉視窗');
  cross.onclick=dismiss;header.append(cross);
  const body=document.createElement('div');
  body.className='care-dialog-body';
  const footer=document.createElement('div');
  footer.className='care-dialog-footer';
  for(const action of actions)footer.append(action);
  if(!close){
    const cancel=document.createElement('button');
    cancel.className='secondary';cancel.type='button';cancel.textContent='取消';
    cancel.onclick=dismiss;footer.prepend(cancel);
  }
  for(const node of [...root.childNodes])body.append(node);
  root.append(header,body,footer);
  root.classList.add('care-dialog-layout');
  root.setAttribute('role','dialog');
  root.setAttribute('aria-label',title?.textContent||'照護操作');
  const previousKeydown=root.onkeydown;
  root.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();dismiss();}else previousKeydown?.call(root,e);};
}

function arrangeCareDialogs() {
  document.querySelectorAll('.scene-dialog,.toilet-operation').forEach(arrangeCareDialog);
}

const layoutSceneMountBefore=sceneMount;
sceneMount=function(html){const result=layoutSceneMountBefore(html);arrangeCareDialogs();return result;};

const layoutMealNeedBefore=renderMealNeed;
renderMealNeed=function(){const result=layoutMealNeedBefore();arrangeCareDialogs();return result;};

const layoutLocalToiletBefore=renderLocalToilet;
renderLocalToilet=function(){const result=layoutLocalToiletBefore();arrangeCareDialogs();return result;};

const layoutTeamRenderBefore=teamRender;
teamRender=function(){const result=layoutTeamRenderBefore();arrangeCareDialogs();return result;};
