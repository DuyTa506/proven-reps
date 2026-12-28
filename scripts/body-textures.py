"""Ảnh da, tóc, mắt cho thân ngoài, làm từ ảnh CC0 của MakeHuman. Chạy: python3 scripts/body-textures.py <thư mục ảnh>"""
import sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter

src, out = sys.argv[1].rstrip('/') + '/', 'static/model/'
load = lambda n, m, s: Image.open(src + n + '.png').convert(m).resize((s, s), 3)

# Da nam: thêm râu lún phún quanh hàm; toạ độ theo ảnh 700 điểm
skin, k = load('young_lightskinned_male_diffuse', 'RGB', 1024), 1024 / 700
mask = Image.new('L', skin.size, 0)
jaw = [(585, 272), (612, 285), (626, 325), (620, 345), (620, 379), (626, 399), (612, 440), (585, 452), (640, 470), (690, 420), (697, 362), (690, 304), (640, 254)]
ImageDraw.Draw(mask).polygon([(x * k, y * k) for x, y in jaw], fill=255)
mask = mask.filter(ImageFilter.GaussianBlur(9))
ImageDraw.Draw(mask).ellipse([625 * k, 342 * k, 650 * k, 382 * k], fill=0)
mask = mask.filter(ImageFilter.GaussianBlur(3))
hairs = Image.effect_noise(skin.size, 90).filter(ImageFilter.GaussianBlur(0.6)).point(lambda v: min(255, int(70 + v * 0.62)))
mask = ImageChops.multiply(mask, hairs).point(lambda v: int(v * 0.72))
Image.composite(Image.new('RGB', skin.size, (112, 78, 54)), skin, mask).save(out + 'skin-m.webp', quality=84, method=6)
load('young_lightskinned_female_diffuse', 'RGB', 1024).save(out + 'skin-f.webp', quality=82, method=6)

# Tóc nam nhuộm vàng sẫm theo độ sáng của ảnh gốc
hair = load('short02_diffuse', 'RGBA', 512)
light = hair.convert('L').point(lambda v: min(255, int(v * 1.9)))
dyed = Image.merge('RGB', [light.point(lambda v, a=a, b=b: int(a + (b - a) * (v / 255) ** 0.9)) for a, b in zip((30, 20, 12), (226, 184, 122))])
dyed.putalpha(hair.getchannel('A'))
dyed.save(out + 'hair-m.webp', quality=82, method=6)
load('ponytail01_diffuse', 'RGBA', 512).save(out + 'hair-f.webp', quality=80, method=6)

# Mắt, mày, mi xếp cạnh nhau
for sex, eye, lash in (('m', 'blue_eye', 'eyelashes01'), ('f', 'green_eye', 'eyelashes02')):
    sheet = Image.new('RGBA', (768, 256), (0, 0, 0, 0))
    for i, n in enumerate((eye, 'eyebrow001', lash)):
        sheet.paste(load(n, 'RGBA', 256), (i * 256, 0))
    sheet.save(out + f'face-{sex}.webp', quality=88, method=6, exact=True)
