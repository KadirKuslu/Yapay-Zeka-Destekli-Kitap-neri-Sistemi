import { storage } from "./storage.js";
import { apiRequest } from "./api.js";

export function getBookReviews(bookId) {
  return storage.getReviews().filter(review => review.bookId === bookId)
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
}

export async function saveReview(user, bookId, rating, text) {
  if (!user) throw new Error("Değerlendirme yapmak için giriş yapmalısın.");
  const value = Number(rating);
  if (!Number.isInteger(value) || value < 1 || value > 5) throw new Error("1 ile 5 arasında bir puan seç.");
  await apiRequest("reviews/save", { bookId, rating: value, text: text.trim() });
}

export async function deleteReview(user, reviewId) {
  if (!user) throw new Error("Bu işlem için giriş yapmalısın.");
  await apiRequest("reviews/delete", { reviewId });
}

export function getRating(book, reviews = getBookReviews(book.id)) {
  if (!reviews.length) return { average: book.rating, count: book.ratingCount };
  const total = reviews.reduce((sum, review) => sum + review.rating, 0) + book.rating * book.ratingCount;
  const count = reviews.length + book.ratingCount;
  return { average: total / count, count };
}
