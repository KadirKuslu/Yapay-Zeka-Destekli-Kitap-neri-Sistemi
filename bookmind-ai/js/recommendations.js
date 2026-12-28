import { getBooks } from "./books.js";
import { storage } from "./storage.js";

// Content-based ranking combines explicit ratings and saved/read behavior into a
// weighted genre/tag profile, then uses cosine similarity to rank unseen books.
export function getRecommendations(user, limit = 12) {
  const books = getBooks();
  if (!user) return books.slice().sort((a, b) => b.rating - a.rating).slice(0, limit).map(book => ({
    book, score: book.rating / 5, reasons: ["Okurların beğendiği yüksek puanlı kitap"]
  }));

  const reviews = storage.getReviews().filter(review => review.userId === user.id);
  const weights = new Map();
  const featureLabels = new Map();
  const normalizeFeature = feature => feature.toLocaleLowerCase("tr");
  const addFeatures = (book, weight) => {
    if (!book) return;
    for (const feature of new Set([book.category, ...book.tags].map(normalizeFeature))) {
      if (!featureLabels.has(feature)) {
        featureLabels.set(feature, feature === normalizeFeature(book.category) ? book.category : feature);
      }
      weights.set(feature, (weights.get(feature) || 0) + weight);
    }
  };

  for (const [bookId, score] of Object.entries(user.ratings || {})) {
    addFeatures(books.find(book => book.id === bookId), (score - 2.5) / 2);
  }
  for (const review of reviews) addFeatures(books.find(book => book.id === review.bookId), (review.rating - 2.5) / 2);
  for (const id of user.favorites || []) addFeatures(books.find(book => book.id === id), 1.5);
  for (const id of user.readBooks || []) addFeatures(books.find(book => book.id === id), 0.65);
  for (const id of user.readingList || []) addFeatures(books.find(book => book.id === id), 0.4);

  const interacted = new Set([
    ...(user.favorites || []), ...(user.readingList || []), ...(user.readBooks || []),
    ...Object.keys(user.ratings || {}), ...reviews.map(review => review.bookId)
  ]);
  const preferred = [...weights.entries()].filter(([, value]) => value > 0).sort((a, b) => b[1] - a[1]);
  const magnitude = Math.sqrt([...weights.values()].reduce((sum, value) => sum + value * value, 0));

  return books.filter(book => !interacted.has(book.id)).map(book => {
    const features = [...new Set([book.category, ...book.tags].map(normalizeFeature))];
    const dot = features.reduce((sum, feature) => sum + Math.max(0, weights.get(feature) || 0), 0);
    const featureMagnitude = Math.sqrt(features.length);
    const similarity = magnitude ? dot / (magnitude * featureMagnitude) : 0;
    const quality = book.rating / 5;
    const score = Math.min(1, similarity * 0.78 + quality * 0.22);
    const matched = features.filter(feature => (weights.get(feature) || 0) > 0)
      .sort((a, b) => weights.get(b) - weights.get(a)).slice(0, 3)
      .map(feature => featureLabels.get(feature) || feature);
    const reasons = matched.length
      ? [`İlgi alanlarınla eşleşen: ${matched.join(", ")}`, "Beğeni ve okuma geçmişinle benzer içerik"]
      : ["Yüksek puanlı ve keşif listene uygun bir kitap"];
    return { book, score, similarity, reasons, preferred: preferred.slice(0, 3).map(([feature]) => featureLabels.get(feature) || feature) };
  }).sort((a, b) => b.score - a.score).slice(0, limit);
}
