export async function api(url, method = 'GET', body) {
  const r = await fetch('/api' + url, { method, headers: body && { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error || 'Request failed'), { status: r.status });
  return data;
}
export const CATS = ['Complaint', 'Suggestion', 'Compliment', 'Product', 'Service', 'Other'];
export const STATUS = ['Pending', 'In Progress', 'Resolved'];
