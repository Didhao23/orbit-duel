export const tiers = [3, 5, 10, 20, 50];
export const suits = {
  ice: ['Ice', 'Лёд', 0],
  solar: ['Solar', 'Солнце', 10],
  orchid: ['Orchid', 'Орхидея', 20],
  aurora: ['Aurora', 'Полярник', 30],
  comet: ['Comet', 'Комета', 45],
  void: ['Void', 'Пустота', 65],
};
export const backgrounds = {
  deep: ['Deep space', 'Космос', 0],
  aurora: ['Aurora', 'Сияние', 1],
  ember: ['Afterglow', 'Закат', 3],
  crown: ['Gold rush', 'Золотая пыль', -1],
};
export function allowedTheme(u, k) {
  if (!Object.hasOwn(backgrounds, k)) return false;
  const n = backgrounds[k][2];
  return n < 0 ? Boolean(u.premium) : u.count >= n;
}
