let csrf = '';
export async function request(path, { method = 'GET', body } = {}) {
  const response = await fetch(`/api/${path}`, {
    method, credentials: 'same-origin',
    headers: { Accept: 'application/json', ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(method !== 'GET' ? { 'X-CSRF-TOKEN': csrf } : {}) },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  }).catch(() => { throw new Error('通信できませんでした。接続を確認してもう一度お試しください。'); });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 419) { const fresh = await request('bootstrap'); csrf = fresh.csrf_token; }
    const first = Object.values(data.errors || {}).flat()[0];
    throw new Error(response.status === 419 ? '接続を更新しました。もう一度操作してください。' : first || data.message || '通信できませんでした。接続を確認してもう一度お試しください。');
  }
  if (data.csrf_token) csrf = data.csrf_token;
  return data;
}
export const api = {
  bootstrap: () => request('bootstrap'), tasks: () => request('tasks'),
  create: body => request('tasks', { method: 'POST', body }),
  update: (id, body) => request(`tasks/${id}`, { method: 'PATCH', body }),
  remove: id => request(`tasks/${id}`, { method: 'DELETE' }),
  demo: () => request('demo', { method: 'POST' }),
  recommend: (conditions, exclude = [], maxWeight = 5) => {
    const params = new URLSearchParams({ ...conditions, max_weight: maxWeight });
    exclude.forEach(id => params.append('exclude[]', id));
    return request(`recommendation?${params}`);
  },
};
