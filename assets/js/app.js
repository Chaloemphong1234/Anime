(() => {
  const DATA_XLSX = 'assets/data/anime.xlsx';
  const DATA_URL = 'assets/data/anime.json'; // fallback (optional)

  function fmtInt(n){
    const x = Number.isFinite(n) ? n : 0;
    return x.toLocaleString('th-TH');
  }

  function fmtNum(n, digits=2){
    const x = Number.isFinite(n) ? n : 0;
    return x.toLocaleString('th-TH', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  }

  function getChartTheme(){
    const cs = getComputedStyle(document.documentElement);
    const text = (cs.getPropertyValue('--text') || '').trim() || '#0f172a';
    const grid = 'rgba(15,23,42,.14)';
    return { text, grid };
  }

  async function loadData(){
    // โหลดจากไฟล์ Excel ในโปรเจกต์ (ไม่ต้องอัปโหลด)
    if(typeof XLSX === 'undefined'){
      throw new Error('ไม่พบไลบรารี XLSX (SheetJS) กรุณาเช็คว่าใส่ <script src="...xlsx.full.min.js"></script> แล้ว');
    }
    try{
      const res = await fetch(DATA_XLSX, { cache: 'no-store' });
      if(res.ok){
        const buf = await res.arrayBuffer();
        const wb = XLSX.read(buf, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(ws, { defval: null });
        return Array.isArray(rows) ? rows : [];
      }
    }catch(err){
      console.warn('โหลด Excel ไม่สำเร็จ จะลองโหลด JSON แทน', err);
    }

    // fallback: JSON (เผื่อใช้ตอนทดสอบ)
    const res2 = await fetch(DATA_URL, { cache: 'no-store' });
    if(!res2.ok) throw new Error('โหลดข้อมูลไม่สำเร็จ');
    const data = await res2.json();
    return Array.isArray(data) ? data : [];
  }

  function getRequiredCompleteness(row){
    const required = ['name','genre','type','rating','episodes','members'];
    for(const k of required){
      const v = row?.[k];
      if(v === null || v === undefined) return false;
      if(typeof v === 'string' && v.trim() === '') return false;
      if((k === 'rating' || k === 'episodes' || k === 'members') && !Number.isFinite(Number(v))) return false;
    }
    return true;
  }

  function pickTop5ByRating(rows){
    return [...rows]
      .filter(r => Number.isFinite(Number(r.rating)))
      .sort((a,b) => Number(b.rating) - Number(a.rating))
      .slice(0,5);
  }

  function groupBy(rows, key){
    const m = new Map();
    for(const r of rows){
      const k = (r?.[key] ?? 'ไม่ระบุ').toString().trim() || 'ไม่ระบุ';
      if(!m.has(k)) m.set(k, []);
      m.get(k).push(r);
    }
    return m;
  }

  function setActiveNav(){
    const page = document.body.getAttribute('data-page');
    document.querySelectorAll('.nav a').forEach(a => {
      if(a.getAttribute('data-nav') === page) a.classList.add('active');
    });
  }

  function setUserBox(){
    const s = window.AnimeAuth?.getSession?.();
    const elName = document.querySelector('[data-user-name]');
    const elUser = document.querySelector('[data-user-username]');
    if(s && elName) elName.textContent = s.name || 'ผู้ใช้งาน';
    if(s && elUser) elUser.textContent = '@' + (s.username || 'user');
  }

  async function renderOverview(){
    const data = await loadData();
    const total = data.length;
    const ready = data.filter(getRequiredCompleteness).length;
    const unknown = Math.max(0, total - ready);

    // KPIs
    const kTotal = document.querySelector('#kpiTotal');
    const kReady = document.querySelector('#kpiReady');
    const kUnknown = document.querySelector('#kpiUnknown');
    if(kTotal) kTotal.textContent = fmtInt(total);
    if(kReady) kReady.textContent = fmtInt(ready);
    if(kUnknown) kUnknown.textContent = fmtInt(unknown);

    const pct = total ? (ready/total)*100 : 0;
    const badge = document.querySelector('#kpiPct');
    if(badge) badge.textContent = fmtNum(pct,1) + '%';

    // Type distribution
    const byType = groupBy(data, 'type');
    const typeLabels = [...byType.keys()].sort((a,b) => byType.get(b).length - byType.get(a).length).slice(0,8);
    const typeCounts = typeLabels.map(l => byType.get(l).length);

    // Top 5 by members (popular)
    const topMembers = [...data]
      .filter(r => Number.isFinite(Number(r.members)))
      .sort((a,b) => Number(b.members) - Number(a.members))
      .slice(0,5);

    const tbody = document.querySelector('#topMembersBody');
    if(tbody){
      tbody.innerHTML = topMembers.map((r, i) => `
        <tr>
          <td><span class="rank">${i+1}</span></td>
          <td><b>${escapeHtml(r.name || '-') }</b><div class="pill" style="margin-top:6px">${escapeHtml(r.type || 'ไม่ระบุ')} • ${escapeHtml(mainGenre(r.genre))}</div></td>
          <td>${fmtNum(Number(r.rating)||0,2)}</td>
          <td>${fmtInt(Number(r.members)||0)}</td>
        </tr>
      `).join('');
    }

    // Charts
    const ctxDoughnut = document.getElementById('chartCompleteness');
    if(ctxDoughnut && window.Chart){
      const ct = getChartTheme();
      new Chart(ctxDoughnut, {
        type: 'doughnut',
        data: {
          labels: ['ข้อมูลพร้อมใช้งาน', 'ข้อมูลไม่ระบุ/ไม่ครบ'],
          datasets: [{ data: [ready, unknown] }]
        },
        options: {
          responsive: true,
          plugins: {
            legend: { labels: { color: ct.text } },
            tooltip: { enabled: true }
          }
        }
      });
    }

    const ctxType = document.getElementById('chartTypes');
    if(ctxType && window.Chart){
      const ct = getChartTheme();
      new Chart(ctxType, {
        type: 'bar',
        data: { labels: typeLabels, datasets: [{ label: 'จำนวนเรื่อง', data: typeCounts }] },
        options: {
          responsive: true,
          plugins: { legend: { labels: { color: ct.text } } },
          scales: {
            x: { ticks: { color: ct.text }, grid: { color: ct.grid } },
            y: { ticks: { color: ct.text }, grid: { color: ct.grid } }
          }
        }
      });
    }
  }

  async function renderRecommendations(){
    const data = await loadData();

    const top5 = pickTop5ByRating(data);
    const topBody = document.querySelector('#topRatingBody');
    if(topBody){
      topBody.innerHTML = top5.map((r, i) => `
        <tr>
          <td><span class="rank">${i+1}</span></td>
          <td><b>${escapeHtml(r.name || '-')}</b><div class="pill" style="margin-top:6px">${escapeHtml(r.type || 'ไม่ระบุ')} • ${escapeHtml(mainGenre(r.genre))}</div></td>
          <td>${fmtNum(Number(r.rating)||0,2)}</td>
          <td>${fmtInt(Number(r.members)||0)}</td>
        </tr>
      `).join('');
    }

    // Chart top5 ratings
    const ctx = document.getElementById('chartTop5');
    if(ctx && window.Chart){
      const ct = getChartTheme();
      new Chart(ctx, {
        type: 'bar',
        data: {
          labels: top5.map(r => (r.name || '').slice(0, 18) + ((r.name||'').length>18 ? '…':'')),
          datasets: [{ label: 'เรตติ้ง', data: top5.map(r => Number(r.rating)||0) }]
        },
        options: {
          responsive: true,
          plugins: { legend: { labels: { color: ct.text } } },
          scales: {
            x: { ticks: { color: ct.text }, grid: { color: ct.grid } },
            y: { ticks: { color: ct.text }, grid: { color: ct.grid }, suggestedMax: 10 }
          }
        }
      });
    }

    // Top 5 by type
    const byType = groupBy(data, 'type');
    const container = document.querySelector('#byTypeWrap');
    if(container){
      const types = [...byType.keys()].sort((a,b) => byType.get(b).length - byType.get(a).length);
      container.innerHTML = types.map(t => {
        const top = pickTop5ByRating(byType.get(t));
        if(!top.length) return '';
        return `
          <div class="card" style="margin-top:14px">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:10px">
              <div>
                <h3 style="margin:0; font-size:16px">ท็อป 5 ตามประเภท: <span style="color:var(--accent3)">${escapeHtml(t)}</span></h3>
                <div class="subtitle" style="margin-top:6px">คัดเลือกจากคะแนนเรตติ้งสูงสุดภายในประเภทเดียวกัน</div>
              </div>
              <span class="badge"><b>${top.length}</b> รายการ</span>
            </div>
            <div style="overflow:auto; margin-top:12px">
              <table class="table">
                <thead><tr><th style="width:70px">อันดับ</th><th>ชื่ออนิเมะ</th><th style="width:110px">เรตติ้ง</th><th style="width:140px">สมาชิก</th></tr></thead>
                <tbody>
                  ${top.map((r,i)=>`
                    <tr>
                      <td><span class="rank">${i+1}</span></td>
                      <td><b>${escapeHtml(r.name||'-')}</b><div class="pill" style="margin-top:6px">${escapeHtml(mainGenre(r.genre))}</div></td>
                      <td>${fmtNum(Number(r.rating)||0,2)}</td>
                      <td>${fmtInt(Number(r.members)||0)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  function mainGenre(genreStr){
    if(!genreStr) return 'ไม่ระบุ';
    const s = String(genreStr);
    const g = s.split(',')[0]?.trim();
    return g || 'ไม่ระบุ';
  }

  function escapeHtml(str){
    return String(str)
      .replaceAll('&','&amp;')
      .replaceAll('<','&lt;')
      .replaceAll('>','&gt;')
      .replaceAll('"','&quot;')
      .replaceAll("'",'&#039;');
  }

  async function init(){
    const page = document.body.getAttribute('data-page');

    // login page doesn't require auth
    if(page === 'login'){
      window.AnimeAuth?.wireLogin?.();
      return;
    }

    // all other pages require auth
    window.AnimeAuth?.requireAuth?.();
    window.AnimeAuth?.wireLogout?.();
    setActiveNav();
    setUserBox();

    try{
      if(page === 'overview') await renderOverview();
      if(page === 'recommendations') await renderRecommendations();
    }catch(err){
      const box = document.querySelector('#pageError');
      if(box) box.textContent = 'เกิดข้อผิดพลาดในการโหลดข้อมูล: ' + (err?.message || err);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
