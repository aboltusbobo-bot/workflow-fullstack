# Генерирует иллюстрации для публичных страниц:
# - PNG (baseline, без сжатия — тяжёлые) и WebP (оптимизированные)
# Запуск: python scripts/make-images.py
from PIL import Image, ImageDraw, ImageFont
import os

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'img')
os.makedirs(OUT, exist_ok=True)

FONT_BOLD = r'C:\Windows\Fonts\arialbd.ttf'
FONT_REG = r'C:\Windows\Fonts\arial.ttf'

PALETTES = {
    'hero':              ((79, 70, 229), (139, 92, 246), 'WorkFlow'),
    'steps':             ((14, 116, 144), (59, 130, 246), '3 шага'),
    'article-create':    ((5, 150, 105), (16, 185, 129), 'Создание заявки'),
    'article-statuses':  ((217, 119, 6), (245, 158, 11), 'Статусы'),
    'article-roles':     ((190, 24, 93), (236, 72, 153), 'Роли'),
    'article-security':  ((15, 23, 42), (71, 85, 105), 'Безопасность'),
    'og-cover':          ((79, 70, 229), (49, 46, 129), 'WorkFlow — система заявок'),
}

def gradient(size, c1, c2):
    w, h = size
    img = Image.new('RGB', size)
    px = img.load()
    for y in range(h):
        for x in range(w):
            t = (x / w + y / h) / 2
            px[x, y] = tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3))
    return img

def decorate(img, title):
    w, h = img.size
    d = ImageDraw.Draw(img, 'RGBA')
    # декоративные круги
    d.ellipse([w * 0.62, -h * 0.25, w * 1.05, h * 0.55], fill=(255, 255, 255, 28))
    d.ellipse([-w * 0.12, h * 0.55, w * 0.28, h * 1.35], fill=(255, 255, 255, 22))
    d.ellipse([w * 0.72, h * 0.55, w * 0.98, h * 1.1], fill=(0, 0, 0, 30))
    # заголовок
    try:
        f = ImageFont.truetype(FONT_BOLD, int(h * 0.13))
    except OSError:
        f = ImageFont.load_default()
    bbox = d.textbbox((0, 0), title, font=f)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    d.text(((w - tw) / 2, (h - th) / 2), title, font=f, fill=(255, 255, 255, 235))
    return img

SIZES = {'hero': (1600, 900), 'steps': (1200, 675), 'og-cover': (1200, 630)}

for name, (c1, c2, title) in PALETTES.items():
    size = SIZES.get(name, (1200, 630))
    img = decorate(gradient(size, c1, c2), title)
    png_path = os.path.join(OUT, name + '.png')
    webp_path = os.path.join(OUT, name + '.webp')
    img.save(png_path, optimize=False, compress_level=0)  # baseline: тяжёлый PNG
    img.save(webp_path, 'WEBP', quality=80, method=6)     # оптимизированный WebP
    print(f'{name}: PNG {os.path.getsize(png_path)//1024} KB -> WebP {os.path.getsize(webp_path)//1024} KB')
