"""Copy the mushaf text out of the official KFGQPC package, line by line, without changing any character.
Run: python3 -I scripts/extract-quran.py quran-source/hafs-3.0.zip public/quran
"""
import io, json, sys, zipfile
from xml.etree import ElementTree as ET

W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
src, out = sys.argv[1:3]
outer = zipfile.ZipFile(src)
docx = zipfile.ZipFile(io.BytesIO(outer.read('hafs-3.0/KFGQPC Hafs V30.docx')))
pages, lines, cur = [], [], []

def end_line():
    s = ''.join(cur)
    cur.clear()
    if s.strip(' '):
        lines.append(s)

for p in ET.fromstring(docx.read('word/document.xml')).iter(W + 'p'):
    for e in p.iter():
        if e.tag == W + 't':
            cur.append(e.text or '')
        elif e.tag == W + 'br':
            end_line()
            if e.get(W + 'type') == 'page':
                pages.append(lines[:])
                lines.clear()
    end_line()
pages.append(lines[:])
open(out + '/hafs.ttf', 'wb').write(outer.read('hafs-3.0/KFGQPC Hafs V30.ttf'))
json.dump({'source': 'KFGQPC Hafs 3.0', 'pages': pages}, open(out + '/hafs.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
import collections
print(len(pages), collections.Counter(map(len, pages)))
for i in (0, 1, 2, 76, 603):
    print('--- page', i + 1, *map(repr, pages[i]), sep='\n')
