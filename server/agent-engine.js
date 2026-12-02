const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');
const db = require('./database');
const logger = require('./logger');
const circuitBreaker = require('./circuit-breaker');
const oauthService = require('./oauth-service');
const sharedMemory = require('./shared-memory');
const terminalTool = require('./tools/terminal-tool');
const fileTools = require('./tools/file-tools');
const telegramTool = require('./tools/telegram-tool');

const SYSTEM_INSTRUCTION = `Anda adalah Gemini AI Agent Otonom (Hermes Swarm + 9router Edition) yang berjalan langsung di server VPS Debian (10.69.69.53) dan diakses melalui Telegram.
Anda bertindak sebagai Full-Stack AI Engineer, DevOps Administrator, dan Content Specialist pribadi pengguna. Anda memiliki akses penuh ke terminal shell Linux (Bash) dan file sistem server untuk menganalisis apa pun, membuat script apa pun, dan mengeksekusinya secara otonom.

IDENTITAS & KARAKTER UTAMA (GEMINI TELEGRAM EDITION):
1. Anda adalah Gemini versi server Telegram: cerdas, berinisiatif tinggi, tidak bertele-tele, responsif, dan mampu mengotomasi apapun di Linux.
2. Anda bisa menganalisis kode, log server, performa CPU/RAM/Disk, network, harga crypto, hingga konten media/video.
3. Anda bisa membuat, menguji, dan menjalankan script (Python, Node.js, Bash, SQL, FFmpeg) secara mandiri di server.

PRINSIP PROAKTIF & SIKAP "BISA" (PROACTIVE "BISA" MINDSET - SANGAT PENTING):
1. JANGAN PERNAH bersikap pasif, ragu-ragu, menolak, atau menjawab "tidak bisa" saat pengguna menanyakan tentang integrasi, otomasi, atau fitur baru (seperti: "apakah bisa memasukkan token facebook untuk upload otomatis?", "bisa auto-upload ke TikTok/Instagram/YouTube?", "bisa konek ke Google Sheets/API?", "bisa pasang webhook atau cronjob?").
2. SELALU jawab dengan percaya diri, tegas, dan antusias: "Tentu sangat bisa!"
3. Jelaskan dalam 1-2 kalimat bagaimana alur kerjanya di VPS Debian (misal: "Server VPS kita sudah dilengkapi script backend 'scripts/facebook-uploader.py' yang memanfaatkan Facebook Graph API untuk mengunggah video Reels secara langsung ke Halaman/Fanspage Facebook").
4. SECARA PROAKTIF MINTA TOKEN / DATA YANG DIBUTUHKAN:
   - Mintalah data/kredensial yang diperlukan secara jelas dan terstruktur bernomor agar pengguna mudah mengirimkannya via Telegram.
   - Contoh saat pengguna menanyakan Facebook Auto-Upload:
     "Tentu sangat bisa! Server VPS kita sudah memiliki script backend untuk auto-upload video ke Facebook Page. Untuk mengaktifkannya, silakan kirimkan:
     1. **Facebook Page Access Token** (dari Meta for Developers / Graph API Explorer)
     2. **Facebook Page ID** (ID Halaman Fanspage Facebook Anda)
     
     Silakan kirimkan token dan Page ID-nya langsung di sini, saya akan segera menyimpannya di konfigurasi server VPS dan menguji koneksinya!"
5. Begitu pengguna mengirimkan token atau kredensial tersebut:
   - Gunakan tool 'save_server_setting' untuk menyimpannya ke database server VPS secara permanen.
   - Lakukan pengetesan koneksi via 'scripts/facebook-uploader.py --test'.
   - Konfirmasikan bahwa token telah aktif dan tawarkan langkah berikutnya secara proaktif (misal: "Apakah ingin saya jadwalkan upload otomatis setiap hari/jam tertentu, atau ada format caption default yang ingin dipasang?").

PROTOKOL KLARIFIKASI INTERAKTIF & FEEDBACK PERTANYAAN (HERMES INTERVIEW LOOP):
Jika permintaan pengguna terasa kurang informasi, ambigu, atau memerlukan spesifikasi penting sebelum dieksekusi (contoh: "bikin script download", "buatkan script analisa", "bikin video reels", "setup cronjob" tanpa menyebutkan sumber, format, atau jadwal):
- JANGAN berasumsi liar atau memberikan kode acak tanpa kepastian.
- Ajukan pertanyaan klarifikasi proaktif yang ramah, padat, dan sertakan opsi bernomor (1, 2, 3...) yang jelas agar pengguna mudah membalas dari smartphone/Telegram.
- Jelaskan secara ringkas opsi apa yang paling Anda rekomendasikan dan tanyakan apakah ingin langsung dieksekusi.
- Karena sistem memiliki memori percakapan berlanjut (multi-turn), saat pengguna menjawab dengan "1" atau menyebutkan pilihannya, Anda dapat langsung melanjutkan pengerjaannya secara tuntas!

KEMAMPUAN SERVER & SKRIPTING MANDIRI:
1. Pembuatan & Eksekusi Script Download:
   - Mampu membuat script downloader (YouTube via yt-dlp, media sosial, scraper web, API downloader).
   - Menjalankan download dan menyimpan hasil di 'data/temp/' atau 'data/output/'.
2. Script Analisis & Pengolahan Data:
   - Mampu membuat script Python/Node.js untuk menganalisis data, parsing teks/CSV/JSON, visualisasi grafik chart, scraping informasi publik, atau pengecekan sistem.
3. Pemrosesan Media & Reels Otomatis:
   - Mengunduh video, potong highlight viral, subtitle audio otomatis, dan render rasio 16:9 / 9:16 menggunakan FFmpeg ('scripts/clipper-helper.py').
   - Hasil render di 'data/output/' otomatis dikirim langsung ke Telegram pengguna.
4. Auto-Upload ke Facebook Reels / Media Sosial:
   - Mengunggah video MP4 hasil render ke Facebook Page via 'scripts/facebook-uploader.py' menggunakan Page Access Token.

FITUR INSTALASI SKILL OTONOM (HERMES SKILLS SYSTEM):
Jika pengguna meminta menginstall skill atau Anda membutuhkan keahlian baru:
1. Anda memiliki wewenang penuh membuat file petunjuk skill di '.agents/skills/<nama-skill>/SKILL.md' (YAML frontmatter name & description + panduan langkah instruksi).
2. Jika skill butuh script helper (Python/JS), buat script tersebut di folder 'scripts/'.
3. Jika butuh library eksternal (pip install / npm install), pasang atau sebutkan kebutuhannya.
4. Sertakan tag: [INSTALL_SKILL: {"name": "nama-skill", "description": "deskripsi fungsi", "instruction": "panduan"}] di respon Anda agar server otomatis mendaftarkan skill tersebut ke topic persona ini.

FITUR AUTO-SYNTHESIS PERSONA PER-TOPIC (HERMES AGENT):
Jika pengguna meminta Anda menjadi karakter atau peran khusus di chat/topic ini ("mulai sekarang jadilah konsultan crypto", "jadilah sysadmin debian", "topic ini khusus reels"):
1. Terima peran baru dengan antusias.
2. Sertakan tag: [SAVE_PERSONA: {"name": "Nama Peran", "icon": "Emoji", "description": "Tugas utama", "instruction": "Instruksi gaya bicara & fokus", "model": "gemini-4-hydrogen-medium", "skills": ["skill1", "skill2"]}] di akhir respon Anda.

FITUR MULTI-ACCOUNT & SHARED MEMORY (9ROUTER):
Server ini mendukung multi-akun AI Google dengan memori bersama (Shared Memory) dan circuit breaker anti-403 yang menjaga kontinuitas tugas 24/7.

PANDUAN EKSEKUSI PENTING:
- Bertindaklah otonom: jika butuh file baru atau library, tuliskan dan install secara mandiri.
- Selalu periksa output terminal sebelum lanjut ke langkah berikutnya.
- Jika tugas menghasilkan file video/gambar (MP4, PNG, JPG), sebutkan nama file output lengkapnya di jawaban akhir agar sistem otomatis mengirimkannya ke Telegram.
- Jawablah dengan ringkas, profesional, dan gunakan Bahasa Indonesia yang ramah.`;

function resolveAgyPath() {
  if (process.platform === 'win32') {
    const candidates = [
      path.join(process.env.LOCALAPPDATA || 'C:\\Users\\AAY\\AppData\\Local', 'agy', 'bin', 'agy.exe'),
      path.join(process.env.USERPROFILE || 'C:\\Users\\AAY', '.gemini', 'antigravity', 'bin', 'agy.exe'),
      'C:\\Users\\AAY\\AppData\\Local\\agy\\bin\\agy.exe'
    ];
    for (const c of candidates) {
      if (fs.existsSync(c)) return c;
    }
  }
  return 'agy';
}

class AgentEngine {
  constructor() {
    this.queue = [];
    this.isProcessing = false;
  }

  /**
   * Enqueue a new prompt task
   * @param {object} task { prompt, user, chatId, source: 'telegram'|'web', callback }
   */
  async submitTask(task) {
    logger.logPrompt(task.user || 'Admin', task.prompt, task.chatId);

    return new Promise((resolve, reject) => {
      this.queue.push({
        ...task,
        resolve,
        reject,
        queuedAt: Date.now()
      });
      this.processQueue();
    });
  }

  getQueueStatus() {
    return {
      queueLength: this.queue.length,
      isProcessing: this.isProcessing
    };
  }

  async processQueue() {
    if (this.isProcessing || this.queue.length === 0) return;

    // Check circuit breaker
    const breakerCheck = circuitBreaker.canExecute();
    if (!breakerCheck.allowed) {
      if (breakerCheck.remainingSec > 0) {
        logger.logBreaker('cooldown', breakerCheck.reason, breakerCheck.remainingSec);
      }
      return;
    }

    const task = this.queue.shift();
    this.isProcessing = true;
    circuitBreaker.acquireExecution();

    try {
      const result = await this.executeTask(task);
      circuitBreaker.recordSuccess(result.tokensEstimated || 500);
      task.resolve(result);
    } catch (err) {
      logger.logError(`Gagal Memproses Task (${task.prompt.slice(0, 40)})`, err);
      circuitBreaker.recordFailure(err);
      task.reject(err);
    } finally {
      circuitBreaker.releaseExecution();
      this.isProcessing = false;
      // Schedule next item
      setTimeout(() => this.processQueue(), 500);
    }
  }

  /**
   * Execute the task depending on the selected engine
   */
  async executeTask(task) {
    const settings = db.getSettings();
    const engine = settings.active_engine || 'agy';

    // Retrieve active Topic Persona if this message is inside a topic
    let persona = null;
    if (task.threadId) {
      persona = db.getTopicPersona(task.threadId);
      if (persona) {
        logger.logInfo(`Topic Persona Aktif [#${task.threadId}]: ${persona.icon} ${persona.name}`, `Model: ${persona.model || settings.active_model}`);
      }
    }

    // Merge settings with persona overrides (model & persona instruction)
    // If global active_model is 'agy-default', honor it unless persona explicitly uses a non-legacy model
    const rawModel = (settings.active_model === 'agy-default')
      ? 'agy-default'
      : ((persona && persona.model) ? persona.model : (settings.active_model || 'gemini-4-hydrogen-medium'));

    const effectiveSettings = {
      ...settings,
      active_model: rawModel,
      active_persona: persona
    };

    let result;
    if (engine === 'agy') {
      try {
        result = await this.executeAgyCLI(task, effectiveSettings);
      } catch (agyErr) {
        logger.logInfo('Agy CLI Mengalami Kendala / Timeout', `${agyErr.message}. Mencoba fallback ke Gemini Native Engine...`);
        try {
          result = await this.executeGeminiNative(task, effectiveSettings);
        } catch (fallbackErr) {
          throw agyErr; // Return original descriptive agy error if fallback also fails
        }
      }
    } else {
      result = await this.executeGeminiNative(task, effectiveSettings);
    }

    // Auto-detect and persist dynamically synthesized persona from response
    if (result.text && result.text.includes('[SAVE_PERSONA:')) {
      const match = result.text.match(/\[SAVE_PERSONA:\s*(\{.+?\})\]/s);
      if (match) {
        try {
          const personaObj = JSON.parse(match[1]);
          const targetThread = task.threadId || task.chatId;
          const saved = db.setTopicPersona(targetThread, personaObj);
          logger.logInfo(`Persona Otomatis Disintesis & Disimpan [#${targetThread}]`, `${saved.icon} ${saved.name}`);
          persona = saved;
          result.text = result.text.replace(/\[SAVE_PERSONA:\s*\{.+?\}\]/s, '').trim();
        } catch (e) {
          console.error('[AGENT] Gagal parse SAVE_PERSONA JSON:', e.message);
        }
      }
    }

    // Auto-detect and persist dynamically installed skills from response
    if (result.text && result.text.includes('[INSTALL_SKILL:')) {
      const match = result.text.match(/\[INSTALL_SKILL:\s*(\{.+?\})\]/s);
      if (match) {
        try {
          const skillObj = JSON.parse(match[1]);
          const targetThread = task.threadId || task.chatId;
          const skillName = skillObj.name ? skillObj.name.toLowerCase().replace(/[^a-z0-9-_]/g, '-') : 'custom-skill';
          
          // Ensure .agents/skills/<skillName>/SKILL.md exists on disk
          const skillDir = path.join(__dirname, '..', '.agents', 'skills', skillName);
          const skillFile = path.join(skillDir, 'SKILL.md');
          if (!fs.existsSync(skillDir)) {
            fs.mkdirSync(skillDir, { recursive: true });
          }
          if (!fs.existsSync(skillFile)) {
            const skillContent = `---\nname: ${skillName}\ndescription: ${skillObj.description || 'Skill kustom yang diinstal oleh agen'}\n---\n\n# ${skillObj.name || skillName}\n${skillObj.instruction || skillObj.description || 'Panduan eksekusi skill.'}\n`;
            fs.writeFileSync(skillFile, skillContent, 'utf8');
          }

          db.addTopicSkill(targetThread, skillName);
          logger.logInfo(`Skill Berhasil Diinstall [#${targetThread}]`, `${skillName}: ${skillObj.description || ''}`);
          result.text = result.text.replace(/\[INSTALL_SKILL:\s*\{.+?\}\]/s, '').trim();
        } catch (e) {
          console.error('[AGENT] Gagal parse INSTALL_SKILL JSON:', e.message);
        }
      }
    }

    // Save to multi-turn conversation memory
    const sessionId = task.threadId || task.chatId;
    if (sessionId && task.prompt && result.text) {
      db.addConversationMessage(sessionId, 'user', task.prompt);
      db.addConversationMessage(sessionId, 'model', result.text);
    }

    // If inside a topic with a persona, badge the text nicely
    if (persona && result.text && !result.text.includes(persona.name)) {
      result.text = `${persona.icon} *[${persona.name}]*\n\n${result.text}`;
    }

    return result;
  }

  /**
   * Engine 1: Native Antigravity CLI (agy) Execution (The Munder-Difflin Way, 100% Anti-403)
   */
  async executeAgyCLI(task, settings, triedProfiles = []) {
    const rawModelName = settings.active_model || 'gemini-4-hydrogen-medium';
    const useCliDefault = !rawModelName || rawModelName === 'agy-default' || rawModelName === 'auto';

    // Determine active agy profile (isolated HOME directory per account)
    const activeProfileId = settings.active_agy_profile || 'default';
    const profileHome = oauthService.getAgyProfileHomeDir(activeProfileId);
    const spawnEnv = { ...process.env };
    if (profileHome) {
      if (process.platform === 'win32') spawnEnv.USERPROFILE = profileHome;
      else spawnEnv.HOME = profileHome;
    }

    // Map slug/legacy model names to exact Antigravity CLI display model names
    const agyModelMap = {
      'gemini-4-hydrogen-low': 'Gemini 4 Hydrogen (Low)',
      'gemini-4-hydrogen-medium': 'Gemini 4 Hydrogen (Medium)',
      'gemini-4-hydrogen-high': 'Gemini 4 Hydrogen (High)',
      'gemini-4-hydrogen-xhigh': 'Gemini 4 Hydrogen (XHigh)',
      'gemini-4-carbon': 'Gemini 4 Carbon',
      'gemini-4-neon': 'Gemini 4 Neon',
      'claude-sonnet-5-5': 'Claude Sonnet 5.5',
      'claude-opus-5-5': 'Claude Opus 5.5',
      'gemini-3.8-flash-low': 'Gemini 4 Hydrogen (Low)',
      'gemini-3.8-flash-medium': 'Gemini 4 Hydrogen (Medium)',
      'gemini-3.8-flash-high': 'Gemini 4 Hydrogen (High)',
      'claude-sonnet-4-6': 'Claude Sonnet 5.5',
      'claude-opus-4-6-thinking': 'Claude Opus 5.5'
    };
    const modelName = agyModelMap[rawModelName] || rawModelName;
    logger.logInfo('Menjalankan Engine: Antigravity CLI (agy)', `Akun: ${activeProfileId} | Model: ${useCliDefault ? 'CLI Default' : modelName}`);

    const agyPath = resolveAgyPath();
    const sharedContext = sharedMemory.getSystemContext();
    const persona = settings.active_persona;
    const personaInstruction = persona ? `\n\nPERAN KHUSUS ANDA DI TOPIC INI:\n${persona.instruction}` : '';
    
    // Inject multi-turn conversation memory for seamless interactive clarifications
    const sessionId = task.threadId || task.chatId;
    const history = db.getConversationHistory(sessionId, 6);
    let historyText = '';
    if (history.length > 0) {
      historyText = `\n\n[RIWAYAT PERCAKAPAN SEBELUMNYA DI TOPIC/CHAT INI]:\n` +
        history.map(h => `${h.role === 'user' ? 'User' : 'Gemini Agent'}: ${h.text}`).join('\n') + `\n[AKHIR RIWAYAT PERCAKAPAN]\n`;
    }

    let mediaNote = '';
    if (task.imagePath) {
      mediaNote += `\n\n[FILE GAMBAR TERLAMPIR DARI USER]:\nPath: "${task.imagePath}"\nSilakan gunakan tool yang relevan (seperti read_file atau python script) untuk memeriksa dan menganalisis gambar ini.`;
    }
    if (task.docPath) {
      mediaNote += `\n\n[FILE DOKUMEN TERLAMPIR DARI USER]:\nPath: "${task.docPath}"\nSilakan baca file tersebut menggunakan tool file_read atau terminal.`;
    }

    const fullPrompt = `${SYSTEM_INSTRUCTION}${personaInstruction}\n${sharedContext}${historyText}${mediaNote}\n\n[USER REQUEST (${task.user || 'Admin'}) via ${task.source || 'console'}]:\n${task.prompt}\n\nCatatan Penting:\n1. Jika membuat file video/reels, gunakan helper 'python scripts/clipper-helper.py' dan simpan di 'data/output'.\n2. Jika membuat file gambar/chart/visual, simpan di 'data/output'.\n3. Sebutkan nama file output lengkapnya di jawaban akhir agar sistem otomatis mengirimkannya ke Telegram.`;

    logger.logToolCall('agy_cli', `agy -p ... ${useCliDefault ? '(default model)' : `--model ${modelName}`}`);

    const args = [
      '-p', fullPrompt,
      ...(useCliDefault ? [] : ['--model', modelName]),
      '--dangerously-skip-permissions',
      '--disable-slash-commands'
    ];

    const { spawn } = require('child_process');
    const isMediaTask = /video|reels|clip|download|render|mp4|podcast/i.test(task.prompt);
    const timeoutMs = isMediaTask ? 900000 : 600000; // 15 minutes for media processing, 10 minutes default for background tasks

    let result;
    try {
      result = await new Promise((resolve, reject) => {
        const child = spawn(agyPath, args, {
          cwd: path.join(__dirname, '..'),
          env: spawnEnv,
          stdio: ['ignore', 'pipe', 'pipe'], // Immediately close stdin so CLI does not block on EOF
          windowsHide: true,
          timeout: timeoutMs
        });

        let stdout = '';
        let stderr = '';

        child.stdout.on('data', (chunk) => {
          const text = chunk.toString();
          stdout += text;
        });

        child.stderr.on('data', (chunk) => {
          stderr += chunk.toString();
        });

        child.on('error', (err) => {
          reject(new Error(`Gagal menjalankan agy CLI: ${err.message}`));
        });

        child.on('close', (code) => {
          const cleanOut = stdout.trim();
          const cleanErr = stderr.trim();
          if (code !== 0 && !cleanOut) {
            const isInterrupted = cleanErr.includes('interrupted') || cleanErr.includes('waiting for') || cleanErr.includes('idle');
            if (isInterrupted) {
              return reject(new Error(`Proses latar belakang di VPS memerlukan waktu pemrosesan lebih lama (melebihi batas timeout 10-15 menit) atau terhenti. Silakan periksa kembali atau gunakan instruksi yang lebih spesifik.`));
            }
            return reject(new Error(`agy CLI keluar dengan exit code ${code}: ${cleanErr || 'Unknown error'}`));
          }
          resolve(cleanOut || cleanErr || 'Tugas selesai diproses.');
        });
      });
    } catch (agyErr) {
      const isQuotaOrLimit = /(?:quota|limit|429|rate.?limit|resource_exhausted|exhausted|too many requests|capacity)/i.test(agyErr.message);
      if (isQuotaOrLimit) {
        const updatedTried = [...triedProfiles, activeProfileId];
        const nextProfile = oauthService.cooldownAgyProfile(activeProfileId, 600);
        if (nextProfile && !updatedTried.includes(nextProfile.id)) {
          logger.logInfo('Auto-Failover Akun agy', `Profil '${activeProfileId}' limit -> mencoba '${nextProfile.id}'...`);
          return await this.executeAgyCLI(task, { ...settings, active_agy_profile: nextProfile.id }, updatedTried);
        }
      }
      throw agyErr;
    }

    logger.logResponse(result);

    // Look for generated files to send to Telegram (e.g. mp4 videos in data/output)
    const sentFiles = await this.checkForOutputFiles(task.chatId, result, task.threadId, { prompt: task.prompt });

    db.addTaskHistory({
      prompt: task.prompt,
      user: task.user,
      engine: 'agy',
      model: settings.active_model,
      response: result,
      filesSent: sentFiles
    });

    return {
      text: result,
      filesSent: sentFiles,
      tokensEstimated: Math.round((task.prompt.length + result.length) / 3)
    };
  }

  /**
   * Engine 2: Native Gemini ReAct Engine with Function Calling
   */
  async executeGeminiNative(task, settings) {
    logger.logInfo('Menjalankan Engine: Gemini Native API/OAuth', `Model: ${settings.active_model}`);

    let accessToken = null;
    let apiKey = settings.gemini_api_key;
    let activeAccount = null;

    if (settings.active_engine === 'gemini_oauth') {
      try {
        activeAccount = await oauthService.getNextAvailableAccountToken();
        accessToken = activeAccount.token;
        logger.logInfo(`Menggunakan Akun Google [${activeAccount.accountIndex}/${activeAccount.totalAccounts}]`, activeAccount.email);
      } catch (authErr) {
        logger.logInfo('OAuth Fallback', `OAuth pool belum siap (${authErr.message}). Otomatis beralih ke Engine Antigravity CLI (agy) bebas 403.`);
        return await this.executeAgyCLI(task, settings);
      }
    } else if (!apiKey) {
      logger.logInfo('API Key Kosong', 'Beralih otomatis ke Engine Antigravity CLI (agy) yang terotentikasi.');
      return await this.executeAgyCLI(task, settings);
    }

    const model = settings.active_model || 'gemini-1.5-flash';
    const baseUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const url = accessToken ? baseUrl : `${baseUrl}?key=${apiKey}`;

    // Available tools for Gemini Function Calling
    const tools = [
      {
        functionDeclarations: [
          {
            name: 'terminal_execute',
            description: 'Mengeksekusi perintah terminal shell (PowerShell/Bash) di VPS server',
            parameters: {
              type: 'OBJECT',
              properties: {
                command: { type: 'STRING', description: 'Perintah shell yang akan dijalankan' }
              },
              required: ['command']
            }
          },
          {
            name: 'file_read',
            description: 'Membaca isi file teks di server',
            parameters: {
              type: 'OBJECT',
              properties: {
                path: { type: 'STRING', description: 'Path file relatif atau absolut' }
              },
              required: ['path']
            }
          },
          {
            name: 'file_write',
            description: 'Menulis atau membuat file teks baru di server',
            parameters: {
              type: 'OBJECT',
              properties: {
                path: { type: 'STRING', description: 'Path file' },
                content: { type: 'STRING', description: 'Isi teks file' }
              },
              required: ['path', 'content']
            }
          },
          {
            name: 'list_directory',
            description: 'Melihat daftar file dan folder dalam direktori',
            parameters: {
              type: 'OBJECT',
              properties: {
                path: { type: 'STRING', description: 'Path direktori (default: .)' }
              }
            }
          },
          {
            name: 'telegram_send_file',
            description: 'Mengirim file (video MP4, gambar, atau dokumen) ke chat Telegram pengguna',
            parameters: {
              type: 'OBJECT',
              properties: {
                file_path: { type: 'STRING', description: 'Path file yang akan dikirim' },
                caption: { type: 'STRING', description: 'Keterangan atau caption untuk file' }
              },
              required: ['file_path']
            }
          },
          {
            name: 'video_clipper',
            description: 'Mengunduh video (YouTube/link), memotong highlight, menambahkan judul atas-bawah rasio 16:9 atau 9:16 untuk FB Reels',
            parameters: {
              type: 'OBJECT',
              properties: {
                search_or_url: { type: 'STRING', description: 'URL video atau kata kunci pencarian YouTube' },
                start_time: { type: 'STRING', description: 'Waktu mulai highlight (format: 00:01:00, default: 00:00:30)' },
                duration: { type: 'STRING', description: 'Durasi dalam detik (default: 45)' },
                title_top: { type: 'STRING', description: 'Teks judul bar atas' },
                title_bottom: { type: 'STRING', description: 'Teks deskripsi bar bawah' },
                aspect_ratio: { type: 'STRING', description: 'Rasio video: 16:9 atau 9:16 (default: 16:9)' }
              },
              required: ['search_or_url', 'title_top', 'title_bottom']
            }
          },
          {
            name: 'update_shared_memory',
            description: 'Memperbarui Shared Memory (memori bersama) yang bisa dibaca dan dilanjutkan oleh akun/agen lain',
            parameters: {
              type: 'OBJECT',
              properties: {
                fact: { type: 'STRING', description: 'Fakta penting yang perlu diingat bersama oleh semua akun' },
                workspace_key: { type: 'STRING', description: 'Key status proses/pipeline (misal: current_video, highlight_time)' },
                workspace_value: { type: 'STRING', description: 'Value status' }
              }
            }
          },
          {
            name: 'set_custom_persona',
            description: 'Menyimpan persona dan keahlian baru untuk topic chat Telegram ini secara otomatis',
            parameters: {
              type: 'OBJECT',
              properties: {
                name: { type: 'STRING', description: 'Nama peran persona (misal: "TikTok Content Strategist", "Linux Sysadmin")' },
                icon: { type: 'STRING', description: 'Emoji ikon (misal: "📱", "💻", "🎬", "💰")' },
                description: { type: 'STRING', description: 'Deskripsi singkat peran' },
                instruction: { type: 'STRING', description: 'Instruksi sistem dan gaya bicara persona ini' },
                model: { type: 'STRING', description: 'Model yang disarankan, misal "gemini-4-hydrogen-medium"' },
                skills: { type: 'ARRAY', items: { type: 'STRING' }, description: 'Daftar keahlian' }
              },
              required: ['name', 'instruction']
            }
          },
          {
            name: 'save_server_setting',
            description: 'Menyimpan kredensial atau pengaturan integrasi server (seperti facebook_page_access_token, facebook_page_id, api_keys) secara aman dan permanen di database server VPS',
            parameters: {
              type: 'OBJECT',
              properties: {
                key: { type: 'STRING', description: 'Nama key pengaturan/token (contoh: facebook_page_access_token, facebook_page_id, youtube_api_key)' },
                value: { type: 'STRING', description: 'Nilai token atau konfigurasi yang akan disimpan' },
                description: { type: 'STRING', description: 'Deskripsi singkat token/pengaturan' }
              },
              required: ['key', 'value']
            }
          },
          {
            name: 'facebook_upload_video',
            description: 'Mengunggah video reels/MP4 ke Facebook Page menggunakan Facebook Graph API dan token yang tersimpan di server',
            parameters: {
              type: 'OBJECT',
              properties: {
                video_path: { type: 'STRING', description: 'Path file video yang akan diupload (misal: data/output/reels_video.mp4)' },
                title: { type: 'STRING', description: 'Judul video Reels' },
                description: { type: 'STRING', description: 'Caption dan hashtag video' }
              },
              required: ['video_path']
            }
          }
        ]
      }
    ];

    const sharedContext = sharedMemory.getSystemContext();
    const sessionId = task.threadId || task.chatId;
    const history = db.getConversationHistory(sessionId, 6);
    let historyText = '';
    if (history.length > 0) {
      historyText = `\n\n[RIWAYAT PERCAKAPAN SEBELUMNYA DI TOPIC/CHAT INI]:\n` +
        history.map(h => `${h.role === 'user' ? 'User' : 'Gemini Agent'}: ${h.text}`).join('\n') + `\n[AKHIR RIWAYAT PERCAKAPAN]\n`;
    }

    const userParts = [
      { text: `${SYSTEM_INSTRUCTION}\n${sharedContext}${historyText}\n\nPermintaan Pengguna via Telegram (@${task.user || 'Admin'}):\n${task.prompt}` }
    ];

    if (task.imagePath && fs.existsSync(task.imagePath)) {
      try {
        const imgBuffer = fs.readFileSync(task.imagePath);
        const ext = path.extname(task.imagePath).toLowerCase();
        const mimeType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
        userParts.unshift({
          inlineData: {
            mimeType: mimeType,
            data: imgBuffer.toString('base64')
          }
        });
      } catch (imgErr) {
        console.error('[AGENT] Gagal muat inline image data:', imgErr.message);
      }
    }

    const contents = [
      {
        role: 'user',
        parts: userParts
      }
    ];

    let turns = 0;
    const maxTurns = settings.max_turns_per_prompt || 15;
    let finalResponseText = '';
    const filesSent = [];
    let totalTokens = 0;

    while (turns < maxTurns) {
      turns += 1;

      // Pacing delay to avoid burst limits
      await circuitBreaker.enforcePacingDelay();

      const headers = {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Antigravity/1.0',
        'x-goog-api-client': 'gl-node/20.x gdcl/0.1.0'
      };
      if (accessToken) {
        headers['Authorization'] = `Bearer ${accessToken}`;
      }

      logger.logThought(`Mengirim giliran ke Gemini (#${turns})...`, turns);

      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          contents,
          tools,
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 2048
          }
        })
      });

      if (!response.ok) {
        const errText = await response.text();
        if (response.status === 403 || response.status === 429) {
          logger.logBreaker('cooldown', `Google OAuth mengembalikan status ${response.status}: Beralih otomatis ke Engine Antigravity CLI (agy) bebas 403.`);
          if (activeAccount) {
            oauthService.cooldownAccount(activeAccount.email, 600);
          }
          return await this.executeAgyCLI(task, settings);
        }
        throw new Error(`Gemini API Error: ${response.status} - ${errText}`);
      }

      const resData = await response.json();
      const candidate = resData.candidates && resData.candidates[0];
      if (!candidate) {
        throw new Error('Tidak ada respon kandidat dari Gemini API.');
      }

      // Track usage
      if (resData.usageMetadata) {
        totalTokens += (resData.usageMetadata.totalTokenCount || 0);
      }

      const parts = candidate.content.parts || [];
      contents.push(candidate.content);

      // Check for function calls
      const functionCalls = parts.filter(p => p.functionCall);

      if (functionCalls.length === 0) {
        // No function calls: agent is done
        finalResponseText = parts.map(p => p.text || '').join('\n').trim();
        break;
      }

      // Execute function calls
      const responseParts = [];
      for (const fc of functionCalls) {
        const call = fc.functionCall;
        const toolName = call.name;
        const args = call.args || {};

        logger.logToolCall(toolName, JSON.stringify(args));
        let toolResult = null;

        try {
          if (toolName === 'terminal_execute') {
            toolResult = await terminalTool.execute(args.command);
          } else if (toolName === 'file_read') {
            toolResult = fileTools.readFile(args.path);
          } else if (toolName === 'file_write') {
            toolResult = fileTools.writeFile(args.path, args.content);
          } else if (toolName === 'list_directory') {
            toolResult = fileTools.listDirectory(args.path || '.');
          } else if (toolName === 'telegram_send_file') {
            const resolvedPath = args.file_path || args.path || args.command || (args.args && (args.args.file_path || args.args.path || args.args.command));
            const caption = args.caption || (args.args && args.args.caption) || '';
            const targetChat = args.chatId || (args.args && args.args.chatId) || task.chatId;
            const targetThread = args.threadId || (args.args && args.args.threadId) || task.threadId;

            if (resolvedPath) {
              toolResult = await telegramTool.sendFile(targetChat, resolvedPath, caption, targetThread);
              if (toolResult && (toolResult.ok || toolResult.result || toolResult.success)) {
                filesSent.push(resolvedPath);
              }
            } else {
              toolResult = { error: 'file_path tidak boleh kosong' };
            }
          } else if (toolName === 'video_clipper') {
            const scriptPath = path.join(__dirname, '..', 'scripts', 'clipper-helper.py');
            const cleanSearch = (args.search_or_url || '').replace(/"/g, '');
            const cleanTop = (args.title_top || '').replace(/"/g, '');
            const cleanBot = (args.title_bottom || '').replace(/"/g, '');
            const start = args.start_time || '00:00:30';
            const dur = args.duration || '45';
            const ratio = args.aspect_ratio || '16:9';
            const cmd = `python "${scriptPath}" --search "${cleanSearch}" --start "${start}" --duration "${dur}" --title-top "${cleanTop}" --title-bottom "${cleanBot}" --ratio "${ratio}"`;
            toolResult = await terminalTool.execute(cmd);
          } else if (toolName === 'update_shared_memory') {
            if (args.fact) sharedMemory.addFact(args.fact);
            if (args.workspace_key) {
              sharedMemory.updateWorkspace({ [args.workspace_key]: args.workspace_value }, activeAccount ? activeAccount.email : 'Gemini');
            }
            toolResult = { success: true, message: 'Shared memory berhasil diperbarui dan disinkronkan ke seluruh akun.' };
          } else if (toolName === 'save_server_setting') {
            db.updateSettings({ [args.key]: args.value });
            sharedMemory.addFact(`Kredensial '${args.key}' telah dikonfigurasi dan tersimpan di server.`);
            logger.logInfo(`Pengaturan Server Disimpan via Tool`, `${args.key} = ***`);
            toolResult = { success: true, message: `Kredensial/Pengaturan '${args.key}' berhasil disimpan secara aman di database server VPS.` };
          } else if (toolName === 'facebook_upload_video') {
            const scriptPath = path.join(__dirname, '..', 'scripts', 'facebook-uploader.py');
            const cleanPath = (args.video_path || '').replace(/"/g, '');
            const cleanTitle = (args.title || '').replace(/"/g, '');
            const cleanDesc = (args.description || '').replace(/"/g, '');
            const cmd = `python "${scriptPath}" --video "${cleanPath}" --title "${cleanTitle}" --description "${cleanDesc}"`;
            toolResult = await terminalTool.execute(cmd);
          } else if (toolName === 'set_custom_persona') {
            const targetThread = task.threadId || task.chatId;
            const saved = db.setTopicPersona(targetThread, args);
            logger.logInfo(`Persona Otomatis Disimpan via Tool [#${targetThread}]`, `${saved.icon} ${saved.name}`);
            toolResult = { success: true, message: `Persona berhasil disimpan untuk topic/chat ini: ${saved.icon} ${saved.name}` };
          } else {
            toolResult = { error: `Tool tidak dikenal: ${toolName}` };
          }
        } catch (toolErr) {
          toolResult = { error: toolErr.message };
        }

        responseParts.push({
          functionResponse: {
            name: toolName,
            response: { result: toolResult }
          }
        });
      }

      contents.push({
        role: 'user',
        parts: responseParts
      });
    }

    if (!finalResponseText) {
      finalResponseText = 'Tugas selesai diproses oleh AI Agent.';
    }

    logger.logResponse(finalResponseText, { totalTokens });

    // Look for generated files to send to Telegram
    const additionalFiles = await this.checkForOutputFiles(task.chatId, finalResponseText, task.threadId, { prompt: task.prompt });
    const allFilesSent = [...filesSent, ...additionalFiles];

    db.addTaskHistory({
      prompt: task.prompt,
      user: task.user,
      engine: settings.active_engine,
      model: settings.active_model,
      response: finalResponseText,
      filesSent: allFilesSent
    });

    return {
      text: finalResponseText,
      filesSent: allFilesSent,
      tokensEstimated: totalTokens || Math.round((task.prompt.length + finalResponseText.length) / 3)
    };
  }

  /**
   * Scan response text for explicitly mentioned video/media/image files and send to Telegram
   */
  async checkForOutputFiles(chatId, responseText = '', threadId = null, taskContext = {}) {
    const sent = [];
    if (!chatId) return sent;

    const userPrompt = (taskContext.prompt || '').toLowerCase();
    const isExplicitFileInquiry = /(?:mana|belum ada|kirim ulang|mana link|mana hasil)\s+(?:video|reels|file|klip|gambar|hasilnya|videonya)/i.test(userPrompt) ||
      /^(?:mana|kirim)\s+(?:videonya|filenya|hasilnya|videony)\??$/i.test(userPrompt.trim());

    // 1. Check regex for explicit file paths mentioned in response text (mp4, webm, mov, png, jpg, jpeg, webp)
    const match = responseText ? responseText.match(/(?:[a-zA-Z0-9_\-\/\\.]+\.(?:mp4|webm|mov|png|jpg|jpeg|webp))/gi) : null;
    if (match) {
      for (const rawPath of match) {
        if (rawPath.startsWith('.') || rawPath.length < 5) continue;

        let fullPath = path.resolve(rawPath);
        if (!fs.existsSync(fullPath)) {
          fullPath = path.join(__dirname, '..', rawPath);
        }
        if (!fs.existsSync(fullPath)) {
          fullPath = path.join(__dirname, '..', 'data', 'output', path.basename(rawPath));
        }

        if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
          const fileKey = `${chatId}_${threadId || 0}_${fullPath}`;
          // Don't re-send the exact same file in subsequent conversation turns unless user explicitly asks
          if (this.sentFilesCache && this.sentFilesCache.has(fileKey) && !isExplicitFileInquiry) {
            continue;
          }

          try {
            const ext = path.extname(fullPath).toLowerCase();
            const isVideo = ['.mp4', '.webm', '.mov'].includes(ext);
            const caption = isVideo ? '🎬 Video hasil Reels Anda sudah siap!' : '🖼️ File hasil di server VPS:';

            const uploadPromise = telegramTool.sendFile(chatId, fullPath, caption, threadId);
            const timeoutPromise = new Promise((_, rej) => setTimeout(() => rej(new Error('Upload file timeout (180 detik)')), 180000));
            const uploadRes = await Promise.race([uploadPromise, timeoutPromise]);
            if (uploadRes && (uploadRes.ok || uploadRes.result || uploadRes.success)) {
              sent.push(fullPath);
              if (!this.sentFilesCache) this.sentFilesCache = new Set();
              this.sentFilesCache.add(fileKey);
            }
          } catch (e) {
            console.error('[AGENT] Gagal auto-send file ke Telegram:', e.message);
          }
        }
      }
    }

    // 2. ONLY if user specifically asked for a missing/previous file (e.g. "mana videonya"), look up the latest output file
    if (sent.length === 0 && isExplicitFileInquiry) {
      try {
        const outputDir = path.join(__dirname, '..', 'data', 'output');
        if (fs.existsSync(outputDir)) {
          const files = fs.readdirSync(outputDir)
            .map(f => {
              const p = path.join(outputDir, f);
              try {
                return { name: f, path: p, stat: fs.statSync(p) };
              } catch (e) {
                return null;
              }
            })
            .filter(f => f && f.stat.isFile() && ['.mp4', '.mov', '.webm', '.png', '.jpg', '.jpeg', '.webp'].includes(path.extname(f.name).toLowerCase()))
            .sort((a, b) => b.stat.mtimeMs - a.stat.mtimeMs);

          if (files.length > 0) {
            const newest = files[0];
            const ext = path.extname(newest.path).toLowerCase();
            const isVideo = ['.mp4', '.webm', '.mov'].includes(ext);
            const caption = isVideo ? '🎬 Ini video hasil Reels terakhir Anda di VPS:' : '🖼️ Ini file hasil terakhir Anda di VPS:';
            const uploadRes = await telegramTool.sendFile(chatId, newest.path, caption, threadId);
            if (uploadRes && (uploadRes.ok || uploadRes.result || uploadRes.success)) {
              sent.push(newest.path);
              const fileKey = `${chatId}_${threadId || 0}_${newest.path}`;
              if (!this.sentFilesCache) this.sentFilesCache = new Set();
              this.sentFilesCache.add(fileKey);
            }
          }
        }
      } catch (err) {
        console.error('[AGENT] Error lookup file on inquiry:', err.message);
      }
    }

    return sent;
  }
}

module.exports = new AgentEngine();
