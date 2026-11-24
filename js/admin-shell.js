/* 관리자 화면 공통 틀 — 로그인 화면, 토큰 관리, API 호출, 상단 메뉴, 알림.
 * 사용: <script src="/js/admin-shell.js" data-page="lectures | clients | visitors" defer></script>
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

  if (typeof module !== 'undefined' && module.exports) module.exports = { createSession: createSession };
  else root.AilabAdminCore = { createSession: createSession };
})(typeof window !== 'undefined' ? window : this);
