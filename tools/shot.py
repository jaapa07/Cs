# Captura de tela com Chrome headless (WebGL via SwiftShader). Uso: python3 tools/shot.py URL saida.png [w h] [espera_ms]
import sys, asyncio, json
from playwright.async_api import async_playwright
async def main():
    url, out = sys.argv[1], sys.argv[2]
    w = int(sys.argv[3]) if len(sys.argv) > 3 else 1600; h = int(sys.argv[4]) if len(sys.argv) > 4 else 900
    wait = int(sys.argv[5]) if len(sys.argv) > 5 else 0
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width': w, 'height': h})
        logs = []
        pg.on('console', lambda m: logs.append(f'[{m.type}] {m.text}'))
        pg.on('pageerror', lambda e: logs.append(f'[pageerror] {e}'))
        await pg.goto(url)
        try: await pg.wait_for_function('window.__done === true', timeout=120000)
        except Exception as e: logs.append('timeout __done')
        if wait: await pg.wait_for_timeout(wait)
        await pg.screenshot(path=out)
        info = await pg.evaluate('window.__info || null')
        if info: print('\n'.join(info) if isinstance(info, list) else json.dumps(info))
        for l in logs[:40]: print(l)
        await b.close()
asyncio.run(main())
