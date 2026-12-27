export function localDateTime(value) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0,16);
}

export function endOfDay(offset, now = new Date()) {
  const date = new Date(now);
  date.setDate(date.getDate() + offset);
  date.setHours(23,59,0,0);
  return localDateTime(date);
}

export function deadlinePreset(value, now = new Date()) {
  if (value === endOfDay(0,now)) return 'today';
  if (value === endOfDay(1,now)) return 'tomorrow';
  return 'custom';
}

export const importanceChoices = [
  { value:1, label:'低め', matches:value=>value<=2 },
  { value:3, label:'ふつう', matches:value=>value===3 },
  { value:5, label:'高め', matches:value=>value>=4 },
];
