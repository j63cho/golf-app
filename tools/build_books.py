"""골프 책 EPUB → 앱용 장별 JSON + 그림(webp) → AES-GCM으로 잠금 → golf-app/books/*.bin
쓰는 법: python3 build.py KEYFILE OUTDIR
- 거리: 숫자는 그대로, 단위만 m → 야드 (cm·mm·km는 그대로)
- 장 제목은 EPUB의 h1 그대로 (처방 📖 단추가 「3장」「부록 A」처럼 제목 앞부분으로 장을 찾음)
- 그림: 본문 순서대로 id-1, id-2 … / 표지 id-cover
"""
import sys, os, re, io, json, zipfile, base64, html as H
from PIL import Image
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

BOOKS = [  # id, 시리즈(앞부분만 앱이 씀), 파일
    ('s100', '스코어 깨기 1', 'src/s100.epub'),
    ('s90', '스코어 깨기 2', 'src/s90.epub'),
    ('s80', '스코어 깨기 3', 'src/s80.epub'),
    ('putt', '골프 완전 정복 2', 'src/putt.epub'),
    ('appr', '골프 완전 정복 3', 'src/appr.epub'),
    ('trbl', '골프 완전 정복 5', 'src/trbl.epub'),
    ('miss', '골프 완전 정복 4', 'src/miss.epub'),
    ('ball', '골프 완전 정복 6', 'src/ball.epub'),
]
VER = '20261129'

def yards(s):
    # 숫자 뒤 m → 야드 (5cm, 3mm, 2km, 10mph 등은 건드리지 않음)
    s = re.sub(r'(\d)\s?m(?![A-Za-z])', r'\1야드', s)
    # 「거리는 m로 적었다」처럼 숫자 없이 홀로 쓴 m
    s = re.sub(r'(?<![A-Za-z0-9])m(?=[로를는은이가와에의 ])', '야드', s)
    return s

def webp(data, maxw=1200):
    im = Image.open(io.BytesIO(data))
    if im.mode not in ('RGB', 'RGBA'): im = im.convert('RGBA')
    if im.width > maxw: im = im.resize((maxw, round(im.height * maxw / im.width)), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, 'WEBP', quality=80, method=6); return b.getvalue()

def clean(body, imgmap):
    body = re.sub(r'<h1[^>]*>.*?</h1>', '', body, count=1, flags=re.S)
    body = re.sub(r'</?section[^>]*>', '', body)
    body = re.sub(r'</?(div|span|figure)[^>]*>', '', body)
    def img(m):
        src = re.search(r'src="([^"]+)"', m.group(0)); alt = re.search(r'alt="([^"]*)"', m.group(0))
        k = imgmap(src.group(1)) if src else None
        return '<img data-img="%s" alt="%s">' % (k, alt.group(1) if alt else '') if k else ''
    body = re.sub(r'<img[^>]*>', img, body)
    body = re.sub(r'<(figcaption)[^>]*>', r'<p class="cap">', body).replace('</figcaption>', '</p>')
    # 꼭 필요한 속성 말고 지움
    body = re.sub(r'<(h2|h3|h4|p|ul|ol|li|table|thead|tbody|tr|th|td|strong|em|blockquote|a|sup|sub|hr|br)\b(?:[^>]*?)(/?)>',
                  lambda m: '<%s%s%s>' % (m.group(1), ' class="cap"' if 'class="cap"' in m.group(0) else '', m.group(2)), body)
    body = re.sub(r'</?a>', '', body)
    body = re.sub(r'\s*\n\s*', '\n', body).strip()
    return yards(body)

def build(bid, series, path, out, key):
    z = zipfile.ZipFile(path); opf = z.read('EPUB/content.opf').decode()
    title = H.unescape(re.search(r'<dc:title[^>]*>(.*?)</dc:title>', opf, re.S).group(1)).strip()
    man = {}
    for it in re.findall(r'<item\b[^>]*>', opf):
        i = re.search(r'\bid="([^"]+)"', it); h = re.search(r'\bhref="([^"]+)"', it)
        if i and h: man[i.group(1)] = H.unescape(h.group(1))
    spine = re.findall(r'<itemref idref="([^"]+)"', opf)
    cid = re.search(r'<meta name="cover" content="([^"]+)"', opf)
    files = []
    cnt = [0]; seen = {}
    def imgmap(src):
        name = os.path.normpath(os.path.join('EPUB/text', src)).replace('\\', '/')
        if name in seen: return seen[name]
        cnt[0] += 1; k = '%s-%d' % (bid, cnt[0]); seen[name] = k
        files.append((k + '.bin', webp(z.read(name)))); return k
    chapters = []
    for it in spine:
        href = man.get(it, '')
        if not re.match(r'text/ch\d+\.xhtml', href): continue
        t = z.read('EPUB/' + href).decode('utf-8')
        h1 = re.search(r'<h1[^>]*>(.*?)</h1>', t, re.S)
        if not h1: continue
        ct = re.sub(r'\s+', ' ', H.unescape(re.sub(r'<[^>]+>', '', h1.group(1)))).strip()
        body = t.split('<body', 1)[1].split('>', 1)[1].rsplit('</body>', 1)[0]
        chapters.append({'n': len(chapters), 'title': yards(ct), 'html': clean(body, imgmap)})
    if cid: files.append((bid + '-cover.bin', webp(z.read('EPUB/' + man[cid.group(1)]), 600)))
    book = {'id': bid, 'title': title, 'series': series, 'chapters': chapters}
    files.append((bid + '.bin', json.dumps(book, ensure_ascii=False).encode()))
    a = AESGCM(key)
    for name, data in files:
        iv = os.urandom(12); open(os.path.join(out, name), 'wb').write(iv + a.encrypt(iv, data, None))
    chars = sum(len(re.sub('<[^>]+>', '', c['html'])) for c in chapters)
    print(bid, title, len(chapters), '장', cnt[0], '그림', chars, '자')
    return {'id': bid, 'title': title, 'series': series, 'v': VER, 'chapters': [c['title'] for c in chapters]}

if __name__ == '__main__':
    key = base64.b64decode(open(sys.argv[1]).read().strip()); out = sys.argv[2]
    os.makedirs(out, exist_ok=True)
    shelf = [build(b, s, p, out, key) for b, s, p in BOOKS]
    iv = os.urandom(12)
    open(os.path.join(out, 'shelf.bin'), 'wb').write(iv + AESGCM(key).encrypt(iv, json.dumps(shelf, ensure_ascii=False).encode(), None))
