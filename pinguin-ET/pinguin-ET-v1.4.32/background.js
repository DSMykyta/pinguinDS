const origin='https://etalon.sport-atlet.ua/';
chrome.action.onClicked.addListener(tab=>{
  if(!tab.id)return;
  chrome.tabs.sendMessage(tab.id,{type:'pget-menu-toggle'},{frameId:0}).catch(()=>{});
});
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
  if(sender.id!==chrome.runtime.id||!sender.tab?.id||sender.frameId!==0||!sender.url?.startsWith(origin)||message?.type!=='pget-relay')return;
  const query=message.query;
  if(!['pget-status','pget-field'].includes(query?.type))return;
  chrome.tabs.sendMessage(sender.tab.id,query).then(respond,()=>respond(null));
  return true;
});

function installCleanupProgress(chrome,origin){
  const queue=new Map();
  const valid=id=>typeof id==='string'&&/^[1-9]\d*$/.test(id);
  const key=tabId=>'pget-cleanup-progress-v2:'+tabId;
  function serial(tabId,work){
    const task=(queue.get(tabId)||Promise.resolve()).catch(()=>{}).then(work);
    queue.set(tabId,task);
    const clear=()=>{if(queue.get(tabId)===task)queue.delete(tabId);};
    task.then(clear,clear);
    return task;
  }
  function productUrl(url){
    if(typeof url!=='string'||!url.startsWith(origin))return false;
    try{
      const path=decodeURIComponent(url.slice(origin.length).split(/[?#]/)[0]);
      return /^p\/run\//.test(path)&&/(?:\/|&)h=table(?:&|$)/.test(path)&&/&a\[name\]=article(?:&|$)/.test(path)&&/&a\[config\]=article-item(?:&|$)/.test(path);
    }catch{return false;}
  }
  chrome.runtime.onMessage.addListener((message,sender,respond)=>{
    if(!['pget-cleanup-progress-get','pget-cleanup-progress-add'].includes(message?.type))return;
    const tabId=sender.tab?.id,url=message.url;
    if(sender.id!==chrome.runtime.id||!Number.isInteger(tabId)||tabId<0||sender.frameId!==0||sender.url!==url||!productUrl(url)||message.type.endsWith('-add')&&!valid(message.id)){respond({ok:false});return;}
    serial(tabId,async()=>{
      const storage=chrome.storage.session,k=key(tabId),data=await storage.get(k);
      const lists=Array.isArray(data[k])?data[k]:[];
      let list=lists.find(x=>x.url===url);
      const ids=new Set(Array.isArray(list?.ids)?list.ids.filter(valid):[]);
      if(message.type.endsWith('-add')){
        ids.add(message.id);
        if(!list){list={url,ids:[]};lists.push(list);}
        list.ids=[...ids];await storage.set({[k]:lists});
      }
      return {ok:true,ids:[...ids]};
    }).then(respond,()=>respond({ok:false}));
    return true;
  });
  chrome.tabs.onRemoved.addListener(tabId=>{serial(tabId,()=>chrome.storage.session.remove(key(tabId))).catch(()=>{});});
}
installCleanupProgress(chrome,origin);
