/* 관리자 화면 공통 틀 — 로그인 화면, 토큰 관리, API 호출, 상단 메뉴, 알림.
 * 사용: <script src="/js/admin-shell.js" data-page="lectures | stats | clients | visitors" defer></script>
 * 브라우저: window.AilabAdmin { ready, api, toast, signOut, user }
 * Node 테스트: require('../admin-shell.js') → { createSession }
 * 토큰은 localStorage 'ailab_tokens'에 { idToken, refreshToken, exp }로 둔다.
 * 홈페이지 방문 집계(js/track.js)가 이 값으로 관리자를 구분하므로 위치와 형식을 바꾸지 않는다.
 */
(function (root) {
  var API_URL = 'https://tnibst6km5.execute-api.ap-northeast-2.amazonaws.com/prod';
  var COGNITO_URL = 'https://cognito-idp.ap-northeast-2.amazonaws.com/';
  var CLIENT_ID = '7dpeoqp3n1870th6u6qbsj09mu';
  var TOKEN_KEY = 'ailab_tokens';
  var REFRESH_MARGIN_MS = 60000;

  function parseJwt(token) {
    try { return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); }
    catch (e) { return {}; }
  }

  function httpError(message, status) {
    var err = new Error(message);
    err.status = status;
    return err;
  }

  function signInError(err) {
    var type = (err && err.__type) || '';
    if (type.indexOf('NotAuthorized') !== -1) return new Error('이메일 또는 비밀번호가 올바르지 않습니다.');
    if (type.indexOf('InvalidPassword') !== -1) return new Error('비밀번호 정책에 맞지 않습니다. (10자 이상, 소문자·숫자 포함)');
    return new Error('로그인 실패: ' + ((err && err.message) || type || '알 수 없는 오류'));
  }

  // ================ 세션: 토큰·인증 서버·API 호출 (DOM을 모른다) ================
  // deps: { fetch, storage, now?, onSignedOut?(reason) } — reason은 'user' 또는 'expired'
  function createSession(deps) {
    var fetchFn = deps.fetch;
    var storage = deps.storage;
    var now = deps.now || Date.now;
    var onSignedOut = deps.onSignedOut || function () {};
    var refreshing = null;

    function loadTokens() { try { return JSON.parse(storage.getItem(TOKEN_KEY)); } catch (e) { return null; } }
    function saveTokens(tokens) { storage.setItem(TOKEN_KEY, JSON.stringify(tokens)); }
    function clearTokens() { storage.removeItem(TOKEN_KEY); }

    async function cognito(target, body) {
      var res = await fetchFn(COGNITO_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-amz-json-1.1', 'X-Amz-Target': 'AWSCognitoIdentityProviderService.' + target },
        body: JSON.stringify(body),
      });
      var data = await res.json();
      if (!res.ok) throw data;
      return data;
    }

    async function doRefresh() {
      var tokens = loadTokens();
      if (!tokens || !tokens.refreshToken) return false;
      try {
        var out = await cognito('InitiateAuth', { AuthFlow: 'REFRESH_TOKEN_AUTH', ClientId: CLIENT_ID, AuthParameters: { REFRESH_TOKEN: tokens.refreshToken } });
        var idToken = out.AuthenticationResult.IdToken;
        saveTokens({ idToken: idToken, refreshToken: tokens.refreshToken, exp: parseJwt(idToken).exp });
        return true;
      } catch (e) {
        clearTokens();
        return false;
      }
    }

    // 동시에 여러 호출이 갱신을 원해도 인증 서버에는 한 번만 묻는다
    function refresh() {
      if (!refreshing) refreshing = doRefresh().then(function (ok) { refreshing = null; return ok; });
      return refreshing;
    }

    async function getToken() {
      var tokens = loadTokens();
      if (!tokens || !tokens.idToken) return null;
      if (tokens.exp && tokens.exp * 1000 < now() + REFRESH_MARGIN_MS) {
        if (!await refresh()) return null;
        tokens = loadTokens();
      }
      return tokens.idToken;
    }

    function user() {
      var tokens = loadTokens();
      if (!tokens || !tokens.idToken) return null;
      return { email: parseJwt(tokens.idToken).email || '' };
    }

    // 첫 로그인(NEW_PASSWORD_REQUIRED)이면 newPassword 없이는 { needsNewPassword: true }를 돌려준다
    async function signIn(email, password, newPassword) {
      var out;
      try {
        out = await cognito('InitiateAuth', { AuthFlow: 'USER_PASSWORD_AUTH', ClientId: CLIENT_ID, AuthParameters: { USERNAME: email, PASSWORD: password } });
        if (out.ChallengeName === 'NEW_PASSWORD_REQUIRED') {
          if (!newPassword) return { needsNewPassword: true };
          out = await cognito('RespondToAuthChallenge', {
            ClientId: CLIENT_ID, ChallengeName: 'NEW_PASSWORD_REQUIRED', Session: out.Session,
            ChallengeResponses: { USERNAME: email, NEW_PASSWORD: newPassword },
          });
        }
      } catch (err) {
        throw signInError(err);
      }
      if (!out.AuthenticationResult) throw new Error('로그인 실패: 지원하지 않는 인증 단계입니다.');
      var idToken = out.AuthenticationResult.IdToken;
      saveTokens({ idToken: idToken, refreshToken: out.AuthenticationResult.RefreshToken, exp: parseJwt(idToken).exp });
      return { signedIn: true };
    }

    function signOut(reason) {
      clearTokens();
      onSignedOut(reason || 'user');
    }

    function send(path, options, token) {
      return fetchFn(API_URL + path, Object.assign({}, options, {
        headers: Object.assign({ 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token }, options.headers || {}),
      }));
    }

    // 401이면 한 번 갱신하고 한 번만 다시 보낸다. 그래도 401이면 로그아웃 처리한다
    async function api(path, options) {
      options = options || {};
      var token = await getToken();
      if (!token) { signOut('expired'); throw httpError('로그인이 필요합니다', 401); }
      var res = await send(path, options, token);
      if (res.status === 401) {
        if (await refresh()) res = await send(path, options, loadTokens().idToken);
        if (res.status === 401) { signOut('expired'); throw httpError('세션이 만료되었습니다', 401); }
      }
      var data = {};
      try { data = await res.json(); } catch (e) { /* 본문 없음 */ }
      if (!res.ok) throw httpError(data.error || data.message || ('API 오류 ' + res.status), res.status);
      return data;
    }

    return { getToken: getToken, user: user, signIn: signIn, signOut: signOut, api: api };
  }

  if (typeof module !== 'undefined' && module.exports) { module.exports = { createSession: createSession }; return; }

  // ================ 화면: 상단 메뉴·로그인 화면·알림 ================
  var PAGES = [
    { key: 'lectures', label: '강의 이력', href: '/lectures.html', title: '강의 이력 관리' },
    { key: 'stats', label: '강의 통계', href: '/lecture-stats.html', title: '강의 통계' },
    { key: 'clients', label: '고객사', href: '/crm/', title: '고객사 관리' },
    { key: 'visitors', label: '방문자', href: '/crm/visitors.html', title: '방문자 통계' },
  ];
  var pageKey = (document.currentScript && document.currentScript.getAttribute('data-page')) || '';
  var currentPage = PAGES.filter(function (p) { return p.key === pageKey; })[0];
  var callbacks = [];
  var signedIn = false;

  var session = createSession({
    fetch: function (url, init) { return window.fetch(url, init); },
    storage: window.localStorage,
    onSignedOut: handleSignedOut,
  });

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function brand(tag) {
    var node = el(tag, 'admin-brand');
    node.appendChild(el('span', '', 'AI'));
    node.appendChild(document.createTextNode(' Leadership Lab'));
    return node;
  }

  // ── 상단 메뉴 ──
  var header = el('header', 'admin-header');
  var headerInner = el('div', 'admin-header-inner');
  var home = brand('a');
  home.href = '/';
  var menuToggle = el('button', 'admin-menu-toggle');
  menuToggle.type = 'button';
  menuToggle.setAttribute('aria-controls', 'adminMenu');
  menuToggle.innerHTML = '<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h14M3 10h14M3 15h14"/></svg>';
  var menu = el('div', 'admin-menu');
  menu.id = 'adminMenu';
  var nav = el('nav', 'admin-nav');
  nav.setAttribute('aria-label', '관리자 메뉴');
  PAGES.forEach(function (p) {
    var link = el('a', '', p.label);
    link.href = p.href;
    if (p.key === pageKey) link.setAttribute('aria-current', 'page');
    nav.appendChild(link);
  });
  var userBox = el('div', 'admin-user');
  var emailEl = el('span', 'admin-email');
  var logoutBtn = el('button', 'admin-logout', '로그아웃');
  logoutBtn.type = 'button';
  userBox.appendChild(emailEl);
  userBox.appendChild(logoutBtn);
  menu.appendChild(nav);
  menu.appendChild(userBox);
  headerInner.appendChild(home);
  headerInner.appendChild(menuToggle);
  headerInner.appendChild(menu);
  header.appendChild(headerInner);

  function setMenuOpen(open) {
    menu.classList.toggle('open', open);
    menuToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuToggle.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
  }
  setMenuOpen(false);
  menuToggle.addEventListener('click', function (e) {
    e.stopPropagation();
    setMenuOpen(!menu.classList.contains('open'));
  });
  // 메뉴 항목을 누르거나 바깥을 누르면 닫는다
  menu.addEventListener('click', function (e) { if (e.target.closest('a, button')) setMenuOpen(false); });
  document.addEventListener('click', function (e) { if (!menu.contains(e.target)) setMenuOpen(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenuOpen(false); });
  logoutBtn.addEventListener('click', function () { session.signOut('user'); });

  // 표 머리글 고정 같은 화면별 배치가 상단 메뉴 높이를 쓸 수 있게 한다
  function syncHeaderHeight() {
    document.documentElement.style.setProperty('--admin-header-height', header.offsetHeight + 'px');
  }
  window.addEventListener('resize', syncHeaderHeight);

  // ── 로그인 화면 ──
  function loginInput(id, type, placeholder, autocomplete) {
    var node = el('input', 'form-control');
    node.id = id;
    node.type = type;
    node.placeholder = placeholder;
    node.setAttribute('aria-label', placeholder);
    node.setAttribute('autocomplete', autocomplete);
    return node;
  }
  var login = el('div', 'admin-login');
  login.id = 'loginScreen';
  login.hidden = true;
  var loginBox = el('div', 'admin-login-box');
  var loginForm = el('form', 'admin-login-form');
  var emailInput = loginInput('loginEmail', 'email', '이메일', 'username');
  emailInput.required = true;
  var passwordInput = loginInput('loginPassword', 'password', '비밀번호', 'current-password');
  passwordInput.required = true;
  var newPasswordInput = loginInput('loginNewPassword', 'password', '새 비밀번호 (10자 이상, 소문자·숫자 포함)', 'new-password');
  newPasswordInput.hidden = true;
  var loginBtn = el('button', 'btn btn-primary', '로그인');
  loginBtn.id = 'loginBtn';
  loginBtn.type = 'submit';
  var loginError = el('div', 'admin-login-error');
  loginError.id = 'loginError';
  loginError.setAttribute('role', 'alert');
  loginError.hidden = true;
  loginForm.appendChild(emailInput);
  loginForm.appendChild(passwordInput);
  loginForm.appendChild(newPasswordInput);
  loginForm.appendChild(loginBtn);
  loginBox.appendChild(brand('div'));
  loginBox.appendChild(el('p', 'admin-login-sub', currentPage ? currentPage.title : '관리자'));
  loginBox.appendChild(loginForm);
  loginBox.appendChild(loginError);
  loginBox.appendChild(el('p', 'admin-login-note', '허가된 관리자만 접근할 수 있습니다.'));
  login.appendChild(loginBox);

  function setLoginError(message) {
    loginError.textContent = message || '';
    loginError.hidden = !message;
  }

  function showLogin(message) {
    signedIn = false;
    document.body.classList.remove('admin-in');
    setMenuOpen(false);
    passwordInput.value = '';
    login.hidden = false;
    setLoginError(message);
    (emailInput.value ? passwordInput : emailInput).focus();
  }

  function run(callback) {
    try {
      var result = callback();
      if (result && typeof result.catch === 'function') result.catch(function (e) { console.error(e); });
    } catch (e) {
      console.error(e);
    }
  }

  // 로그인된 상태로 들어간다: 본문을 보이고 화면들이 데이터를 불러오게 한다
  function enter() {
    signedIn = true;
    login.hidden = true;
    setLoginError('');
    var user = session.user();
    emailEl.textContent = user ? user.email : '';
    document.body.classList.add('admin-in');
    syncHeaderHeight();
    callbacks.forEach(run);
  }

  // 직접 로그아웃하면 페이지를 새로 열어 화면과 메모리의 데이터를 비운다.
  // 세션 만료면 로그인 화면만 덮어서, 다시 로그인하면 하던 일을 이어 가게 한다.
  function handleSignedOut(reason) {
    if (reason === 'user') { window.location.reload(); return; }
    showLogin('세션이 만료되었습니다. 다시 로그인해 주세요.');
  }

  loginForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    setLoginError('');
    loginBtn.disabled = true;
    try {
      var result = await session.signIn(emailInput.value.trim(), passwordInput.value, newPasswordInput.hidden ? '' : newPasswordInput.value);
      if (result.needsNewPassword) {
        newPasswordInput.hidden = false;
        newPasswordInput.required = true;
        setLoginError('첫 로그인입니다. 새 비밀번호를 입력하고 다시 로그인을 누르세요.');
        newPasswordInput.focus();
        return;
      }
      newPasswordInput.hidden = true;
      newPasswordInput.required = false;
      newPasswordInput.value = '';
      passwordInput.value = '';
      enter();
    } catch (err) {
      setLoginError(err.message);
    } finally {
      loginBtn.disabled = false;
    }
  });

  // ── 알림 ──
  var toasts = el('div', 'admin-toasts');

  // options.actionLabel을 주면 버튼이 붙고, 누르면 onAction을 부른다. 닫는 함수를 돌려준다
  function toast(message, options) {
    options = options || {};
    var isError = options.type === 'error';
    var node = el('div', 'admin-toast' + (isError ? ' error' : ''));
    node.setAttribute('role', isError ? 'alert' : 'status');
    node.appendChild(el('span', '', message));
    var timer = null;
    function close() {
      clearTimeout(timer);
      node.classList.add('leaving');
      setTimeout(function () { node.remove(); }, 300);
    }
    if (options.actionLabel) {
      var button = el('button', 'admin-toast-action', options.actionLabel);
      button.type = 'button';
      button.addEventListener('click', function () { close(); if (options.onAction) options.onAction(); });
      node.appendChild(button);
    }
    toasts.appendChild(node);
    timer = setTimeout(close, options.duration || 3000);
    return close;
  }

  // ── 붙이기와 시작 ──
  document.body.insertBefore(header, document.body.firstChild);
  document.body.appendChild(login);
  document.body.appendChild(toasts);

  root.AilabAdmin = {
    // 로그인될 때마다(이미 로그인돼 있으면 즉시) 부른다. 각 화면은 여기서 데이터를 불러온다
    ready: function (callback) { callbacks.push(callback); if (signedIn) run(callback); },
    api: session.api,
    toast: toast,
    signOut: function () { session.signOut('user'); },
    get user() { return signedIn ? session.user() : null; },
  };

  session.getToken().then(function (token) {
    if (token) enter();
    else showLogin('');
  });
})(typeof window !== 'undefined' ? window : this);
