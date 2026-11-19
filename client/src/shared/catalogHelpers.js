export const matchesProduct = (invModel, prodName) => {
  if (!invModel || !prodName) return false;
  const iM = invModel.toLowerCase();
  const pN = prodName.toLowerCase();
  if (iM === pN) return true;
  if (iM.includes(pN) || pN.includes(iM)) return true;
  
  const extractWords = (str) => str.replace(/[^a-z0-9]/g, ' ').split(/\s+/).filter(w => w.length > 2);
  const iMWords = extractWords(iM);
  const pNWords = extractWords(pN);
  
  const intersection = iMWords.filter(w => pNWords.includes(w));
  return intersection.length >= 2 && intersection.some(w => /\d/.test(w));
};

export const cleanHistoryList = (list) => {
  const cleanList = Array.from(new Set(list.filter(Boolean).map(x => typeof x === 'string' ? x.trim() : x)));
  return cleanList.filter(item => {
    // Filtrar caracteres parciales escritos tecla a tecla (ej: "Color N", "Color Ne", "Color Neg")
    const isMidWordPartial = cleanList.some(other => {
      if (other === item || !other.startsWith(item)) return false;
      const remainder = other.slice(item.length);
      return !remainder.startsWith(' ');
    });
    return !isMidWordPartial;
  });
};

export const saveToCatalogHistory = (key, val) => {
  if (!val || typeof val !== 'string' || !val.trim()) return;
  try {
    const list = JSON.parse(localStorage.getItem(key) || '[]');
    const cleaned = val.trim();
    if (!list.includes(cleaned)) {
      list.push(cleaned);
      localStorage.setItem(key, JSON.stringify(cleanHistoryList(list)));
    }
  } catch (e) {}
};

export const getCatalogHistory = (key, initialItems = []) => {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '[]');
    const combined = cleanHistoryList([...saved, ...initialItems]);
    return combined.sort();
  } catch (e) {
    return cleanHistoryList(initialItems).sort();
  }
};
