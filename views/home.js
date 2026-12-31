// The scroll story under the scanner.
import { $ } from '../core.js'
import { scene, between, ease, words, calm, tilt } from '../lib/motion.js'
scene($('hero'), p => { if (calm) return; $('hero-can').style.transform = `scale(${.94 + p * .1})` })
// light comes from the upper left, so the shadow falls to the right and follows the can as it turns
{ const g = $('ground'), can = document.querySelector('.can'); tilt($('hero'), can); if (!calm) $('hero').addEventListener('pointermove', e => { const r = $('hero').getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5; g.style.setProperty('--sx', x) }, { passive: true }) }
const w = words($('claim')); scene($('claim-scene'), p => w(between(p, .02, .8)))
const steps = [...document.querySelectorAll('#story li')], art = [...document.querySelectorAll('#story .pic')]
scene($('story'), p => { const n = steps.length, i = Math.min(n - 1, Math.floor(p * n)); steps.forEach((s, k) => s.classList.toggle('on', calm || k === i)); art.forEach((a, k) => { const at = p * n - .5 - k; a.style.opacity = calm ? +(k === 0) : Math.max(0, 1 - Math.max(0, Math.abs(at) - .32) * 5); a.style.transform = calm ? '' : `scale(${1 - Math.min(.16, Math.max(0, Math.abs(at) - .3) * .4)}) translateY(${-at * 26}px)` }); $('story').style.setProperty('--beam', between(p * n, .1, .9)); $('story').style.setProperty('--dip', ease(between(p * n - 1, .05, .6))); $('story').style.setProperty('--fill', ease(between(p * n - 2, .05, .6))) })
