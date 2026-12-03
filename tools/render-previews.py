# Renderiza as miniaturas dos mapas (public/assets/ui/preview_<id>.jpg) a partir dos próprios mapas 3D.
# Uso: npm run dev (em outro terminal) e depois: python3 tools/render-previews.py [mapas...]
import sys, asyncio, os
from playwright.async_api import async_playwright
from PIL import Image
MAPS = sys.argv[1:] or ['usina', 'favela', 'terminal', 'treino', 'porto', 'porto_noite', 'estacao', 'telhados', 'plataforma', 'base', 'usina_noite']
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'ui')
os.makedirs(OUT, exist_ok=True)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH', '/usr/bin/google-chrome'), args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        for m in MAPS:
            pg = await b.new_page(viewport={'width': 960, 'height': 540})
            await pg.goto(f'http://localhost:5173/tools/viewer/map.html?map={m}')
            await pg.wait_for_function('window.__done === true', timeout=300000)
            await pg.wait_for_timeout(500)
            tmp = f'/tmp/prev_{m}.png'; await pg.screenshot(path=tmp)
            Image.open(tmp).convert('RGB').resize((640, 360), Image.LANCZOS).save(os.path.join(OUT, f'preview_{m}.jpg'), quality=82)
            print('ok', m); await pg.close()
        await b.close()
asyncio.run(main())
