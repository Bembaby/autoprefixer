(function(){
  function byId(id) { return document.getElementById(id) }
  var ids=['all','out','back']
  function show(id) {
    byId('outbound').style.display=id==='back'?'none':'block'
    byId('inbound').style.display=id==='out'?'none':'block'
    ids.forEach(function(name){ byId(name).setAttribute('aria-pressed',String(name===id)) })
    byId('status').textContent = (id==='all'?'2 trips':'1 trip')+'    /    Local time    /    Schedule for December 19, 2026'
  }
  ids.forEach(function(id){byId(id).onclick=function(){ show(id) }})
  show('all')
  window.positions=function(){
    return ['outbound','inbound'].map(function(id){
      return ['depot','route','stop'].map(function(type){
        var node=byId(id).querySelector('.lane__'+type)
        var rect=node.getBoundingClientRect()
        return [Math.round(rect.left),Math.round(rect.right),Math.round(rect.top),Math.round(rect.bottom)]
      })
    })
  }
}());
