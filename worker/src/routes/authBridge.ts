/**
 * /auth/google — system-browser sign-in bridge for the Android app.
 *
 * Google refuses OAuth inside embedded WebViews. The native app opens this
 * page in Chrome Custom Tabs, Google sign-in runs in the real browser, and
 * the finished Firebase ID token is handed back to the app through
 *   com.imanticresearch.gemo://auth?id_token=…&provider=google
 * The app then exchanges that token with Firebase JS Auth (signInWithCredential).
 */
import type { Env } from '../env';

export const handleAuthBridge = (env: Env): Response => {
  const apiKey = (env.FIREBASE_API_KEY ?? '').trim();
  const projectId = (env.FIREBASE_PROJECT_ID ?? '').trim();
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
<meta name="color-scheme" content="light dark" />
<title>Gemo — Sign in</title>
<style>
  :root { color-scheme: light dark; }
  * { box-sizing: border-box; }
  body {
    margin: 0; min-height: 100dvh; display: grid; place-items: center; padding: 24px;
    font: 16px/1.55 -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    background: #f6f6f5; color: #16171a;
  }
  @media (prefers-color-scheme: dark) { body { background: #151517; color: #f5f5f4; } }
  main { width: 100%; max-width: 360px; text-align: center; }
  .mark {
    width: 56px; height: 56px; margin: 0 auto 18px; border-radius: 16px;
    display: grid; place-items: center; background: #0a3fa6; color: #fff;
    font: 700 22px/1 'Segoe UI', Roboto, sans-serif; letter-spacing: -0.02em;
  }
  h1 { margin: 0 0 8px; font-size: 22px; line-height: 28px; letter-spacing: -0.02em; }
  p { margin: 0 0 20px; opacity: 0.72; font-size: 15px; }
  a.btn {
    display: flex; align-items: center; justify-content: center; min-height: 52px;
    border-radius: 16px; background: #0a3fa6; color: #fff; text-decoration: none;
    font-weight: 600; font-size: 16px;
  }
  a.btn[hidden] { display: none; }
  .spinner {
    width: 22px; height: 22px; margin: 0 auto; border-radius: 50%;
    border: 2px solid currentColor; border-top-color: transparent; opacity: 0.5;
    animation: spin 0.8s linear infinite;
  }
  @keyframes spin { to { transform: rotate(360deg); } }
</style>
</head>
<body>
<main>
  <div class="mark">G</div>
  <h1>Sign in to Gemo</h1>
  <p id="status">Opening Google…</p>
  <div class="spinner" id="spinner" aria-hidden="true"></div>
  <a class="btn" id="open" href="#" hidden>Open Gemo</a>
</main>
<script src="https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js"></script>
<script src="https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js"></script>
<script>
(function () {
  var apiKey = ${JSON.stringify(apiKey)};
  var statusEl = document.getElementById('status');
  var spinner = document.getElementById('spinner');
  var open = document.getElementById('open');
  var done = function (text) {
    statusEl.textContent = text;
    spinner.hidden = true;
    spinner.style.display = 'none';
  };
  if (!apiKey || typeof firebase === 'undefined') {
    done('Sign-in is not configured on this server.');
    return;
  }
  try {
    firebase.initializeApp({
      apiKey: apiKey,
      authDomain: ${JSON.stringify(projectId ? projectId + '.firebaseapp.com' : '')},
      projectId: ${JSON.stringify(projectId)}
    });
    var auth = firebase.auth();
    auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(function () {});
    auth.getRedirectResult().then(function (result) {
      if (result && result.user) {
        return result.user.getIdToken().then(function (token) {
          var url = 'com.imanticresearch.gemo://auth?id_token=' + encodeURIComponent(token) + '&provider=google';
          open.href = url;
          open.hidden = false;
          spinner.style.display = 'none';
          open.textContent = 'Open Gemo';
          statusEl.textContent = 'You are signed in. Return to Gemo.';
          window.location.replace(url);
        });
      }
      var provider = new firebase.auth.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      return auth.signInWithRedirect(provider);
    }).catch(function (error) {
      open.hidden = false;
      open.textContent = 'Try again';
      open.href = '/auth/google';
      open.setAttribute('rel', 'nofollow');
      done('Google sign-in could not finish' + (error && error.code ? ' (' + error.code + ')' : '') + '.');
    });
  } catch (error) {
    done('Google sign-in could not start.');
  }
})();
</script>
</body>
</html>`;
  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
};
