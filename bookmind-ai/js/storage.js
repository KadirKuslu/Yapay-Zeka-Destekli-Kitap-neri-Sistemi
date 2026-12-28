const KEYS = {
  users: "bm_users",
  currentUser: "bm_current_user",
  reviews: "bm_reviews",
  theme: "bm_theme"
};

function read(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch (error) {
    console.error(`BookMind: ${key} verisi okunamadı.`, error);
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error(`BookMind: ${key} verisi kaydedilemedi.`, error);
    throw new Error("Tarayıcı depolama alanına kaydedilemedi. Alanı temizleyip tekrar deneyin.");
  }
}

export const storage = {
  getUsers: () => read(KEYS.users, []),
  saveUsers: users => write(KEYS.users, users),
  getCurrentUser: () => read(KEYS.currentUser, null),
  setCurrentUser: user => write(KEYS.currentUser, user),
  clearCurrentUser: () => localStorage.removeItem(KEYS.currentUser),
  getReviews: () => read(KEYS.reviews, []),
  saveReviews: reviews => write(KEYS.reviews, reviews),
  getTheme: () => read(KEYS.theme, "dark"),
  setTheme: theme => write(KEYS.theme, theme)
};
