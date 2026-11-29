document.querySelectorAll('[data-stack-demo]').forEach(function(d){if(d.__pbStackDemo)return;d.__pbStackDemo=true;var t=d.querySelector('[data-stack-slot]');
  d.querySelector('[data-stack-fail]').addEventListener('click',function(){pbNoticeInto(t,{variant:'down',title:'Could not save the share',body:'The server answered 502 after 3 tries.',dismissible:true});});
  d.querySelector('[data-stack-ok]').addEventListener('click',function(){pbNoticeInto(t,{variant:'ok',title:'Saved',dismissible:true});});});
