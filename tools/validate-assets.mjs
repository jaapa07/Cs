// Gera public/assets/manifest.json e valida se todo asset referenciado no código existe (e vice-versa).
// Uso: node tools/validate-assets.mjs [--write]
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const A = path.join(ROOT, 'public/assets');
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const files = walk(A).map(f => path.relative(A, f).split(path.sep).join('/')).filter(f => f !== 'manifest.json');

const SOURCE = [
  [/^models\/characters\//, 'Quaternius — Ultimate Modular Men/Women', 'CC0-1.0'],
  [/^models\/weapons\/sf_/, 'Quaternius — Sci-Fi Modular Gun Pack', 'CC0-1.0'],
  [/^models\/weapons\/sv_/, 'Quaternius — Survival Pack', 'CC0-1.0'],
  [/^models\/weapons\/fp_/, 'Quaternius — Animated FPS Guns', 'CC0-1.0'],
  [/^models\/props\/cp_/, 'Quaternius — Cyberpunk Game Kit', 'CC0-1.0'],
  [/^models\/props\/st_/, 'Quaternius — Modular Streets Pack', 'CC0-1.0'],
  [/^models\/props\/sv_/, 'Quaternius — Survival Pack', 'CC0-1.0'],
  [/^models\/props\/kn_/, 'Kenney — Furniture Pack', 'CC0-1.0'],
  [/^models\/vehicles\/tank/, 'Quaternius — Animated Tanks Pack', 'CC0-1.0'],
  [/^models\/vehicles\/car_/, 'Quaternius — Realistic Car Pack', 'CC0-1.0'],
  [/^models\/vehicles\/pt_/, 'Quaternius — Public Transport Pack', 'CC0-1.0'],
  [/^models\/vehicles\/tr_/, 'Quaternius — Train Pack', 'CC0-1.0'],
  [/^models\/vehicles\/air_/, 'Quaternius — Airplane Pack', 'CC0-1.0'],
  [/^models\/buildings\//, 'Quaternius — Ultimate Buildings Pack', 'CC0-1.0'],
  [/^textures\/ph_/, 'Poly Haven — texturas PBR (tools/import-polyhaven.py)', 'CC0-1.0'],
  [/^textures\//, 'ambientCG (via itz019/tls-textures)', 'CC0-1.0'],
  [/^skies\//, 'Poly Haven — HDRIs "puresky" convertidos (tools/import-polyhaven.py)', 'CC0-1.0'],
  [/^sfx\/(pistol|rifle|sniper)_shot/, 'The Free Firearm Sound Library (OpenGameArt)', 'CC0-1.0'],
  [/^sfx\/melee_swing|^sfx\/roll_whoosh/, 'artisticdude — Swishes Sound Pack', 'CC0-1.0'],
  [/^sfx\/ks_/, 'Kenney — KenShooter', 'CC0-1.0'],
  [/^sfx\//, 'Kenney — Interface/Impact Sounds', 'CC0-1.0'],
  [/^music\//, 'yd — EmptyCity (OpenGameArt)', 'CC0-1.0'],
  [/^ui\/preview_/, 'ZONA QUENTE — capturas renderizadas dos mapas (tools/render-previews.py)', 'original'],
];
const meta = f => { for (const [re, src, lic] of SOURCE) if (re.test(f)) return { source: src, license: lic }; return { source: 'desconhecida', license: '?' }; };

const manifest = { version: 1, generated: new Date().toISOString(), counts: {}, textures: {}, files: {} };
for (const f of files) {
  const st = fs.statSync(path.join(A, f));
  manifest.files[f] = { bytes: st.size, ...meta(f) };
  const kind = f.split('/')[0] + (f.startsWith('models/') ? '/' + f.split('/')[1] : '');
  manifest.counts[kind] = (manifest.counts[kind] ?? 0) + 1;
  if (f.startsWith('textures/')) { const [, name, file] = f.split('/'); (manifest.textures[name] ??= []).push(file.replace('.jpg', '')); }
}
// referências no código
const src = walk(path.join(ROOT, 'src')).filter(f => /\.(js|json)$/.test(f));
const refs = new Set(); const re = /['"`]((?:models|textures|sfx|music|ui)\/[\w\-./]+?\.(?:glb|jpg|png|ogg|wav))['"`]/g;
const prefixRe = /(?:const|let)\s+(\w+)\s*=\s*'((?:models)\/\w+\/)'/g;
for (const f of src) {
  const t = fs.readFileSync(f, 'utf8'); let m;
  while ((m = re.exec(t))) refs.add(m[1]);
  const prefixes = {}; while ((m = prefixRe.exec(t))) prefixes[m[1]] = m[2];
  for (const [v, pre] of Object.entries(prefixes)) { const r2 = new RegExp(v + `\\s*\\+\\s*'([\\w\\-./]+\\.glb)'`, 'g'); while ((m = r2.exec(t))) refs.add(pre + m[1]); }
}
// sons referenciados pelo AudioSystem
const audioSrc = fs.readFileSync(path.join(ROOT, 'src/audio/AudioSystem.js'), 'utf8'); let am; const are = /'((?:sfx|music)\/[\w.\-]+)'/g; while ((am = are.exec(audioSrc))) refs.add(am[1]);
// texturas PBR referenciadas por nome
const matSrc = fs.readFileSync(path.join(ROOT, 'src/render/Materials.js'), 'utf8'); const pre = /pbr: '(\w+)'/g; while ((am = pre.exec(matSrc))) refs.add(`textures/${am[1]}/color.jpg`);
// céus HDRI citados pelos mapas (fundo 4k, fundo 2k e versão da luz ambiente)
for (const f of walk(path.join(ROOT, 'src/maps'))) { const t = fs.readFileSync(f, 'utf8'); const hre = /hdri: '(\w+)'/g; let hm; while ((hm = hre.exec(t))) for (const suf of ['', '_2k', '_env']) refs.add(`skies/${hm[1]}${suf}.jpg`); }
const missing = [...refs].filter(r => !files.includes(r));
const unknown = files.filter(f => manifest.files[f].license === '?');
manifest.referenced = [...refs].sort();
const total = files.reduce((s, f) => s + manifest.files[f].bytes, 0);
console.log(`assets: ${files.length} arquivos, ${(total / 1048576).toFixed(1)} MB; referenciados no código: ${refs.size}`);
console.log('por tipo:', manifest.counts);
if (unknown.length) console.log('SEM LICENÇA CONHECIDA:', unknown);
if (missing.length) { console.error('FALTANDO:', missing); }
if (process.argv.includes('--write')) { fs.writeFileSync(path.join(A, 'manifest.json'), JSON.stringify(manifest, null, 1)); console.log('manifest.json escrito'); }
process.exit(missing.length || unknown.length ? 1 : 0);
