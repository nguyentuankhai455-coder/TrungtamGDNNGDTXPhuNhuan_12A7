/* 12A7 · Giai đoạn 02.02 — Homework Center
 * Keeps the established Google Sheets GViz source and legacy row IDs intact.
 */
(function () {
  'use strict';

  const A7 = window.A7;
  const GID_BAOBAI = '1447199433';
  const root = document.getElementById('homework-list');
  if (!root) return;

  const els = {
    search: document.getElementById('hw-search'),
    subject: document.getElementById('hw-subject'),
    sort: document.getElementById('hw-sort'),
    from: document.getElementById('hw-from'),
    to: document.getElementById('hw-to'),
    reset: document.getElementById('hw-reset'),
    count: document.getElementById('hw-result-count'),
    total: document.getElementById('hw-stat-total'),
    subjects: document.getElementById('hw-stat-subjects'),
    latest: document.getElementById('hw-stat-latest')
  };

  const state = { records: [], range: 'all', view: 'cards', loaded: false };
  const normalize = value => String(value == null ? '' : value).toLocaleLowerCase('vi-VN').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').trim();
  const escapeHTML = value => A7 && typeof A7.esc === 'function'
    ? A7.esc(value)
    : String(value == null ? '' : value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const parseCell = cell => A7 && typeof A7.parseCell === 'function' ? A7.parseCell(cell) : (cell && cell.v != null ? String(cell.v) : '');

  function parseDate(value) {
    const raw = String(value || '').trim();
    if (!raw) return null;
    let match = raw.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})/);
    if (match) {
      const date = new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
      return date.getFullYear() === Number(match[3]) && date.getMonth() === Number(match[2]) - 1 && date.getDate() === Number(match[1]) ? date : null;
    }
    match = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (match) {
      const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
      return date.getFullYear() === Number(match[1]) && date.getMonth() === Number(match[2]) - 1 && date.getDate() === Number(match[3]) ? date : null;
    }
    const fallback = new Date(raw);
    return Number.isNaN(fallback.getTime()) ? null : new Date(fallback.getFullYear(), fallback.getMonth(), fallback.getDate());
  }

  function dateKey(date) {
    if (!date) return 'unknown';
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  }

  function dateFromISO(value) {
    if (!value) return null;
    const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : null;
  }

  function formatDate(value, longForm) {
    const date = parseDate(value);
    if (!date) return String(value || 'Chưa cập nhật');
    const options = longForm
      ? { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }
      : { day: '2-digit', month: '2-digit', year: 'numeric' };
    const formatted = new Intl.DateTimeFormat('vi-VN', options).format(date);
    return longForm ? formatted.charAt(0).toLocaleUpperCase('vi-VN') + formatted.slice(1) : formatted;
  }

  function dateToISO(date) {
    return date ? dateKey(date) : '';
  }

  function extractUrls(text) {
    const found = [];
    const re = /https?:\/\/[^\s<>"']+/gi;
    let match;
    while ((match = re.exec(String(text || ''))) !== null) {
      let url = match[0].replace(/[),.;!?\]}]+$/g, '');
      try {
        const parsed = new URL(url);
        if ((parsed.protocol === 'http:' || parsed.protocol === 'https:') && !found.includes(parsed.href)) found.push(parsed.href);
      } catch (_) { /* Ignore malformed URLs from the source cell. */ }
    }
    return found;
  }

  function linkify(text) {
    const raw = String(text || '');
    const urlRe = /(https?:\/\/[^\s<>"']+)/gi;
    let result = '';
    let last = 0;
    let match;
    while ((match = urlRe.exec(raw)) !== null) {
      const whole = match[0];
      const clean = whole.replace(/[),.;!?\]}]+$/g, '');
      const trailing = whole.slice(clean.length);
      result += escapeHTML(raw.slice(last, match.index));
      let safeUrl = '';
      try {
        const parsed = new URL(clean);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') safeUrl = parsed.href;
      } catch (_) { /* Keep the raw text escaped when it is not a valid URL. */ }
      result += safeUrl
        ? `<a href="${escapeHTML(safeUrl)}" target="_blank" rel="noopener noreferrer">${escapeHTML(clean)}</a>${escapeHTML(trailing)}`
        : escapeHTML(whole);
      last = match.index + whole.length;
    }
    result += escapeHTML(raw.slice(last));
    return result.replace(/\r\n|\r|\n/g, '<br>');
  }

  function attachmentLabel(url, index) {
    let host = '';
    try { host = new URL(url).hostname.toLowerCase(); } catch (_) {}
    if (host.includes('drive.google.com') || host.includes('docs.google.com')) return 'Tài liệu Google · ' + (index + 1);
    if (/\.pdf(?:$|\?)/i.test(url)) return 'Tệp PDF · ' + (index + 1);
    return 'Tài liệu đính kèm · ' + (index + 1);
  }

  function attachmentHTML(urls) {
    if (!urls.length) return '';
    return `<div class="hw-card-attachments">${urls.map((url, index) => `<a class="hw-attachment" href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">↗ ${escapeHTML(attachmentLabel(url, index))}</a>`).join('')}</div>`;
  }

  function buildRecords(json) {
    return (json.table.rows || []).map((row, index) => {
      const cells = row && Array.isArray(row.c) ? row.c : [];
      const date = parseCell(cells[0]);
      const subject = parseCell(cells[1]);
      const content = parseCell(cells[2]);
      return {
        date: String(date || '').trim(),
        subject: String(subject || 'Chung').trim() || 'Chung',
        content: String(content || '').trim(),
        legacyRow: index + 1,
        sourceIndex: index,
        parsedDate: parseDate(date)
      };
    }).filter(item => item.date || item.subject !== 'Chung' || item.content);
  }

  function updateSummary() {
    const subjects = new Set(state.records.map(item => item.subject).filter(Boolean));
    const dated = state.records.filter(item => item.parsedDate).sort((a, b) => b.parsedDate - a.parsedDate);
    els.total.textContent = state.records.length.toLocaleString('vi-VN');
    els.subjects.textContent = subjects.size.toLocaleString('vi-VN');
    els.latest.textContent = dated.length ? formatDate(dated[0].date, false) : '—';

    const selected = els.subject.value;
    const names = [...subjects].sort((a, b) => a.localeCompare(b, 'vi'));
    els.subject.innerHTML = '<option value="">Tất cả môn học</option>' + names.map(name => `<option value="${escapeHTML(name)}">${escapeHTML(name)}</option>`).join('');
    els.subject.value = selected && subjects.has(selected) ? selected : '';
  }

  function getFilteredRecords() {
    const query = normalize(els.search.value);
    const subject = els.subject.value;
    const from = dateFromISO(els.from.value);
    const to = dateFromISO(els.to.value);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const rangeStart = new Date(today);
    rangeStart.setDate(rangeStart.getDate() - (state.range === '7' ? 6 : 29));
    const archiveEnd = new Date(today);
    archiveEnd.setDate(archiveEnd.getDate() - 30);

    const filtered = state.records.filter(item => {
      if (subject && item.subject !== subject) return false;
      if (query && !normalize([item.date, item.subject, item.content].join(' ')).includes(query)) return false;
      if (from && (!item.parsedDate || item.parsedDate < from)) return false;
      if (to && (!item.parsedDate || item.parsedDate > to)) return false;
      if (state.range === '7' && (!item.parsedDate || item.parsedDate < rangeStart || item.parsedDate > today)) return false;
      if (state.range === '30' && (!item.parsedDate || item.parsedDate < rangeStart || item.parsedDate > today)) return false;
      if (state.range === 'older' && (!item.parsedDate || item.parsedDate > archiveEnd)) return false;
      return true;
    });

    const direction = els.sort.value === 'oldest' ? 1 : -1;
    filtered.sort((a, b) => {
      if (a.parsedDate && b.parsedDate) return (a.parsedDate - b.parsedDate) * direction || (a.sourceIndex - b.sourceIndex) * direction;
      if (a.parsedDate) return -1;
      if (b.parsedDate) return 1;
      return (a.sourceIndex - b.sourceIndex) * direction;
    });
    return filtered;
  }

  function detailLink(item) {
    return `baiviet.html?type=baobai&row=${encodeURIComponent(item.legacyRow)}`;
  }

  function renderCard(item) {
    const urls = extractUrls(item.content);
    return `<article class="hw-card">
      <div class="hw-card-top"><span class="hw-subject">${escapeHTML(item.subject)}</span><time class="hw-card-date">${escapeHTML(formatDate(item.date, false))}</time></div>
      <div class="hw-card-content">${item.content ? linkify(item.content) : '<em>Chưa có mô tả chi tiết.</em>'}</div>
      ${attachmentHTML(urls)}
      <div class="hw-card-footer"><a class="hw-detail-link" href="${detailLink(item)}">Xem chi tiết báo bài <span aria-hidden="true">↗</span></a></div>
    </article>`;
  }

  function renderCards(records) {
    const groups = new Map();
    records.forEach(item => {
      const key = item.parsedDate ? dateKey(item.parsedDate) : 'unknown';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(item);
    });
    if (!groups.size) return emptyHTML();
    return [...groups.entries()].map(([key, items]) => {
      const label = key === 'unknown' ? 'Ngày giao chưa xác định' : formatDate(items[0].date, true);
      return `<section class="hw-day-group"><div class="hw-day-heading"><span class="hw-day-marker" aria-hidden="true"></span><h3>${escapeHTML(label)}</h3><span>${items.length} nhiệm vụ</span></div><div class="hw-day-cards">${items.map(renderCard).join('')}</div></section>`;
    }).join('');
  }

  function renderTable(records) {
    if (!records.length) return emptyHTML();
    const rows = records.map(item => {
      const urls = extractUrls(item.content);
      return `<tr>
        <td><b>${escapeHTML(formatDate(item.date, false))}</b></td>
        <td><span class="hw-subject">${escapeHTML(item.subject)}</span></td>
        <td><div class="hw-table-content">${linkify(item.content || 'Chưa có mô tả chi tiết.')}</div>${urls.length ? `<div class="hw-table-links">${urls.map((url, index) => `<a class="hw-attachment" href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">↗ ${escapeHTML(attachmentLabel(url, index))}</a>`).join('')}</div>` : ''}</td>
        <td><a href="${detailLink(item)}">Chi tiết ↗</a></td>
      </tr>`;
    }).join('');
    return `<div class="hw-table-wrap"><table class="hw-table"><thead><tr><th>NGÀY GIAO</th><th>MÔN HỌC</th><th>NỘI DUNG</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  function emptyHTML() {
    return `<div class="hw-empty"><div class="hw-empty-icon" aria-hidden="true">⌕</div><strong>Không tìm thấy báo bài phù hợp</strong><span>Thử đổi môn học, khoảng ngày hoặc từ khóa tìm kiếm.</span></div>`;
  }

  function render() {
    const records = getFilteredRecords();
    root.innerHTML = state.view === 'table' ? renderTable(records) : renderCards(records);
    root.setAttribute('aria-busy', 'false');
    els.count.textContent = `Đang hiển thị ${records.length.toLocaleString('vi-VN')} / ${state.records.length.toLocaleString('vi-VN')} nhiệm vụ`;
  }

  function showError(error) {
    console.error('Homework Center — không tải được Google Sheets:', error);
    root.setAttribute('aria-busy', 'false');
    root.innerHTML = `<div class="hw-error"><strong>Chưa thể tải dữ liệu báo bài</strong><span>${escapeHTML(error && error.message ? error.message : 'Google Sheets chưa phản hồi. Kiểm tra kết nối rồi thử lại.')}</span><button class="hw-retry" type="button" id="hw-retry">Thử tải lại</button></div>`;
    els.count.textContent = 'Chưa đồng bộ được dữ liệu';
    const retry = document.getElementById('hw-retry');
    if (retry) retry.addEventListener('click', loadData);
  }

  function loadData() {
    if (!A7 || typeof A7.loadGViz !== 'function') {
      showError(new Error('Không tìm thấy bộ đọc Google Sheets trong assets/app.js.'));
      return;
    }
    root.setAttribute('aria-busy', 'true');
    root.innerHTML = '<div class="hw-loading"><span class="hw-spinner" aria-hidden="true"></span><strong>Đang đồng bộ báo bài…</strong><span>Đang kết nối Google Sheets của lớp 12A7.</span></div>';
    els.count.textContent = 'Đang tải dữ liệu…';
    A7.loadGViz(GID_BAOBAI, (json, error) => {
      if (error || !json || !json.table || !Array.isArray(json.table.rows)) {
        showError(error || new Error('Google Sheets trả về dữ liệu không hợp lệ.'));
        return;
      }
      state.records = buildRecords(json);
      state.loaded = true;
      updateSummary();
      render();
    });
  }

  document.querySelectorAll('[data-range]').forEach(button => {
    button.addEventListener('click', () => {
      state.range = button.dataset.range || 'all';
      document.querySelectorAll('[data-range]').forEach(item => {
        const active = item === button;
        item.classList.toggle('active', active);
        item.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      render();
    });
  });

  document.querySelectorAll('[data-view]').forEach(button => {
    button.addEventListener('click', () => {
      state.view = button.dataset.view || 'cards';
      document.querySelectorAll('[data-view]').forEach(item => {
        const active = item === button;
        item.classList.toggle('active', active);
        item.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      render();
    });
  });

  [els.search, els.subject, els.sort, els.from, els.to].forEach(element => {
    if (!element) return;
    element.addEventListener(element === els.search ? 'input' : 'change', render);
  });

  els.reset.addEventListener('click', () => {
    els.search.value = '';
    els.subject.value = '';
    els.sort.value = 'newest';
    els.from.value = '';
    els.to.value = '';
    state.range = 'all';
    document.querySelectorAll('[data-range]').forEach(button => {
      const active = button.dataset.range === 'all';
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    render();
  });

  loadData();
})();
