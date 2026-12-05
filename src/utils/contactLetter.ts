// 拼音首字母边界，用于给中文联系人按字母分组
const LETTER_BOUNDARIES: ReadonlyArray<[string, string]> = [
  ['A', '阿'], ['B', '八'], ['C', '嚓'], ['D', '搭'], ['E', '蛾'],
  ['F', '发'], ['G', '噶'], ['H', '哈'], ['J', '击'], ['K', '喀'],
  ['L', '垃'], ['M', '妈'], ['N', '拿'], ['O', '哦'], ['P', '啪'],
  ['Q', '期'], ['R', '然'], ['S', '撒'], ['T', '塌'], ['W', '挖'],
  ['X', '昔'], ['Y', '压'], ['Z', '匝'],
];

const pinyinCollator = new Intl.Collator('zh-Hans-CN');

export const getInitialLetter = (name: string): string => {
  const first = (name || '').trim().charAt(0);
  if (!first) return '#';
  if (/^[a-zA-Z]$/.test(first)) return first.toUpperCase();
  if (!/[\u4e00-\u9fa5]/.test(first)) return '#';
  let letter = 'A';
  for (const [key, boundary] of LETTER_BOUNDARIES) {
    if (pinyinCollator.compare(first, boundary) >= 0) {
      letter = key;
    } else {
      break;
    }
  }
  return letter;
};

export interface LetterGroup<T> {
  letter: string;
  users: T[];
}

export const groupByInitial = <T extends { username: string }>(list: T[]): LetterGroup<T>[] => {
  const groups = new Map<string, T[]>();
  list.forEach((item) => {
    const letter = getInitialLetter(item.username);
    const group = groups.get(letter);
    if (group) group.push(item);
    else groups.set(letter, [item]);
  });

  return Array.from(groups.entries())
    .sort(([a], [b]) => {
      if (a === '#') return 1;
      if (b === '#') return -1;
      return a.localeCompare(b);
    })
    .map(([letter, users]) => ({ letter, users }));
};
