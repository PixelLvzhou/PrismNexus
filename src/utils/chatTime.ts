const pad = (value: number) => String(value).padStart(2, '0');

const isSameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

const getYesterday = () => {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  return date;
};

// 会话列表时间：今天 HH:mm，昨天显示“昨天”，更早显示 MM-DD
export const formatListTime = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const today = new Date();
  if (isSameDay(date, today)) {
    return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }
  if (isSameDay(date, getYesterday())) {
    return '昨天';
  }
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

// 消息气泡时间：HH:mm
export const formatMessageTime = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

// 消息区日期分隔：今天 / 昨天 / YYYY年M月D日
export const formatDateDivider = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const today = new Date();
  if (isSameDay(date, today)) return '今天';
  if (isSameDay(date, getYesterday())) return '昨天';
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
};

// 是否需要在两条消息之间插入日期分隔
export const needDateDivider = (currentIso: string, previousIso?: string): boolean => {
  if (!previousIso) return true;
  const current = new Date(currentIso);
  const previous = new Date(previousIso);
  if (Number.isNaN(current.getTime()) || Number.isNaN(previous.getTime())) return true;
  return !isSameDay(current, previous);
};

// 同一发送者连续消息是否合并头像（5 分钟内）
export const shouldMergeMessage = (currentIso: string, previousIso?: string): boolean => {
  if (!previousIso) return false;
  const current = new Date(currentIso).getTime();
  const previous = new Date(previousIso).getTime();
  if (Number.isNaN(current) || Number.isNaN(previous)) return false;
  return current - previous <= 5 * 60 * 1000;
};
