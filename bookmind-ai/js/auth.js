import { storage } from "./storage.js";
import { apiRequest } from "./api.js";

function normalizeEmail(email) {
  return email.trim().toLowerCase();
}

export async function register({ name, email, username, password }) {
  const result = await apiRequest("auth/register", {
    name: name.trim(),
    email: normalizeEmail(email),
    username: (username || "").trim(),
    password
  });
  storage.setCurrentUser(result.user);
  return result.user;
}

export async function login({ identifier, email, password }) {
  const result = await apiRequest("auth/login", {
    identifier: (identifier || email || "").trim(),
    password
  });
  storage.setCurrentUser(result.user);
  return result.user;
}

export async function logout() {
  await apiRequest("auth/logout", {});
  storage.clearCurrentUser();
}
