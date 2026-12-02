const { execSync } = require('child_process');
const os = require('os');
const fs = require('fs');
const path = require('path');
const db = require('./database');
const logger = require('./logger');

// Built-in public desktop client credentials (used standardly by CLI tools so users never need their own GCP project)
const DEFAULT_CLIENT_ID = '764086051850-6qr4p6gpi6hn506pt8ejuq83di341hur.apps.googleusercontent.com';
const DEFAULT_CLIENT_SECRET = 'd-FL95Q19q7MQmFpd7hHD0Ty';

class OAuthService {
  constructor() {
    this.cachedAgyStatus = null;
    this.lastAgyCheck = 0;
    this.currentAccountIndex = 0;
  }

  getClientCredentials() {
    const settings = db.getSettings();
    return {
      clientId: settings.google_client_id || DEFAULT_CLIENT_ID,
      clientSecret: settings.google_client_secret || DEFAULT_CLIENT_SECRET
    };
  }

  /**
   * Check if agy (Antigravity CLI) is installed and authenticated
   */
  checkAgyAuth(force = false) {
    const now = Date.now();
    if (!force && this.cachedAgyStatus && (now - this.lastAgyCheck < 60000)) {
      return this.cachedAgyStatus;
    }

    try {
      const cmd = this.resolveAgyCmd();
      let available = false;
      try {
        execSync(`${cmd} --version`, { encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'pipe'] });
        available = true;
      } catch (verErr) {
        execSync(`${cmd} --help`, { encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'pipe'] });
        available = true;
      }

      const activeProfile = db.getSettings().active_agy_profile || 'default';
      const targetHome = this.getAgyProfileHomeDir(activeProfile) || os.homedir();
      const authenticated = this.hasAgySessionFiles(targetHome);

      this.cachedAgyStatus = {
        available,
        authenticated,
        command: cmd,
        details: authenticated ? 'Antigravity CLI (agy) aktif dan terautentikasi' : 'agy terinstall tapi belum login',
        models: ['Gemini 4 Hydrogen (Low/Medium/High/XHigh)', 'Gemini 4 Carbon', 'Gemini 4 Neon', 'Claude Sonnet 5.5', 'Claude Opus 5.5']
      };
    } catch (err) {
      this.cachedAgyStatus = {
        available: false,
        authenticated: false,
        command: 'agy',
        details: `agy CLI tidak ditemukan: ${err.message}`,
        models: []
      };
    }

    this.lastAgyCheck = now;
    return this.cachedAgyStatus;
  }

  /**
   * Generate Google OAuth 2.0 Authorization URL
   * No manual Client ID required: uses built-in default if not set!
   */
  getGoogleAuthUrl(redirectUri) {
    const { clientId } = this.getClientCredentials();
    const settings = db.getSettings();

    // Default built-in desktop client uses cloud-platform which is recognized by Google without invalid_scope error
    let scopeStr = 'https://www.googleapis.com/auth/cloud-platform https://www.googleapis.com/auth/userinfo.email openid';
    if (settings.google_client_id && settings.google_client_id.trim()) {
      scopeStr = 'https://www.googleapis.com/auth/cloud-platform https://www.googleapis.com/auth/userinfo.email openid';
    }

    const scope = encodeURIComponent(scopeStr);
    const redirect = encodeURIComponent(redirectUri);

    // prompt=select_account allows easily logging in to Account 1, then Account 2, then Account 3!
    return `https://accounts.google.com/o/oauth2/v2/auth?client_id=${clientId}&redirect_uri=${redirect}&response_type=code&scope=${scope}&access_type=offline&prompt=select_account%20consent`;
  }

  /**
   * Exchange OAuth Code for Tokens and add/update in Multi-Account Pool
   */
  async handleGoogleCallback(code, redirectUri) {
    const { clientId, clientSecret } = this.getClientCredentials();
    const tokenUrl = 'https://oauth2.googleapis.com/token';

    const params = new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code'
    });

    const response = await fetch(tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString()
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Gagal menukar token Google: ${response.status} - ${errText}`);
    }

    const tokenData = await response.json();
    const expiryDate = Date.now() + (tokenData.expires_in * 1000);

    // Get user info email
    let userEmail = `user-${Date.now()}@google.com`;
    try {
      const userRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` }
      });
      if (userRes.ok) {
        const userInfo = await userRes.json();
        userEmail = userInfo.email || userEmail;
      }
    } catch (e) {}

    // Add or Update in Multi-Account Pool
    const settings = db.getSettings();
    const accounts = Array.isArray(settings.google_accounts) ? [...settings.google_accounts] : [];

    const existingIndex = accounts.findIndex(a => a.email.toLowerCase() === userEmail.toLowerCase());
    const accountEntry = {
      id: existingIndex >= 0 ? accounts[existingIndex].id : `acc-${Date.now()}`,
      email: userEmail,
      access_token: tokenData.access_token,
      refresh_token: tokenData.refresh_token || (existingIndex >= 0 ? accounts[existingIndex].refresh_token : null),
      expiry_date: expiryDate,
      status: 'healthy',
      cooldown_until: 0,
      tokens_today: existingIndex >= 0 ? (accounts[existingIndex].tokens_today || 0) : 0,
      added_at: existingIndex >= 0 ? accounts[existingIndex].added_at : new Date().toISOString()
    };

    if (existingIndex >= 0) {
      accounts[existingIndex] = accountEntry;
    } else {
      accounts.push(accountEntry);
    }

    db.updateSettings({
      google_accounts: accounts,
      google_tokens: accountEntry // also set legacy field for compatibility
    });

    logger.logInfo('Akun Google Berhasil Dihubungkan ke Pool', `${userEmail} (Total Akun: ${accounts.length})`);
    return accountEntry;
  }

  /**
   * Get Next Available Healthy Token from Multi-Account Pool (Load-Balanced / Failover)
   */
  async getNextAvailableAccountToken() {
    const settings = db.getSettings();
    const accounts = Array.isArray(settings.google_accounts) ? settings.google_accounts : [];

    if (accounts.length === 0) {
      // Check legacy single account fallback
      if (settings.google_tokens && settings.google_tokens.refresh_token) {
        return {
          email: settings.google_tokens.email || 'Legacy Account',
          token: await this.refreshAccountToken(settings.google_tokens)
        };
      }
      throw new Error('Belum ada akun Google terhubung di Pool. Silakan klik "Tambah Akun Google" di Web UI.');
    }

    const now = Date.now();
    // Filter healthy accounts (not in cooldown)
    const availableAccounts = accounts.filter(a => !a.cooldown_until || a.cooldown_until <= now);

    if (availableAccounts.length === 0) {
      // Find the one with nearest cooldown expiry
      const sorted = [...accounts].sort((a, b) => (a.cooldown_until || 0) - (b.cooldown_until || 0));
      const nearest = sorted[0];
      const waitSec = Math.ceil(((nearest.cooldown_until || now) - now) / 1000);
      throw new Error(`Semua ${accounts.length} akun Google sedang dalam masa cooldown. Silakan tunggu ${waitSec} detik.`);
    }

    // Round-robin selection
    this.currentAccountIndex = (this.currentAccountIndex + 1) % availableAccounts.length;
    const selectedAccount = availableAccounts[this.currentAccountIndex];

    const token = await this.refreshAccountToken(selectedAccount);
    return {
      email: selectedAccount.email,
      token,
      accountIndex: this.currentAccountIndex + 1,
      totalAccounts: accounts.length
    };
  }

  /**
   * Refresh a specific account's token if expired
   */
  async refreshAccountToken(account) {
    if (account.access_token && account.expiry_date && (account.expiry_date - Date.now() > 60000)) {
      return account.access_token;
    }

    const { clientId, clientSecret } = this.getClientCredentials();
    const tokenUrl = 'https://oauth2.googleapis.com/token';

    const params = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: account.refresh_token,
      grant_type: 'refresh_token'
    });

    const response = await fetch(tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString()
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Gagal refresh token akun ${account.email}: ${errText}`);
    }

    const refreshed = await response.json();
    account.access_token = refreshed.access_token;
    account.expiry_date = Date.now() + (refreshed.expires_in * 1000);

    // Save updated account back to DB
    const settings = db.getSettings();
    const accounts = (settings.google_accounts || []).map(a => a.email === account.email ? account : a);
    db.updateSettings({ google_accounts: accounts });

    return account.access_token;
  }

  /**
   * Put an account in temporary cooldown (e.g. if it hits 429) so other accounts take over
   */
  cooldownAccount(email, cooldownSec = 300) {
    const settings = db.getSettings();
    const accounts = (settings.google_accounts || []).map(a => {
      if (a.email.toLowerCase() === email.toLowerCase()) {
        return {
          ...a,
          status: 'cooldown',
          cooldown_until: Date.now() + (cooldownSec * 1000)
        };
      }
      return a;
    });
    db.updateSettings({ google_accounts: accounts });
    logger.logInfo(`Akun ${email} Masuk Cooldown`, `Beralih ke akun lain di pool (${cooldownSec}s)`);
  }

  /**
   * Delete account from pool
   */
  removeAccount(email) {
    const settings = db.getSettings();
    const accounts = (settings.google_accounts || []).filter(a => a.email.toLowerCase() !== email.toLowerCase());
    db.updateSettings({ google_accounts: accounts });
    logger.logInfo(`Akun Dihapus dari Pool`, email);
    return accounts;
  }

  resolveAgyCmd() {
    let cmd = 'agy';
    if (process.platform === 'win32') {
      const candidates = [
        path.join(process.env.LOCALAPPDATA || 'C:\\Users\\AAY\\AppData\\Local', 'agy', 'bin', 'agy.exe'),
        path.join(process.env.USERPROFILE || 'C:\\Users\\AAY', '.gemini', 'antigravity', 'bin', 'agy.exe'),
        'C:\\Users\\AAY\\AppData\\Local\\agy\\bin\\agy.exe'
      ];
      for (const c of candidates) {
        if (fs.existsSync(c)) {
          cmd = `"${c}"`;
          break;
        }
      }
    }
    return cmd;
  }

  getAgyProfileHomeDir(profileId) {
    if (!profileId || profileId === 'default') return null;
    const cleanId = String(profileId).toLowerCase().replace(/[^a-z0-9_-]/g, '-');
    const dir = path.join(os.homedir(), '.agy-profiles', cleanId);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    return dir;
  }

  getAgyLoginCommand(profileId) {
    if (!profileId || profileId === 'default') return 'agy';
    const cleanId = String(profileId).toLowerCase().replace(/[^a-z0-9_-]/g, '-');
    if (process.platform === 'win32') {
      const dir = path.join(os.homedir(), '.agy-profiles', cleanId);
      return `set USERPROFILE=${dir} && agy`;
    }
    return `HOME=~/.agy-profiles/${cleanId} agy`;
  }

  getAgyProfilesStatus() {
    const settings = db.getSettings();
    const profiles = Array.isArray(settings.agy_profiles) && settings.agy_profiles.length > 0
      ? settings.agy_profiles
      : [{ id: 'default', name: 'default', label: 'Akun Utama (Default)', status: 'healthy', cooldown_until: 0, authenticated: true }];
    const activeId = settings.active_agy_profile || 'default';
    const now = Date.now();

    return {
      active_profile: activeId,
      profiles: profiles.map(p => ({
        id: p.id,
        name: p.name,
        label: p.label || p.name,
        isActive: p.id === activeId,
        authenticated: p.authenticated !== false,
        status: (!p.cooldown_until || p.cooldown_until <= now) ? 'healthy' : 'cooldown',
        cooldownRemainingSec: Math.max(0, Math.ceil(((p.cooldown_until || 0) - now) / 1000)),
        loginCommand: this.getAgyLoginCommand(p.id)
      }))
    };
  }

  addAgyProfile(name, label = '') {
    const cleanId = String(name || '').toLowerCase().trim().replace(/[^a-z0-9_-]/g, '-');
    if (!cleanId) throw new Error('Nama profil tidak boleh kosong.');

    const settings = db.getSettings();
    const profiles = Array.isArray(settings.agy_profiles) ? [...settings.agy_profiles] : [
      { id: 'default', name: 'default', label: 'Akun Utama (Default)', status: 'healthy', cooldown_until: 0, authenticated: true }
    ];

    if (profiles.some(p => p.id === cleanId)) {
      throw new Error(`Profil '${cleanId}' sudah ada.`);
    }

    // Create isolated directory
    this.getAgyProfileHomeDir(cleanId);

    const newProfile = {
      id: cleanId,
      name: cleanId,
      label: label ? label.trim() : `Akun ${cleanId}`,
      status: 'healthy',
      cooldown_until: 0,
      authenticated: false,
      added_at: new Date().toISOString()
    };

    profiles.push(newProfile);
    db.updateSettings({ agy_profiles: profiles });
    logger.logInfo('Profil agy Baru Dibuat', `${cleanId} (${newProfile.label})`);

    return {
      ...newProfile,
      loginCommand: this.getAgyLoginCommand(cleanId)
    };
  }

  switchAgyProfile(profileId) {
    const cleanId = String(profileId || '').toLowerCase().trim();
    const settings = db.getSettings();
    const profiles = Array.isArray(settings.agy_profiles) ? [...settings.agy_profiles] : [];
    const target = profiles.find(p => p.id === cleanId);
    if (!target) {
      throw new Error(`Profil agy '${profileId}' tidak ditemukan.`);
    }

    // Reset cooldown when user manually activates it
    target.cooldown_until = 0;
    target.status = 'healthy';

    db.updateSettings({
      active_agy_profile: cleanId,
      agy_profiles: profiles
    });
    logger.logInfo('Akun agy Diganti', `Aktif sekarang: ${cleanId} (${target.label || cleanId})`);
    return target;
  }

  hasAgySessionFiles(targetHome) {
    if (!targetHome || !fs.existsSync(targetHome)) return false;
    const configDirs = ['.gemini', '.config', '.agy', '.antigravity', '.local'];
    for (const d of configDirs) {
      const full = path.join(targetHome, d);
      if (fs.existsSync(full)) {
        try {
          const entries = fs.readdirSync(full);
          if (entries.length > 0) return true;
        } catch (e) {}
      }
    }
    return false;
  }

  checkAgyProfileAuth(profileId) {
    const cleanId = String(profileId || 'default').toLowerCase().trim();
    const homeDir = this.getAgyProfileHomeDir(cleanId);
    const targetHome = homeDir || os.homedir();
    const cmd = this.resolveAgyCmd();
    const spawnEnv = { ...process.env };
    if (homeDir) {
      if (process.platform === 'win32') spawnEnv.USERPROFILE = homeDir;
      else spawnEnv.HOME = homeDir;
    }

    let authenticated = false;
    let details = '';

    // 1. Try `agy auth status` if supported by installed agy version
    try {
      const out = execSync(`${cmd} auth status`, { encoding: 'utf8', timeout: 5000, env: spawnEnv, stdio: ['ignore', 'pipe', 'pipe'] });
      if (out && !/(?:not logged in|unauthenticated|no account|belum login)/i.test(out)) {
        authenticated = true;
        details = 'Terautentikasi & Siap Pakai (agy auth status OK)';
      }
    } catch (e) {
      // Fallback to inspecting isolated profile session files
    }

    // 2. Fallback: verify agy session directory exists and is populated
    if (!authenticated) {
      const hasFiles = this.hasAgySessionFiles(targetHome);
      if (hasFiles) {
        authenticated = true;
        details = `Sesi login agy terdeteksi di ${homeDir ? `~/.agy-profiles/${cleanId}` : 'home default'} & Siap Pakai`;
      } else {
        authenticated = false;
        details = `Belum login (folder sesi kosong). Jalankan: ${this.getAgyLoginCommand(cleanId)}`;
      }
    }

    const settings = db.getSettings();
    const profiles = (settings.agy_profiles || []).map(p => {
      if (p.id === cleanId) {
        return { ...p, authenticated };
      }
      return p;
    });
    db.updateSettings({ agy_profiles: profiles });

    return { id: cleanId, authenticated, details };
  }

  cooldownAgyProfile(profileId, cooldownSec = 600) {
    const cleanId = String(profileId || 'default').toLowerCase().trim();
    const settings = db.getSettings();
    const now = Date.now();
    const profiles = (settings.agy_profiles || []).map(p => {
      if (p.id === cleanId) {
        return { ...p, status: 'cooldown', cooldown_until: now + (cooldownSec * 1000) };
      }
      return p;
    });

    // Find next healthy & authenticated profile to auto-failover
    const nextHealthy = profiles.find(p =>
      p.id !== cleanId &&
      p.authenticated !== false &&
      (!p.cooldown_until || p.cooldown_until <= now)
    );

    const updates = { agy_profiles: profiles };
    if (nextHealthy) {
      updates.active_agy_profile = nextHealthy.id;
      logger.logInfo(`Auto-Switch Akun agy`, `${cleanId} limit -> pindah ke ${nextHealthy.id}`);
    } else {
      logger.logInfo(`Akun agy ${cleanId} Limit/Cooldown`, `Tidak ada akun agy cadangan yang tersedia (${cooldownSec}s)`);
    }

    db.updateSettings(updates);
    return nextHealthy || null;
  }

  removeAgyProfile(profileId) {
    const cleanId = String(profileId || '').toLowerCase().trim();
    if (cleanId === 'default') {
      throw new Error('Profil default tidak dapat dihapus.');
    }
    const settings = db.getSettings();
    const profiles = (settings.agy_profiles || []).filter(p => p.id !== cleanId);
    const updates = { agy_profiles: profiles };
    if (settings.active_agy_profile === cleanId) {
      updates.active_agy_profile = 'default';
    }
    db.updateSettings(updates);
    logger.logInfo('Profil agy Dihapus', cleanId);
    return profiles;
  }

  /**
   * Overall Auth Status Summary
   */
  getAuthStatus() {
    const settings = db.getSettings();
    const agyStatus = this.checkAgyAuth();
    const accounts = Array.isArray(settings.google_accounts) ? settings.google_accounts : [];
    const hasApiKey = Boolean(settings.gemini_api_key && settings.gemini_api_key.trim().length > 0);

    const now = Date.now();
    const formattedAccounts = accounts.map(a => ({
      id: a.id,
      email: a.email,
      status: (!a.cooldown_until || a.cooldown_until <= now) ? 'healthy' : 'cooldown',
      cooldownRemainingSec: Math.max(0, Math.ceil(((a.cooldown_until || 0) - now) / 1000)),
      tokensToday: a.tokens_today || 0,
      addedAt: a.added_at
    }));

    return {
      active_engine: settings.active_engine,
      active_model: settings.active_model,
      agy: agyStatus,
      agy_profiles: this.getAgyProfilesStatus(),
      google_accounts_pool: {
        total_accounts: accounts.length,
        accounts: formattedAccounts,
        has_custom_credentials: Boolean(settings.google_client_id)
      },
      gemini_api: {
        configured: hasApiKey
      }
    };
  }
}

module.exports = new OAuthService();
