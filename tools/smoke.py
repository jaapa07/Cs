# Teste de fumaça com navegador real: abre o jogo, captura erros do console e tira screenshots.
import sys, asyncio, json
from playwright.async_api import async_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:5173/?autostart'
SCRIPT = sys.argv[2] if len(sys.argv) > 2 else ''
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 720})
        logs = []
        pg.on('console', lambda m: logs.append(f'[{m.type}] {m.text}') if m.type in ('error', 'warning') else None)
        pg.on('pageerror', lambda e: logs.append(f'[pageerror] {e}'))
        pg.on('requestfailed', lambda r: logs.append(f'[reqfail] {r.url}'))
        pg.on('response', lambda r: logs.append(f'[http {r.status}] {r.url}') if r.status >= 400 else None)
        await pg.add_init_script('window.__ZQ_TEST = true;')
        await pg.goto(URL)
        if SCRIPT:
            exec_globals = {'pg': pg, 'asyncio': asyncio}
            code = 'async def _run():\n' + '\n'.join('    ' + l for l in open(SCRIPT).read().splitlines())
            exec(code, exec_globals)
            await exec_globals['_run']()
        else:
            await pg.wait_for_timeout(15000)
            await pg.screenshot(path='/tmp/smoke.png')
        for l in logs[:60]: print(l)
        await b.close()
asyncio.run(main())
