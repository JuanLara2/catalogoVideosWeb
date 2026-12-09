const SHEET_CSV_URL = "https://docs.google.com/spreadsheets/d/1hGf1dxYecCIR9I4CZqUXKoLzqqBV1sxwCVMqDryn2RQ/gviz/tq?tqx=out:csv&sheet=Videos";
const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbyuDnDs15UOyeE7opFSodeVB8zcDwf4DTkkxQNhxrH54dUMEiH4bfKAvIbQNEcgAVjt2A/exec";
const STORAGE_KEY = "mi-videoteca-baile-status-overrides-v1";
const THUMBNAIL_CACHE_KEY = "mi-videoteca-baile-thumbnail-cache-v1";
const TIKTOK_ID_CACHE_KEY = "mi-videoteca-baile-tiktok-id-cache-v1";
const STATUSES = ["Por ver", "Visto", "Aprendido"];
const MODAL_CLOSE_DELAY = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 340;

const SAMPLE_VIDEOS = [
  { nombre: "Caminata y cambio de peso", link: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", estado: "Por ver", categoria: "Tango" },
  { nombre: "Ocho cortado: musicalidad y pausa", link: "https://www.instagram.com/reel/C0Example/", estado: "Visto", categoria: "Tango" },
  { nombre: "Giro básico para pista social", link: "https://www.tiktok.com/@baile/video/1234567890", estado: "Aprendido", categoria: "Bachata" },
  { nombre: "Milonga con traspié", link: "https://youtu.be/dQw4w9WgXcQ", estado: "Por ver", categoria: "Milonga" },
  { nombre: "Escucha el compás de la orquesta", link: "https://www.youtube.com/shorts/dQw4w9WgXcQ", estado: "Visto", categoria: "Musicalidad" },
  { nombre: "Secuencia de salsa en pareja", link: "https://example.com/video", estado: "Por ver", categoria: "Salsa" }
];

const state = {
  videos: [],
  overrides: readOverrides(),
  category: "Todas",
  status: "Todos",
  search: "",
  featuredVideo: null,
  playerVideo: null,
  heroThumbnailRequestId: 0,
  editingVideo: null,
  modalReturnFocus: null,
  addModalReturnFocus: null,
  playerCloseTimer: null,
  addModalCloseTimer: null,
  toastTimer: null
};

const thumbnailCache = readThumbnailCache();
const thumbnailRequests = new Map();
const tiktokVideoIdCache = readTikTokVideoIdCache();
const tiktokOEmbedRequests = new Map();

const elements = {
  grid: document.querySelector("#video-grid"),
  rows: document.querySelector("#catalog-rows"),
  searchResults: document.querySelector("#search-results"),
  categoryFilters: document.querySelector("#category-filters"),
  statusFilters: document.querySelector("#status-filters"),
  search: document.querySelector("#search-input"),
  searchControl: document.querySelector("#search-control"),
  searchToggle: document.querySelector("#search-toggle"),
  syncButton: document.querySelector("#sync-button"),
  resultsTitle: document.querySelector("#results-title"),
  resultsCount: document.querySelector("#results-count"),
  heroImage: document.querySelector("#hero-image"),
  heroCategory: document.querySelector("#hero-category"),
  heroTitle: document.querySelector("#hero-title"),
  heroDescription: document.querySelector("#hero-description"),
  heroState: document.querySelector("#hero-state"),
  heroPlatform: document.querySelector("#hero-platform"),
  heroPlay: document.querySelector("#hero-play"),
  heroSecondary: document.querySelector("#hero-secondary"),
  playerModal: document.querySelector("#player-modal"),
  playerBackdrop: document.querySelector("#player-backdrop"),
  playerClose: document.querySelector("#player-close"),
  playerTitle: document.querySelector("#player-title"),
  playerCategory: document.querySelector("#player-category"),
  playerSource: document.querySelector("#player-source"),
  playerSourceLabel: document.querySelector("#player-source-label"),
  playerFrame: document.querySelector("#player-frame"),
  playerIframe: document.querySelector("#player-iframe"),
  playerMessage: document.querySelector("#player-message"),
  playerStatusButtons: document.querySelector("#player-status-buttons"),
  mirrorToggle: document.querySelector("#mirror-toggle"),
  playerShare: document.querySelector("#player-share"),
  playerEdit: document.querySelector("#player-edit"),
  playerDelete: document.querySelector("#player-delete"),
  mobileHome: document.querySelector("#mobile-home"),
  mobilePending: document.querySelector("#mobile-pending"),
  mobileSearch: document.querySelector("#mobile-search"),
  mobileAdd: document.querySelector("#mobile-add"),
  desktopAdd: document.querySelector("#desktop-add"),
  addModal: document.querySelector("#add-video-modal"),
  addModalClose: document.querySelector("#add-video-close"),
  addModalBackdrop: document.querySelector("#add-video-backdrop"),
  addVideoForm: document.querySelector("#add-video-form"),
  addVideoTitle: document.querySelector("#add-video-title"),
  addVideoSubmit: document.querySelector(".add-video-submit"),
  videoLink: document.querySelector("#video-link"),
  pasteVideoLink: document.querySelector("#paste-video-link"),
  videoName: document.querySelector("#video-name"),
  videoCategory: document.querySelector("#video-category"),
  videoThumbnail: document.querySelector("#video-thumbnail"),
  videoCategories: document.querySelector("#video-categories"),
  videoStatus: document.querySelector("#video-initial-status"),
  videoStatusLegend: document.querySelector("#add-video-status-legend"),
  videoStatusOptions: document.querySelector("#add-video-status-options"),
  toast: document.querySelector("#toast"),
  dataNote: document.querySelector("#data-note")
};

const ICONS = {
  instagram: "camera",
  tiktok: "music-2",
  youtube: "play",
  generic: "link-2",
  copy: "copy"
};
let lucideLoadErrorReported = false;

function readOverrides() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    const parsed = stored ? JSON.parse(stored) : {};
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch (error) {
    console.error("No se pudieron leer los cambios locales:", error);
    return {};
  }
}

function saveOverrides() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.overrides));
  } catch (error) {
    console.error("No se pudieron guardar los cambios locales:", error);
    showToast("No se pudo guardar el cambio en este dispositivo.", true);
  }
}

function readThumbnailCache() {
  try {
    const stored = localStorage.getItem(THUMBNAIL_CACHE_KEY);
    const parsed = stored ? JSON.parse(stored) : {};
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch (error) {
    console.warn("No se pudo leer la caché local de miniaturas:", error);
    return {};
  }
}

function readTikTokVideoIdCache() {
  try {
    const stored = localStorage.getItem(TIKTOK_ID_CACHE_KEY);
    const parsed = stored ? JSON.parse(stored) : {};
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch (error) {
    console.warn("No se pudo leer la caché local de IDs de TikTok:", error);
    return {};
  }
}

function saveTikTokVideoId(link, videoId) {
  if (!/^\d{15,22}$/.test(videoId)) return;
  tiktokVideoIdCache[link] = videoId;
  try {
    localStorage.setItem(TIKTOK_ID_CACHE_KEY, JSON.stringify(tiktokVideoIdCache));
  } catch (error) {
    console.warn("No se pudo guardar la caché local de IDs de TikTok:", error);
  }
}

function saveThumbnailCache() {
  try {
    localStorage.setItem(THUMBNAIL_CACHE_KEY, JSON.stringify(thumbnailCache));
  } catch (error) {
    console.warn("No se pudo guardar la caché local de miniaturas:", error);
  }
}

function normalizeThumbnailUrl(value) {
  if (!value || typeof value !== "string") return "";
  try {
    const url = new URL(value.trim());
    if (!["http:", "https:"].includes(url.protocol)) return "";
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (host === "drive.google.com") {
      const pathMatch = url.pathname.match(/^\/file\/d\/([^/]+)/);
      const fileId = pathMatch ? pathMatch[1] : url.searchParams.get("id");
      if (fileId && /^[A-Za-z0-9_-]+$/.test(fileId)) {
        return `https://lh3.googleusercontent.com/d/${encodeURIComponent(fileId)}`;
      }
    }
    return url.href;
  } catch {
    return "";
  }
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let value = "";
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        value += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        value += char;
      }
    } else if (char === '"' && value.length === 0) {
      quoted = true;
    } else if (char === ",") {
      row.push(value.trim());
      value = "";
    } else if (char === "\n" || char === "\r") {
      row.push(value.trim());
      value = "";
      if (row.some((cell) => cell !== "")) rows.push(row);
      row = [];
      if (char === "\r" && text[i + 1] === "\n") i += 1;
    } else {
      value += char;
    }
  }

  if (quoted) throw new Error("El CSV contiene una comilla sin cerrar.");
  if (value.length > 0 || row.length > 0) {
    row.push(value.trim());
    if (row.some((cell) => cell !== "")) rows.push(row);
  }
  if (rows.length < 2) throw new Error("La hoja no contiene filas de videos.");

  const headers = rows[0].map((header) => header.replace(/^\uFEFF/, "").trim().toLowerCase());
  const columns = ["nombre", "link", "estado", "categoria"];
  const indices = Object.fromEntries(columns.map((column) => [column, headers.indexOf(column)]));
  indices.miniatura = headers.indexOf("miniatura");
  indices.imagen = headers.indexOf("imagen");
  const thumbnailIndex = indices.miniatura !== -1 ? indices.miniatura : indices.imagen;
  const missing = columns.filter((column) => indices[column] === -1);
  if (missing.length) throw new Error(`Faltan columnas requeridas: ${missing.join(", ")}.`);

  return rows.slice(1)
    .map((cells) => ({
      nombre: (cells[indices.nombre] || "").trim(),
      link: (cells[indices.link] || "").trim(),
      estado: normalizeStatus((cells[indices.estado] || "").trim()),
      categoria: (cells[indices.categoria] || "").trim() || "Sin categoría",
      miniatura: thumbnailIndex === -1 ? "" : (cells[thumbnailIndex] || "").trim()
    }))
    .filter((video) => video.nombre && video.link)
    .map((video) => ({ ...video, key: makeVideoKey(video) }));
}

function normalizeStatus(status) {
  const normalized = status.trim().toLocaleLowerCase("es");
  return STATUSES.find((item) => item.toLocaleLowerCase("es") === normalized) || "Por ver";
}

function makeVideoKey(video) {
  return `${video.link}\u0000${video.nombre}`;
}

function effectiveStatus(video) {
  return state.overrides[video.key] || video.estado;
}

function nextVideoStatus(status) {
  const index = STATUSES.indexOf(status);
  return STATUSES[(index + 1 + STATUSES.length) % STATUSES.length];
}

function validateVideoUrl(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function platformInfo(link) {
  let hostname = "";
  try {
    hostname = new URL(link).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return { name: "Enlace", className: "generic", icon: ICONS.generic };
  }
  if (hostname === "instagram.com" || hostname.endsWith(".instagram.com")) return { name: "Instagram", className: "instagram", icon: ICONS.instagram };
  if (hostname === "tiktok.com" || hostname.endsWith(".tiktok.com")) return { name: "TikTok", className: "tiktok", icon: ICONS.tiktok };
  if (hostname === "youtube.com" || hostname.endsWith(".youtube.com") || hostname === "youtu.be") return { name: "YouTube", className: "youtube", icon: ICONS.youtube };
  return { name: "Enlace", className: "generic", icon: ICONS.generic };
}

function youtubeVideoId(link) {
  try {
    const url = new URL(link);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (host === "youtu.be") return url.pathname.split("/").filter(Boolean)[0] || "";
    if (host === "youtube.com" || host.endsWith(".youtube.com")) {
      if (url.pathname === "/watch") return url.searchParams.get("v") || "";
      const match = url.pathname.match(/^\/(?:shorts|embed|live)\/([^/?]+)/);
      return match ? match[1] : "";
    }
  } catch {
    return "";
  }
  return "";
}

function extractTikTokVideoId(value) {
  const match = String(value).match(/\/(?:video|photo|v)\/(\d{15,22})/);
  return match ? match[1] : "";
}

function extractTikTokIdFromOEmbed(data) {
  const productId = String(data.embed_product_id || "");
  if (/^\d{15,22}$/.test(productId)) return productId;

  const html = String(data.html || "");
  const dataId = html.match(/\bdata-video-id\s*=\s*["'](\d{15,22})["']/i);
  if (dataId) return dataId[1];
  return extractTikTokVideoId(html);
}

function fetchTikTokOEmbed(link) {
  if (tiktokOEmbedRequests.has(link)) return tiktokOEmbedRequests.get(link);
  const request = fetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(link)}`)
    .then((response) => {
      if (!response.ok) throw new Error(`TikTok oEmbed respondió con estado ${response.status}.`);
      return response.json();
    })
    .finally(() => tiktokOEmbedRequests.delete(link));
  tiktokOEmbedRequests.set(link, request);
  return request;
}

async function resolveTikTokVideoId(video) {
  const cachedId = tiktokVideoIdCache[video.link];
  if (cachedId && /^\d{15,22}$/.test(cachedId)) return cachedId;

  const data = await fetchTikTokOEmbed(video.link);
  const resolvedId = extractTikTokIdFromOEmbed(data);
  if (resolvedId) saveTikTokVideoId(video.link, resolvedId);
  return resolvedId;
}

async function resolveThumbnail(video) {
  const sheetThumbnail = normalizeThumbnailUrl(video.miniatura);
  if (sheetThumbnail) return sheetThumbnail;

  const videoId = youtubeVideoId(video.link);
  if (videoId && /^[\w-]+$/.test(videoId) && platformInfo(video.link).className === "youtube") {
    return `https://img.youtube.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`;
  }

  if (platformInfo(video.link).className !== "tiktok") return "";
  const cachedThumbnail = normalizeThumbnailUrl(thumbnailCache[video.link]);
  if (cachedThumbnail) return cachedThumbnail;
  if (thumbnailRequests.has(video.link)) return thumbnailRequests.get(video.link);

  const request = fetchTikTokOEmbed(video.link)
    .then((data) => {
      const resolvedId = extractTikTokIdFromOEmbed(data);
      if (resolvedId) saveTikTokVideoId(video.link, resolvedId);
      const thumbnail = normalizeThumbnailUrl(data.thumbnail_url);
      if (thumbnail) {
        thumbnailCache[video.link] = thumbnail;
        saveThumbnailCache();
      }
      return thumbnail;
    })
    .catch((error) => {
      console.warn("No se pudo resolver la miniatura de TikTok:", error);
      return "";
    })
    .finally(() => thumbnailRequests.delete(video.link));
  thumbnailRequests.set(video.link, request);
  return request;
}

function getEmbedConfig(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return { src: "", platform: "generic", orientation: "horizontal", message: "Este enlace no tiene un formato válido para reproducirse aquí." };
  }
  if (!["http:", "https:"].includes(url.protocol)) {
    return { src: "", platform: "generic", orientation: "horizontal", message: "Este enlace no tiene un formato válido para reproducirse aquí." };
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const youtubeHost = host === "youtube.com" || host.endsWith(".youtube.com") || host === "youtu.be";
  if (youtubeHost) {
    const isShort = /^\/shorts\//i.test(url.pathname);
    const id = youtubeVideoId(url);
    if (id && /^[\w-]+$/.test(id)) {
      return {
        src: `https://www.youtube.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0`,
        platform: "youtube",
        orientation: isShort ? "vertical" : "horizontal",
        message: ""
      };
    }
    return { src: "", platform: "youtube", orientation: "horizontal", message: "No pudimos identificar el video de YouTube en este enlace." };
  }

  if (host === "instagram.com" || host.endsWith(".instagram.com")) {
    const match = url.pathname.match(/^\/(reel|p)\/([^/?#]+)/i);
    if (match) {
      const type = match[1].toLowerCase();
      const code = match[2];
      if (/^[A-Za-z0-9_-]+$/.test(code)) {
        return {
          src: `https://www.instagram.com/${type}/${encodeURIComponent(code)}/embed`,
          platform: "instagram",
          orientation: "vertical",
          message: ""
        };
      }
    }
    return { src: "", platform: "instagram", orientation: "vertical", message: "Este enlace de Instagram no parece ser un Reel o una publicación compatible." };
  }

  if (host === "tiktok.com" || host.endsWith(".tiktok.com")) {
    const videoId = extractTikTokVideoId(value);
    if (videoId) {
      return {
        src: `https://www.tiktok.com/embed/v2/${videoId}`,
        platform: "tiktok",
        orientation: "vertical",
        message: ""
      };
    }
    return {
      src: "",
      platform: "tiktok",
      orientation: "vertical",
      message: "Cargando reproductor...",
      needsTikTokResolution: true
    };
  }

  if (host === "fb.watch" || host.endsWith(".fb.watch") || host === "facebook.com" || host.endsWith(".facebook.com")) {
    return {
      src: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url.href)}&show_text=false&autoplay=true`,
      platform: "facebook",
      orientation: "horizontal",
      message: ""
    };
  }

  return {
    src: "",
    platform: "generic",
    orientation: "horizontal",
    message: "Esta plataforma no ofrece un reproductor incrustado compatible. Puedes abrir el enlace original."
  };
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function createLucideIcon(name) {
  const icon = document.createElement("i");
  icon.setAttribute("data-lucide", name);
  icon.setAttribute("aria-hidden", "true");
  return icon;
}

function renderLucideIcons() {
  if (!window.lucide || typeof window.lucide.createIcons !== "function") {
    if (!lucideLoadErrorReported) {
      console.error("No se pudo cargar Lucide Icons desde el CDN.");
      lucideLoadErrorReported = true;
    }
    return;
  }
  window.lucide.createIcons();
}

function createCard(video) {
  const link = validateVideoUrl(video.link);
  const platform = platformInfo(video.link);
  const status = effectiveStatus(video);
  const card = createElement("article", "video-card");
  card.tabIndex = link ? 0 : -1;
  card.setAttribute("aria-label", `Abrir video: ${video.nombre}`);
  if (link) {
    card.addEventListener("click", () => openVideoModal(video, card));
    card.addEventListener("keydown", (event) => {
      if (event.target !== card || !["Enter", " "].includes(event.key)) return;
      event.preventDefault();
      openVideoModal(video, card);
    });
  }
  const visual = createElement("div", `card-visual platform-${platform.className}`);

  const visualSymbol = createElement("span", "visual-symbol");
  visualSymbol.append(createLucideIcon(platform.icon));
  visual.append(visualSymbol);

  const top = createElement("div", "card-top");
  const platformBadge = createElement("span", "platform-badge");
  platformBadge.append(createLucideIcon(platform.icon));
  platformBadge.append(document.createTextNode(platform.name));
  top.append(platformBadge, createElement("span", `state-badge state-${status.toLocaleLowerCase("es").replaceAll(" ", "-")}`, status));
  visual.append(top);

  const caption = createElement("div", "card-caption");
  caption.append(
    createElement("span", "category-label", video.categoria),
    createElement("h3", "card-title", video.nombre)
  );
  visual.append(caption);

  const details = createElement("div", "card-details");
  const copyButton = createElement("button", "copy-button");
  copyButton.className = "card-action copy-button";
  copyButton.type = "button";
  copyButton.setAttribute("aria-label", "Copiar enlace del video");
  copyButton.title = "Copiar enlace";
  copyButton.append(createLucideIcon(ICONS.copy));
  copyButton.addEventListener("click", (event) => {
    event.stopPropagation();
    copyLink(video.link);
  });

  const quickState = createElement("div", "quick-state");
  quickState.setAttribute("role", "group");
  quickState.setAttribute("aria-label", `Cambiar estado de ${video.nombre}`);
  const next = nextVideoStatus(status);
  const cycleButton = createElement("button", "quick-cycle", status);
  cycleButton.type = "button";
  cycleButton.setAttribute("aria-label", `Cambiar estado a ${next}`);
  cycleButton.title = `${status} · Cambiar a ${next}`;
  cycleButton.addEventListener("click", (event) => {
    event.stopPropagation();
    updateVideoStatus(video, next);
  });
  quickState.append(cycleButton);
  details.append(quickState, copyButton);
  card.append(visual, details);

  resolveThumbnail(video).then((thumbnailUrl) => {
    if (!thumbnailUrl || !visual.isConnected) return;
    const image = createElement("img", "thumbnail");
    image.alt = "";
    image.loading = "lazy";
    image.decoding = "async";
    image.referrerPolicy = "no-referrer";
    image.addEventListener("error", () => {
      image.remove();
      visual.classList.remove("has-thumbnail");
    }, { once: true });
    visual.classList.add("has-thumbnail");
    image.src = thumbnailUrl;
    visual.prepend(image);
  }).catch((error) => {
    console.warn("No se pudo mostrar la miniatura del video:", error);
  });

  return card;
}

function currentBaseVideos() {
  const query = state.search.trim().toLocaleLowerCase("es");
  return state.videos.filter((video) => {
    const matchesText = !query || video.nombre.toLocaleLowerCase("es").includes(query);
    const matchesCategory = state.category === "Todas" || video.categoria === state.category;
    return matchesText && matchesCategory;
  });
}

function renderCategories() {
  const categories = ["Todas", ...new Set(state.videos.map((video) => video.categoria).filter(Boolean).sort((a, b) => a.localeCompare(b, "es")))];
  if (!categories.includes(state.category)) state.category = "Todas";
  elements.categoryFilters.replaceChildren();
  categories.forEach((category) => {
    const button = createElement("button", "chip", category === "Todas" ? "Todos los géneros" : category);
    button.type = "button";
    button.setAttribute("aria-pressed", String(state.category === category));
    button.addEventListener("click", () => {
      state.category = category;
      render();
    });
    elements.categoryFilters.append(button);
  });
}

function renderStatusFilters(baseVideos) {
  elements.statusFilters.replaceChildren();
  const options = [{ value: "Todos", label: "Inicio" }, ...STATUSES.map((status) => ({ value: status, label: status }))];
  options.forEach(({ value, label }) => {
    const count = value === "Todos"
      ? state.videos.length
      : state.videos.filter((video) => effectiveStatus(video) === value).length;
    const button = createElement("button", "status-filter");
    button.type = "button";
    button.setAttribute("aria-pressed", String(state.status === value));
    button.title = `${label}: ${count} videos`;
    button.append(document.createTextNode(label));
    const countElement = createElement("span", "filter-count", String(count));
    button.append(countElement);
    button.addEventListener("click", () => {
      state.status = value;
      render();
    });
    elements.statusFilters.append(button);
  });
}

function renderHero() {
  const featured = state.videos.find((video) => effectiveStatus(video) === "Por ver") || state.videos[0];
  state.featuredVideo = featured || null;
  if (!featured) {
    elements.heroCategory.textContent = "TU PRÓXIMO PASO";
    elements.heroTitle.textContent = "Prepara la pista";
    elements.heroDescription.textContent = "Tus pasos favoritos, listos para volver a bailar.";
    elements.heroState.textContent = "";
    elements.heroPlatform.textContent = "";
    elements.heroPlay.href = "#";
    elements.heroPlay.setAttribute("aria-disabled", "true");
    elements.heroImage.hidden = true;
    elements.heroSecondary.hidden = true;
    return;
  }

  const status = effectiveStatus(featured);
  const link = validateVideoUrl(featured.link);
  const platform = platformInfo(featured.link);
  elements.heroCategory.textContent = featured.categoria;
  elements.heroTitle.textContent = featured.nombre;
  elements.heroDescription.textContent = `${featured.categoria} · ${platform.name} · ${status}`;
  elements.heroState.textContent = status;
  elements.heroState.className = `hero-state state-${status.toLocaleLowerCase("es").replaceAll(" ", "-")}`;
  elements.heroPlatform.textContent = platform.name;
  elements.heroPlay.href = link || "#";
  elements.heroPlay.setAttribute("aria-disabled", String(!link));
  const thumbnailRequestId = ++state.heroThumbnailRequestId;
  elements.heroImage.removeAttribute("src");
  elements.heroImage.referrerPolicy = "no-referrer";
  elements.heroImage.hidden = true;
  elements.heroImage.onerror = () => {
    if (state.heroThumbnailRequestId === thumbnailRequestId) {
      elements.heroImage.hidden = true;
      elements.heroImage.removeAttribute("src");
    }
  };
  resolveThumbnail(featured).then((thumbnailUrl) => {
    if (
      !thumbnailUrl ||
      state.heroThumbnailRequestId !== thumbnailRequestId ||
      state.featuredVideo !== featured
    ) return;
    elements.heroImage.src = thumbnailUrl;
    elements.heroImage.hidden = false;
  }).catch((error) => {
    console.warn("No se pudo mostrar la miniatura destacada:", error);
  });

  elements.heroSecondary.hidden = false;
  elements.heroSecondary.replaceChildren();
  if (status === "Por ver") {
    elements.heroSecondary.append(createLucideIcon("check"), document.createTextNode(" Marcar como Visto"));
    elements.heroSecondary.onclick = () => updateVideoStatus(featured, "Visto");
  } else if (status === "Visto") {
    elements.heroSecondary.append(createLucideIcon("check"), document.createTextNode(" Marcar como Aprendido"));
    elements.heroSecondary.onclick = () => updateVideoStatus(featured, "Aprendido");
  } else {
    elements.heroSecondary.append(createLucideIcon("copy"), document.createTextNode(" Copiar link"));
    elements.heroSecondary.onclick = () => copyLink(featured.link);
  }
}

function renderRails() {
  elements.rows.replaceChildren();
  const pending = state.videos.filter((video) => effectiveStatus(video) === "Por ver");
  if (pending.length) appendRail("Continuar practicando", pending, "Tus videos pendientes");

  const categories = [...new Set(state.videos.map((video) => video.categoria).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "es"));
  categories.forEach((category) => {
    const videos = state.videos.filter((video) => video.categoria === category);
    appendRail(category, videos);
  });
}

function appendRail(title, videos, subtitle = "") {
  const rail = createElement("section", "rail");
  rail.setAttribute("aria-label", `Videos: ${title}`);
  const heading = createElement("div", "rail-heading");
  const headingTitle = createElement("h2", "", title);
  if (subtitle) headingTitle.append(createElement("span", "rail-subtitle", subtitle));
  heading.append(headingTitle);

  const track = createElement("div", "rail-track");
  videos.forEach((video) => {
    const item = createElement("div", "rail-item");
    item.append(createCard(video));
    track.append(item);
  });

  const previous = createElement("button", "rail-arrow prev");
  previous.type = "button";
  previous.setAttribute("aria-label", `Desplazar ${title} hacia la izquierda`);
  previous.append(createLucideIcon("chevron-left"));
  previous.addEventListener("click", () => track.scrollBy({ left: -track.clientWidth * 0.8, behavior: "smooth" }));
  const next = createElement("button", "rail-arrow next");
  next.type = "button";
  next.setAttribute("aria-label", `Desplazar ${title} hacia la derecha`);
  next.append(createLucideIcon("chevron-right"));
  next.addEventListener("click", () => track.scrollBy({ left: track.clientWidth * 0.8, behavior: "smooth" }));
  rail.append(heading, track, previous, next);
  elements.rows.append(rail);
}

function renderGrid(videos) {
  elements.grid.replaceChildren();
  elements.resultsTitle.textContent = state.search.trim()
    ? `Resultados para “${state.search.trim()}”`
    : state.category !== "Todas" ? state.category : state.status;
  elements.resultsCount.textContent = `${videos.length} ${videos.length === 1 ? "video" : "videos"}`;
  if (!videos.length) {
    const empty = createElement("div", "empty-state");
    empty.append(
      createElement("strong", "", state.videos.length ? "No encontramos videos" : "Tu videoteca está vacía"),
      createElement("span", "", state.videos.length ? "Prueba con otra búsqueda o cambia los filtros." : "Agrega videos a tu hoja de Google Sheets para verlos aquí.")
    );
    elements.grid.append(empty);
    return;
  }
  const fragment = document.createDocumentFragment();
  videos.forEach((video) => fragment.append(createCard(video)));
  elements.grid.append(fragment);
}

function render() {
  renderCategories();
  renderStatusFilters(state.videos);
  renderHero();
  const filtered = currentBaseVideos().filter((video) => state.status === "Todos" || effectiveStatus(video) === state.status);
  const isFiltering = state.search.trim() !== "" || state.category !== "Todas" || state.status !== "Todos";
  elements.rows.hidden = isFiltering;
  elements.searchResults.hidden = !isFiltering;
  if (isFiltering) renderGrid(filtered);
  else renderRails();
  updateMobileNavigation();
  renderLucideIcons();
}

function updateMobileNavigation() {
  const isHome = state.status === "Todos" && state.category === "Todas" && !state.search.trim();
  const isPending = state.status === "Por ver" && state.category === "Todas" && !state.search.trim();
  const isSearching = state.search.trim() !== "";
  [
    [elements.mobileHome, isHome],
    [elements.mobilePending, isPending],
    [elements.mobileSearch, isSearching],
    [elements.mobileAdd, elements.addModal.classList.contains("is-open")]
  ].forEach(([button, active]) => {
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-current", active ? "page" : "false");
  });
}

function renderPlayerStatusButtons(video) {
  const status = effectiveStatus(video);
  elements.playerStatusButtons.replaceChildren();
  STATUSES.forEach((item) => {
    const button = createElement("button", "", item);
    button.type = "button";
    button.setAttribute("aria-pressed", String(status === item));
    button.addEventListener("click", () => updateVideoStatus(video, item));
    elements.playerStatusButtons.append(button);
  });
}

function updatePlayerStatusButtons(video) {
  if (!video || !elements.playerStatusButtons.children.length) return;
  const status = effectiveStatus(video);
  [...elements.playerStatusButtons.children].forEach((button) => {
    button.setAttribute("aria-pressed", String(button.textContent === status));
  });
}

async function openVideoModal(video, returnFocus = document.activeElement) {
  closeAddVideoModal();
  const link = validateVideoUrl(video.link);
  const embed = getEmbedConfig(link);
  const cachedId = tiktokVideoIdCache[video.link];
  if (embed.needsTikTokResolution && cachedId && /^\d{15,22}$/.test(cachedId)) {
    embed.src = `https://www.tiktok.com/embed/v2/${cachedId}`;
  }
  state.playerVideo = video;
  state.modalReturnFocus = returnFocus;
  elements.playerTitle.textContent = video.nombre;
  elements.playerCategory.textContent = video.categoria;
  elements.playerSource.href = link || "#";
  elements.playerSource.hidden = !link;
  elements.playerSourceLabel.textContent = embed.platform === "tiktok" ? "Abrir en TikTok" : "Abrir enlace original";
  elements.playerFrame.classList.toggle("is-vertical", embed.orientation === "vertical");
  elements.playerMessage.textContent = embed.message;
  elements.playerMessage.hidden = Boolean(embed.src);
  setMirrorMode(false);
  if (embed.src) {
    elements.playerIframe.title = `Video: ${video.nombre}`;
    elements.playerIframe.src = embed.src;
  } else {
    elements.playerIframe.removeAttribute("src");
    elements.playerIframe.title = "Video no disponible para reproducción incrustada";
  }
  renderPlayerStatusButtons(video);
  clearTimeout(state.playerCloseTimer);
  elements.playerModal.inert = false;
  elements.playerModal.hidden = false;
  if (!elements.playerModal.classList.contains("is-open")) {
    void elements.playerModal.offsetWidth;
    elements.playerModal.classList.add("is-open");
  }
  document.body.classList.add("modal-open");
  elements.playerClose.focus();

  if (embed.needsTikTokResolution && !embed.src) {
    elements.playerMessage.textContent = "Cargando reproductor...";
    elements.playerMessage.hidden = false;
    try {
      const resolvedId = await resolveTikTokVideoId(video);
      if (!state.playerVideo || state.playerVideo.key !== video.key || elements.playerModal.hidden) return;
      if (resolvedId) {
        elements.playerIframe.title = `Video: ${video.nombre}`;
        elements.playerIframe.src = `https://www.tiktok.com/embed/v2/${resolvedId}`;
        elements.playerMessage.hidden = true;
      } else {
        elements.playerIframe.removeAttribute("src");
        elements.playerMessage.textContent = "No pudimos obtener el ID de un video público. Puedes abrir el enlace directamente en TikTok.";
        elements.playerMessage.hidden = false;
      }
    } catch (error) {
      console.warn("No se pudo resolver el video corto de TikTok:", error);
      if (!state.playerVideo || state.playerVideo.key !== video.key || elements.playerModal.hidden) return;
      elements.playerIframe.removeAttribute("src");
      elements.playerMessage.textContent = "No se pudo cargar el reproductor. Puedes abrir el enlace directamente en TikTok.";
      elements.playerMessage.hidden = false;
    }
  }
}

function closePlayer() {
  if (elements.playerModal.hidden) return;
  elements.playerIframe.removeAttribute("src");
  elements.playerMessage.hidden = true;
  setMirrorMode(false);
  elements.playerModal.classList.remove("is-open");
  elements.playerModal.inert = true;
  state.playerVideo = null;
  clearTimeout(state.playerCloseTimer);
  state.playerCloseTimer = setTimeout(() => {
    if (elements.playerModal.classList.contains("is-open")) return;
    elements.playerModal.hidden = true;
    if (!elements.addModal.classList.contains("is-open")) document.body.classList.remove("modal-open");
  }, MODAL_CLOSE_DELAY);
  const returnFocus = state.modalReturnFocus;
  state.modalReturnFocus = null;
  if (returnFocus && returnFocus.isConnected && typeof returnFocus.focus === "function") returnFocus.focus();
  else elements.heroPlay.focus();
}

function updateVideoStatus(video, newStatus) {
  state.overrides[video.key] = newStatus;
  saveOverrides();
  render();
  if (state.playerVideo && state.playerVideo.key === video.key) updatePlayerStatusButtons(video);
  fetch(APPS_SCRIPT_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      link: video.link,
      estado: newStatus
    })
  })
    .then(() => showToast("Estado enviado a Google Sheets", false, "check"))
    .catch((error) => {
      console.error("No se pudo enviar el estado a Google Sheets:", error);
      showToast("Estado guardado localmente; no se pudo enviar a Google Sheets.", true);
    });
}

function sendSheetMutation(payload, successMessage, errorMessage) {
  fetch(APPS_SCRIPT_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload)
  })
    .then(() => showToast(successMessage, false, "check"))
    .catch((error) => {
      console.error("No se pudo sincronizar el cambio con Google Sheets:", error);
      showToast(errorMessage, true);
    });
}

function shareVideoByWhatsApp(video) {
  const text = `Paso de ${video.categoria}: ${video.nombre}\nEnlace: ${video.link}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
  window.open(whatsappUrl, "_blank", "noopener,noreferrer");
}

async function editVideo(video, fields) {
  elements.addVideoSubmit.disabled = true;
  try {
    const response = await fetch(APPS_SCRIPT_URL, {
      method: "POST",
      mode: "cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "update_video",
        oldLink: video.link,
        nombre: fields.nombre,
        link: fields.link,
        estado: fields.estado,
        categoria: fields.categoria,
        miniatura: fields.miniatura
      })
    });
    if (!response.ok) throw new Error(`Google Apps Script respondió con estado ${response.status}.`);
    const result = await response.json();
    if (result.ok !== true) throw new Error(result.error || "Google Sheets rechazó la edición.");

    const oldKey = video.key;
    const savedThumbnail = normalizeThumbnailUrl(result.miniatura) || fields.miniatura;
    const updatedVideo = {
      ...video,
      ...fields,
      miniatura: savedThumbnail,
      key: makeVideoKey(fields)
    };

    delete state.overrides[oldKey];
    state.overrides[updatedVideo.key] = fields.estado;
    Object.assign(video, updatedVideo);
    saveOverrides();
    render();
    openVideoModal(video, elements.playerEdit);
    showToast("Edición guardada en Google Sheets", false, "check");
  } catch (error) {
    console.error("No se pudo editar el video en Google Sheets:", error);
    showToast(`No se pudo guardar la edición: ${error.message}`, true);
  } finally {
    elements.addVideoSubmit.disabled = false;
  }
}

function deleteVideo(video) {
  if (!video || !confirm(`¿Seguro que quieres eliminar "${video.nombre}" de tu videoteca?`)) return;

  const link = video.link.trim();
  const deletedKeys = state.videos
    .filter((item) => item.link.trim() === link)
    .map((item) => item.key);
  state.videos = state.videos.filter((item) => item.link.trim() !== link);
  deletedKeys.forEach((key) => delete state.overrides[key]);
  saveOverrides();
  render();
  closePlayer();
  fetch(APPS_SCRIPT_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      action: "delete_video",
      link: video.link.trim()
    })
  })
    .then(() => showToast("Fila eliminada de Google Sheets", false, "trash-2"))
    .catch((error) => {
      console.error("No se pudo eliminar el video de Google Sheets:", error);
      showToast("Error de conexión al eliminar", true);
    });
}

async function fetchVideos() {
  const response = await fetch(SHEET_CSV_URL, { cache: "no-store" });
  if (!response.ok) throw new Error(`Google Sheets respondió con estado ${response.status}.`);
  return parseCsv(await response.text());
}

async function loadVideos({ clearLocalChanges = false } = {}) {
  elements.syncButton.disabled = true;
  elements.syncButton.classList.add("is-loading");
  elements.grid.setAttribute("aria-busy", "true");
  try {
    const videos = await fetchVideos();
    if (clearLocalChanges) {
      state.overrides = {};
      saveOverrides();
    }
    state.videos = videos;
    elements.dataNote.hidden = true;
    render();
    if (clearLocalChanges) showToast("Videoteca sincronizada. Se limpiaron los cambios locales.");
  } catch (error) {
    console.error("No se pudo cargar Google Sheets:", error);
    if (clearLocalChanges) {
      showToast("No se pudo sincronizar. Tus cambios locales siguen guardados.", true);
      return;
    }
    state.videos = SAMPLE_VIDEOS.map((video) => ({ ...video, key: makeVideoKey(video) }));
    elements.dataNote.textContent = "No fue posible conectar con Google Sheets. Mostramos datos de prueba.";
    elements.dataNote.hidden = false;
    render();
  } finally {
    elements.syncButton.disabled = false;
    elements.syncButton.classList.remove("is-loading");
    elements.grid.setAttribute("aria-busy", "false");
  }
}

async function copyLink(link) {
  try {
    await navigator.clipboard.writeText(link);
    showToast("Enlace copiado al portapapeles.", false, "copy");
  } catch (error) {
    console.error("No se pudo copiar el enlace:", error);
    showToast("No se pudo copiar el enlace. Comprueba los permisos del navegador.", true);
  }
}

function showToast(message, isError = false, iconName = isError ? "circle-alert" : "") {
  clearTimeout(state.toastTimer);
  elements.toast.replaceChildren();
  if (iconName) elements.toast.append(createLucideIcon(iconName));
  elements.toast.append(document.createTextNode(message));
  elements.toast.classList.toggle("is-error", isError);
  elements.toast.classList.add("is-visible");
  renderLucideIcons();
  state.toastTimer = setTimeout(() => elements.toast.classList.remove("is-visible"), 2800);
}

function setMirrorMode(enabled) {
  elements.playerFrame.classList.toggle("is-mirrored", enabled);
  elements.mirrorToggle.setAttribute("aria-pressed", String(enabled));
}

function setInitialVideoStatus(status) {
  elements.videoStatus.value = status;
  elements.videoStatusOptions.querySelectorAll("button").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.initialStatus === status));
  });
}

function renderVideoCategoryOptions() {
  const categories = new Set([
    "Tango",
    "Milonga",
    "Bachata",
    "Salsa",
    "Musicalidad",
    ...state.videos.map((video) => video.categoria)
  ]);
  elements.videoCategories.replaceChildren(...[...categories].filter(Boolean).map((category) => {
    const option = document.createElement("option");
    option.value = category;
    return option;
  }));
}

function openAddVideoModal(returnFocus = document.activeElement, videoToEdit = null) {
  clearTimeout(state.addModalCloseTimer);
  state.addModalReturnFocus = returnFocus;
  state.editingVideo = videoToEdit;
  elements.addVideoForm.reset();
  renderVideoCategoryOptions();
  if (videoToEdit) {
    elements.addVideoTitle.textContent = "Editar paso";
    elements.addVideoSubmit.textContent = "Guardar cambios";
    elements.videoStatusLegend.textContent = "Estado";
    elements.videoName.value = videoToEdit.nombre;
    elements.videoLink.value = videoToEdit.link;
    elements.videoCategory.value = videoToEdit.categoria;
    elements.videoThumbnail.value = videoToEdit.miniatura || "";
    setInitialVideoStatus(effectiveStatus(videoToEdit));
  } else {
    elements.addVideoTitle.textContent = "Agregar nuevo paso";
    elements.addVideoSubmit.textContent = "Guardar en mi videoteca";
    elements.videoStatusLegend.textContent = "Estado inicial";
    setInitialVideoStatus("Por ver");
  }
  const wasHidden = elements.addModal.hidden;
  elements.addModal.inert = false;
  elements.addModal.hidden = false;
  if (wasHidden) void elements.addModal.offsetWidth;
  elements.addModal.classList.add("is-open");
  elements.desktopAdd.setAttribute("aria-expanded", "true");
  elements.mobileAdd.setAttribute("aria-expanded", "true");
  document.body.classList.add("modal-open");
  updateMobileNavigation();
  elements.videoLink.focus();
}

function closeAddVideoModal() {
  if (elements.addModal.hidden || !elements.addModal.classList.contains("is-open")) return;
  elements.addModal.classList.remove("is-open");
  elements.addModal.inert = true;
  elements.desktopAdd.setAttribute("aria-expanded", "false");
  elements.mobileAdd.setAttribute("aria-expanded", "false");
  clearTimeout(state.addModalCloseTimer);
  state.addModalCloseTimer = setTimeout(() => {
    if (elements.addModal.classList.contains("is-open")) return;
    elements.addModal.hidden = true;
  }, MODAL_CLOSE_DELAY);
  updateMobileNavigation();
  const returnFocus = state.addModalReturnFocus;
  state.addModalReturnFocus = null;
  state.editingVideo = null;
  if (!state.playerVideo) document.body.classList.remove("modal-open");
  if (returnFocus && returnFocus.isConnected && typeof returnFocus.focus === "function") returnFocus.focus();
}

async function pasteVideoLink() {
  try {
    const clipboardText = (await navigator.clipboard.readText()).trim();
    if (!clipboardText) {
      showToast("El portapapeles no contiene un enlace.", true);
      return;
    }
    const link = validateVideoUrl(clipboardText);
    if (!link) {
      showToast("Copia un enlace http o https válido.", true);
      return;
    }
    elements.videoLink.value = link;
    showToast("Enlace pegado.", false, "clipboard");
  } catch (error) {
    console.error("No se pudo leer el portapapeles:", error);
    showToast("No se pudo acceder al portapapeles. Permite el acceso desde el navegador.", true);
  }
}

async function handleAddVideoSubmit(event) {
  event.preventDefault();
  if (elements.addVideoSubmit.disabled) return;
  const nombre = elements.videoName.value.trim();
  const link = validateVideoUrl(elements.videoLink.value.trim());
  const categoria = elements.videoCategory.value.trim();
  const thumbnailInput = elements.videoThumbnail.value.trim();
  const validatedThumbnailUrl = thumbnailInput ? validateVideoUrl(thumbnailInput) : "";
  const miniatura = validatedThumbnailUrl ? normalizeThumbnailUrl(validatedThumbnailUrl) : "";
  const estado = elements.videoStatus.value;

  if (!nombre || !link) {
    showToast("Completa un nombre y un enlace válido.", true);
    if (!link) elements.videoLink.focus();
    else elements.videoName.focus();
    return;
  }
  if (!categoria) {
    showToast("Elige o escribe una categoría.", true);
    elements.videoCategory.focus();
    return;
  }
  if (thumbnailInput && (!validatedThumbnailUrl || !miniatura)) {
    showToast("Ingresa una URL de imagen válida o deja el campo vacío.", true);
    elements.videoThumbnail.focus();
    return;
  }
  if (!STATUSES.includes(estado)) {
    showToast("Elige un estado válido.", true);
    return;
  }
  const editingVideo = state.editingVideo;
  if (state.videos.some((video) => video !== editingVideo && validateVideoUrl(video.link) === link)) {
    showToast("Ese enlace ya está en tu videoteca.", true);
    elements.videoLink.focus();
    return;
  }

  if (editingVideo) {
    await editVideo(editingVideo, { nombre, link, estado, categoria, miniatura });
    return;
  }

  elements.addVideoSubmit.disabled = true;
  let savedThumbnail = miniatura;
  try {
    const response = await fetch(APPS_SCRIPT_URL, {
      method: "POST",
      mode: "cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "create_video",
        nombre: nombre.trim(),
        link: link.trim(),
        estado: estado || "Por ver",
        categoria: categoria.trim() || "Tango",
        miniatura
      })
    });
    if (!response.ok) throw new Error(`Google Apps Script respondió con estado ${response.status}.`);
    const result = await response.json();
    if (result.ok !== true) throw new Error(result.error || "Google Sheets rechazó el video.");
    savedThumbnail = normalizeThumbnailUrl(result.miniatura) || miniatura;
  } catch (error) {
    console.error("No se pudo agregar el video a Google Sheets:", error);
    showToast(`No se pudo guardar en Google Sheets: ${error.message}`, true);
    return;
  } finally {
    elements.addVideoSubmit.disabled = false;
  }

  const video = { nombre, link, estado, categoria, miniatura: savedThumbnail };
  video.key = makeVideoKey(video);
  state.videos.unshift(video);
  state.category = "Todas";
  state.status = "Todos";
  state.search = "";
  elements.search.value = "";
  elements.searchControl.classList.remove("is-open");
  elements.searchToggle.setAttribute("aria-expanded", "false");
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
  closeAddVideoModal();
  elements.addVideoForm.reset();
  setInitialVideoStatus("Por ver");
  showToast("Video guardado en Google Sheets", false, "check");
}

elements.search.addEventListener("input", () => {
  state.search = elements.search.value;
  render();
});

elements.searchToggle.addEventListener("click", () => {
  const isOpen = elements.searchControl.classList.toggle("is-open");
  elements.searchToggle.setAttribute("aria-expanded", String(isOpen));
  if (isOpen) elements.search.focus();
  else if (!state.search) render();
});

elements.search.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    elements.search.value = "";
    state.search = "";
    elements.searchControl.classList.remove("is-open");
    elements.searchToggle.setAttribute("aria-expanded", "false");
    elements.search.blur();
    render();
  }
});

elements.syncButton.addEventListener("click", () => loadVideos({ clearLocalChanges: true }));
elements.mobileHome.addEventListener("click", () => {
  state.category = "Todas";
  state.status = "Todos";
  state.search = "";
  elements.search.value = "";
  elements.searchControl.classList.remove("is-open");
  elements.searchToggle.setAttribute("aria-expanded", "false");
  closeAddVideoModal();
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
});
elements.mobilePending.addEventListener("click", () => {
  state.category = "Todas";
  state.status = "Por ver";
  state.search = "";
  elements.search.value = "";
  elements.searchControl.classList.remove("is-open");
  elements.searchToggle.setAttribute("aria-expanded", "false");
  closeAddVideoModal();
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
});
elements.mobileSearch.addEventListener("click", () => {
  closeAddVideoModal();
  elements.searchControl.classList.add("is-open");
  elements.searchToggle.setAttribute("aria-expanded", "true");
  elements.search.focus();
  window.scrollTo({ top: 0, behavior: "smooth" });
});
elements.desktopAdd.addEventListener("click", () => openAddVideoModal(elements.desktopAdd));
elements.mobileAdd.addEventListener("click", () => openAddVideoModal(elements.mobileAdd));
elements.pasteVideoLink.addEventListener("click", pasteVideoLink);
elements.addVideoForm.addEventListener("submit", handleAddVideoSubmit);
elements.videoStatusOptions.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-initial-status]");
  if (button) setInitialVideoStatus(button.dataset.initialStatus);
});
elements.addModalClose.addEventListener("click", closeAddVideoModal);
elements.addModalBackdrop.addEventListener("click", closeAddVideoModal);
elements.mirrorToggle.addEventListener("click", () => {
  setMirrorMode(elements.mirrorToggle.getAttribute("aria-pressed") !== "true");
});
elements.playerShare.addEventListener("click", () => {
  if (state.playerVideo) shareVideoByWhatsApp(state.playerVideo);
});
elements.playerEdit.addEventListener("click", () => {
  if (state.playerVideo) openAddVideoModal(elements.playerEdit, state.playerVideo);
});
elements.playerDelete.addEventListener("click", () => deleteVideo(state.playerVideo));
elements.heroPlay.addEventListener("click", (event) => {
  event.preventDefault();
  if (state.featuredVideo) openVideoModal(state.featuredVideo, event.currentTarget);
});
elements.playerClose.addEventListener("click", closePlayer);
elements.playerBackdrop.addEventListener("click", closePlayer);
elements.playerModal.addEventListener("click", (event) => {
  if (event.target === elements.playerModal) closePlayer();
});
document.querySelector("#home-link").addEventListener("click", (event) => {
  event.preventDefault();
  state.category = "Todas";
  state.status = "Todos";
  state.search = "";
  elements.search.value = "";
  elements.searchControl.classList.remove("is-open");
  elements.searchToggle.setAttribute("aria-expanded", "false");
  closeAddVideoModal();
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
});

document.addEventListener("keydown", (event) => {
  if (!elements.addModal.hidden && elements.addModal.classList.contains("is-open")) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeAddVideoModal();
      return;
    }
    if (event.key === "Tab") {
      const focusable = [...elements.addModal.querySelectorAll(
        'button:not([disabled]), input:not([type="hidden"]):not([disabled]), a[href]'
      )].filter((element) => !element.hidden);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    return;
  }
  if (!elements.playerModal.hidden && elements.playerModal.classList.contains("is-open")) {
    if (event.key === "Escape") {
      event.preventDefault();
      closePlayer();
      return;
    }
    if (event.key === "Tab") {
      const focusable = [
        elements.playerClose,
        ...(elements.playerSource.hidden ? [] : [elements.playerSource]),
        ...elements.playerStatusButtons.querySelectorAll("button"),
        elements.mirrorToggle,
        elements.playerShare,
        elements.playerEdit,
        elements.playerDelete
      ].filter((element) => !element.disabled && !element.hidden);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    return;
  }
  if (event.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
    event.preventDefault();
    elements.searchControl.classList.add("is-open");
    elements.searchToggle.setAttribute("aria-expanded", "true");
    elements.search.focus();
  }
});

window.addEventListener("scroll", () => {
  document.querySelector("#site-header").classList.toggle("is-scrolled", window.scrollY > 24);
}, { passive: true });

render();

async function startApplication() {
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    try {
      await navigator.serviceWorker.register("./sw.js");
      let readyTimeout;
      await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((resolve) => {
          readyTimeout = setTimeout(resolve, 4000);
        })
      ]);
      clearTimeout(readyTimeout);
    } catch (error) {
      console.warn("No se pudo registrar la aplicación offline:", error);
    }
  }
  await loadVideos();
}

startApplication();
