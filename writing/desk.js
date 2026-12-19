(() => {
  const $ = id => document.getElementById(id);
  const title = $('title'), body = $('body'), kind = $('kind'), drafts = $('drafts');
  const key = 'voyage:desk:v1';
  const md = window.markdownit({html:false});
  let entries = [], version = null, blocked = false;
  try {
    version = localStorage.getItem(key);
    entries = JSON.parse(version || '[]');
  } catch { blocked = true; }

  function blank() {
    return {id:crypto.randomUUID(),title:'',body:'',kind:'Essay'};
  }
  let current = entries[0] || blank();
  function size(field) {
    if (CSS.supports('field-sizing','content')) return;
    field.style.height = 'auto';
    field.style.height = field.scrollHeight + 'px';
  }
  function refresh() {
    drafts.replaceChildren(...entries.map(item => new Option(item.title || 'Untitled',item.id)));
    if (!entries.includes(current)) drafts.add(new Option('New draft',current.id),0);
    drafts.value = current.id;
  }
  function measure() {
    size(title);
    if (!body.hidden) size(body);
    const words = body.value.match(/[一-鿿]|[a-zA-Z0-9_]+/g) || [];
    $('count').textContent = words.length+' words · '+Math.max(1,Math.ceil(words.length/220))+' min';
  }
  function persist() {
    try {
      if (blocked || version !== localStorage.getItem(key)) {
        $('status').textContent='Storage changed · Export before reloading';
        return;
      }
      const json = JSON.stringify(entries);
      localStorage.setItem(key,json);
      version = json;
      $('status').textContent='Saved in this browser';
    } catch { $('status').textContent='Not saved · Export .md'; }
  }
  function save() {
    Object.assign(current,{title:title.value,body:body.value,kind:kind.value});
    entries=[current,...entries.filter(item=>item!==current)];
    if(drafts.options[0]?.value!==current.id) refresh();
    else drafts.options[0].text=current.title || 'Untitled';
    measure();
    persist();
  }
  function preview(on) {
    body.hidden=on;
    $('rendered').hidden=!on;
    if (on) $('rendered').innerHTML=md.render(body.value);
    $('preview').textContent=on?'Edit':'Preview';
    $('preview').setAttribute('aria-pressed',String(on));
    document.querySelectorAll('[data-format]').forEach(b=>b.disabled=on);
    measure();
  }
  function load(item) {
    current=item;
    title.value=item.title;
    body.value=item.body;
    kind.value=item.kind;
    $('status').textContent=blocked?'Storage unavailable · Export .md':'Local draft';
    refresh();
    preview(false);
  }
  load(current);
  for (const field of [title,body,kind]) field.addEventListener('input',save);
  window.addEventListener('resize',measure);
  document.fonts.ready.then(measure);
  drafts.onchange=()=>load(entries.find(item=>item.id===drafts.value) || blank());
  $('create').onclick=()=>{load(blank());title.focus();};
  $('remove').onclick=()=>{
    if (!confirm('Delete this local draft?')) return;
    entries=entries.filter(item=>item!==current);
    load(entries[0] || blank());
    persist();
  };
  $('preview').onclick=()=>preview(!body.hidden);
  $('focusMode').onclick=()=>{
    const focused=$('desk').classList.toggle('focused');
    $('focusMode').textContent=focused?'Exit focus':'Focus';
    $('focusMode').setAttribute('aria-pressed',String(focused));
    if (!body.hidden) body.focus();
  };
  title.onkeydown=e=>{
    if(e.key==='Enter' && !e.isComposing){e.preventDefault();body.focus();}
  };
  const formats={heading:['## ',''],bold:['**','**'],italic:['*','*'],quote:['> ',''],
    list:['- ',''],link:['[','](https://)'],code:['```\n','\n```']};
  function format(name) {
    if(body.hidden) return;
    let [start,end]=formats[name];
    const a=body.selectionStart,b=body.selectionEnd;
    if(['heading','quote','list','code'].includes(name) && a && body.value[a-1]!=='\n') start='\n'+start;
    const text=body.value.slice(a,b);
    body.focus();
    body.setRangeText(start+text+end,a,b);
    body.setSelectionRange(a+start.length,a+start.length+text.length);
    save();
  }
  document.querySelectorAll('[data-format]').forEach(b=>b.onclick=()=>format(b.dataset.format));
  body.onkeydown=e=>{
    const action={b:'bold',i:'italic',k:'link'}[e.key];
    if(action && (e.metaKey||e.ctrlKey)){e.preventDefault();format(action);}
  };

  const filename=()=> 'note-'+current.id.slice(0,12)+'.md';
  function article(draft) {
    const date=new Date().toLocaleDateString('sv-SE');
    const heading=title.value.trim().replace(/\s+/g,' ');
    return ['---','title: '+JSON.stringify(heading),'date: '+date,'kind: '+kind.value,
      'draft: '+draft,'---','',body.value].join('\n');
  }
  $('download').onclick=()=>{
    const link=document.createElement('a');
    link.download=filename();
    link.href=URL.createObjectURL(new Blob([article(true)],{type:'text/markdown'}));
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),10000);
  };
  $('publish').onclick=()=>{
    if(!title.value.trim() || !body.value.trim()){
      $('status').textContent='Add a title and text first';
      return;
    }
    $('source').value=article(false);
    $('github').href='https://github.com/DocZbs/doczbs.github.io/new/main/content/posts?filename='+filename();
    $('copy').textContent='Copy';
    $('share').showModal();
  };
  $('copy').onclick=async()=>{
    try {
      await navigator.clipboard.writeText($('source').value);
      $('copy').textContent='Copied';
    } catch { $('source').select(); $('copy').textContent='Press ⌘/Ctrl+C'; }
  };
  $('close').onclick=()=>$('share').close();
})();
