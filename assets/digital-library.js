/* 12A7 Digital Library — uses the existing public Google Sheets source. */
(function(){
  'use strict';
  const A7=window.A7;
  const box=document.getElementById('study-docs');
  if(!A7||!box)return;
  const search=document.getElementById('library-search');
  const filterButtons=[...document.querySelectorAll('.library-filter')];
  const refresh=document.getElementById('library-refresh');
  const totalEl=document.getElementById('library-total');
  const driveEl=document.getElementById('library-drive');
  const pdfEl=document.getElementById('library-pdf');
  let records=[];
  let activeFilter='all';
  const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  function safeUrl(value){
    try{const u=new URL(String(value||'').trim());return (u.protocol==='https:'||u.protocol==='http:')?u.href:'';}catch(_){return '';}
  }
  function classify(url){
    const lower=url.toLowerCase();
    if(/drive\.google\.com|docs\.google\.com/.test(lower))return 'drive';
    if(/\.pdf(?:[?#]|$)|[?&]export=download(?:&|$)/i.test(lower))return 'pdf';
    return 'other';
  }
  function fileLabel(kind){return kind==='pdf'?'PDF':kind==='drive'?'Google Drive':'Tài liệu';}
  function iconLabel(kind){return kind==='pdf'?'PDF':kind==='drive'?'DRIVE':'FILE';}
  function render(){
    const q=normalize(search.value);
    const visible=records.filter(item=>(activeFilter==='all'||item.kind===activeFilter)&&(!q||normalize(item.title).includes(q)));
    if(!visible.length){
      box.innerHTML='<div class="library-empty"><strong>Chưa tìm thấy tài liệu phù hợp</strong>Thử từ khóa khác hoặc chuyển bộ lọc về “Tất cả”.</div>';
      return;
    }
    box.innerHTML='<div class="library-grid">'+visible.map(item=>`<article class="library-card"><div class="library-file-icon" aria-hidden="true">${iconLabel(item.kind)}</div><div class="library-card-copy"><h3 class="library-card-title">${A7.esc(item.title)}</h3><div class="library-card-meta"><span class="library-kind">${fileLabel(item.kind)}</span><span>Học liệu 12A7</span></div><a class="library-open" href="${A7.esc(item.url)}" target="_blank" rel="noopener noreferrer">Mở tài liệu <span aria-hidden="true">↗</span></a></div></article>`).join('')+'</div>';
  }
  function updateStats(){
    totalEl.textContent=records.length;
    driveEl.textContent=records.filter(x=>x.kind==='drive').length;
    pdfEl.textContent=records.filter(x=>x.kind==='pdf').length;
  }
  function load(){
    box.innerHTML='<div class="loading-state">Đang đồng bộ tài liệu từ Google Sheets…</div>';
    refresh.disabled=true;refresh.textContent='Đang tải…';
    A7.loadGViz(A7.GIDS.docs,(json,error)=>{
      refresh.disabled=false;refresh.textContent='↻ Tải lại';
      if(error||!json||!json.table||!Array.isArray(json.table.rows)){
        box.innerHTML='<div class="library-empty"><strong>Chưa thể tải thư viện</strong>Google Sheets chưa phản hồi. Vui lòng thử tải lại sau ít phút.</div>';
        totalEl.textContent=driveEl.textContent=pdfEl.textContent='—';
        return;
      }
      const next=[];
      (json.table.rows||[]).forEach(row=>{
        const cells=row&&Array.isArray(row.c)?row.c:[];
        const title=A7.parseCell(cells[0]);
        const url=safeUrl(A7.parseCell(cells[1]));
        if(!title||!url||/^(mô tả|mo ta|description|tên tài liệu|ten tai lieu)$/i.test(title.trim()))return;
        next.push({title,url,kind:classify(url)});
      });
      records=next;updateStats();render();
    });
  }
  search.addEventListener('input',render);
  filterButtons.forEach(button=>button.addEventListener('click',()=>{
    activeFilter=button.dataset.filter||'all';
    filterButtons.forEach(b=>{const selected=b===button;b.classList.toggle('is-active',selected);b.setAttribute('aria-pressed',String(selected));});
    render();
  }));
  refresh.addEventListener('click',load);
  load();
})();
