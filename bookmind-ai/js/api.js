import { setBooks } from "./books.js";
import { storage } from "./storage.js";

let csrfToken = "";

export async function apiRequest(action, body = null) {
  const options = {
    method: body === null ? "GET" : "POST",
    credentials: "same-origin",
    headers: {}
  };
  if (body !== null) {
    options.headers["Content-Type"] = "application/json";
    options.headers["X-CSRF-Token"] = csrfToken;
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`api.php?action=${encodeURIComponent(action)}`, options);
  } catch (error) {
    throw new Error("PHP sunucusuna bağlanılamadı. start-server.bat ile projeyi başlat.");
  }
  const result = await response.json().catch(() => {
    throw new Error("Sunucudan geçerli bir yanıt alınamadı.");
  });
  if (result.csrfToken) csrfToken = result.csrfToken;
  if (!response.ok) throw new Error(result.error || `Sunucu hatası (${response.status}).`);
  return result;
}

export async function refreshBackend() {
  const state = await apiRequest("bootstrap");
  if (!Array.isArray(state.books) || !Array.isArray(state.reviews)) {
    throw new Error("Sunucunun katalog yanıtı beklenen biçimde değil.");
  }
  setBooks(state.books);
  storage.saveReviews(state.reviews);
  storage.saveUsers(Array.isArray(state.users) ? state.users : []);
  localStorage.removeItem("bm_custom_books");
  localStorage.removeItem("bm_deleted_books");
  localStorage.removeItem("bm_notifications");
  if (state.user) storage.setCurrentUser(state.user);
  else storage.clearCurrentUser();
  return state;
}
