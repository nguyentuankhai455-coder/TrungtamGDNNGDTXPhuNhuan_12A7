/* 12A7 · Giai đoạn 02.01 — Lịch học & Lịch hoạt động
 * Nguồn dữ liệu: tab Google Sheets đã xuất bản ở dạng TSV.
 * Chỉ đọc dữ liệu từ URL công khai; không ghi ngược hoặc thay đổi Sheet.
 */
(function(){
  'use strict';

  // Reuse the site's existing Google Visualization JSONP connector (assets/app.js).
  // This avoids browser CORS failures when fetching the published TSV endpoint.
  const CALENDAR_GID = '1586247657';
  const $ = (selector, root=document) => root.querySelector(selector);
  const monthNames = ['Tháng 1','Tháng 2','Tháng 3','Tháng 4','Tháng 5','Tháng 6','Tháng 7','Tháng 8','Tháng 9','Tháng 10','Tháng 11','Tháng 12'];
  const weekdays = ['Thứ 2','Thứ 3','Thứ 4','Thứ 5','Thứ 6','Thứ 7','Chủ nhật'];
  const shortWeekdays = ['T2','T3','T4','T5','T6','T7','CN'];
  const today = startOfDay(new Date());

  let events = [];
  let selectedDate = new Date(today);
  let activeMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  let activeView = 'month';
  let activeFilter = 'all';
  let searchText = '';

  function startOfDay(date){
    return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  }
  function dateKey(date){
    return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  }
  function fromKey(key){
    const parts = String(key).split('-').map(Number);
    return new Date(parts[0], parts[1]-1, parts[2], 12);
  }
  function addDays(date,amount){
    const d=new Date(date);d.setDate(d.getDate()+amount);return d;
  }
  function mondayOf(date){
    const d=startOfDay(date),day=(d.getDay()+6)%7;
    return addDays(d,-day);
  }
  function escapeHtml(value){
    return String(value==null?'':value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  }
  function normalize(value){
    return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase().replace(/\s+/g,' ').trim();
  }
  function cellText(cell){
    if(!cell)return '';
    if(Array.isArray(cell.v) && cell.v.length>=2){
      return `${String(cell.v[0]||0).padStart(2,'0')}:${String(cell.v[1]||0).padStart(2,'0')}`;
    }
    if(window.A7 && typeof window.A7.parseCell==='function') return String(window.A7.parseCell(cell)||'').trim();
    return String(cell.f||cell.v||'').trim();
  }
  function cellTimeText(cell){
    if(!cell)return '';
    if(Array.isArray(cell.v) && cell.v.length>=2){
      return `${String(cell.v[0]||0).padStart(2,'0')}:${String(cell.v[1]||0).padStart(2,'0')}`;
    }
    if(cell.f!==undefined && cell.f!==null && String(cell.f).trim())return String(cell.f).trim();
    const value=String(cell.v==null?'':cell.v).trim();
    const match=value.match(/^Date\(\d{4},\s*\d{1,2},\s*\d{1,2},\s*(\d{1,2}),\s*(\d{1,2})/i);
    if(match)return `${String(+match[1]).padStart(2,'0')}:${String(+match[2]).padStart(2,'0')}`;
    if(/^\d*\.\d+$/.test(value)){
      const minutes=Math.round(Number(value)*24*60)%1440;
      return `${String(Math.floor(minutes/60)).padStart(2,'0')}:${String(minutes%60).padStart(2,'0')}`;
    }
    return value;
  }
  function parseDate(raw){
    let value=String(raw||'').trim();
    if(!value)return null;
    let m=value.match(/^Date\((\d{4}),\s*(\d{1,2}),\s*(\d{1,2})/i);
    if(m)return new Date(+m[1],+m[2],+m[3],12);
    m=value.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);
    if(m){
      let day=+m[1],month=+m[2];
      // Also accept MM/DD/YYYY if the second number cannot be a month.
      if(month>12 && day<=12){const swap=day;day=month;month=swap;}
      if(month<1||month>12||day<1||day>31)return null;
      const parsed=new Date(+m[3],month-1,day,12);
      return parsed.getMonth()===month-1&&parsed.getDate()===day?parsed:null;
    }
    m=value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if(m)return new Date(+m[1],+m[2]-1,+m[3],12);
    const d=new Date(value);
    if(!Number.isNaN(d.getTime()))return new Date(d.getFullYear(),d.getMonth(),d.getDate(),12);
    return null;
  }
  function parseType(raw){
    const val=normalize(raw);
    if(/kiem tra|thi|exam|danh gia/.test(val))return 'Kiểm tra / Thi';
    if(/hoc tap|hoc|giang day|bai tap/.test(val))return 'Học tập';
    if(/hoat dong|su kien|phong trao|ngoai khoa/.test(val))return 'Hoạt động';
    return 'Khác';
  }
  function typeClass(type){
    if(type==='Kiểm tra / Thi')return 'type-exam';
    if(type==='Hoạt động')return 'type-activity';
    if(type==='Học tập')return 'type-study';
    return 'type-other';
  }
  function getColumnIndex(cols, aliases){
    const labels=cols.map(col=>normalize(col && (col.label||col.id||'')));
    const wanted=aliases.map(normalize);
    let index=labels.findIndex(label=>wanted.includes(label));
    if(index>=0)return index;
    return labels.findIndex(label=>wanted.some(alias=>alias && label.includes(alias)));
  }
  function parseTSV(text){
    const rows=[];
    let row=[],cell='',quoted=false;
    const source=String(text||'').replace(/^\uFEFF/,'');
    for(let i=0;i<source.length;i++){
      const ch=source[i];
      if(ch==='"'){
        if(quoted && source[i+1]==='"'){cell+='"';i++;}
        else quoted=!quoted;
      }else if(ch==='\t'&&!quoted){row.push(cell);cell='';}
      else if((ch==='\n'||ch==='\r')&&!quoted){
        if(ch==='\r'&&source[i+1]==='\n')i++;
        row.push(cell);cell='';
        if(row.some(value=>String(value).trim()!==''))rows.push(row);
        row=[];
      }else cell+=ch;
    }
    if(cell!==''||row.length){row.push(cell);if(row.some(value=>String(value).trim()!==''))rows.push(row);}
    return rows;
  }
  function normalizeTSV(text){
    const rows=parseTSV(text);
    if(rows.length<1)throw new Error('Tab lịch đang trống hoặc chưa được xuất bản ở dạng TSV.');
    const headers=rows[0].map(normalize);
    const find=aliases=>{
      const wanted=aliases.map(normalize);
      let i=headers.findIndex(label=>wanted.includes(label));
      if(i>=0)return i;
      return headers.findIndex(label=>wanted.some(alias=>alias&&label.includes(alias)));
    };
    const indexes={
      date:find(['Ngày','Ngày diễn ra','Ngày bắt đầu','Date']),
      time:find(['Giờ','Thời gian','Giờ bắt đầu','Time']),
      title:find(['Sự kiện','Tên sự kiện','Tiêu đề','Nội dung','Event']),
      type:find(['Loại','Loại sự kiện','Nhóm','Category']),
      place:find(['Địa điểm','Nơi tổ chức','Phòng','Location']),
      description:find(['Mô tả','Chi tiết','Nội dung chi tiết','Description']),
      audience:find(['Đối tượng','Người tham gia','Phạm vi']),
      status:find(['Trạng thái','Status'])
    };
    if(indexes.date<0||indexes.title<0){
      throw new Error('Không tìm thấy hai cột bắt buộc “Ngày” và “Sự kiện”. Hãy kiểm tra hàng tiêu đề của tab lịch.');
    }
    const result=[];
    rows.slice(1).forEach((cells,index)=>{
      const get=key=>indexes[key]>=0?String(cells[indexes[key]]??'').trim():'';
      const date=parseDate(get('date'));
      const title=get('title');
      if(!date||!title)return;
      const status=get('status');
      result.push({
        id:`event-${index}-${dateKey(date)}`,
        date:startOfDay(date),
        time:get('time'),
        title,
        type:parseType(get('type')),
        place:get('place'),
        description:get('description'),
        audience:get('audience'),
        status,
        cancelled:/huy|cancel/.test(normalize(status))
      });
    });
    return result.sort((a,b)=>a.date-b.date||a.time.localeCompare(b.time)||a.title.localeCompare(b.title,'vi'));
  }
  function normalizeRows(json){
    const table=json && json.table;
    if(!table || !Array.isArray(table.rows))throw new Error('Google Sheets chưa trả về bảng dữ liệu hợp lệ.');
    const cols=Array.isArray(table.cols)?table.cols:[];
    const indexes={
      date:getColumnIndex(cols,['Ngày','Ngày diễn ra','Ngày bắt đầu','Date']),
      time:getColumnIndex(cols,['Giờ','Thời gian','Giờ bắt đầu','Time']),
      title:getColumnIndex(cols,['Sự kiện','Tên sự kiện','Tiêu đề','Nội dung','Event']),
      type:getColumnIndex(cols,['Loại','Loại sự kiện','Nhóm','Category']),
      place:getColumnIndex(cols,['Địa điểm','Nơi tổ chức','Phòng','Location']),
      description:getColumnIndex(cols,['Mô tả','Chi tiết','Nội dung chi tiết','Description']),
      audience:getColumnIndex(cols,['Đối tượng','Người tham gia','Phạm vi']),
      status:getColumnIndex(cols,['Trạng thái','Status'])
    };
    if(indexes.date<0 || indexes.title<0){
      throw new Error('Thiếu cột bắt buộc. Bảng tính cần có tối thiểu hai cột “Ngày” và “Sự kiện”.');
    }
    const result=[];
    table.rows.forEach((row,index)=>{
      const cells=row && Array.isArray(row.c)?row.c:[];
      const get=key=>indexes[key]>=0?cellText(cells[indexes[key]]):'';
      const getTime=()=>indexes.time>=0?cellTimeText(cells[indexes.time]):'';
      const rawDate=get('date');
      const date=parseDate(rawDate);
      const title=get('title');
      if(!date || !title)return;
      const type=parseType(get('type'));
      const status=get('status');
      result.push({
        id:`event-${index}-${dateKey(date)}`,
        date:startOfDay(date),
        time:getTime(),
        title,
        type,
        place:get('place'),
        description:get('description'),
        audience:get('audience'),
        status,
        cancelled:/huy|cancel/.test(normalize(status))
      });
    });
    return result.sort((a,b)=>a.date-b.date || a.time.localeCompare(b.time) || a.title.localeCompare(b.title,'vi'));
  }
  function monthRange(date){
    const first=new Date(date.getFullYear(),date.getMonth(),1,12);
    const start=mondayOf(first);
    return Array.from({length:42},(_,i)=>addDays(start,i));
  }
  function weekRange(date){
    const start=mondayOf(date);
    return Array.from({length:7},(_,i)=>addDays(start,i));
  }
  function sameDate(a,b){return dateKey(a)===dateKey(b);}
  function formatDate(date,options={day:'numeric',month:'long',year:'numeric'}){
    return new Intl.DateTimeFormat('vi-VN',options).format(date);
  }
  function formatEventTime(event){
    return event.time || 'Cả ngày';
  }
  function eventMatches(event){
    if(activeFilter!=='all' && event.type!==activeFilter)return false;
    if(!searchText)return true;
    const haystack=normalize([event.title,event.type,event.place,event.description,event.audience].join(' '));
    return haystack.includes(normalize(searchText));
  }
  function eventsOn(date){
    return events.filter(e=>sameDate(e.date,date)&&eventMatches(e));
  }
  function eventsInMonth(date){
    return events.filter(e=>e.date.getFullYear()===date.getFullYear()&&e.date.getMonth()===date.getMonth()&&eventMatches(e));
  }
  function eventsInWeek(date){
    const dates=weekRange(date),start=dateKey(dates[0]),end=dateKey(dates[6]);
    return events.filter(e=>dateKey(e.date)>=start&&dateKey(e.date)<=end&&eventMatches(e));
  }
  function setMessage(html,warning=false){
    const message=$('#calendar-message');
    message.hidden=false;
    message.classList.toggle('is-warning',warning);
    message.innerHTML=html;
    $('#calendar-content').hidden=true;
  }
  function showCalendar(){
    $('#calendar-message').hidden=true;
    $('#calendar-content').hidden=false;
    renderAll();
  }
  function renderStats(){
    const monthEvents=eventsInMonth(activeMonth);
    const upcomingEnd=addDays(today,30);
    const upcoming=events.filter(e=>dateKey(e.date)>=dateKey(today)&&dateKey(e.date)<=dateKey(upcomingEnd));
    const categories=new Set(events.map(e=>e.type));
    $('#stat-month').textContent=monthEvents.length;
    $('#stat-upcoming').textContent=upcoming.length;
    $('#stat-types').textContent=categories.size;
  }
  function renderTitle(){
    const title=$('#period-title');
    if(activeView==='week'){
      const range=weekRange(selectedDate);
      title.textContent=`${formatDate(range[0],{day:'numeric',month:'short'})} – ${formatDate(range[6],{day:'numeric',month:'short',year:'numeric'})}`;
    }else if(activeView==='list'){
      title.textContent=`${monthNames[activeMonth.getMonth()]} ${activeMonth.getFullYear()} · Danh sách`;
    }else{
      title.textContent=`${monthNames[activeMonth.getMonth()]} ${activeMonth.getFullYear()}`;
    }
  }
  function eventDot(event){
    return `<span class="day-event-dot ${typeClass(event.type)}" title="${escapeHtml(event.title)}">${escapeHtml(event.title)}</span>`;
  }
  function renderMonth(){
    const days=monthRange(activeMonth);
    let html='<div class="calendar-weekdays">'+shortWeekdays.map(d=>`<span>${d}</span>`).join('')+'</div><div class="calendar-month-grid">';
    html+=days.map(day=>{
      const dayEvents=eventsOn(day),outside=day.getMonth()!==activeMonth.getMonth();
      const classes=['calendar-day',outside?'is-outside':'',sameDate(day,selectedDate)?'is-selected':'',sameDate(day,today)?'is-today':''].filter(Boolean).join(' ');
      const dots=dayEvents.slice(0,3).map(eventDot).join('');
      const more=dayEvents.length>3?`<span class="day-more">+${dayEvents.length-3} sự kiện</span>`:'';
      return `<button type="button" class="${classes}" data-date="${dateKey(day)}" aria-label="${formatDate(day)} · ${dayEvents.length} sự kiện" aria-pressed="${sameDate(day,selectedDate)}"><span class="day-number">${day.getDate()}</span>${dots}${more}</button>`;
    }).join('');
    html+='</div>';
    $('#calendar-content').innerHTML=html;
  }
  function renderWeek(){
    const days=weekRange(selectedDate);
    let html='<div class="calendar-week-scroll"><div class="calendar-week-grid">';
    html+=days.map((day,index)=>{
      const dayEvents=eventsOn(day);
      const classes=['calendar-week-day',sameDate(day,today)?'is-today':'',sameDate(day,selectedDate)?'is-selected':''].filter(Boolean).join(' ');
      const items=dayEvents.length?dayEvents.map(event=>`<button type="button" class="calendar-week-event ${typeClass(event.type)}" data-date="${dateKey(day)}"><small>${escapeHtml(formatEventTime(event))}</small>${escapeHtml(event.title)}</button>`).join(''):'<div class="calendar-week-empty">—</div>';
      return `<div class="${classes}" data-weekdate="${dateKey(day)}"><div class="calendar-week-day-head"><span>${weekdays[index]}</span><b>${day.getDate()}</b></div><div class="calendar-week-events">${items}</div></div>`;
    }).join('');
    html+='</div></div>';
    $('#calendar-content').innerHTML=html;
  }
  function renderList(){
    const monthEvents=eventsInMonth(activeMonth);
    if(!monthEvents.length){
      $('#calendar-content').innerHTML='<div class="calendar-empty"><strong>Chưa có sự kiện trong tháng này</strong>Thử chuyển sang tháng khác hoặc thay đổi bộ lọc.</div>';
      return;
    }
    let html='<div class="calendar-list">';
    let lastDate='';
    monthEvents.forEach(event=>{
      const key=dateKey(event.date);
      if(key!==lastDate){
        html+=`<div class="calendar-list-date">${escapeHtml(formatDate(event.date,{weekday:'long',day:'numeric',month:'long'}))}</div>`;
        lastDate=key;
      }
      html+=`<button type="button" class="calendar-list-item ${event.cancelled?'calendar-cancelled':''}" data-date="${key}">
        <span class="calendar-list-time">${escapeHtml(formatEventTime(event))}</span>
        <span class="calendar-list-main"><b>${escapeHtml(event.title)}</b><span>${escapeHtml(event.place||event.audience||'')}</span></span>
        <span class="type-pill ${typeClass(event.type)}">${escapeHtml(event.type)}</span>
      </button>`;
    });
    html+='</div>';
    $('#calendar-content').innerHTML=html;
  }
  function renderDetails(){
    $('#selected-date-title').textContent=formatDate(selectedDate,{weekday:'long',day:'numeric',month:'long',year:'numeric'});
    const dayEvents=eventsOn(selectedDate);
    const box=$('#selected-day-events');
    if(!dayEvents.length){
      box.innerHTML='<div class="calendar-empty"><strong>Chưa có sự kiện được ghi nhận</strong>Ngày này hiện chưa có lịch trong hệ thống.</div>';
      return;
    }
    box.innerHTML=dayEvents.map(event=>{
      const meta=[];
      meta.push(`<span>◷ ${escapeHtml(formatEventTime(event))}</span>`);
      if(event.place)meta.push(`<span>⌖ ${escapeHtml(event.place)}</span>`);
      if(event.audience)meta.push(`<span>◎ ${escapeHtml(event.audience)}</span>`);
      if(event.status)meta.push(`<span>• ${escapeHtml(event.status)}</span>`);
      return `<article class="calendar-detail-card ${event.cancelled?'calendar-cancelled':''}">
        <div class="calendar-detail-top"><span class="type-pill ${typeClass(event.type)}">${escapeHtml(event.type)}</span>${event.cancelled?'<span class="type-pill type-other">Đã hủy</span>':''}</div>
        <h3>${escapeHtml(event.title)}</h3>
        <div class="calendar-detail-meta">${meta.join('')}</div>
        ${event.description?`<p>${escapeHtml(event.description)}</p>`:''}
      </article>`;
    }).join('');
  }
  function renderAll(){
    renderTitle();
    renderStats();
    if(activeView==='week')renderWeek();
    else if(activeView==='list')renderList();
    else renderMonth();
    renderDetails();
  }
  function goMonth(delta){
    activeMonth=new Date(activeMonth.getFullYear(),activeMonth.getMonth()+delta,1,12);
    selectedDate=new Date(activeMonth.getFullYear(),activeMonth.getMonth(),Math.min(selectedDate.getDate(),new Date(activeMonth.getFullYear(),activeMonth.getMonth()+1,0).getDate()),12);
    renderAll();
  }
  function changeDate(key){
    selectedDate=fromKey(key);
    activeMonth=new Date(selectedDate.getFullYear(),selectedDate.getMonth(),1,12);
    renderAll();
  }
  function copyTemplate(){
    const sample='Ngày\\tGiờ\\tSự kiện\\tLoại\\tĐịa điểm\\tMô tả\\tĐối tượng\\tTrạng thái';
    const button=$('#copy-calendar-template');
    const done=()=>{button.textContent='Đã sao chép tiêu đề cột';};
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(sample).then(done).catch(()=>fallbackCopy(sample,button));
    }else fallbackCopy(sample,button);
  }
  function fallbackCopy(text,button){
    const area=document.createElement('textarea');area.value=text;area.style.position='fixed';area.style.opacity='0';
    document.body.appendChild(area);area.select();
    try{document.execCommand('copy');button.textContent='Đã sao chép tiêu đề cột';}
    catch(e){button.textContent='Hãy sao chép thủ công trong README';}
    area.remove();
  }
  function loadCalendar(){
    const connector=window.A7;
    if(!connector || typeof connector.loadGViz!=='function'){
      setMessage('<div><strong>Chưa kết nối được Google Sheets</strong><p>Không tìm thấy bộ kết nối dữ liệu chung của website (assets/app.js). Hãy kiểm tra tệp này đã được tải trước calendar.js.</p></div>',true);
      return;
    }
    setMessage('<span class="calendar-spinner" aria-hidden="true"></span> Đang tải dữ liệu từ Google Sheets…');
    try{
      connector.loadGViz(CALENDAR_GID,(json,error)=>{
        if(error || !json || !json.table){
          const detail=error && error.message ? error.message : 'Google Sheets không trả về bảng dữ liệu hợp lệ.';
          setMessage(`<div><strong>Chưa tải được dữ liệu lịch</strong><p>${escapeHtml(detail)}</p><p>Kiểm tra quyền xem của bảng tính và xác nhận tab có GID ${CALENDAR_GID} vẫn tồn tại.</p></div>`,true);
          return;
        }
        try{
          events=normalizeRows(json);
          showCalendar();
          if(!events.length){
            $('#calendar-content').innerHTML='<div class="calendar-empty"><strong>Chưa có sự kiện nào trong bảng tính</strong>Thêm dữ liệu vào tab lịch để nội dung hiển thị tại đây.</div>';
            $('#selected-day-events').innerHTML='<div class="calendar-empty">Chưa có dữ liệu sự kiện.</div>';
          }
        }catch(parseError){
          setMessage(`<div><strong>Đọc được Google Sheets nhưng không nhận diện được dữ liệu</strong><p>${escapeHtml(parseError.message||'Kiểm tra hàng tiêu đề, tối thiểu cần có cột Ngày và Sự kiện.')}</p></div>`,true);
        }
      });
    }catch(error){
      setMessage(`<div><strong>Không thể khởi tạo kết nối Google Sheets</strong><p>${escapeHtml(error.message||'Lỗi không xác định.')}</p></div>`,true);
    }
  }
  function bindEvents(){
    $('#prev-period').addEventListener('click',()=>{
      if(activeView==='week'){selectedDate=addDays(selectedDate,-7);activeMonth=new Date(selectedDate.getFullYear(),selectedDate.getMonth(),1,12);renderAll();}
      else goMonth(-1);
    });
    $('#next-period').addEventListener('click',()=>{
      if(activeView==='week'){selectedDate=addDays(selectedDate,7);activeMonth=new Date(selectedDate.getFullYear(),selectedDate.getMonth(),1,12);renderAll();}
      else goMonth(1);
    });
    $('#go-today').addEventListener('click',()=>{selectedDate=new Date(today);activeMonth=new Date(today.getFullYear(),today.getMonth(),1,12);renderAll();});
    document.querySelectorAll('[data-view]').forEach(button=>button.addEventListener('click',()=>{
      activeView=button.dataset.view;
      document.querySelectorAll('[data-view]').forEach(b=>{const active=b===button;b.classList.toggle('is-active',active);b.setAttribute('aria-pressed',String(active));});
      renderAll();
    }));
    document.querySelectorAll('[data-filter]').forEach(button=>button.addEventListener('click',()=>{
      activeFilter=button.dataset.filter;
      document.querySelectorAll('[data-filter]').forEach(b=>{const active=b===button;b.classList.toggle('is-active',active);b.setAttribute('aria-pressed',String(active));});
      renderAll();
    }));
    $('#event-search').addEventListener('input',event=>{searchText=event.target.value;renderAll();});
    $('#calendar-content').addEventListener('click',event=>{
      const target=event.target.closest('[data-date]');
      if(target)changeDate(target.dataset.date);
      else{
        const day=event.target.closest('[data-weekdate]');
        if(day)changeDate(day.dataset.weekdate);
      }
    });
  }
  bindEvents();
  loadCalendar();
})();