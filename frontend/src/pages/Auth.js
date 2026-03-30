// ─── Auth Page ────────────────────────────────────────────────────────────
import { state } from '../lib/state.js';
import { api } from '../lib/api.js';
import { router } from '../lib/router.js';
import { mountNav } from '../components/Nav.js';
import { showUserBadge } from '../components/Header.js';

// ─── Simple password hashing (SHA-256) ────────────────────────────────────
async function hashPassword(password) {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

// ─── Credential store (localStorage) ──────────────────────────────────────
function getUsers() {
  return JSON.parse(localStorage.getItem('mw-users') || '{}');
}

function saveUsers(users) {
  localStorage.setItem('mw-users', JSON.stringify(users));
}

// ─── Page ─────────────────────────────────────────────────────────────────
export function AuthPage(container) {
  container.innerHTML = `
        <div id="authSection" class="container">
            <div class="auth-card">
                <div class="auth-tabs">
                    <button class="auth-tab active" id="loginTab">Login</button>
                    <button class="auth-tab" id="signupTab">Sign Up</button>
                </div>

                <!-- Login Form -->
                <form id="loginForm" class="auth-form">
                    <h2 class="auth-title" id="loginTitle">Welcome Back</h2>
                    <p class="auth-subtitle" id="loginSubtitle">Sign in with your anonymous profile</p>

                    <div class="form-group">
                        <label for="loginUsername" id="loginUsernameLabel">Anonymous Username</label>
                        <input type="text" id="loginUsername" class="auth-input" placeholder="e.g. calm_breeze_42" required>
                    </div>

                    <div class="form-group">
                        <label for="loginPassword" id="loginPasswordLabel">Password</label>
                        <input type="password" id="loginPassword" class="auth-input" placeholder="Your password" required>
                    </div>

                    <div id="loginError" class="auth-error" style="display:none"></div>

                    <div class="privacy-note" id="loginPrivacyNote">
                        <small>🔒 Your identity stays anonymous. We never collect real names or emails.</small>
                    </div>

                    <button type="submit" class="auth-btn" id="loginBtn">Login</button>

                    <p class="auth-switch">Don't have a profile? <a href="#" id="switchToSignup">Create one</a></p>
                </form>

                <!-- Signup Form -->
                <form id="signupForm" class="auth-form hidden">
                    <h2 class="auth-title" id="signupTitle">Create Anonymous Profile</h2>
                    <p class="auth-subtitle" id="signupSubtitle">Pick any username — no real name or email needed</p>

                    <div class="form-group">
                        <label for="signupUsername" id="signupUsernameLabel">Choose a Username</label>
                        <input type="text" id="signupUsername" class="auth-input" placeholder="e.g. quiet_mind_77" required minlength="3">
                        <small class="field-hint">This can be anything — it's your anonymous identity</small>
                    </div>

                    <div class="form-group">
                        <label for="signupPassword" id="signupPasswordLabel">Create a Password</label>
                        <input type="password" id="signupPassword" class="auth-input" placeholder="At least 4 characters" required minlength="4">
                    </div>

                    <div class="form-group">
                        <label for="confirmPassword" id="confirmPasswordLabel">Confirm Password</label>
                        <input type="password" id="confirmPassword" class="auth-input" placeholder="Re-enter password" required>
                    </div>

                    <div id="signupError" class="auth-error" style="display:none"></div>

                    <div class="privacy-note" id="signupPrivacyNote">
                        <small>🔒 100% anonymous. Your data is stored locally on this device only.</small>
                    </div>

                    <button type="submit" class="auth-btn" id="signupBtn">Create Profile</button>

                    <p class="auth-switch">Already have a profile? <a href="#" id="switchToLogin">Log in</a></p>
                </form>
            </div>
        </div>
  `;

  // ─── DOM refs ───────────────────────────────────────────────────────────
  const tabLogin = document.getElementById('loginTab');
  const tabSignup = document.getElementById('signupTab');
  const loginForm = document.getElementById('loginForm');
  const signupForm = document.getElementById('signupForm');
  const loginError = document.getElementById('loginError');
  const signupError = document.getElementById('signupError');

  // ─── Tab / link switching ───────────────────────────────────────────────
  function showLogin() {
    tabLogin.classList.add('active'); tabSignup.classList.remove('active');
    loginForm.classList.remove('hidden'); signupForm.classList.add('hidden');
    loginError.style.display = 'none';
  }
  function showSignup() {
    tabSignup.classList.add('active'); tabLogin.classList.remove('active');
    signupForm.classList.remove('hidden'); loginForm.classList.add('hidden');
    signupError.style.display = 'none';
  }

  tabLogin.addEventListener('click', showLogin);
  tabSignup.addEventListener('click', showSignup);
  document.getElementById('switchToSignup')?.addEventListener('click', (e) => { e.preventDefault(); showSignup(); });
  document.getElementById('switchToLogin')?.addEventListener('click', (e) => { e.preventDefault(); showLogin(); });

  // ─── Login handler ──────────────────────────────────────────────────────
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.style.display = 'none';

    const name = document.getElementById('loginUsername').value.trim();
    const pass = document.getElementById('loginPassword').value;
    if (!name || !pass) return;

    const users = getUsers();
    const hashed = await hashPassword(pass);

    if (!users[name]) {
      loginError.textContent = "Profile not found. Need to sign up first?";
      loginError.style.display = 'block';
      return;
    }
    if (users[name] !== hashed) {
      loginError.textContent = "Incorrect password. Try again.";
      loginError.style.display = 'block';
      return;
    }

    await doLogin(name);
  });

  // ─── Signup handler ─────────────────────────────────────────────────────
  signupForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    signupError.style.display = 'none';

    const name = document.getElementById('signupUsername').value.trim();
    const pass = document.getElementById('signupPassword').value;
    const confirm = document.getElementById('confirmPassword').value;

    if (!name || !pass) return;

    if (name.length < 3) {
      signupError.textContent = "Username must be at least 3 characters.";
      signupError.style.display = 'block';
      return;
    }

    if (pass.length < 4) {
      signupError.textContent = "Password must be at least 4 characters.";
      signupError.style.display = 'block';
      return;
    }

    if (pass !== confirm) {
      signupError.textContent = "Passwords don't match.";
      signupError.style.display = 'block';
      return;
    }

    const users = getUsers();
    if (users[name]) {
      signupError.textContent = "That username is already taken. Choose another.";
      signupError.style.display = 'block';
      return;
    }

    // Store credentials
    users[name] = await hashPassword(pass);
    saveUsers(users);

    await doLogin(name);
  });
}

async function doLogin(name) {
  state.set('user', name);
  state.loadUserData(name);
  try { await api.createSession(state.lang); } catch (e) { console.warn('Backend session failed, continuing offline', e); }
  showUserBadge(name);
  mountNav();
  router.navigate('/dashboard');
}
