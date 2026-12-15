import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const GAMES_DIR = path.join(ROOT_DIR, 'juegos');
const CATALOG_OVERRIDES_PATH = path.join(GAMES_DIR, 'catalogo.json');
const OUTPUT_HTML = path.join(ROOT_DIR, 'index.html');
const NOJEKYLL_PATH = path.join(ROOT_DIR, '.nojekyll');

const PALETTE = [
  '#f97316', // naranja
  '#10b981', // verde
  '#3b82f6', // azul
  '#ec4899', // rosa
  '#8b5cf6', // morado
  '#eab308', // amarillo
  '#14b8a6', // turquesa
];

function decodeHtmlEntities(str = '') {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .trim();
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function extractMeta(html, name) {
  const regex1 = new RegExp(
    `<meta[^>]*name=["']${name}["'][^>]*content=["']([^"']+)["'][^>]*>`,
    'i'
  );
  const regex2 = new RegExp(
    `<meta[^>]*content=["']([^"']+)["'][^>]*name=["']${name}["'][^>]*>`,
    'i'
  );
  const match = html.match(regex1) || html.match(regex2);
  return match ? decodeHtmlEntities(match[1]) : '';
}

function extractTitle(html, fallbackSlug) {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (match && match[1].trim()) {
    return decodeHtmlEntities(match[1].replace(/\s+/g, ' '));
  }
  return fallbackSlug
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function guessEmoji(title, asignatura) {
  const text = `${title} ${asignatura}`.toLowerCase();
  if (text.includes('vestidor') || text.includes('adjetiv')) return '👕';
  if (text.includes('jungla') || text.includes('posesiv')) return '🌴';
  if (text.includes('sinónim') || text.includes('sinonim')) return '🧩';
  if (text.includes('antónim') || text.includes('antonim')) return '🔄';
  if (text.includes('convivencia') || text.includes('asertiv')) return '🤝';
  if (text.includes('mate') || text.includes('cálculo') || text.includes('número')) return '🔢';
  if (text.includes('ciencia') || text.includes('natur')) return '🔬';
  if (text.includes('inglés') || text.includes('english')) return '🇬🇧';
  if (text.includes('lengua') || text.includes('gramática') || text.includes('ortograf')) return '📚';
  return '🎮';
}

function guessSubject(title) {
  const t = title.toLowerCase();
  if (
    t.includes('adjetiv') ||
    t.includes('posesiv') ||
    t.includes('sinónim') ||
    t.includes('sinonim') ||
    t.includes('lengua') ||
    t.includes('ortograf') ||
    t.includes('sustantiv') ||
    t.includes('verbo')
  ) {
    return 'Lengua';
  }
  if (t.includes('convivencia') || t.includes('emoci')) return 'Convivencia';
  if (t.includes('mate') || t.includes('suma') || t.includes('fracci') || t.includes('multipli')) return 'Matemáticas';
  return 'General';
}

function loadOverrides() {
  if (!fs.existsSync(CATALOG_OVERRIDES_PATH)) return {};
  try {
    return JSON.parse(fs.readFileSync(CATALOG_OVERRIDES_PATH, 'utf8'));
  } catch (err) {
    console.warn('No se pudo leer juegos/catalogo.json:', err.message);
    return {};
  }
}

function discoverGames() {
  if (!fs.existsSync(GAMES_DIR)) {
    fs.mkdirSync(GAMES_DIR, { recursive: true });
  }
  const overrides = loadOverrides();
  const entries = fs.readdirSync(GAMES_DIR, { withFileTypes: true });
  const games = [];

  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name === 'catalogo.json') continue;

    let slug = '';
    let htmlPath = '';
    let href = '';
    let tipo = 'HTML5';

    if (entry.isFile() && entry.name.toLowerCase().endsWith('.html')) {
      slug = entry.name.replace(/\.html$/i, '');
      htmlPath = path.join(GAMES_DIR, entry.name);
      href = `juegos/${encodeURIComponent(entry.name)}`;
    } else if (entry.isDirectory()) {
      const candidate = path.join(GAMES_DIR, entry.name, 'index.html');
      if (fs.existsSync(candidate)) {
        slug = entry.name;
        htmlPath = candidate;
        href = `juegos/${encodeURIComponent(entry.name)}/`;
        tipo = 'App Web';
      }
    }

    if (!htmlPath) continue;

    const rawHtml = fs.readFileSync(htmlPath, 'utf8');
    const override = overrides[slug] || {};
    const title = override.title || extractTitle(rawHtml, slug);
    const asignatura = override.asignatura || extractMeta(rawHtml, 'asignatura') || guessSubject(title);
    const curso = override.curso || extractMeta(rawHtml, 'curso') || 'Primaria';
    const description =
      override.description ||
      extractMeta(rawHtml, 'description') ||
      'Juego educativo interactivo listo para tablet, ordenador o pizarra digital.';
    const emoji = override.emoji || extractMeta(rawHtml, 'emoji') || guessEmoji(title, asignatura);
    const metaEstado = extractMeta(rawHtml, 'estado').toLowerCase();
    const enConstruccion =
      typeof override.enConstruccion === 'boolean'
        ? override.enConstruccion
        : metaEstado === 'en-construccion' || metaEstado === 'wip';
    const stat = fs.statSync(htmlPath);

    games.push({
      slug,
      title,
      description,
      asignatura,
      curso,
      emoji,
      href,
      tipo,
      enConstruccion,
      updatedAt: stat.mtime.toISOString().slice(0, 10),
    });
  }

  games.sort((a, b) => a.title.localeCompare(b.title, 'es'));
  games.forEach((g, idx) => {
    const override = overrides[g.slug] || {};
    g.color = override.color || PALETTE[idx % PALETTE.length];
  });

  return games;
}

function renderHtml(games) {
  const publicGames = games.filter((g) => !g.enConstruccion);
  const wipGames = games.filter((g) => g.enConstruccion);
  const subjects = [
    'Todas',
    ...Array.from(new Set(publicGames.map((g) => g.asignatura))).sort((a, b) => a.localeCompare(b, 'es')),
  ];
  const publicGamesJson = JSON.stringify(publicGames);
  const wipGamesJson = JSON.stringify(wipGames);

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Juegos de Clase — Portal Educativo</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Nunito:wght@500;700;800&display=swap" rel="stylesheet" />
  <script src="https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js"></script>
  <style>
    :root {
      --bg: #fffbf2;
      --ink: #1e293b;
      --muted: #64748b;
      --card: #ffffff;
      --border: #1e293b;
      --accent: #f97316;
      --accent-dark: #c2410c;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: 'Nunito', system-ui, sans-serif;
      color: var(--ink);
      background:
        radial-gradient(circle at 12% 10%, #fef3c7 0%, transparent 32%),
        radial-gradient(circle at 88% 14%, #dbeafe 0%, transparent 30%),
        var(--bg);
      min-height: 100vh;
      display: flex;
      flex-direction: column;
    }
    header {
      max-width: 1120px;
      width: 100%;
      margin: 0 auto;
      padding: 2rem 1.25rem 1.25rem;
      text-align: center;
    }
    .badge-top {
      display: inline-block;
      background: #fef08a;
      border: 2.5px solid var(--border);
      border-radius: 999px;
      padding: 0.3rem 0.9rem;
      font-weight: 800;
      font-size: 0.85rem;
      box-shadow: 0 3px 0 var(--border);
      margin-bottom: 0.8rem;
    }
    h1 {
      font-family: 'Fredoka', sans-serif;
      font-size: clamp(2rem, 5vw, 3.1rem);
      margin: 0 0 0.5rem;
      line-height: 1.1;
    }
    .subtitle {
      color: var(--muted);
      font-size: 1.05rem;
      margin: 0 auto 1.5rem;
      max-width: 620px;
    }
    .controls {
      max-width: 1120px;
      width: 100%;
      margin: 0 auto 1.5rem;
      padding: 0 1.25rem;
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      align-items: center;
      justify-content: space-between;
    }
    .pills {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    .pill {
      font-family: 'Fredoka', sans-serif;
      font-size: 0.95rem;
      padding: 0.45rem 1rem;
      border-radius: 999px;
      border: 2.5px solid var(--border);
      background: #fff;
      cursor: pointer;
      box-shadow: 0 3px 0 var(--border);
      transition: transform 0.1s, background 0.15s;
    }
    .pill:active { transform: translateY(2px); box-shadow: 0 1px 0 var(--border); }
    .pill.active { background: #fde047; }
    .search-box {
      flex: 1 1 220px;
      max-width: 300px;
      padding: 0.55rem 1rem;
      border-radius: 999px;
      border: 2.5px solid var(--border);
      font-family: inherit;
      font-size: 0.95rem;
      font-weight: 700;
      background: #fff;
      outline: none;
    }
    main {
      max-width: 1120px;
      width: 100%;
      margin: 0 auto 2.5rem;
      padding: 0 1.25rem;
      flex: 1;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
      gap: 1.35rem;
    }
    .card {
      background: var(--card);
      border: 3px solid var(--border);
      border-radius: 1.5rem;
      box-shadow: 0 6px 0 var(--border);
      overflow: hidden;
      display: flex;
      flex-direction: column;
      transition: transform 0.15s ease;
    }
    .card:hover { transform: translateY(-3px); }
    .card-banner {
      padding: 1.25rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 3px solid var(--border);
      color: #fff;
    }
    .card-emoji {
      font-size: 2.5rem;
      background: rgba(255, 255, 255, 0.92);
      border: 2.5px solid var(--border);
      border-radius: 1rem;
      width: 60px;
      height: 60px;
      display: grid;
      place-items: center;
      box-shadow: 0 3px 0 var(--border);
    }
    .card-tags {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 0.35rem;
    }
    .tag {
      background: rgba(255, 255, 255, 0.95);
      color: var(--ink);
      border: 2px solid var(--border);
      border-radius: 999px;
      padding: 0.15rem 0.65rem;
      font-size: 0.78rem;
      font-weight: 800;
    }
    .card-body {
      padding: 1.15rem 1.25rem 1.25rem;
      display: flex;
      flex-direction: column;
      flex: 1;
    }
    .card-title {
      font-family: 'Fredoka', sans-serif;
      font-size: 1.35rem;
      margin: 0 0 0.45rem;
    }
    .card-desc {
      color: var(--muted);
      font-size: 0.95rem;
      line-height: 1.45;
      margin: 0 0 1.2rem;
      flex: 1;
    }
    .card-actions {
      display: flex;
      gap: 0.5rem;
      flex-wrap: wrap;
    }
    .btn {
      font-family: 'Fredoka', sans-serif;
      font-size: 0.95rem;
      border: 2.5px solid var(--border);
      border-radius: 0.9rem;
      padding: 0.55rem 0.9rem;
      cursor: pointer;
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.35rem;
      box-shadow: 0 3px 0 var(--border);
      transition: transform 0.1s;
    }
    .btn:active { transform: translateY(2px); box-shadow: 0 1px 0 var(--border); }
    .btn-play {
      flex: 1;
      background: #22c55e;
      color: #fff;
      text-shadow: 0 1px 0 rgba(0,0,0,0.25);
    }
    .btn-sec {
      background: #f8fafc;
      color: var(--ink);
    }
    .empty {
      text-align: center;
      background: #fff;
      border: 3px dashed #cbd5e1;
      border-radius: 1.5rem;
      padding: 2.5rem 1.5rem;
      color: var(--muted);
    }

    /* Sección En construcción abajo */
    .wip-footer-box {
      max-width: 1120px;
      width: 100%;
      margin: 0 auto 1.25rem;
      padding: 0 1.25rem;
      display: flex;
      justify-content: center;
    }
    .wip-trigger {
      display: inline-flex;
      align-items: center;
      gap: 0.65rem;
      background: repeating-linear-gradient(
        -45deg,
        #fef9c3,
        #fef9c3 10px,
        #fef08a 10px,
        #fef08a 20px
      );
      color: var(--ink);
      border: 2.5px solid var(--border);
      border-radius: 1.15rem;
      padding: 0.65rem 1.25rem;
      font-family: 'Fredoka', sans-serif;
      font-size: 1rem;
      cursor: pointer;
      box-shadow: 0 4px 0 var(--border);
      transition: transform 0.12s ease;
    }
    .wip-trigger:hover { transform: translateY(-2px); }
    .wip-trigger:active { transform: translateY(2px); box-shadow: 0 1px 0 var(--border); }
    .wip-count {
      background: #fff;
      border: 2px solid var(--border);
      border-radius: 999px;
      padding: 0.1rem 0.55rem;
      font-size: 0.82rem;
      font-weight: 800;
    }

    /* Modales */
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.68);
      display: none;
      place-items: center;
      padding: 1rem;
      z-index: 50;
      overflow-y: auto;
    }
    .modal-backdrop.open { display: grid; }
    .modal {
      background: #fff;
      border: 3px solid var(--border);
      border-radius: 1.5rem;
      box-shadow: 0 8px 0 var(--border);
      max-width: 400px;
      width: 100%;
      padding: 1.5rem;
      text-align: center;
    }
    .modal.modal-wide {
      max-width: 1040px;
      text-align: left;
      max-height: 88vh;
      display: flex;
      flex-direction: column;
      padding: 0;
      overflow: hidden;
    }
    .modal-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      padding: 1.1rem 1.4rem;
      background: #fef9c3;
      border-bottom: 3px solid var(--border);
    }
    .modal-header h2 {
      font-family: 'Fredoka', sans-serif;
      margin: 0;
      font-size: 1.4rem;
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }
    .modal-body-scroll {
      padding: 1.35rem;
      overflow-y: auto;
      background: #fffbf2;
    }
    .pin-form {
      display: flex;
      flex-direction: column;
      gap: 0.85rem;
      margin-top: 1rem;
    }
    .pin-input {
      width: 100%;
      padding: 0.75rem 1rem;
      font-family: 'Fredoka', sans-serif;
      font-size: 1.35rem;
      letter-spacing: 0.35em;
      text-align: center;
      border: 2.5px solid var(--border);
      border-radius: 0.9rem;
      outline: none;
    }
    .pin-error {
      color: #dc2626;
      font-weight: 800;
      font-size: 0.9rem;
      min-height: 1.25rem;
    }
    .modal h2 {
      font-family: 'Fredoka', sans-serif;
      margin: 0 0 0.4rem;
    }
    #qr-container {
      margin: 1rem auto;
      display: inline-block;
      padding: 0.75rem;
      background: #fff;
      border: 2.5px solid var(--border);
      border-radius: 1rem;
    }
    #qr-container svg { display: block; width: 220px; height: 220px; }
    .qr-url {
      font-size: 0.8rem;
      color: var(--muted);
      word-break: break-all;
      margin-bottom: 1rem;
    }
    .toast {
      position: fixed;
      bottom: 1.25rem;
      left: 50%;
      transform: translateX(-50%) translateY(100px);
      background: var(--ink);
      color: #fff;
      padding: 0.7rem 1.2rem;
      border-radius: 999px;
      font-weight: 800;
      transition: transform 0.25s ease;
      z-index: 70;
    }
    .toast.show { transform: translateX(-50%) translateY(0); }
    footer {
      text-align: center;
      color: var(--muted);
      font-size: 0.88rem;
      padding: 0.5rem 1rem 2rem;
    }
  </style>
</head>
<body>
  <header>
    <div class="badge-top">🎮 Portal Interactivo del Aula</div>
    <h1>Juegos de Clase</h1>
    <p class="subtitle">Elige un juego para empezar, copia el enlace directo o proyecta el código QR en la pizarra para abrirlo en las tablets.</p>
  </header>

  <section class="controls">
    <div class="pills" id="subject-pills">
      ${subjects
        .map(
          (s, i) =>
            `<button class="pill${i === 0 ? ' active' : ''}" data-subject="${escapeHtml(s)}">${escapeHtml(s)}</button>`
        )
        .join('\n      ')}
    </div>
    <input id="search-input" class="search-box" type="search" placeholder="🔎 Buscar juego..." aria-label="Buscar juego" />
  </section>

  <main>
    <div id="games-grid" class="grid"></div>
    <div id="empty-state" class="empty" style="display:none;">
      <h3>No se encontraron juegos</h3>
      <p>Prueba con otro filtro o añade archivos <code>.html</code> en la carpeta <code>juegos/</code>.</p>
    </div>
  </main>

  <section class="wip-footer-box" aria-label="Sección en construcción">
    <button class="wip-trigger" id="open-wip-btn" type="button">
      <span>🚧</span>
      <span>En construcción</span>
      <span class="wip-count">${wipGames.length}</span>
      <span aria-hidden="true">🔒</span>
    </button>
  </section>

  <footer>Catálogo generado automáticamente • Listo para tablets, móviles y ordenadores</footer>

  <!-- Modal Contraseña En construcción -->
  <div class="modal-backdrop" id="wip-auth-modal" role="dialog" aria-modal="true" aria-labelledby="wip-auth-title">
    <div class="modal">
      <div style="font-size:2.4rem;margin-bottom:0.25rem;">🚧</div>
      <h2 id="wip-auth-title">En construcción</h2>
      <p style="margin:0;color:var(--muted);font-size:0.92rem;">Introduce la contraseña para abrir los proyectos en desarrollo.</p>
      <form class="pin-form" id="wip-auth-form">
        <input id="wip-pin-input" class="pin-input" type="password" inputmode="numeric" autocomplete="off" placeholder="••••" aria-label="Contraseña" />
        <div id="wip-pin-error" class="pin-error"></div>
        <div style="display:flex;gap:0.5rem;justify-content:center;">
          <button type="button" class="btn btn-sec" id="wip-auth-cancel">Cancelar</button>
          <button type="submit" class="btn btn-play" style="flex:1;">🔓 Entrar</button>
        </div>
      </form>
    </div>
  </div>

  <!-- Ventana En construcción -->
  <div class="modal-backdrop" id="wip-window-modal" role="dialog" aria-modal="true" aria-labelledby="wip-window-title">
    <div class="modal modal-wide">
      <div class="modal-header">
        <h2 id="wip-window-title">🚧 En construcción <span class="wip-count">${wipGames.length}</span></h2>
        <div style="display:flex;gap:0.5rem;">
          <button type="button" class="btn btn-sec" id="wip-lock-btn" title="Volver a pedir contraseña">🔒 Bloquear</button>
          <button type="button" class="btn btn-play" id="wip-window-close" style="flex:0;">✕ Cerrar</button>
        </div>
      </div>
      <div class="modal-body-scroll">
        <p style="margin:0 0 1.1rem;color:var(--muted);font-size:0.95rem;">
          Juegos y prototipos en desarrollo que todavía no se muestran en la portada principal.
        </p>
        <div id="wip-games-grid" class="grid"></div>
      </div>
    </div>
  </div>

  <!-- Modal QR -->
  <div class="modal-backdrop" id="qr-modal" role="dialog" aria-modal="true" style="z-index:60;">
    <div class="modal">
      <h2 id="qr-title">Código QR</h2>
      <p style="margin:0;color:var(--muted);font-size:0.9rem;">Escanea con la cámara de la tablet para abrir el juego</p>
      <div id="qr-container"></div>
      <div class="qr-url" id="qr-url"></div>
      <div style="display:flex;gap:0.5rem;justify-content:center;">
        <button class="btn btn-sec" id="qr-copy">🔗 Copiar enlace</button>
        <button class="btn btn-play" id="qr-close" style="flex:0;">Cerrar</button>
      </div>
    </div>
  </div>

  <div class="toast" id="toast">¡Enlace copiado!</div>

  <script>
    const PUBLIC_GAMES = ${publicGamesJson};
    const WIP_GAMES = ${wipGamesJson};
    const WIP_PASS = '1234';
    const WIP_SESSION_KEY = 'juegos_aula_wip_unlocked';

    let activeSubject = 'Todas';
    let searchTerm = '';
    let currentQrUrl = '';

    const grid = document.getElementById('games-grid');
    const wipGrid = document.getElementById('wip-games-grid');
    const emptyState = document.getElementById('empty-state');
    const qrModal = document.getElementById('qr-modal');
    const qrTitle = document.getElementById('qr-title');
    const qrContainer = document.getElementById('qr-container');
    const qrUrlEl = document.getElementById('qr-url');
    const toast = document.getElementById('toast');

    const wipAuthModal = document.getElementById('wip-auth-modal');
    const wipAuthForm = document.getElementById('wip-auth-form');
    const wipPinInput = document.getElementById('wip-pin-input');
    const wipPinError = document.getElementById('wip-pin-error');
    const wipWindowModal = document.getElementById('wip-window-modal');

    function getAbsoluteUrl(href) {
      return new URL(href, window.location.href).href;
    }

    function showToast(msg) {
      toast.textContent = msg;
      toast.classList.add('show');
      setTimeout(() => toast.classList.remove('show'), 2200);
    }

    function copyText(text) {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(text).then(() => showToast('¡Enlace copiado al portapapeles!'));
      } else {
        prompt('Copia este enlace:', text);
      }
    }

    function openQr(game) {
      currentQrUrl = getAbsoluteUrl(game.href);
      qrTitle.textContent = game.emoji + ' ' + game.title;
      qrUrlEl.textContent = currentQrUrl;
      qrContainer.innerHTML = '';
      if (typeof qrcode === 'function') {
        const qr = qrcode(0, 'M');
        qr.addData(currentQrUrl);
        qr.make();
        qrContainer.innerHTML = qr.createSvgTag({ scalable: true, margin: 2 });
      } else {
        qrContainer.textContent = 'No se pudo cargar el generador QR.';
      }
      qrModal.classList.add('open');
    }

    function createGameCard(g) {
      const card = document.createElement('article');
      card.className = 'card';
      card.innerHTML = \`
        <div class="card-banner" style="background:\${g.color}">
          <div class="card-emoji">\${g.emoji}</div>
          <div class="card-tags">
            <span class="tag">\${g.asignatura}</span>
            <span class="tag">\${g.curso}</span>
          </div>
        </div>
        <div class="card-body">
          <h2 class="card-title"></h2>
          <p class="card-desc"></p>
          <div class="card-actions">
            <a class="btn btn-play" href="\${g.href}">▶ Jugar</a>
            <button class="btn btn-sec" data-action="copy" title="Copiar enlace directo">🔗</button>
            <button class="btn btn-sec" data-action="qr" title="Mostrar código QR">📱 QR</button>
          </div>
        </div>
      \`;
      card.querySelector('.card-title').textContent = g.title;
      card.querySelector('.card-desc').textContent = g.description;
      card.querySelector('[data-action="copy"]').addEventListener('click', () => copyText(getAbsoluteUrl(g.href)));
      card.querySelector('[data-action="qr"]').addEventListener('click', () => openQr(g));
      return card;
    }

    function renderPublic() {
      const filtered = PUBLIC_GAMES.filter((g) => {
        const matchSub = activeSubject === 'Todas' || g.asignatura === activeSubject;
        const q = searchTerm.toLowerCase();
        const matchSearch =
          !q ||
          g.title.toLowerCase().includes(q) ||
          g.description.toLowerCase().includes(q) ||
          g.asignatura.toLowerCase().includes(q) ||
          g.curso.toLowerCase().includes(q);
        return matchSub && matchSearch;
      });

      grid.innerHTML = '';
      emptyState.style.display = filtered.length ? 'none' : 'block';
      for (const g of filtered) {
        grid.appendChild(createGameCard(g));
      }
    }

    function renderWip() {
      wipGrid.innerHTML = '';
      if (!WIP_GAMES.length) {
        wipGrid.innerHTML = '<div class="empty">No hay juegos en construcción ahora mismo.</div>';
        return;
      }
      for (const g of WIP_GAMES) {
        wipGrid.appendChild(createGameCard(g));
      }
    }

    function openWipSection() {
      if (sessionStorage.getItem(WIP_SESSION_KEY) === '1') {
        renderWip();
        wipWindowModal.classList.add('open');
      } else {
        wipPinInput.value = '';
        wipPinError.textContent = '';
        wipAuthModal.classList.add('open');
        setTimeout(() => wipPinInput.focus(), 50);
      }
    }

    document.getElementById('open-wip-btn').addEventListener('click', openWipSection);
    document.getElementById('wip-auth-cancel').addEventListener('click', () => wipAuthModal.classList.remove('open'));
    wipAuthModal.addEventListener('click', (e) => {
      if (e.target === wipAuthModal) wipAuthModal.classList.remove('open');
    });

    wipAuthForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (wipPinInput.value.trim() === WIP_PASS) {
        sessionStorage.setItem(WIP_SESSION_KEY, '1');
        wipAuthModal.classList.remove('open');
        renderWip();
        wipWindowModal.classList.add('open');
      } else {
        wipPinError.textContent = 'Contraseña incorrecta. Inténtalo de nuevo.';
        wipPinInput.select();
      }
    });

    document.getElementById('wip-window-close').addEventListener('click', () => wipWindowModal.classList.remove('open'));
    document.getElementById('wip-lock-btn').addEventListener('click', () => {
      sessionStorage.removeItem(WIP_SESSION_KEY);
      wipWindowModal.classList.remove('open');
      showToast('Sección En construcción bloqueada 🔒');
    });
    wipWindowModal.addEventListener('click', (e) => {
      if (e.target === wipWindowModal) wipWindowModal.classList.remove('open');
    });

    document.getElementById('subject-pills').addEventListener('click', (e) => {
      const btn = e.target.closest('.pill');
      if (!btn) return;
      document.querySelectorAll('.pill').forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      activeSubject = btn.dataset.subject;
      renderPublic();
    });

    document.getElementById('search-input').addEventListener('input', (e) => {
      searchTerm = e.target.value.trim();
      renderPublic();
    });

    document.getElementById('qr-close').addEventListener('click', () => qrModal.classList.remove('open'));
    document.getElementById('qr-copy').addEventListener('click', () => copyText(currentQrUrl));
    qrModal.addEventListener('click', (e) => {
      if (e.target === qrModal) qrModal.classList.remove('open');
    });

    renderPublic();
  </script>
</body>
</html>
`;
}

const games = discoverGames();
fs.writeFileSync(OUTPUT_HTML, renderHtml(games), 'utf8');
fs.writeFileSync(NOJEKYLL_PATH, '', 'utf8');
const publicCount = games.filter((g) => !g.enConstruccion).length;
const wipCount = games.filter((g) => g.enConstruccion).length;
console.log(`Catálogo generado correctamente: ${publicCount} en portada, ${wipCount} en construcción.`);
for (const g of games) {
  console.log(` - [${g.enConstruccion ? 'EN CONSTRUCCIÓN' : 'PORTADA'}] ${g.title} (${g.asignatura} / ${g.curso}) -> ${g.href}`);
}
