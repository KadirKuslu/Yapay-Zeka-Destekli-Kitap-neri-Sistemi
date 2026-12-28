import { CATEGORIES, getBook, getBooks } from "./books.js";
import { login, logout, register } from "./auth.js";
import { getRecommendations } from "./recommendations.js";
import { deleteReview, getBookReviews, getRating, saveReview } from "./reviews.js";
import { storage } from "./storage.js";
import { apiRequest, refreshBackend } from "./api.js";

const app = document.querySelector("#app");
const page = document.documentElement.dataset.page || "home";
const params = new URLSearchParams(location.search);
let compareIds = [];
let currentFilter = { query: "", category: "", minimum: "", year: "", sort: "popular" };

const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));
const userNow = () => storage.getCurrentUser();
const link = (href, label, cls = "") => `<a class="${cls}" href="${href}">${label}</a>`;
const icon = (name, extra = "") => `<i class="fa-solid fa-${name}${extra ? ` ${extra}` : ""}" aria-hidden="true"></i>`;
const initials = name => escapeHTML((name || "B").split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase());
const avatar = user => user?.avatar
  ? `<img class="avatar" src="${escapeHTML(user.avatar)}" alt="${escapeHTML(user.name)}">`
  : `<span class="avatar avatar-initials">${initials(user?.name)}</span>`;

function toast(message, type = "success") {
  const region = document.querySelector("#toast-region");
  const item = document.createElement("div");
  item.className = `toast toast-${type}`;
  item.innerHTML = `${icon(type === "error" ? "circle-exclamation" : "circle-check")}<span>${escapeHTML(message)}</span>`;
  region.append(item);
  window.setTimeout(() => item.remove(), 3600);
}

function bookCard(book, options = {}) {
  const { recommendation, selectable = false } = options;
  const rating = getRating(book);
  return `<article class="book-card">
    <div class="book-cover-wrap"><a class="book-cover-link" href="book-detail.html?id=${encodeURIComponent(book.id)}" aria-label="${escapeHTML(book.title)} detayları">
      <img class="book-cover" src="${escapeHTML(book.cover || "")}" alt="${escapeHTML(book.title)} kitap kapağı" loading="lazy">
      <span class="cover-shade"></span><span class="cover-category">${escapeHTML(book.category)}</span>
    </a>${selectable ? `<label class="compare-toggle"><input type="checkbox" data-compare="${escapeHTML(book.id)}" ${compareIds.includes(book.id) ? "checked" : ""}><span>Karşılaştır</span></label>` : ""}</div>
    <div class="book-card-content">
      <div class="book-meta"><span>${escapeHTML(book.year)}</span><span class="rating-mini">${icon("star")} ${rating.average.toFixed(1)}</span></div>
      <h3>${link(`book-detail.html?id=${encodeURIComponent(book.id)}`, escapeHTML(book.title))}</h3>
      <p class="book-author">${escapeHTML(book.author)}</p>
      ${recommendation ? `<div class="match-line"><span>${icon("sparkles")} ${Number.isFinite(recommendation.similarity) ? "Benzerlik" : "Okur puanı"}</span><strong>${Math.round((recommendation.similarity ?? recommendation.score) * 100)}% ${Number.isFinite(recommendation.similarity) ? "eşleşme" : "puan"}</strong></div>` : ""}
      <div class="card-actions">
        <button class="icon-button ${userNow()?.favorites?.includes(book.id) ? "is-active" : ""}" type="button" data-favorite="${escapeHTML(book.id)}" aria-label="Favorilere ekle">${icon("heart")}</button>
        <button class="icon-button" type="button" data-reading="${escapeHTML(book.id)}" aria-label="Okuma listesine ekle">${icon("bookmark")}</button>
        ${link(`book-detail.html?id=${encodeURIComponent(book.id)}`, "İncele", "text-link")}
      </div>
    </div>
  </article>`;
}
function booksGrid(books, options = {}) {
  if (!books.length) return `<div class="empty-state"><span class="empty-icon">${icon("book-open")}</span><h3>Henüz kitap bulamadık</h3><p>Aramanı veya filtrelerini değiştirip tekrar dene.</p><a class="button button-outline" href="books.html">Tüm kitapları gör</a></div>`;
  return `<div class="book-grid">${books.map(item => bookCard(item.book || item, { ...options, recommendation: item.book ? item : undefined })).join("")}</div>`;
}

function header() {
  const user = userNow();
  const notifications = user?.notifications || [];
  const unreadCount = notifications.filter(item => !item.read).length;
  const nav = [
    ["index.html", "Keşfet", "home"], ["books.html", "Kitaplar", "books"],
    ["recommendations.html", "Sana özel", "recommendations"]
  ];
  return `<header class="site-header"><div class="container nav-container">
    <a class="brand" href="index.html" aria-label="BookMind AI ana sayfa"><span class="brand-mark">${icon("brain")}</span><span>BookMind<span class="brand-accent"> AI</span><small>READ WHAT MOVES YOU</small></span></a>
    <button class="mobile-menu-toggle" type="button" aria-label="Menüyü aç" data-menu-toggle>${icon("bars")}</button>
    <nav class="main-nav" aria-label="Ana menü">${nav.map(([href, label, key]) => link(href, label, page === key ? "active" : "")).join("")}</nav>
    <div class="nav-actions">
      <button class="icon-button theme-toggle" type="button" data-theme aria-label="Görünümü değiştir">${icon(storage.getTheme() === "dark" ? "sun" : "moon")}</button>
      ${user ? `<div class="notification-wrap"><button class="icon-button notification-button" type="button" data-notifications aria-label="Bildirimler">${icon("bell")}${unreadCount ? `<span class="notification-count">${unreadCount}</span>` : ""}</button><div class="notification-panel" data-notification-panel hidden><strong>Bildirimlerin</strong>${notifications.length ? notifications.slice(0, 5).map(item => `<p class="${item.read ? "" : "notification-unread"}">${escapeHTML(item.message)}<small>${new Date(item.createdAt).toLocaleDateString("tr-TR")}</small></p>`).join("") : `<span class="notification-empty">Şimdilik yeni bildirim yok.</span>`}</div></div><a class="nav-profile" href="profile.html">${avatar(user)}<span>${escapeHTML(user.name.split(" ")[0])}</span></a>${user.role === "admin" ? link("admin.html", icon("gear"), "nav-admin") : ""}<button class="button button-quiet button-small" type="button" data-logout>Çıkış</button>` : `${link("login.html", "Giriş", "nav-login")}${link("register.html", "Ücretsiz katıl", "button button-primary button-small")}`}
    </div>
  </div></header>`;
}

function footer() {
  return `<footer class="site-footer"><div class="container footer-main">
    <div class="footer-brand"><a class="brand" href="index.html"><span class="brand-mark">${icon("brain")}</span><span>BookMind<span class="brand-accent"> AI</span><small>READ WHAT MOVES YOU</small></span></a><p>Okuma yolculuğuna anlamlı önerilerle eşlik ediyoruz.</p></div>
    <div class="footer-links"><strong>Keşfet</strong>${link("books.html", "Kitap kataloğu")}${link("recommendations.html", "Önerilerin")}</div>
    <div class="footer-links"><strong>Hesabın</strong>${link("profile.html", "Profilim")}${link("register.html", "Ücretsiz katıl")}</div>
    <div class="footer-note"><span class="status-dot"></span>Yerel PHP + SQLite demo sunucusu.</div>
  </div><div class="container footer-bottom"><span>© ${new Date().getFullYear()} BookMind AI</span><span>Kitaplarla daha yakın.</span></div></footer>`;
}

function pageTitle(kicker, title, text = "") {
  return `<div class="page-heading"><span class="eyebrow">${escapeHTML(kicker)}</span><h1>${title}</h1>${text ? `<p>${escapeHTML(text)}</p>` : ""}</div>`;
}

function sectionHeader(kicker, title, href, action = "Tümünü gör") {
  return `<div class="section-heading"><div><span class="eyebrow">${escapeHTML(kicker)}</span><h2>${title}</h2></div>${href ? link(href, `${action} ${icon("arrow-right")}`, "text-link") : ""}</div>`;
}

function homePage() {
  const books = getBooks();
  const recommendations = getRecommendations(userNow(), 4);
  const daily = books[(new Date().getDate() * 7) % books.length];
  const recent = books.slice().sort((a, b) => new Date(b.addedAt) - new Date(a.addedAt)).slice(0, 4);
  const top = books.slice().sort((a, b) => getRating(b).average - getRating(a).average).slice(0, 4);
  const popular = books.slice().sort((a, b) => b.ratingCount - a.ratingCount).slice(0, 4);
  return `<main>
    <section class="hero"><div class="hero-glow hero-glow-one"></div><div class="hero-glow hero-glow-two"></div><div class="container hero-layout">
      <div class="hero-copy"><span class="eyebrow"><span class="pulse-dot"></span> OKUMA ZE​​VKİNE ÖZEL KEŞİF</span>
        <h1>Bir sonraki favori<br>kitabını <span class="gradient-text">keşfet.</span></h1>
        <p>Okuma zevkini analiz eden akıllı öneri sistemiyle sana en uygun kitapları keşfet.</p>
        <form class="hero-search" data-search-form><label class="sr-only" for="hero-search">Kitap veya yazar ara</label>${icon("magnifying-glass")}<input id="hero-search" name="q" placeholder="Kitap, yazar veya kategori ara..." autocomplete="off"><button class="button button-primary" type="submit">Keşfet ${icon("arrow-right")}</button></form>
        <div class="hero-footnote">${icon("shield-halved")} Tercihlerin yerel SQL veritabanında saklanır.</div>
      </div>
      <div class="hero-art" aria-hidden="true"><div class="orbit orbit-one"></div><div class="orbit orbit-two"></div><div class="floating-note note-top">${icon("sparkles")} Sana göre seçildi</div>
        <div class="hero-book book-back"><img src="${escapeHTML(books[7].cover)}" alt=""></div><div class="hero-book book-mid"><img src="${escapeHTML(books[2].cover)}" alt=""></div><div class="hero-book book-front"><img src="${escapeHTML(books[4].cover)}" alt=""></div>
        <div class="floating-note note-bottom"><span class="note-stars">★★★★★</span><span>Benzerlik<span class="note-percent"> 94%</span></span></div>
      </div>
    </div><div class="container hero-stats"><div><strong>40+</strong><span>özenle seçilmiş kitap</span></div><i></i><div><strong>10</strong><span>farklı kategori</span></div><i></i><div><strong>Senin için</strong><span>kişiselleştirilmiş öneriler</span></div></div></section>
    <section class="content-section"><div class="container">${sectionHeader("KİŞİSELLEŞTİRİLMİŞ KEŞİF", "Sana özel öneriler", "recommendations.html")}<p class="section-intro">${userNow() ? "Favorilerini, puanlarını ve okuma geçmişini değerlendirerek seçtik." : "Okuma zevkini tanıdıkça daha da kişiselleşen önerilere göz at."}</p>${booksGrid(recommendations)}</div></section>
    <section class="content-section section-soft"><div class="container">${sectionHeader("OKURLARIN GÖZDESİ", "Popüler kitaplar", "books.html")} ${booksGrid(popular)}</div></section>
    <section class="content-section"><div class="container">${sectionHeader("TOPLULUĞUN SEÇİMİ", "En yüksek puanlılar", "books.html")} ${booksGrid(top)}</div></section>
    <section class="category-section"><div class="container"><div class="section-heading"><div><span class="eyebrow">RUH HALİNE GÖRE</span><h2>Bugün ne okumak istersin?</h2></div></div><div class="category-grid">${CATEGORIES.map((category, i) => `<a href="books.html?category=${encodeURIComponent(category)}" class="category-tile"><span class="category-icon">${icon(["hat-wizard","rocket","magnifying-glass","ghost","heart","compass","landmark","brain","seedling","masks-theater"][i])}</span><span>${category}</span><small>${books.filter(book => book.category === category).length} kitap</small></a>`).join("")}</div></div></section>
    <section class="content-section"><div class="container daily-feature"><div class="daily-copy"><span class="eyebrow">${icon("sun")} GÜNÜN KİTABI</span><h2>${escapeHTML(daily.title)}</h2><p class="daily-author">${escapeHTML(daily.author)} <span>·</span> ${daily.year}</p><p>${escapeHTML(daily.description)}</p><div class="rating-line">${icon("star")} ${getRating(daily).average.toFixed(1)} <span>· ${daily.category}</span></div>${link(`book-detail.html?id=${daily.id}`, "Kitabı keşfet", "button button-primary")}</div><img class="daily-cover" src="${escapeHTML(daily.cover)}" alt="${escapeHTML(daily.title)} kitap kapağı"></div></section>
    <section class="content-section section-soft"><div class="container">${sectionHeader("YENİ EKLENENLER", "Rafımıza yeni katılanlar", "books.html")} ${booksGrid(recent)}</div></section>
    <section class="cta-section"><div class="container cta-panel"><span class="eyebrow">OKUMA YOLCULUĞUNU BAŞLAT</span><h2>Kitaplığın seni bekliyor.</h2><p>Ücretsiz profilini oluştur, sevdiğin kitapları kaydet ve sana özel öneriler al.</p>${link(userNow() ? "recommendations.html" : "register.html", userNow() ? "Önerilerimi gör" : "Hemen ücretsiz katıl", "button button-primary")}</div></section>
  </main>`;
}

function catalogPage() {
  const books = getBooks();
  return `<main class="page-main"><div class="container">${pageTitle("TÜM HİKÂYELER TEK YERDE", "Kitapları keşfet", "Aradığın hikâyeyi bulmak için filtrele, sırala ve yeni dünyalara göz at.")}
    <div class="catalog-toolbar"><label class="catalog-search">${icon("magnifying-glass")}<input type="search" data-filter="query" value="${escapeHTML(params.get("q") || "")}" placeholder="Kitap adı veya yazar ara..."></label>
      <select data-filter="category" aria-label="Kategori"><option value="">Tüm kategoriler</option>${CATEGORIES.map(category => `<option value="${category}" ${params.get("category") === category ? "selected" : ""}>${category}</option>`).join("")}</select>
      <select data-filter="minimum" aria-label="En düşük puan"><option value="">Her puan</option><option value="4.5">4.5 ve üzeri</option><option value="4">4.0 ve üzeri</option><option value="3.5">3.5 ve üzeri</option></select>
      <select data-filter="year" aria-label="Yayın dönemi"><option value="">Her dönem</option><option value="2020">2020 ve sonrası</option><option value="2000">2000 ve sonrası</option><option value="1900">1900 ve sonrası</option><option value="before1900">1900 öncesi</option></select>
      <select data-filter="sort" aria-label="Sıralama"><option value="popular">En popüler</option><option value="rating">En yüksek puanlı</option><option value="newest">En yeni</option><option value="alphabetical">Alfabetik</option></select>
    </div>
    <div class="catalog-summary"><span data-result-count>${books.length} kitap</span><div class="catalog-summary-actions"><button class="text-link" type="button" data-random-book>${icon("shuffle")} Şansımı dene</button><button class="text-link" type="button" data-clear-filters>Filtreleri temizle ${icon("rotate-left")}</button></div></div>
    <div data-catalog-grid>${booksGrid(sortBooks(books, "popular"), { selectable: true })}</div>
    <div class="compare-dock" data-compare-dock hidden><span data-compare-count>0 kitap seçildi</span><button class="button button-primary button-small" type="button" data-compare-open>Karşılaştır ${icon("arrow-right")}</button><button class="icon-button" type="button" data-compare-clear aria-label="Seçimi temizle">${icon("xmark")}</button></div>
  </div></main>`;
}

function sortBooks(books, sort) {
  const sorted = [...books];
  if (sort === "rating") return sorted.sort((a, b) => getRating(b).average - getRating(a).average);
  if (sort === "newest") return sorted.sort((a, b) => b.year - a.year);
  if (sort === "alphabetical") return sorted.sort((a, b) => a.title.localeCompare(b.title, "tr"));
  return sorted.sort((a, b) => b.ratingCount - a.ratingCount);
}

function detailPage() {
  const book = getBook(params.get("id")) || getBooks()[0];
  const user = userNow();
  const reviews = getBookReviews(book.id);
  const rating = getRating(book, reviews);
  const userReview = reviews.find(review => review.userId === user?.id);
  const similar = getBooks().filter(item => item.id !== book.id && item.category === book.category).slice(0, 4);
  const ratingValue = userReview?.rating || user?.ratings?.[book.id] || 0;
  return `<main class="page-main"><div class="container">
    <div class="breadcrumb">${link("index.html", "Ana sayfa")}<span>/</span>${link("books.html", "Kitaplar")}<span>/</span><span>${escapeHTML(book.title)}</span></div>
    <section class="detail-hero glass-panel"><div class="detail-cover-wrap"><img class="detail-cover" src="${escapeHTML(book.cover)}" alt="${escapeHTML(book.title)} kitap kapağı"><span class="cover-glow"></span></div><div class="detail-info">
      <span class="eyebrow">${escapeHTML(book.category)} <span class="dot-separator">·</span> ${book.year}</span><h1>${escapeHTML(book.title)}</h1><p class="detail-author">Yazan <strong>${escapeHTML(book.author)}</strong></p><div class="detail-rating">${icon("star")}<strong>${rating.average.toFixed(1)}</strong><span>${rating.count.toLocaleString("tr-TR")} değerlendirme</span></div><p class="detail-description">${escapeHTML(book.description)}</p>
      <div class="tag-list">${book.tags.map(tag => `<span class="tag">${escapeHTML(tag)}</span>`).join("")}</div><div class="detail-actions"><button class="button button-primary" type="button" data-favorite="${escapeHTML(book.id)}">${icon(user?.favorites?.includes(book.id) ? "heart" : "heart")} ${user?.favorites?.includes(book.id) ? "Favorilerimde" : "Favorilere ekle"}</button><button class="button button-outline" type="button" data-reading="${escapeHTML(book.id)}">${icon("bookmark")} Okuma listeme ekle</button><button class="icon-button" type="button" data-mark-read="${escapeHTML(book.id)}" title="Okundu olarak işaretle">${icon("check")}</button></div>
    </div></section>
    <div class="detail-columns"><section class="detail-main-column"><div class="panel-section"><div class="section-heading"><div><span class="eyebrow">OKUR TOPLULUĞU</span><h2>Yorumlar <span class="count-pill">${reviews.length}</span></h2></div></div>
      <form class="review-form glass-panel" data-review-form data-book="${escapeHTML(book.id)}"><h3>${userReview ? "Değerlendirmeni düzenle" : "Bu kitabı değerlendirin"}</h3><p>Yıldız puanını seç, istersen düşüncelerini paylaş.</p><div class="star-picker" role="radiogroup" aria-label="Puan seç">${[1,2,3,4,5].map(value => `<label><input type="radio" name="rating" value="${value}" ${ratingValue === value ? "checked" : ""} required><span>${icon("star")}</span></label>`).join("")}</div><textarea name="text" rows="3" maxlength="800" placeholder="Kitap hakkındaki düşüncelerin...">${escapeHTML(userReview?.text || "")}</textarea><div class="form-footer"><span>${userReview ? "Yorumunu istediğin zaman güncelleyebilirsin." : "Değerlendirme için giriş yapmalısın."}</span><button class="button button-primary button-small" type="submit">${userReview ? "Güncelle" : "Yayınla"} ${icon("arrow-right")}</button></div></form>
      <div class="review-list">${reviews.length ? reviews.map(review => `<article class="review-card"><div class="review-avatar">${initials(review.userName)}</div><div class="review-content"><div class="review-head"><strong>${escapeHTML(review.userName)}</strong><span>${new Date(review.updatedAt).toLocaleDateString("tr-TR")}</span></div><div class="review-stars">${"★".repeat(review.rating)}<span>${"★".repeat(5-review.rating)}</span></div>${review.text ? `<p>${escapeHTML(review.text)}</p>` : ""}${user?.id === review.userId ? `<button class="text-link review-delete" type="button" data-delete-review="${escapeHTML(review.id)}">${icon("trash")} Yorumumu sil</button>` : ""}</div></article>`).join("") : `<div class="empty-inline">${icon("comments")}<p>İlk değerlendirmeyi sen paylaş.</p></div>`}</div>
    </div></section><aside class="detail-aside"><div class="book-facts glass-panel"><span class="eyebrow">KİTAP BİLGİLERİ</span><div><span>Yayın yılı</span><strong>${book.year}</strong></div><div><span>Kategori</span><strong>${escapeHTML(book.category)}</strong></div><div><span>Okur puanı</span><strong>${icon("star")} ${rating.average.toFixed(1)}</strong></div><div><span>Etiketler</span><strong>${book.tags.length} konu</strong></div></div><div class="aside-tip">${icon("lightbulb")} <p>Bu kitap hakkında puan vererek önerilerini daha kişisel hale getir.</p></div></aside></div>
    <section class="content-section detail-similar">${sectionHeader("AYNI RUHTA", "Benzer kitaplar", "books.html")} ${booksGrid(similar)}</section>
  </div></main>`;
}

function authPage(mode) {
  const isRegister = mode === "register";
  return `<main class="auth-page"><div class="auth-decoration auth-decoration-a"></div><div class="auth-decoration auth-decoration-b"></div><div class="auth-card glass-panel"><a class="brand auth-brand" href="index.html"><span class="brand-mark">${icon("brain")}</span><span>BookMind<span class="brand-accent"> AI</span><small>READ WHAT MOVES YOU</small></span></a><span class="eyebrow">${isRegister ? "KENDİ OKUMA ALANINI OLUŞTUR" : "YENİDEN HOŞ GELDİN"}</span><h1>${isRegister ? "Okuma yolculuğun başlasın." : "Kaldığın yerden devam et."}</h1><p>${isRegister ? "Sana özel kitap önerileri için ücretsiz hesabını oluştur." : "Kitaplığın ve kişisel önerilerin seni bekliyor."}</p>
    <form class="stack-form" data-auth-form="${mode}">${isRegister ? `<label>Ad soyad<input name="name" autocomplete="name" placeholder="Örn. Deniz Yılmaz" required minlength="2"></label><label>Kullanıcı adı <span class="field-hint">(isteğe bağlı; boş bırakırsan e-postandan oluşturulur)</span><input name="username" autocomplete="username" placeholder="Örn. denizyilmaz" minlength="3" maxlength="24" pattern="[A-Za-z0-9._\\-]{3,24}"></label>` : ""}
      <label>${isRegister ? "E-posta" : "Kullanıcı adı veya e-posta"}<input type="${isRegister ? "email" : "text"}" name="${isRegister ? "email" : "identifier"}" autocomplete="${isRegister ? "email" : "username"}" placeholder="${isRegister ? "sen@ornek.com" : "Kullanıcı adın veya Gmail adresin"}" required></label>
      <label>Şifre<input type="password" name="password" autocomplete="${isRegister ? "new-password" : "current-password"}" placeholder="${isRegister ? "En az 8 karakter" : "Şifren"}" required minlength="8"></label>
      ${isRegister ? `<label class="consent-row"><input type="checkbox" required><span>Demo hesabı bilgilerimin yerel PHP/SQLite veritabanında saklanacağını anlıyorum.</span></label>` : `<div class="demo-hint"><strong>Demo hesaplar</strong><span>Yönetici: admin / Admin123!</span><span>Üye: testuser / Test123!</span></div>`}
      <button class="button button-primary button-full" type="submit">${isRegister ? "Hesap oluştur" : "Giriş yap"} ${icon("arrow-right")}</button>
    </form><div class="auth-switch">${isRegister ? "Zaten hesabın var mı?" : "BookMind'e yeni misin?"} ${link(isRegister ? "login.html" : "register.html", isRegister ? "Giriş yap" : "Ücretsiz hesap oluştur")}</div>
    <div class="demo-warning">${icon("triangle-exclamation")} Demo kimlik doğrulama güvenli değildir; gerçek şifre kullanmayın.</div></div></main>`;
}

function profilePage() {
  const user = userNow();
  if (!user) return accessRequired("Profilini görmek için giriş yap.");
  const books = getBooks();
  const favorites = (user.favorites || []).map(id => getBook(id)).filter(Boolean);
  const reading = (user.readingList || []).map(id => getBook(id)).filter(Boolean);
  const read = (user.readBooks || []).map(id => getBook(id)).filter(Boolean);
  const reviews = storage.getReviews().filter(review => review.userId === user.id);
  const rated = Object.keys(user.ratings || {}).length;
  const goal = Math.max(1, Number(user.goal) || 12);
  const percent = Math.min(100, Math.round(read.length / goal * 100));
  const preferred = getRecommendations(user, books.length).flatMap(item => item.preferred || []);
  const genreCounts = new Map();
  [...favorites, ...read, ...reviews.map(item => getBook(item.bookId)).filter(Boolean)].forEach(book => genreCounts.set(book.category, (genreCounts.get(book.category) || 0) + 1));
  const topGenres = [...genreCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  return `<main class="page-main"><div class="container">
    <section class="profile-banner glass-panel"><div class="profile-identity">${avatar(user)}<div><span class="eyebrow">OKUMA PROFİLİ</span><h1>${escapeHTML(user.name)}</h1><p>@${escapeHTML(user.username || "")} <span>·</span> ${escapeHTML(user.email)} <span>·</span> ${new Date(user.createdAt).toLocaleDateString("tr-TR")} tarihinde katıldı</p></div></div><button class="button button-outline button-small" type="button" data-edit-profile>${icon("pen")} Profili düzenle</button></section>
    <div class="stat-grid"><div class="stat-card">${icon("book-open")}<strong>${read.length}</strong><span>Okunan kitap</span></div><div class="stat-card">${icon("heart")}<strong>${favorites.length}</strong><span>Favori</span></div><div class="stat-card">${icon("star")}<strong>${rated}</strong><span>Değerlendirme</span></div><div class="stat-card">${icon("bookmark")}<strong>${reading.length}</strong><span>Okuma listesi</span></div></div>
    <div class="profile-columns"><section class="glass-panel goal-card"><div class="section-heading"><div><span class="eyebrow">YILLIK OKUMA HEDEFİ</span><h2>Bu yılın hedefi</h2></div>${icon("bullseye")}</div><div class="goal-numbers"><strong>${read.length}<span> / ${goal} kitap</span></strong><span>%${percent} tamamlandı</span></div><div class="progress-track"><span style="width:${percent}%"></span></div><form class="goal-form" data-goal-form><label for="reading-goal">Hedefimi güncelle</label><div><input id="reading-goal" name="goal" type="number" min="1" max="365" value="${goal}" required><button class="button button-outline button-small" type="submit">Kaydet</button></div></form></section>
    <section class="glass-panel taste-card"><span class="eyebrow">OKUMA ZE​​VKİN</span><h2>İlgi alanların</h2>${topGenres.length ? `<div class="taste-tags">${topGenres.map(([genre, count]) => `<span class="tag">${escapeHTML(genre)} <small>${count}</small></span>`).join("")}</div>` : `<p>Kitapları favorile veya puanla; ilgi alanların burada belirecek.</p>`}${link("recommendations.html", "Önerilerini gör", "text-link")}</section></div>
    <section class="profile-shelf">${sectionHeader("KİTAPLIĞIM", "Favori kitaplar", "books.html")}${booksGrid(favorites)}</section>
    <section class="profile-shelf">${sectionHeader("SIRADAKİLER", "Okuma listem", "books.html")}${booksGrid(reading)}</section>
    <section class="profile-shelf">${sectionHeader("TAMAMLANDI", "Okuma geçmişim", "books.html")}${booksGrid(read)}</section>
    <section class="profile-reviews glass-panel"><div class="section-heading"><div><span class="eyebrow">DÜŞÜNCELERİN</span><h2>Yorumlarım <span class="count-pill">${reviews.length}</span></h2></div></div>${reviews.length ? reviews.map(review => `<div class="profile-review"><div><strong>${link(`book-detail.html?id=${encodeURIComponent(review.bookId)}`, escapeHTML(getBook(review.bookId)?.title || "Kitap"))}</strong><span>${"★".repeat(review.rating)}${"☆".repeat(5-review.rating)}</span></div><p>${escapeHTML(review.text || "Yalnızca puan verdin.")}</p></div>`).join("") : `<p>Henüz yorum paylaşmadın.</p>`}</section>
  </div></main>`;
}

function recommendationsPage() {
  const user = userNow();
  const recommendations = getRecommendations(user, 20);
  const interested = user ? [...new Set(recommendations.flatMap(item => item.preferred || []))].slice(0, 5) : [];
  return `<main class="page-main"><div class="container">${pageTitle("İÇERİK TABANLI KİTAP KEŞFİ", "Önerilerin, senin izinde.", user ? "Puanların, favorilerin ve okuma geçmişindeki ortak temalara göre sıralandı." : "Şimdilik topluluk puanlarına göre seçtik. Giriş yapıp kitapları puanlayarak önerilerini kişiselleştir.")}
    <section class="recommendation-method glass-panel"><div class="method-icon">${icon("brain")}</div><div><span class="eyebrow">NASIL ÇALIŞIYOR?</span><p>${user ? "Sevdiğin kitapların kategori ve etiketlerine daha fazla ağırlık veriyoruz. Benzer özellikleri paylaşan, henüz etkileşim kurmadığın kitapları benzerlik puanına göre sıralıyoruz." : "Katalogdaki yüksek puanlı kitapları gösteriyoruz. Kişisel öneri için giriş yapıp kitaplara puan ver veya favorilerine ekle."}</p>${interested.length ? `<div class="taste-tags">${interested.map(item => `<span class="tag">${escapeHTML(item)}</span>`).join("")}</div>` : ""}</div><span class="method-badge">ŞEFFAF ALGORİTMA</span></section>
    <div class="recommendation-note">${icon("circle-info")} <span>Öneri açıklamalarındaki eşleşme oranı kitap etiketleri ve tercih sinyaline dayanır; üretken yapay zekâ veya harici bir LLM kullanılmaz.</span></div>
    <div class="recommendation-grid">${recommendations.map((item, index) => `<article class="recommendation-card"><div class="recommendation-rank">0${index+1}</div>${bookCard(item.book, { recommendation: item })}<div class="recommendation-reason"><strong>Neden önerildi?</strong><p>${item.reasons.map(escapeHTML).join(" · ")}</p><span>${item.preferred?.length ? `İlgini çeken: ${item.preferred.slice(0, 3).map(escapeHTML).join(", ")}` : "Okur puanı ve kitap türüyle eşleşiyor."}</span></div></article>`).join("")}</div>
  </div></main>`;
}

function accessRequired(text) {
  return `<main class="page-main"><div class="container"><div class="access-card glass-panel">${icon("lock")}<h1>Giriş gerekli</h1><p>${escapeHTML(text)}</p>${link("login.html", "Giriş yap", "button button-primary")}</div></div></main>`;
}

function adminPage() {
  const user = userNow();
  if (!user || user.role !== "admin") return accessRequired("Yönetim paneli için demo yönetici hesabıyla giriş yap.");
  const books = getBooks();
  const users = storage.getUsers();
  const reviews = storage.getReviews();
  return `<main class="page-main"><div class="container admin-main">
    <div class="admin-heading">${pageTitle("BOOKMIND YÖNETİM", "Kontrol merkezi", "Katalog, topluluk ve platform verilerini yönet.")}<span class="admin-demo-badge">${icon("triangle-exclamation")} Demo yetkisi · bu cihazda</span></div>
    <div class="stat-grid admin-stats"><div class="stat-card">${icon("book-open")}<strong>${books.length}</strong><span>Kitap kataloğu</span></div><div class="stat-card">${icon("users")}<strong>${users.length}</strong><span>Kayıtlı kullanıcı</span></div><div class="stat-card">${icon("comments")}<strong>${reviews.length}</strong><span>Yorum</span></div><div class="stat-card">${icon("heart")}<strong>${users.reduce((sum, item) => sum + (item.favorites?.length || 0), 0)}</strong><span>Favori kaydı</span></div></div>
    <section class="admin-section glass-panel"><div class="section-heading"><div><span class="eyebrow">KATALOG</span><h2>Kitaplar <span class="count-pill">${books.length}</span></h2></div><button class="button button-primary button-small" type="button" data-add-book>${icon("plus")} Kitap ekle</button></div><div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Kitap</th><th>Kategori</th><th>Yıl</th><th>Durum</th><th>İşlem</th></tr></thead><tbody>${books.map(book => `<tr><td><strong>${escapeHTML(book.title)}</strong><small>${escapeHTML(book.author)}</small></td><td>${escapeHTML(book.category)}</td><td>${book.year}</td><td><span class="status-pill">${book.custom ? "Yönetici eklemesi" : "Katalog"}</span></td><td class="table-actions"><button class="icon-button" title="Düzenle" data-edit-book="${escapeHTML(book.id)}">${icon("pen")}</button><button class="icon-button danger" title="Sil" data-remove-book="${escapeHTML(book.id)}">${icon("trash")}</button></td></tr>`).join("")}</tbody></table></div></section>
    <div class="admin-columns"><section class="admin-section glass-panel"><div class="section-heading"><div><span class="eyebrow">TOPLULUK</span><h2>Kullanıcılar</h2></div></div><div class="admin-user-list">${users.map(item => `<div class="admin-user">${avatar(item)}<div><strong>${escapeHTML(item.name)}</strong><span>${escapeHTML(item.email)}</span></div><span class="status-pill">${item.role === "admin" ? "Yönetici" : "Üye"}</span></div>`).join("") || `<p>Henüz kullanıcı yok.</p>`}</div></section>
    <section class="admin-section glass-panel"><div class="section-heading"><div><span class="eyebrow">TOPLULUK</span><h2>Son yorumlar</h2></div></div><div class="admin-review-list">${reviews.slice().sort((a,b) => new Date(b.updatedAt)-new Date(a.updatedAt)).slice(0, 10).map(review => `<div class="admin-review"><div><strong>${escapeHTML(review.userName)}</strong><span>${escapeHTML(getBook(review.bookId)?.title || "Kitap")} · ${"★".repeat(review.rating)}</span></div><p>${escapeHTML(review.text || "Puan verildi.")}</p><button class="text-link" type="button" data-admin-delete-review="${escapeHTML(review.id)}">${icon("trash")} Sil</button></div>`).join("") || `<p>Henüz yorum bulunmuyor.</p>`}</div></section></div>
    <p class="admin-warning">${icon("shield-halved")} Yönetici rolü yalnızca tarayıcıdaki demo verisidir. Gerçek uygulamada yetkilendirme sunucu tarafında yapılmalıdır.</p>
  </div></main>`;
}

function render() {
  const content = ({
    home: homePage,
    books: catalogPage,
    detail: detailPage,
    login: () => authPage("login"),
    register: () => authPage("register"),
    profile: profilePage,
    recommendations: recommendationsPage,
    admin: adminPage
  }[page] || homePage)();
  app.innerHTML = `${header()}${content}${footer()}<div id="modal-root"></div>`;
  document.body.dataset.theme = storage.getTheme();
  document.title = `${({home:"Keşfet",books:"Kitapları Keşfet",detail:"Kitap Detayı",login:"Giriş Yap",register:"Ücretsiz Katıl",profile:"Profilim",recommendations:"Sana Özel Öneriler",admin:"Yönetim Paneli"})[page] || "Keşfet"} — BookMind AI`;
  if (page === "books") applyFilters();
  bindCoverFallbacks();
  updateCompareDock();
}

function bindCoverFallbacks() {
  document.querySelectorAll(".book-cover, .detail-cover, .daily-cover, .hero-book img").forEach(image => {
    if (image.dataset.fallbackBound) return;
    image.dataset.fallbackBound = "true";
    image.addEventListener("error", () => {
      image.src = "assets/images/book-cover-fallback.svg";
      image.classList.add("cover-fallback");
    }, { once: true });
  });
}

function applyFilters() {
  const controls = [...document.querySelectorAll("[data-filter]")];
  controls.forEach(control => {
    const key = control.dataset.filter;
    if (params.has(key) && !control.value) control.value = params.get(key);
    currentFilter[key] = control.value;
  });
  let filtered = getBooks().filter(book => {
    const query = currentFilter.query.trim().toLocaleLowerCase("tr");
    const matchesQuery = !query || `${book.title} ${book.author} ${book.tags.join(" ")}`.toLocaleLowerCase("tr").includes(query);
    const rating = getRating(book).average;
    const matchesYear = !currentFilter.year || (currentFilter.year === "before1900" ? book.year < 1900 : book.year >= Number(currentFilter.year));
    return matchesQuery && (!currentFilter.category || book.category === currentFilter.category)
      && (!currentFilter.minimum || rating >= Number(currentFilter.minimum)) && matchesYear;
  });
  filtered = sortBooks(filtered, currentFilter.sort || "popular");
  document.querySelector("[data-catalog-grid]").innerHTML = booksGrid(filtered, { selectable: true });
  bindCoverFallbacks();
  document.querySelector("[data-result-count]").textContent = `${filtered.length} kitap`;
  updateCompareDock();
}

function updateCompareDock() {
  const dock = document.querySelector("[data-compare-dock]");
  if (!dock) return;
  dock.hidden = compareIds.length < 2;
  const count = document.querySelector("[data-compare-count]");
  if (count) count.textContent = `${compareIds.length} kitap seçildi`;
}

function showModal(title, body, submitLabel = "Kaydet") {
  const root = document.querySelector("#modal-root");
  root.innerHTML = `<div class="modal-backdrop" data-modal-close><section class="modal-card glass-panel" role="dialog" aria-modal="true" aria-labelledby="modal-title"><button class="modal-close icon-button" type="button" data-modal-close aria-label="Kapat">${icon("xmark")}</button><span class="eyebrow">BOOKMIND AI</span><h2 id="modal-title">${title}</h2>${body}<div class="modal-footer"><button class="button button-quiet" type="button" data-modal-close>Vazgeç</button><button class="button button-primary" type="button" data-modal-submit>${submitLabel}</button></div></section></div>`;
  const modal = root.querySelector(".modal-card");
  modal.addEventListener("click", event => event.stopPropagation());
  modal.querySelectorAll("button[data-modal-close]").forEach(button => {
    button.addEventListener("click", () => { root.innerHTML = ""; });
  });
  root.querySelector("[data-modal-submit]").addEventListener("click", () => {
    const form = root.querySelector("form");
    if (form && !form.reportValidity()) return;
    form?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
}

function bookForm(book = {}) {
  const editing = Boolean(book.id);
  const body = `<form class="modal-form" data-book-form data-editing="${editing ? "true" : "false"}" data-book-id="${escapeHTML(book.id || "")}">
    <label>Kitap adı<input name="title" value="${escapeHTML(book.title || "")}" required></label><label>Yazar<input name="author" value="${escapeHTML(book.author || "")}" required></label>
    <div class="form-row"><label>Yayın yılı<input name="year" type="number" min="1000" max="${new Date().getFullYear()}" value="${escapeHTML(book.year || new Date().getFullYear())}" required></label><label>Kategori<select name="category" required>${CATEGORIES.map(category => `<option ${book.category === category ? "selected" : ""}>${category}</option>`).join("")}</select></label></div>
    <label>Kapak görseli URL veya dosya yolu<input name="cover" type="text" value="${escapeHTML(book.cover || "")}" placeholder="https://... veya assets/images/cover.jpg"></label><label>Açıklama<textarea name="description" rows="3" required>${escapeHTML(book.description || "")}</textarea></label><label>Etiketler <small>(virgülle ayır)</small><input name="tags" value="${escapeHTML(book.tags?.join(", ") || "")}" required></label>
  </form>`;
  showModal(editing ? "Kitabı düzenle" : "Kataloğa kitap ekle", body);
  document.querySelector("[data-book-form]").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const record = {
      id: editing ? book.id : `custom-${Date.now()}`, title: data.get("title").trim(), author: data.get("author").trim(),
      year: Number(data.get("year")), category: data.get("category"), cover: data.get("cover").trim() || "assets/images/book-cover-fallback.svg",
      description: data.get("description").trim(), tags: data.get("tags").split(",").map(tag => tag.trim()).filter(Boolean),
      rating: editing ? book.rating : 0, ratingCount: editing ? book.ratingCount : 0, addedAt: editing ? book.addedAt : new Date().toISOString()
    };
    try {
      await apiRequest("books/save", record);
      await refreshBackend();
      toast(editing ? "Kitap güncellendi." : "Kitap kataloğa eklendi.");
      render();
    } catch (error) {
      toast(error.message, "error");
    }
  });
}

document.addEventListener("click", async event => {
  const target = event.target.closest("button, [data-modal-close]");
  if (!target) return;
  if (target.hasAttribute("data-retry-backend")) {
    initialize();
    return;
  }
  if (target.hasAttribute("data-menu-toggle")) {
    document.querySelector(".main-nav")?.classList.toggle("nav-open");
    return;
  }
  if (target.hasAttribute("data-theme")) {
    const theme = storage.getTheme() === "dark" ? "light" : "dark";
    storage.setTheme(theme);
    document.body.dataset.theme = theme;
    target.innerHTML = icon(theme === "dark" ? "sun" : "moon");
    return;
  }
  if (target.hasAttribute("data-logout")) {
    try {
      await logout();
      location.href = "index.html";
    } catch (error) { toast(error.message, "error"); }
    return;
  }
  if (target.hasAttribute("data-notifications")) {
    const panel = document.querySelector("[data-notification-panel]");
    panel.hidden = !panel.hidden;
    if (!panel.hidden) {
      const user = userNow();
      if (user.notifications?.some(item => !item.read)) {
        try {
          await apiRequest("notifications/read", {});
          storage.setCurrentUser({ ...user, notifications: user.notifications.map(item => ({ ...item, read: true })) });
          target.querySelector(".notification-count")?.remove();
          panel.querySelectorAll(".notification-unread").forEach(item => item.classList.remove("notification-unread"));
        } catch (error) {
          panel.hidden = true;
          toast(error.message, "error");
        }
      }
    }
    return;
  }
  if (target.hasAttribute("data-random-book")) {
    const books = getBooks();
    const book = books[Math.floor(Math.random() * books.length)];
    location.href = `book-detail.html?id=${encodeURIComponent(book.id)}`;
    return;
  }
  if (target.hasAttribute("data-favorite")) {
    const user = userNow();
    if (!user) return toast("Favorilerine eklemek için giriş yap.", "error");
    const id = target.dataset.favorite;
    try {
      const { added } = await apiRequest("collections/toggle", { bookId: id, collection: "favorite" });
      await refreshBackend();
      toast(added ? "Favorilerine eklendi." : "Favorilerinden kaldırıldı.");
      render();
    } catch (error) { toast(error.message, "error"); }
    return;
  }
  if (target.hasAttribute("data-reading")) {
    const user = userNow();
    if (!user) return toast("Okuma listene eklemek için giriş yap.", "error");
    const id = target.dataset.reading;
    try {
      const { added } = await apiRequest("collections/toggle", { bookId: id, collection: "reading" });
      await refreshBackend();
      toast(added ? "Okuma listene eklendi." : "Okuma listesinden çıkarıldı.");
      render();
    } catch (error) { toast(error.message, "error"); }
    return;
  }
  if (target.hasAttribute("data-mark-read")) {
    const user = userNow();
    if (!user) return toast("Okundu olarak işaretlemek için giriş yap.", "error");
    const id = target.dataset.markRead;
    if (user.readBooks?.includes(id)) return toast("Bu kitap okuma geçmişinde zaten var.", "error");
    try {
      await apiRequest("collections/mark-read", { bookId: id });
      await refreshBackend();
      toast("Okuma geçmişine eklendi.");
      render();
    } catch (error) { toast(error.message, "error"); }
    return;
  }
  if (target.hasAttribute("data-clear-filters")) {
    currentFilter = { query: "", category: "", minimum: "", year: "", sort: "popular" };
    document.querySelectorAll("[data-filter]").forEach(control => { control.value = currentFilter[control.dataset.filter]; });
    applyFilters();
    return;
  }
  if (target.hasAttribute("data-compare-clear")) {
    compareIds = [];
    render();
    return;
  }
  if (target.hasAttribute("data-compare-open")) {
    const selected = compareIds.map(getBook).filter(Boolean);
    showModal("Kitapları karşılaştır", `<div class="comparison-grid">${selected.map(book => `<article><img src="${escapeHTML(book.cover)}" alt=""><h3>${escapeHTML(book.title)}</h3><p>${escapeHTML(book.author)}</p><span>${escapeHTML(book.category)} · ${book.year}</span><strong>${getRating(book).average.toFixed(1)} ★</strong><p>${escapeHTML(book.description)}</p></article>`).join("")}</div>`, "Tamam");
    document.querySelector("[data-modal-submit]").addEventListener("click", () => document.querySelector("#modal-root").innerHTML = "", { once: true });
    return;
  }
  if (target.hasAttribute("data-edit-profile")) {
    const user = userNow();
    showModal("Profilini düzenle", `<form class="modal-form" data-profile-form><label>Görünen ad<input name="name" value="${escapeHTML(user.name)}" required minlength="2"></label><label>Avatar görseli URL<input name="avatar" type="url" value="${escapeHTML(user.avatar || "")}" placeholder="https://..."><small>Boş bırakılırsa isim baş harfleri kullanılır.</small></label></form>`);
    document.querySelector("[data-profile-form]").addEventListener("submit", async event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      try {
        await apiRequest("profile/update", {
          name: data.get("name").trim(),
          avatar: data.get("avatar").trim(),
          goal: user.goal
        });
        await refreshBackend();
        toast("Profilin güncellendi.");
        render();
      } catch (error) { toast(error.message, "error"); }
    });
    return;
  }
  if (target.hasAttribute("data-add-book")) {
    bookForm();
    return;
  }
  if (target.hasAttribute("data-edit-book")) {
    const book = getBook(target.dataset.editBook);
    if (book) bookForm(book);
    return;
  }
  if (target.hasAttribute("data-remove-book")) {
    const id = target.dataset.removeBook;
    if (!window.confirm("Bu kitabı katalogdan silmek istiyor musun?")) return;
    try {
      await apiRequest("books/delete", { bookId: id });
      await refreshBackend();
      toast("Kitap katalogdan silindi.");
      render();
    } catch (error) { toast(error.message, "error"); }
    return;
  }
  if (target.hasAttribute("data-admin-delete-review")) {
    if (!window.confirm("Bu yorumu silmek istiyor musun?")) return;
    try {
      await apiRequest("reviews/delete", { reviewId: target.dataset.adminDeleteReview });
      await refreshBackend();
      toast("Yorum silindi.");
      render();
    } catch (error) { toast(error.message, "error"); }
    return;
  }
  if (target.hasAttribute("data-delete-review")) {
    try {
      await deleteReview(userNow(), target.dataset.deleteReview);
      await refreshBackend();
      toast("Yorumun silindi.");
      render();
    } catch (error) { toast(error.message, "error"); }
    return;
  }
  if (target.hasAttribute("data-modal-close")) document.querySelector("#modal-root").innerHTML = "";
});

document.addEventListener("change", event => {
  const control = event.target;
  if (control.matches("[data-filter]")) {
    currentFilter[control.dataset.filter] = control.value;
    applyFilters();
  }
  if (control.matches("[data-compare]")) {
    const id = control.dataset.compare;
    if (control.checked && !compareIds.includes(id)) {
      if (compareIds.length === 3) {
        control.checked = false;
        return toast("En fazla 3 kitabı karşılaştırabilirsin.", "error");
      }
      compareIds.push(id);
    } else compareIds = compareIds.filter(item => item !== id);
    updateCompareDock();
  }
});

document.addEventListener("input", event => {
  if (event.target.matches('[data-filter="query"]')) {
    currentFilter.query = event.target.value;
    applyFilters();
  }
});

document.addEventListener("submit", async event => {
  const form = event.target;
  if (form.matches("[data-search-form]")) {
    event.preventDefault();
    const query = new FormData(form).get("q").trim();
    location.href = `books.html${query ? `?q=${encodeURIComponent(query)}` : ""}`;
    return;
  }
  if (form.matches("[data-auth-form]")) {
    event.preventDefault();
    const data = new FormData(form);
    try {
      const action = form.dataset.authForm;
      const authenticatedUser = action === "register"
        ? await register({ name: data.get("name"), email: data.get("email"), username: data.get("username"), password: data.get("password") })
        : await login({ identifier: data.get("identifier"), password: data.get("password") });
      await refreshBackend();
      location.href = action === "login"
        ? (authenticatedUser.role === "admin" ? "admin.html" : "index.html")
        : "profile.html";
    } catch (error) { toast(error.message, "error"); }
    return;
  }
  if (form.matches("[data-review-form]")) {
    event.preventDefault();
    const user = userNow();
    const data = new FormData(form);
    try {
      await saveReview(user, form.dataset.book, data.get("rating"), data.get("text"));
      await refreshBackend();
      toast("Değerlendirmen kaydedildi.");
      render();
    } catch (error) { toast(error.message, "error"); if (!user && error.message.includes("giriş")) location.href = "login.html"; }
    return;
  }
  if (form.matches("[data-goal-form]")) {
    event.preventDefault();
    const user = userNow();
    const goal = Number(new FormData(form).get("goal"));
    if (!Number.isInteger(goal) || goal < 1 || goal > 365) return toast("Hedef 1 ile 365 arasında olmalı.", "error");
    try {
      await apiRequest("profile/update", { name: user.name, avatar: user.avatar, goal });
      await refreshBackend();
      toast("Yıllık okuma hedefin güncellendi.");
      render();
    } catch (error) { toast(error.message, "error"); }
  }
});

async function initialize() {
  try {
    await refreshBackend();
    render();
  } catch (error) {
    console.error("BookMind backend initialization failed.", error);
    app.innerHTML = `<main class="page-main"><div class="container"><div class="access-card glass-panel"><span class="empty-icon">${icon("server")}</span><h1>PHP sunucusuna ulaşılamıyor</h1><p>${escapeHTML(error.message)}</p><button class="button button-primary" type="button" data-retry-backend>Yeniden dene ${icon("rotate")}</button></div></div></main>`;
  }
}

initialize();
