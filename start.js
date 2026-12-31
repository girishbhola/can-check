// Runs first and needs no data, so the tabs, buttons and motion answer straight away.
import { rise, swap, tick } from './lib/motion.js'
const pill = document.createElement('i'); pill.className = 'pill'; pill.setAttribute('aria-hidden', 'true'); document.querySelector('nav').append(pill)
function slide() { const a = document.querySelector('nav a[aria-current]'); if (a) pill.style.cssText = `width:${a.offsetWidth}px;height:${a.offsetHeight}px;transform:translate(${a.offsetLeft}px,${a.offsetTop}px)` }
addEventListener('resize', slide); document.fonts?.ready.then(slide)
const TABS = ['check', 'shops', 'tests', 'learn', 'how']
function tab() {
  const t = TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'check', go = () => { for (const v of TABS) { document.getElementById('v-' + v).hidden = v !== t; document.querySelector(`nav a[href="#${v}"]`).toggleAttribute('aria-current', v === t) } if (tab.last && tab.last !== t) scrollTo(0, 0); tab.last = t; slide(); rise(); tick() }
  document.documentElement.dataset.dir = tab.last && TABS.indexOf(t) < TABS.indexOf(tab.last) ? 'back' : 'next'
  if (tab.last && tab.last !== t && !globalThis.quickTab) { const r = document.documentElement; r.classList.add('moving'); const v = swap(go); (v?.finished || Promise.resolve()).catch(() => { }).then(() => { r.classList.remove('moving'); delete r.dataset.dir }) } else go(); globalThis.quickTab = false
}
addEventListener('hashchange', tab); tab()

// "Scan the can" pressed before everything has arrived: remember it
const live = document.getElementById('live'), early = () => { if (globalThis.appReady || live.onclick) return; document.getElementById('status').textContent = 'Getting the camera ready…'; addEventListener('app-ready', () => { document.getElementById('status').textContent = ''; live.click() }, { once: true }); live.removeEventListener('click', early) }
live.addEventListener('click', early)
