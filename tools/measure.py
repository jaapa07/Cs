# Mede: bytes baixados até o menu (primeiro carregamento), custo de CPU da simulação por quadro e memória JS ao trocar de partida.
# Uso: npm run build && npx vite preview --port 4173  (em outro terminal) ; python3 tools/measure.py
import asyncio, json, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH', '/usr/bin/google-chrome'), args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 720})
        cdp = await pg.context.new_cdp_session(pg); await cdp.send('Network.enable')
        total = {'bytes': 0}
        cdp.on('Network.loadingFinished', lambda e: total.__setitem__('bytes', total['bytes'] + e.get('encodedDataLength', 0)))
        await pg.add_init_script('window.__ZQ_TEST = true;')
        await pg.goto('http://localhost:4173/?autostart')
        await pg.wait_for_function('window.__ZQ && window.__ZQ.state === "menu"', timeout=300000)
        await pg.wait_for_timeout(2000)
        res = {'primeiro_carregamento_MB': round(total['bytes'] / 1048576, 2)}
        await pg.evaluate('window.__ZQ.input.noLock = true')
        for label, cfg in [('bomba_5v5_usina', {'mode': 'competitivo', 'map': 'usina', 'team': 'FT', 'difficulty': 'veterano'}), ('tdm_8v8_terminal', {'mode': 'tdm', 'map': 'terminal', 'team': 'FT', 'difficulty': 'veterano'}), ('bomba_5v5_favela', {'mode': 'competitivo', 'map': 'favela', 'team': 'FT', 'difficulty': 'veterano'})]:
            t0 = await pg.evaluate('performance.now()')
            await pg.evaluate(f'window.__ZQ.startMatch({json.dumps(cfg)})')
            await pg.wait_for_function('window.__ZQ.state === "playing"', timeout=300000)
            t1 = await pg.evaluate('performance.now()')
            r = await pg.evaluate('''(() => { const a = window.__ZQ; a.player.protect = 1e9; a.mode.time = Math.min(a.mode.time, 0.1); a.simulate(0.5);
                const N = 300, dt = 1/60; const t = []; for (let i = 0; i < N; i++) { const s = performance.now(); a.game.update(dt); a.hud.update(dt); t.push(performance.now() - s); }
                t.sort((x, y) => x - y); const r = a.gr.renderer.info; const s2 = performance.now(); a.gr.render(); const rt = performance.now() - s2;
                return { cpu_media_ms: +(t.reduce((x, y) => x + y) / N).toFixed(2), cpu_p95_ms: +t[Math.floor(N * 0.95)].toFixed(2), draw_calls: r.render.calls, triangulos: r.render.triangles, geometrias: r.memory.geometries, texturas: r.memory.textures, render_swiftshader_ms: +rt.toFixed(0), heap_MB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(0) : null }; })()''')
            r['carregamento_s'] = round((t1 - t0) / 1000, 1)
            res[label] = r
            await pg.evaluate('window.__ZQ.quitToMenu()')
            await pg.wait_for_function('window.__ZQ.state === "menu"', timeout=120000)
        mem = await pg.evaluate('(() => { if (window.gc) window.gc(); const r = window.__ZQ.gr.renderer.info.memory; return { geometrias_no_menu: r.geometries, texturas_no_menu: r.textures, heap_MB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(0) : null }; })()')
        res['apos_3_partidas'] = mem
        print(json.dumps(res, indent=1, ensure_ascii=False))
        open('docs/perf.json', 'w').write(json.dumps(res, indent=1, ensure_ascii=False))
        await b.close()
asyncio.run(main())
