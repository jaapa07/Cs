# Importa texturas PBR e céus HDRI do Poly Haven (CC0) para public/assets.
# Uso: python3 tools/import-polyhaven.py [--only nome1,nome2]
# Precisa de: curl, ImageMagick (convert, para ler .hdr), Python com Pillow e numpy.
#
# Texturas (1k): o AO é multiplicado na cor (com peso 0,5), porque os materiais do jogo não usam aoMap.
#   Conjuntos marcados com gray=True viram tons de cinza com brilho médio fixo, para o material tingir com `color`.
# Céus (4k .hdr de versões "puresky"): exposição automática, curva suave, sRGB; JPG 4096x2048, 2048x1024 e 512x256 (luz ambiente).
#   A metade de baixo (abaixo do horizonte) vira a cor do horizonte, que também é usada na névoa.
#   A posição do sol no panorama vai para public/assets/skies/skies.json, para o jogo girar o céu e alinhar com a luz.
import json, os, subprocess, sys, tempfile
import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = os.path.join(ROOT, 'public', 'assets')
CACHE = os.environ.get('PH_CACHE', os.path.join(tempfile.gettempdir(), 'polyhaven_cache'))
os.makedirs(CACHE, exist_ok=True)
API = 'https://api.polyhaven.com'

# nome no jogo -> (id no Poly Haven, opções)
TEXTURES = {
    'ph_concrete_worn':   ('concrete_floor_worn_001', {}),
    'ph_corrugated':      ('corrugated_iron_02', {'gray': True, 'mean': 0.62}),
    'ph_container':       ('container_side', {'gray': True, 'mean': 0.66}),
    'ph_metal_plate':     ('metal_plate', {}),
    'ph_metal_plate_02':  ('metal_plate_02', {}),
    'ph_rusty_sheet':     ('rusty_metal_sheet', {}),
    'ph_planks':          ('brown_planks_05', {}),
    'ph_planks_dark':     ('dark_wooden_planks', {}),
    'ph_carpet':          ('dirty_carpet', {'gray': True, 'mean': 0.55}),
    'ph_grass':           ('sparse_grass', {}),
    'ph_dirt':            ('dirt', {}),
}
SKIES = {
    'day_partly_cloudy': 'kloofendal_48d_partly_cloudy_puresky',
    'day_clear':         'kloofendal_43d_clear_puresky',
    'sunset_industrial': 'industrial_sunset_02_puresky',
    'dusk':              'table_mountain_1_puresky',
    'night':             'kloppenheim_02_puresky',
}

def get_json(url):  # via curl: a API recusa o User-Agent padrão do urllib
    return json.loads(subprocess.run(['curl', '-sSfL', '--retry', '3', url], check=True, capture_output=True).stdout)

def fetch(url):
    dst = os.path.join(CACHE, url.split('/')[-1])
    if not os.path.exists(dst):
        print('  baixando', url.split('/')[-1], flush=True)
        subprocess.run(['curl', '-sSfL', '--retry', '3', '-o', dst, url], check=True)
    return dst

def srgb_to_lin(c): return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def lin_to_srgb(c): return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(np.maximum(c, 0), 1 / 2.4) - 0.055)

def texture(name, ph, opt):
    print('textura', name, '<-', ph, flush=True)
    files = get_json(f'{API}/files/{ph}')
    pick = lambda k: fetch(files[k]['1k']['jpg']['url']) if k in files else None
    d = os.path.join(OUT, 'textures', name); os.makedirs(d, exist_ok=True)
    col = np.asarray(Image.open(pick('Diffuse')).convert('RGB').resize((1024, 1024), Image.LANCZOS), dtype=np.float32) / 255
    ao_p = pick('AO')
    if ao_p:
        ao = np.asarray(Image.open(ao_p).convert('L').resize((1024, 1024), Image.LANCZOS), dtype=np.float32)[..., None] / 255
        col = lin_to_srgb(srgb_to_lin(col) * (1 - 0.5 * (1 - ao)))
    if opt.get('gray'):
        lin = srgb_to_lin(col); y = lin[..., 0] * 0.2126 + lin[..., 1] * 0.7152 + lin[..., 2] * 0.0722
        target = srgb_to_lin(np.float32(opt.get('mean', 0.7)))
        y = np.clip(y * (target / max(y.mean(), 1e-4)), 0, 1)
        col = np.repeat(lin_to_srgb(y)[..., None], 3, axis=2)
    Image.fromarray((np.clip(col, 0, 1) * 255 + 0.5).astype(np.uint8)).save(os.path.join(d, 'color.jpg'), quality=86, optimize=True)
    for key, out in (('nor_gl', 'normalgl'), ('Rough', 'roughness'), ('Metal', 'metalness')):
        p = pick(key)
        if not p: continue
        im = Image.open(p); im = im.convert('RGB' if key == 'nor_gl' else 'L').resize((1024, 1024), Image.LANCZOS)
        im.save(os.path.join(d, out + '.jpg'), quality=90 if key == 'nor_gl' else 86, optimize=True)

def read_hdr(path):
    pfm = path + '.pfm'
    if not os.path.exists(pfm): subprocess.run(['convert', path, '-endian', 'LSB', 'PFM:' + pfm], check=True)
    with open(pfm, 'rb') as f:
        hdr = []
        while len(hdr) < 3:  # pula comentários que o ImageMagick grava no cabeçalho
            line = f.readline().strip()
            if not line.startswith(b'#'): hdr.append(line)
        kind = hdr[0]; w, h = map(int, hdr[1].split()); scale = float(hdr[2])
        data = np.fromfile(f, dtype='<f4' if scale < 0 else '>f4')
    img = data.reshape(h, w, 3 if kind == b'PF' else 1)
    return np.flipud(img).astype(np.float32)  # PFM guarda de baixo para cima

def sky(name, ph, meta):
    print('céu', name, '<-', ph, flush=True)
    files = get_json(f'{API}/files/{ph}')
    img = read_hdr(fetch(files['hdri']['4k']['hdr']['url']))
    h, w, _ = img.shape
    lum = img @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    upper = lum[: h // 2]
    # sol: centroide dos pixels mais brilhantes do hemisfério de cima
    thr = np.percentile(upper, 99.97); ys, xs = np.nonzero(upper >= thr)
    wts = upper[ys, xs]
    ang = np.arctan2((np.sin(xs / w * 2 * np.pi) * wts).sum(), (np.cos(xs / w * 2 * np.pi) * wts).sum())
    sun_u = (ang / (2 * np.pi)) % 1.0; sun_v = float((ys * wts).sum() / wts.sum()) / h
    # exposição: mediana do céu (sem o sol) vai para ~0,28 linear (de dia); à noite bem mais escuro
    med = float(np.median(upper)); night = 'night' in name
    k = (0.018 if night else 0.28) / max(med, 1e-6)
    L = np.maximum(lum * k, 1e-6)
    # Reinhard estendido na luminância (preserva o matiz); o branco fica no percentil 99,9 do céu
    Lw = max(float(np.percentile(L[: h // 2], 99.9)), 1.0)
    Ld = L * (1 + L / (Lw * Lw)) / (1 + L)
    x = np.clip(img * k * (Ld / L)[..., None], 0, 1)
    # horizonte: média linear de uma faixa logo acima da linha do horizonte
    band = x[int(h * 0.44): int(h * 0.495)]
    horizon = band.reshape(-1, 3).mean(0)
    # abaixo do horizonte: degradê até a cor do horizonte (o chão de fundo do jogo some nessa mesma cor)
    yy = np.arange(h)[:, None, None] / h
    t = np.clip((yy - 0.5) / 0.02, 0, 1)
    ground = horizon
    x = x * (1 - t) + ground * t
    srgb = lin_to_srgb(x)
    d = os.path.join(OUT, 'skies'); os.makedirs(d, exist_ok=True)
    full = Image.fromarray((srgb * 255 + 0.5).astype(np.uint8))
    full.save(os.path.join(d, name + '.jpg'), quality=88, optimize=True)                                    # fundo (presets altos)
    full.resize((2048, 1024), Image.LANCZOS).save(os.path.join(d, name + '_2k.jpg'), quality=88, optimize=True)  # fundo (presets leves/celular)
    full.resize((512, 256), Image.LANCZOS).save(os.path.join(d, name + '_env.jpg'), quality=90, optimize=True)   # luz ambiente (PMREM)
    hz = lin_to_srgb(horizon)
    meta[name] = {
        'source': ph,
        'sunU': round(float(sun_u), 4), 'sunV': round(float(sun_v), 4),
        'sunElevation': round(float(90 - sun_v * 180), 1),
        'horizon': '#%02x%02x%02x' % tuple(int(round(c * 255)) for c in hz),
    }

def main():
    only = None
    if '--only' in sys.argv: only = set(sys.argv[sys.argv.index('--only') + 1].split(','))
    for n, (ph, opt) in TEXTURES.items():
        if not only or n in only: texture(n, ph, opt)
    meta_path = os.path.join(OUT, 'skies', 'skies.json')
    meta = json.load(open(meta_path)) if os.path.exists(meta_path) else {}
    for n, ph in SKIES.items():
        if not only or n in only: sky(n, ph, meta)
    os.makedirs(os.path.dirname(meta_path), exist_ok=True)
    json.dump(meta, open(meta_path, 'w'), indent=1, ensure_ascii=False)
    print('pronto')

if __name__ == '__main__':
    main()
