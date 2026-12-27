// Keep urgency tied to the actual deadline rather than the priority score.
export function deadlineInfo(dueAt, status = 'todo', now = Date.now()) {
  const difference = new Date(dueAt).getTime() - now;
  if (status === 'completed') return { label: '完了済み', tone: 'completed', badge: '完了' };
  if (difference < 0) return { label: '締切を過ぎています', tone: 'overdue', badge: '期限超過' };
  if (difference === 0) return { label: '今が締切です', tone: 'urgent', badge: 'まもなく' };
  const minutes = Math.ceil(difference / 60000);
  const hours = Math.ceil(difference / 3600000);
  const days = Math.floor(hours / 24);
  const remainder = hours % 24;
  const label = minutes < 60 ? `あと${minutes}分` : hours <= 72 ? `あと${hours}時間` : `あと${days}日${remainder ? `${remainder}時間` : ''}`;
  const tone = hours <= 24 ? 'urgent' : hours <= 72 ? 'soon' : 'normal';
  return { label, tone, badge: tone === 'urgent' ? '24時間以内' : tone === 'soon' ? '3日以内' : '締切あり' };
}
