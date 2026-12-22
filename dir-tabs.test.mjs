import { JSDOM } from 'jsdom';
import { spawn } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/* De echte catalogus bevat geen verzonnen aanbieders meer: test de lijstweergave
   met een tijdelijke fixture op een eigen server. */
const catalog = JSON.parse(await readFile(new URL('./data/catalog.json', import.meta.url), 'utf8'));
catalog.providers = Array.from({ length: 130 }, (_, i) => ({ slug: `test-${i}`, name: `Testschool ${i}`, category: 'hondenschool', city: Object.keys(catalog.places)[0], province: 'Drenthe', address: 'Teststraat 1', breeds: ['alle-rassen'], specializations: [] }));
const fixture = join(tmpdir(), 'trimgids-test-catalog.json');
await writeFile(fixture, JSON.stringify(catalog));
const server = spawn(process.execPath, ['server.mjs'], { env: { ...process.env, PORT: '3199', CATALOG_FILE: fixture }, stdio: 'ignore' });
process.on('exit', () => server.kill());
const URL_ = 'http://localhost:3199/hondenschool';
let response;
for (let i = 0; i < 100 && !response; i++) response = await fetch(URL_).catch(() => new Promise(r => setTimeout(r, 100)));
const html = await response.text();
const dom = new JSDOM(html, { runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true, url: URL_ });
const d = dom.window.document;
let pass = 0, fail = 0;
const t = (ok, name) => { if (ok) { pass++; console.log('PASS', name); } else { fail++; console.log('FAIL', name); } };

t(d.querySelectorAll('.dir-tab').length === 2, '2 dir-tabs');
t(d.querySelector('#pane-explore').classList.contains('is-on'), 'explore pane actief default');
t(d.querySelector('#pane-list').hasAttribute('hidden'), 'list pane verborgen (js init)');
t(d.querySelectorAll('.dir-rows .dir-row').length >= 12, 'compacte resultatenrijen (Ronde 27)');
t(!!d.querySelector('.dir-hero'), '1 hero-foto bovenaan de resultaten');
t(!d.querySelector('.dir-mini-grid'), 'geen mini-fotokaarten meer');
const all = d.querySelectorAll('#dir-grid .pc-card').length;
t(all === 36, `36 kaarten in volledige lijst (${all})`);
t(html.indexOf('data-nl-map') < html.indexOf('id="dir-grid"'), 'map vóór de lijst in HTML');

const showAll = d.getElementById('dir-show-all');
showAll.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
t(!d.querySelector('#pane-list').hasAttribute('hidden'), 'klik "toon alle" -> lijst paneel zichtbaar');
t(!d.querySelector('#pane-explore').classList.contains('is-on'), 'explore pane uit');

const tabExplore = d.getElementById('tab-explore');
tabExplore.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
t(d.querySelector('#pane-explore').classList.contains('is-on'), 'terug naar kaart werkt');
t(d.querySelector('#pane-list').hasAttribute('hidden'), 'lijst weer verborgen');
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
