"""잠그지 않는 책(공개) 만들기: EPUB → books-open/<id>.json + 그림 <id>-N.webp + <id>-cover.webp + shelf.json
쓰는 법: python3 tools/build_open.py ID "시리즈" EPUB경로 OUTDIR 판날짜
(2026-12-26 목사님 결정: 「70타 깨기」는 잠그지 않고 넣음)"""
import sys, os, re, json, zipfile, html as H
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_books import webp, clean, yards

def build(bid, series, path, out, ver):
    z = zipfile.ZipFile(path); opf = z.read('EPUB/content.opf').decode()
    title = H.unescape(re.search(r'<dc:title[^>]*>(.*?)</dc:title>', opf, re.S).group(1)).strip()
    man = {}
    for it in re.findall(r'<item\b[^>]*>', opf):
        i = re.search(r'\bid="([^"]+)"', it); h = re.search(r'\bhref="([^"]+)"', it)
        if i and h: man[i.group(1)] = H.unescape(h.group(1))
    spine = re.findall(r'<itemref idref="([^"]+)"', opf)
    cid = re.search(r'<meta name="cover" content="([^"]+)"', opf)
    files = []; cnt = [0]; seen = {}
    def imgmap(src):
        name = os.path.normpath(os.path.join('EPUB/text', src)).replace('\\', '/')
        if name in seen: return seen[name]
        cnt[0] += 1; k = '%s-%d' % (bid, cnt[0]); seen[name] = k
        files.append((k + '.webp', webp(z.read(name)))); return k
    chapters = []
    for it in spine:
        href = man.get(it, '')
        if not re.match(r'text/ch\d+\.xhtml', href): continue
        t = z.read('EPUB/' + href).decode('utf-8')
        h1 = re.search(r'<h1[^>]*>(.*?)</h1>', t, re.S)
        if not h1: continue
        ct = re.sub(r'\s+', ' ', H.unescape(re.sub(r'<[^>]+>', '', h1.group(1)))).strip()
        body = t.split('<body', 1)[1].split('>', 1)[1].rsplit('</body>', 1)[0]
        body = re.sub(r'<ol start="(\d+)"[^>]*>\s*<li>\s*</li>\s*</ol>', r'<p>\1.</p>', body)   # 원고의 「101.」 한 줄이 빈 번호 목록으로 바뀐 곳을 되돌림
        chapters.append({'n': len(chapters), 'title': yards(ct), 'html': clean(body, imgmap)})
    if cid: files.append((bid + '-cover.webp', webp(z.read('EPUB/' + man[cid.group(1)]), 600)))
    book = {'id': bid, 'title': title, 'series': series, 'chapters': chapters}
    files.append((bid + '.json', json.dumps(book, ensure_ascii=False).encode()))
    os.makedirs(out, exist_ok=True)
    for name, data in files: open(os.path.join(out, name), 'wb').write(data)
    chars = sum(len(re.sub('<[^>]+>', '', c['html'])) for c in chapters)
    print(bid, title, len(chapters), '장', cnt[0], '그림', chars, '자')
    return {'id': bid, 'title': title, 'series': series, 'v': ver, 'open': True, 'chapters': [c['title'] for c in chapters]}

if __name__ == '__main__':
    bid, series, path, out, ver = sys.argv[1:6]
    item = build(bid, series, path, out, ver)
    sp = os.path.join(out, 'shelf.json'); shelf = json.load(open(sp, encoding='utf-8')) if os.path.exists(sp) else []
    shelf = [b for b in shelf if b['id'] != bid] + [item]
    json.dump(shelf, open(sp, 'w', encoding='utf-8'), ensure_ascii=False)
