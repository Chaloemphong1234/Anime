(() => {
  const AUTH_KEY = 'anime_auth_v1';
  const USERS = [
    { username: 'admin', password: '1234', name: 'ผู้ใช้งานทั่วไป' },
    { username: 'student', password: 'anime', name: 'นักเรียน' }
  ];

  function setSession(user){
    localStorage.setItem(AUTH_KEY, JSON.stringify({
      username: user.username,
      name: user.name,
      ts: Date.now()
    }));
  }

  function getSession(){
    try{ return JSON.parse(localStorage.getItem(AUTH_KEY) || 'null'); }catch{ return null; }
  }

  function clearSession(){ localStorage.removeItem(AUTH_KEY); }

  function requireAuth(){
    const s = getSession();
    if(!s){ window.location.href = 'login.html'; return null; }
    return s;
  }

  function wireLogin(){
    const form = document.querySelector('#loginForm');
    if(!form) return;
    const err = document.querySelector('#loginErr');

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      err.textContent = '';
      const username = (form.username.value || '').trim();
      const password = (form.password.value || '').trim();

      const user = USERS.find(u => u.username === username && u.password === password);
      if(!user){
        err.textContent = 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง (ลอง admin / 1234)';
        return;
      }
      setSession(user);
      window.location.href = 'index.html';
    });
  }

  function wireLogout(){
    const btn = document.querySelector('[data-logout]');
    if(!btn) return;
    btn.addEventListener('click', () => {
      clearSession();
      window.location.href = 'login.html';
    });
  }

  // expose
  window.AnimeAuth = { requireAuth, getSession, wireLogin, wireLogout };
})();
