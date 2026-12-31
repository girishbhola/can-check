// Real shops, asked live from Google Maps with the site owner's own key. Nothing Google returns is saved: its rules only allow keeping the place id.
import { GOOGLE_MAPS_KEY as KEY } from '../config.js'
export const hasKey = !!KEY
const ASK = ['20 litre drinking water can supplier in ', 'water jar delivery in ', 'packaged drinking water supplier in ', 'RO water plant in ']
export const mapsLink = where => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(ASK[0] + where)
export function finder(where) {
  const seen = new Set(); let q = 0, page = null
  return { get more() { return q < ASK.length }, async next() {
    const r = await fetch('https://places.googleapis.com/v1/places:searchText', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': KEY, 'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.googleMapsUri,places.businessStatus,nextPageToken' }, body: JSON.stringify({ textQuery: ASK[q] + where, regionCode: 'IN', languageCode: 'en', pageSize: 20, ...(page ? { pageToken: page } : {}) }) })
    if (!r.ok) throw new Error(r.status === 403 ? 'Google refused the key. Check that Places API (New) is on and this site is allowed.' : r.status === 429 ? 'Google’s limit for this key was reached. Try later.' : 'Google Maps didn’t answer (' + r.status + ').')
    const j = await r.json(); page = j.nextPageToken || null; if (!page) q++
    return (j.places || []).filter(p => p.businessStatus !== 'CLOSED_PERMANENTLY' && !seen.has(p.id) && seen.add(p.id)).map(p => ({ id: p.id, name: p.displayName?.text || 'Unnamed', address: p.formattedAddress || '', url: /^https:\/\/(maps|www)\.google\.com\//.test(p.googleMapsUri || '') ? p.googleMapsUri : 'https://www.google.com/maps/search/?api=1&query=Google&query_place_id=' + encodeURIComponent(p.id) }))
  } }
}
