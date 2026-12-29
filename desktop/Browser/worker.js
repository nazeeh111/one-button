// No automatic activation, all-sites permission, remote code or storage.
chrome.action.onClicked.addListener(async tab=>{
  if(!Number.isInteger(tab.id) || !/^https?:\/\//.test(tab.url||''))return
  try {
    await chrome.scripting.executeScript({
      target:{tabId:tab.id,frameIds:[0]},
      files:['one-button-page.js'],
      world:'ISOLATED'
    })
    await chrome.action.setBadgeText({tabId:tab.id,text:''})
  } catch {
    await chrome.action.setBadgeText({tabId:tab.id,text:'—'})
    await chrome.action.setTitle({tabId:tab.id,title:'Unavailable on this page. Try a regular web page.'})
  }
})
