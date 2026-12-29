
(function(){
  const SHEET_ID = '10WZAkfTsUhEsTRADxZ3JX869kLV_Sen45r4BeSrxDZY';
  const TSV_BAOBAI = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQzikJgQA99tZH8THj1ecKZBDbxH4GMM3snKPtovgaGdr_vVNv72F63qPl_epUs0rVSedCqx5elaJvB/pub?gid=1447199433&single=true&output=tsv';
  const TSV_PHONGTRAO = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQzikJgQA99tZH8THj1ecKZBDbxH4GMM3snKPtovgaGdr_vVNv72F63qPl_epUs0rVSedCqx5elaJvB/pub?gid=2104947705&single=true&output=tsv';
  const TSV_NOTIFICATIONS = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQzikJgQA99tZH8THj1ecKZBDbxH4GMM3snKPtovgaGdr_vVNv72F63qPl_epUs0rVSedCqx5elaJvB/pub?gid=278890008&single=true&output=tsv';
  const GIDS = {docs:'782348969', teachers:'590362463', green:'940791294', gallery:'208030591'};
  const $ = (selector, root=document) => root.querySelector(selector);

  function esc(value){
    return String(value == null ? '' : value).replace(/&/g,'&amp;').replace(/</g,'&lt;')
      .replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }
  function parseCell(cell){
    if(!cell || cell.v === null || cell.v === undefined) return '';
    if(cell.f !== undefined && cell.f !== null && String(cell.f).trim()) return String(cell.f).trim();
    const val = String(cell.v).trim();
    if(val.startsWith('Date(')){
      const m=val.match(/\d+/g);
      if(m && m.length>=3) return `${String(+m[2]).padStart(2,'0')}/${String(+m[1]+1).padStart(2,'0')}/${m[0]}`;
    }
    return val;
  }
  function linkify(text){
    const safe=esc(text);
    return safe.replace(/(https?:\/\/[^\s<]+)/g, url=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`);
  }
  function parseTSV(text){
    text=String(text||'').replace(/^\uFEFF/,'');
    const rows=[]; let row=[], cell='', quoted=false;
    for(let i=0;i<text.length;i++){
      const ch=text[i];
      if(ch==='"' && quoted && text[i+1]==='"'){cell+='"';i++;}
      else if(ch==='"') quoted=!quoted;
      else if(ch==='\t'&&!quoted){row.push(cell);cell='';}
      else if((ch==='\n'||ch==='\r')&&!quoted){
        if(ch==='\r'&&text[i+1]==='\n')i++;
        row.push(cell); if(row.some(v=>String(v).trim()))rows.push(row);row=[];cell='';
      } else cell+=ch;
    }
    row.push(cell);if(row.some(v=>String(v).trim()))rows.push(row);
    return rows.map(r=>r.map(v=>String(v??'').trim()));
  }
  async function fetchTSV(url){
    const response=await fetch(url,{cache:'no-store'});
    if(!response.ok)throw new Error(`HTTP ${response.status}`);
    const text=await response.text();
    if(!text.trim()||/<html[\s>]/i.test(text.slice(0,500)))throw new Error('Không nhận được TSV công khai');
    return parseTSV(text);
  }
  function loadGViz(gid, callback){
    const cb='a7Gviz_'+Math.random().toString(36).slice(2);
    const script=document.createElement('script');
    let done=false;
    const timer=setTimeout(()=>finishError(new Error('Google Sheets quá thời gian phản hồi')),18000);
    function cleanup(){clearTimeout(timer);script.remove();try{delete window[cb];}catch(e){window[cb]=undefined;}}
    function finishError(error){if(done)return;done=true;cleanup();callback(null,error);}
    window[cb]=json=>{if(done)return;done=true;cleanup();if(!json||json.status==='error'||!json.table){callback(null,new Error('Google Sheets trả về dữ liệu không hợp lệ'));return;}callback(json,null);};
    script.onerror=()=>finishError(new Error('Không tải được Google Sheets'));
    const gidQuery=gid ? `gid=${encodeURIComponent(gid)}&` : '';
    script.src=`https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?${gidQuery}tqx=responseHandler:${cb}`;
    document.body.appendChild(script);
  }
  function showToast(message){
    let toast=$('#a7-toast');
    if(!toast){toast=document.createElement('div');toast.id='a7-toast';toast.className='toast';document.body.appendChild(toast);}
    toast.textContent=message;toast.classList.add('show');
    clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>toast.classList.remove('show'),3000);
  }

  const FIREBASE_CONFIG = {
    apiKey: "AIzaSyD_bg0nSmeOma70PVZSKlW9OxWDqXuzrA0",
    authDomain: "a7-website-3bd33.firebaseapp.com",
    databaseURL: "https://a7-website-3bd33-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "a7-website-3bd33",
    storageBucket: "a7-website-3bd33.firebasestorage.app",
    messagingSenderId: "1022960527978",
    appId: "1:1022960527978:web:c5f8286381710491053813",
    measurementId: "G-QR9J1DNYV6"
  };

  let firebaseAuth = null;
  let currentAuthUser = null;

  const A7_API_BASE = String(window.A7_API_BASE_URL || window.location.origin).replace(/\/+$/, '');
  window.A7_API_BASE = A7_API_BASE;
  let a7NotificationRef = null;
  let a7NotificationHandler = null;

  async function a7SendActivity(eventName, details = {}, userOverride = null){
    const user = userOverride || currentAuthUser || (firebaseAuth && firebaseAuth.currentUser);
    if(!user || user.isAnonymous) return null;
    const token = await user.getIdToken();
    const response = await fetch(A7_API_BASE + '/api/activity', {
      method:'POST',
      headers:{'Content-Type':'application/json','Authorization':'Bearer ' + token},
      body:JSON.stringify({event:eventName,details})
    });
    if(response.status === 404){
      throw new Error('API 404: hostname hiện tại chưa chạy Node.js Member API. Kiểm tra Render Web Service và api-config.js.');
    }
    const data = await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(data.error || ('API ' + response.status));
    return data;
  }
  window.A7Activity = {log:(eventName, details)=>a7SendActivity(eventName, details)};



  function ensureA7NotificationMenuLink(){
    const nav = $('.nav-inner');
    if(!nav) return null;
    let link = nav.querySelector('.nav-notification-link');
    if(!link){
      link = document.createElement('a');
      link.className = 'nav-link nav-notification-link';
      link.href = 'thongbao.html';
      link.title = 'Trung tâm thông báo';
      link.setAttribute('aria-label','Trung tâm thông báo');
      link.innerHTML = `
        <svg class="nav-bell-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"></path>
        </svg>
        <span>Thông báo</span><b class="nav-bell-badge" id="a7-nav-bell-count" hidden>0</b>`;
      nav.appendChild(link);
    }
    return link;
  }

  function updateA7NotificationCount(count){
    const badge = $('#a7-nav-bell-count');
    const link = $('.nav-notification-link');
    if(!badge || !link) return;
    const value = Number(count || 0);
    badge.textContent = value > 99 ? '99+' : String(value);
    badge.hidden = value < 1;
    link.setAttribute('aria-label', value ? `${value} thông báo chưa đọc` : 'Trung tâm thông báo');
  }

  let a7NotificationRefreshTimer = null;
  let a7NotificationRefreshBusy = false;

  function stopA7NotificationListener(){
    if(a7NotificationRef && a7NotificationHandler){
      a7NotificationRef.off('value', a7NotificationHandler);
    }
    a7NotificationRef = null;
    a7NotificationHandler = null;
    if(a7NotificationRefreshTimer){
      clearInterval(a7NotificationRefreshTimer);
      a7NotificationRefreshTimer = null;
    }
  }

  function normalizeRecipientText(value){
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g,'')
      .replace(/đ/g,'d').replace(/Đ/g,'D')
      .toLowerCase().trim().replace(/\s+/g,' ');
  }

  function a7NotificationRecipientMatches(recipient, user){
    const raw = String(recipient || '').trim();
    if(!raw) return true; // Ô Người nhận để trống = gửi toàn lớp.
    const generalTokens = [
      'tat ca','ca lop','toan lop','12a7','hoc sinh 12a7',
      'tat ca mn deu co the nhan thong bao','mọi người','everyone','all','toàn bộ'
    ];
    const normalized = normalizeRecipientText(raw);
    if(generalTokens.some(token => normalized.includes(normalizeRecipientText(token)))) return true;

    const identity = [
      user && user.uid,
      user && user.email,
      user && user.displayName
    ].filter(Boolean).map(normalizeRecipientText);

    const targets = raw.split(/[,;\n\r]+/).map(normalizeRecipientText).filter(Boolean);
    return targets.some(target => identity.some(value => value === target));
  }

  async function fetchA7NotificationRows(){
    let tsvError = null;
    try{
      const rows = await fetchTSV(TSV_NOTIFICATIONS);
      if(rows && rows.length > 1) return rows;
      tsvError = new Error('TSV không có dòng thông báo.');
    }catch(error){ tsvError = error; }

    try{
      return await new Promise((resolve,reject)=>{
        loadGViz('278890008',(json,error)=>{
          if(error){ reject(error); return; }
          try{
            const table = json && json.table;
            if(!table){ reject(new Error('Google Sheets không trả về bảng dữ liệu.')); return; }
            const cols = Array.isArray(table.cols) ? table.cols : [];
            const headers = cols.map(col=>String((col && (col.label || col.id)) || ''));
            const width = Math.max(4,headers.length);
            const rows = [headers];
            (table.rows || []).forEach(record=>{
              const cells = Array.isArray(record && record.c) ? record.c : [];
              rows.push(Array.from({length:width},(_,i)=>parseCell(cells[i] || {})));
            });
            if(rows.length <= 1){ reject(new Error('Tab thông báo chưa có dòng dữ liệu.')); return; }
            resolve(rows);
          }catch(parseError){ reject(parseError); }
        });
      });
    }catch(gvizError){
      throw new Error('Không đọc được Google Sheets. TSV: '+(tsvError && tsvError.message || 'không rõ lỗi')+'; GViz: '+(gvizError && gvizError.message || 'không rõ lỗi'));
    }
  }

  async function getA7SheetNotifications(user){
    const rows = await fetchA7NotificationRows();
    if(!rows.length) return [];
    const first = rows[0].map(normalizeRecipientText);
    const hasHeader = first.some(v =>
      ['so thu tu','stt','nguoi gui','nguoi nhan','noi dung'].includes(v)
    );
    const dataRows = hasHeader ? rows.slice(1) : rows;

    const items = dataRows.map((row, index) => {
      const serial = String(row[0] || '').trim();
      const sender = String(row[1] || '').trim();
      const recipient = String(row[2] || '').trim();
      const content = String(row[3] || '').trim();
      if(!serial && !sender && !recipient && !content) return null;
      if(!a7NotificationRecipientMatches(recipient, user)) return null;

      const stableId = (serial || String(index + 1))
        .replace(/[.#$[\]/]/g,'_')
        .replace(/\s+/g,'_');
      return {
        id:'sheet_' + stableId,
        serial:serial || String(index + 1),
        sender:sender || 'Ban quản trị 12A7',
        recipient:recipient || 'Toàn lớp 12A7',
        content
      };
    }).filter(Boolean);
    if(items.every(item=>/^\d+$/.test(item.serial))){
      items.sort((a,b)=>Number(b.serial)-Number(a.serial));
    }else{
      items.reverse();
    }
    return items;
  }

  async function refreshA7NotificationCount(user, stateSnapshot){
    if(a7NotificationRefreshBusy || !user || user.isAnonymous) return;
    a7NotificationRefreshBusy = true;
    try{
      const items = await getA7SheetNotifications(user);
      let unread = 0;
      for(const item of items){
        const read = stateSnapshot && stateSnapshot.child(item.id).child('readAt').exists();
        if(!read) unread++;
      }
      updateA7NotificationCount(unread);
    }catch(error){
      console.warn('Không đọc được Google Sheets thông báo:', error);
      updateA7NotificationCount(0);
    }finally{
      a7NotificationRefreshBusy = false;
    }
  }

  function attachA7NotificationListener(user){
    stopA7NotificationListener();
    updateA7NotificationCount(0);
    if(!user || user.isAnonymous || !window.firebase || !firebase.database) return;
    try{
      a7NotificationRef = firebase.database().ref('notifications/' + user.uid);
      a7NotificationHandler = snapshot => refreshA7NotificationCount(user, snapshot);
      a7NotificationRef.on('value', a7NotificationHandler, error => {
        console.warn('Không đọc được trạng thái đã đọc thông báo:', error);
      });

      // Sheet is the content source, so refresh unread count periodically and when the tab is revisited.
      a7NotificationRefreshTimer = setInterval(async()=>{
        if(document.visibilityState === 'visible' && a7NotificationRef){
          const snapshot = await a7NotificationRef.once('value');
          await refreshA7NotificationCount(user, snapshot);
        }
      }, 90000);

      document.addEventListener('visibilitychange', async()=>{
        if(document.visibilityState === 'visible' && a7NotificationRef){
          const snapshot = await a7NotificationRef.once('value');
          await refreshA7NotificationCount(user, snapshot);
        }
      }, {once:false});
    }catch(error){
      console.warn('Không thể bật chuông thông báo:', error);
    }
  }

  function firebaseErrorMessage(error){
    const code = error && error.code ? error.code : '';
    const messages = {
      'auth/email-already-in-use':'Email này đã được đăng ký. Hãy đăng nhập thay vì tạo tài khoản mới.',
      'auth/invalid-email':'Địa chỉ email không hợp lệ.',
      'auth/weak-password':'Mật khẩu quá yếu. Hãy sử dụng ít nhất 6 ký tự.',
      'auth/user-not-found':'Không tìm thấy tài khoản với email này.',
      'auth/wrong-password':'Mật khẩu không chính xác.',
      'auth/invalid-credential':'Email hoặc mật khẩu không chính xác.',
      'auth/too-many-requests':'Bạn đã thử quá nhiều lần. Vui lòng chờ một lúc rồi thử lại.',
      'auth/network-request-failed':'Không thể kết nối Firebase. Hãy kiểm tra mạng Internet.',
      'auth/operation-not-allowed':'Phương thức Email/Password chưa được bật trong Firebase Authentication.',
      'auth/unauthorized-domain':'Tên miền website chưa được thêm vào Authorized domains trong Firebase.'
    };
    return messages[code] || (error && error.message) || 'Có lỗi xảy ra. Vui lòng thử lại.';
  }

  function showAuthStatus(message, kind){
    const status = $('#a7-auth-status');
    if(!status) return;
    status.textContent = message;
    status.className = 'auth-status show' + (kind === 'success' ? ' auth-success' : '');
  }

  function renderAccountHeader(user){
    const actions = $('.header-actions');
    if(!actions) return;

    if(user && !user.isAnonymous){
      const display = user.displayName || user.email || 'Thành viên 12A7';
      const shortDisplay = display.length > 23 ? display.slice(0,20) + '…' : display;
      actions.innerHTML = `
        <span class="account-chip" title="${esc(display)}">
          <span class="account-avatar">${esc((display.trim()[0] || 'A').toUpperCase())}</span>
          <span class="account-label">${esc(shortDisplay)}</span>
        </span>
        <button class="auth-btn" type="button" data-auth-logout>Đăng xuất</button>`;
    }else{
      actions.innerHTML = `
        <button class="auth-btn" type="button" data-auth-open="login">Đăng nhập</button>
        <button class="auth-btn primary" type="button" data-auth-open="register">Đăng ký <span aria-hidden="true">↗</span></button>`;
    }
  }

  function initializeFirebaseAuth(){
    if(!window.firebase || !firebase.auth){
      console.error('Firebase Auth SDK chưa được tải.');
      return;
    }
    try{
      if(!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
      firebaseAuth = firebase.auth();
      firebaseAuth.setPersistence(firebase.auth.Auth.Persistence.LOCAL)
        .catch(error => console.error('Không thiết lập được lưu phiên đăng nhập:', error));
      firebaseAuth.onAuthStateChanged(user => {
        currentAuthUser = user || null;
        ensureA7NotificationMenuLink();
        renderAccountHeader(currentAuthUser);
        attachA7NotificationListener(currentAuthUser);
        window.A7Auth = {
          auth: firebaseAuth,
          get currentUser(){ return currentAuthUser; },
          signOut: () => firebaseAuth.signOut()
        };
        window.dispatchEvent(new CustomEvent('a7-auth-state-changed', {detail:{user:currentAuthUser}}));
      });
    }catch(error){
      console.error('Không thể khởi tạo Firebase Authentication:', error);
    }
  }

  function injectAuth(){
    if($('#a7-auth-modal')) return;
    const markup = `
      <div class="modal-backdrop" id="a7-auth-modal" aria-hidden="true">
        <section class="auth-dialog" role="dialog" aria-modal="true" aria-labelledby="a7-auth-title">
          <div class="auth-dialog-head">
            <button class="auth-close" type="button" aria-label="Đóng" data-auth-close>×</button>
            <div class="eyebrow">12A7 MEMBER AREA</div>
            <h2 id="a7-auth-title">Chào mừng trở lại</h2>
            <p>Đăng nhập để đồng hành cùng cộng đồng 12A7.</p>
          </div>
          <div class="auth-dialog-body">
            <div class="auth-switch">
              <button type="button" class="active" data-auth-tab="login">Đăng nhập</button>
              <button type="button" data-auth-tab="register">Đăng ký</button>
            </div>
            <form class="auth-form" id="a7-auth-form">
              <div id="a7-name-field" hidden>
                <label for="a7-auth-name">Họ và tên</label>
                <input id="a7-auth-name" name="name" autocomplete="name" maxlength="60" placeholder="Nhập họ và tên">
              </div>
              <div>
                <label for="a7-auth-email">Email</label>
                <input id="a7-auth-email" name="email" type="email" autocomplete="email" required placeholder="example@gmail.com">
              </div>
              <div>
                <label for="a7-auth-password">Mật khẩu</label>
                <input id="a7-auth-password" name="password" type="password" minlength="6" autocomplete="current-password" required placeholder="Tối thiểu 6 ký tự">
              </div>
              <div id="a7-confirm-field" hidden>
                <label for="a7-auth-confirm">Xác nhận mật khẩu</label>
                <input id="a7-auth-confirm" name="confirm" type="password" minlength="6" autocomplete="new-password" placeholder="Nhập lại mật khẩu">
              </div>
              <button class="auth-submit" id="a7-auth-submit" type="submit">Đăng nhập</button>
            </form>
            <div class="auth-status" id="a7-auth-status" role="status" aria-live="polite"></div>
            <p class="auth-note">Tài khoản được quản lý bởi Firebase Authentication. Không chia sẻ mật khẩu với người khác.</p>
          </div>
        </section>
      </div>`;
    document.body.insertAdjacentHTML('beforeend', markup);

    let mode = 'login';
    const modal = $('#a7-auth-modal');

    function setMode(next){
      mode = next;
      $('#a7-auth-title').textContent = mode === 'login' ? 'Chào mừng trở lại' : 'Tạo tài khoản 12A7';
      $('#a7-auth-submit').textContent = mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản';
      $('#a7-name-field').hidden = mode !== 'register';
      $('#a7-confirm-field').hidden = mode !== 'register';
      $('#a7-auth-name').required = mode === 'register';
      $('#a7-auth-confirm').required = mode === 'register';
      $('#a7-auth-password').autocomplete = mode === 'login' ? 'current-password' : 'new-password';
      modal.querySelectorAll('[data-auth-tab]').forEach(button => button.classList.toggle('active', button.dataset.authTab === mode));
      $('#a7-auth-status').className = 'auth-status';
      $('#a7-auth-status').textContent = '';
    }

    function open(modeWanted){
      modal.classList.add('open');
      modal.setAttribute('aria-hidden','false');
      setMode(modeWanted || 'login');
      setTimeout(() => $('#a7-auth-email').focus(), 80);
    }

    function close(){
      modal.classList.remove('open');
      modal.setAttribute('aria-hidden','true');
      $('#a7-auth-form').reset();
      $('#a7-auth-status').className = 'auth-status';
      $('#a7-auth-status').textContent = '';
    }

    document.addEventListener('click', async event => {
      const openButton = event.target.closest('[data-auth-open]');
      if(openButton){ open(openButton.dataset.authOpen); return; }

      if(event.target.closest('[data-auth-close]') || event.target === modal){ close(); return; }

      const tab = event.target.closest('[data-auth-tab]');
      if(tab){ setMode(tab.dataset.authTab); return; }

      const logoutButton = event.target.closest('[data-auth-logout]');
      if(logoutButton){
        logoutButton.disabled = true;
        try{
          if(!firebaseAuth) throw new Error('Firebase Authentication chưa sẵn sàng.');
          try{ await a7SendActivity('logout', {}); }catch(logError){ console.warn('Không ghi được nhật ký đăng xuất:', logError); }
          await firebaseAuth.signOut();
          showToast('Bạn đã đăng xuất.');
        }catch(error){
          showToast(firebaseErrorMessage(error));
        }finally{
          logoutButton.disabled = false;
        }
      }
    });

    document.addEventListener('keydown', event => { if(event.key === 'Escape') close(); });

    $('#a7-auth-form').addEventListener('submit', async event => {
      event.preventDefault();
      const form = event.currentTarget;
      if(!form.reportValidity()) return;

      if(!firebaseAuth){
        showAuthStatus('Firebase Authentication chưa khởi tạo. Hãy kiểm tra SDK và cấu hình Firebase.', 'error');
        return;
      }

      const email = form.elements.email.value.trim();
      const password = form.elements.password.value;
      const name = (form.elements.name.value || '').trim();
      const confirm = form.elements.confirm.value;

      if(mode === 'register' && password !== confirm){
        showAuthStatus('Mật khẩu xác nhận chưa khớp.', 'error');
        return;
      }
      if(mode === 'register' && !name){
        showAuthStatus('Vui lòng nhập họ và tên.', 'error');
        return;
      }

      const submit = $('#a7-auth-submit');
      submit.disabled = true;
      submit.textContent = mode === 'login' ? 'Đang đăng nhập…' : 'Đang tạo tài khoản…';

      try{
        await firebaseAuth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
        if(mode === 'register'){
          const credential = await firebaseAuth.createUserWithEmailAndPassword(email, password);
          if(name) await credential.user.updateProfile({displayName:name});
          currentAuthUser = credential.user;
          try{ await a7SendActivity('register', {}, credential.user); }catch(logError){ console.warn('Không ghi được nhật ký đăng ký:', logError); }
          showAuthStatus('Tạo tài khoản thành công. Bạn đã đăng nhập vào Cổng thông tin 12A7.', 'success');
          showToast('Chào mừng bạn đến với 12A7!');
        }else{
          const credential = await firebaseAuth.signInWithEmailAndPassword(email, password);
          currentAuthUser = credential.user;
          try{ await a7SendActivity('login', {}, credential.user); }catch(logError){ console.warn('Không ghi được nhật ký đăng nhập:', logError); }
          showAuthStatus('Đăng nhập thành công.', 'success');
          showToast('Đăng nhập thành công!');
        }
        setTimeout(close, 650);
      }catch(error){
        console.error('Firebase Authentication error:', error);
        showAuthStatus(firebaseErrorMessage(error), 'error');
      }finally{
        submit.disabled = false;
        submit.textContent = mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản';
      }
    });
  }

  function setActiveNav(){
    const path=location.pathname.split('/').pop()||'index.html';
    const hash=location.hash||'';
    document.querySelectorAll('.nav-link').forEach(link=>{
      const raw=(link.getAttribute('href')||'').trim();
      const [href,linkHash]=raw.split('#');
      const samePage=(href||'index.html')===path;
      const active=samePage && (linkHash ? hash==='#'+linkHash : !hash);
      link.classList.toggle('active',active);
    });
  }
  function initUniversalStickyNav(){
    const nav=document.querySelector('.main-nav');
    if(!nav || nav.dataset.a7FixedReady==='1') return;
    nav.dataset.a7FixedReady='1';
    const spacer=document.createElement('div');
    spacer.className='a7-nav-spacer';
    nav.parentNode.insertBefore(spacer,nav);
    let threshold=0, ticking=false;
    const measure=()=>{ if(!nav.classList.contains('a7-nav-fixed')) threshold=spacer.getBoundingClientRect().top+window.scrollY; };
    const update=()=>{
      const shouldFix=window.scrollY>=threshold;
      nav.classList.toggle('a7-nav-fixed',shouldFix);
      spacer.style.height=shouldFix ? nav.offsetHeight+'px' : '0px';
      ticking=false;
    };
    measure(); update();
    window.addEventListener('scroll',()=>{ if(!ticking){ticking=true;window.requestAnimationFrame(update);} },{passive:true});
    window.addEventListener('resize',()=>{measure();update();},{passive:true});
    window.addEventListener('load',()=>{measure();update();},{once:true});
  }
  function mount(){
    initUniversalStickyNav();
    injectAuth();
    ensureA7NotificationMenuLink();
    setActiveNav();
    initializeFirebaseAuth();
    window.A7={SHEET_ID,TSV_BAOBAI,TSV_PHONGTRAO,TSV_NOTIFICATIONS,GIDS,$,esc,parseCell,linkify,parseTSV,fetchTSV,loadGViz,showToast,FIREBASE_CONFIG};
    window.A7_API_BASE = A7_API_BASE;
  }
  // app.js được nạp ở cuối body, nên DOM của trang đã sẵn sàng cho các script trang chạy tiếp theo.
  mount();
})();
