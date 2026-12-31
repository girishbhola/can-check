// Where readings live. On this phone by default; shared through Supabase when config.js is filled in.
import { SUPABASE_URL as U, SUPABASE_KEY as K } from '../config.js'
import { DAY } from './check.js'
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { } }
export const shared = !!(U && K)
export const me = get('cc-id') || (() => { const v = [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join(''); put('cc-id', v); return v })()
export const prefs = get('cc-prefs', {}), savePrefs = () => put('cc-prefs', prefs)
export const mine = () => get('cc-mine', [])
export const wipe = () => put('cc-mine', [])
export const reports = () => get('cc-reports', []), addReport = r => put('cc-reports', [r, ...reports()].slice(0, 200))
export const vial = () => get('cc-vial', null), setVial = v => put('cc-vial', v)
export const known = () => get('cc-suppliers', [])
export const remember = s => put('cc-suppliers', [...known().filter(x => x.id !== s.id), s])
const head = { apikey: K, Authorization: 'Bearer ' + K, 'Content-Type': 'application/json' }
export async function add(r) {
  put('cc-mine', [...mine().filter(x => !(x.supplier === r.supplier && (x.batch || '') === (r.batch || ''))), r])
  if (!shared) return
  const q = await fetch(U + '/rest/v1/readings', { method: 'POST', headers: { ...head, Prefer: 'return=minimal' }, body: JSON.stringify({ supplier: r.supplier, name: r.name, licence: r.licence || null, code: r.code || null, batch: r.batch || null, packed: r.packed || null, can: r.can, tap: r.tap ?? null, city: r.city, shop: r.shop || null, by: r.by }) })
  if (!q.ok) throw new Error('The shared list refused the reading (' + q.status + ')')
}
// Everyone's recent readings, as {suppliers, readings}
export async function load() {
  if (!shared) return { suppliers: [], readings: [] }
  const q = await fetch(`${U}/rest/v1/readings?select=*&order=at.desc&limit=2000&at=gte.${new Date(Date.now() - 60 * DAY).toISOString()}`, { headers: head })
  if (!q.ok) throw new Error('Could not load shared readings (' + q.status + ')')
  const rows = (await q.json()).map(r => ({ ...r, at: Date.parse(r.at) })), s = {}
  for (const r of rows) s[r.supplier] ??= { id: r.supplier, name: r.name || '', licence: r.licence, code: r.code, city: r.city }
  return { suppliers: Object.values(s), readings: rows }
}
