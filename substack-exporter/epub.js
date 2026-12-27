// Minimal EPUB 3 builder: a hand-written, uncompressed ZIP archive.
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});

function crc32(bytes) {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function zip(files) {
  const encoder = new TextEncoder();
  const parts = [];
  const central = [];
  let offset = 0;
  const record = (size, fields) => {
    const view = new DataView(new ArrayBuffer(size));
    for (const [pos, bytes, value] of fields) {
      bytes === 4 ? view.setUint32(pos, value, true) : view.setUint16(pos, value, true);
    }
    return new Uint8Array(view.buffer);
  };
  for (const { name, data } of files) {
    const path = encoder.encode(name);
    const bytes = typeof data === 'string' ? encoder.encode(data) : data;
    const crc = crc32(bytes);
    const size = bytes.length;
    const local = record(30, [[0, 4, 0x04034b50], [4, 2, 20], [6, 2, 0x0800], [12, 2, 0x21], [14, 4, crc], [18, 4, size], [22, 4, size], [26, 2, path.length]]);
    parts.push(local, path, bytes);
    central.push(record(46, [[0, 4, 0x02014b50], [4, 2, 20], [6, 2, 20], [8, 2, 0x0800], [14, 2, 0x21], [16, 4, crc], [20, 4, size], [24, 4, size], [28, 2, path.length], [42, 4, offset]]), path);
    offset += local.length + path.length + size;
  }
  const centralSize = central.reduce((n, p) => n + p.length, 0);
  const end = record(22, [[0, 4, 0x06054b50], [8, 2, files.length], [10, 2, files.length], [12, 4, centralSize], [16, 4, offset]]);
  return new Blob([...parts, ...central, end], { type: 'application/epub+zip' });
}

const xml = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

async function buildEpub(post, nodes) {
  const doc = document.implementation.createHTMLDocument('');
  const body = doc.createElement('div');
  body.append(...toDom(nodes, doc));

  // Images are embedded in the file; the ones that can't be fetched become text.
  const images = [];
  const types = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp', 'image/svg+xml': 'svg' };
  for (const img of [...body.querySelectorAll('img')]) {
    try {
      const res = await fetch(img.getAttribute('src'));
      const type = res.headers.get('content-type')?.split(';')[0];
      if (!res.ok || !types[type]) throw new Error(`${res.status} ${type}`);
      const name = `images/img${images.length + 1}.${types[type]}`;
      images.push({ name, type, data: new Uint8Array(await res.arrayBuffer()) });
      img.setAttribute('src', name);
    } catch (err) {
      console.warn('Image skipped', img.getAttribute('src'), err);
      img.replaceWith(doc.createTextNode(`[Image${img.alt ? `: ${img.alt}` : ''}]`));
    }
  }

  const serializer = new XMLSerializer();
  const content = [...body.childNodes].map((n) => serializer.serializeToString(n)).join('\n');
  const page = (title, inner) => `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="${xml(post.lang)}">
<head><title>${xml(title)}</title><style>img{max-width:100%;height:auto}pre{white-space:pre-wrap}</style></head>
<body>${inner}</body>
</html>`;

  const manifest = images.map((img, i) => `<item id="img${i + 1}" href="${img.name}" media-type="${img.type}"/>`).join('');
  const opf = `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:identifier id="id">${xml(post.url)}</dc:identifier>
<dc:title>${xml(post.title)}</dc:title>
<dc:creator>${xml(post.author || 'Substack')}</dc:creator>
<dc:language>${xml(post.lang)}</dc:language>
<meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d+Z$/, 'Z')}</meta>
</metadata>
<manifest>
<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
<item id="post" href="post.xhtml" media-type="application/xhtml+xml"/>
${manifest}
</manifest>
<spine><itemref idref="post"/></spine>
</package>`;

  return zip([
    { name: 'mimetype', data: 'application/epub+zip' },
    {
      name: 'META-INF/container.xml',
      data: '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'
    },
    { name: 'OEBPS/content.opf', data: opf },
    { name: 'OEBPS/nav.xhtml', data: page(post.title, `<nav epub:type="toc"><ol><li><a href="post.xhtml">${xml(post.title)}</a></li></ol></nav>`) },
    { name: 'OEBPS/post.xhtml', data: page(post.title, content) },
    ...images.map((img) => ({ name: `OEBPS/${img.name}`, data: img.data }))
  ]);
}
