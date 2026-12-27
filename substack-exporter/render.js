// Turns the post tree into Markdown, plain text or DOM nodes.
const BLOCKS = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'blockquote', 'pre', 'figure', 'figcaption', 'hr']);
const INLINE_STYLES = new Set(['em', 'strong', 's', 'sup', 'sub', 'code']);

function applyOptions(nodes, { formatting, links }) {
  return nodes.flatMap((node) => {
    if (typeof node === 'string') return [node];
    const c = applyOptions(node.c, { formatting, links });
    if (!formatting && INLINE_STYLES.has(node.t)) return c;
    if (!links && node.t === 'a') return c;
    return [{ ...node, c }];
  });
}

// plain = true gives plain text, false gives Markdown.
function toText(nodes, plain) {
  const escape = (s) => (plain ? s : s.replace(/[\\`*_[\]<]/g, '\\$&'));
  const raw = (node) => (typeof node === 'string' ? node : node.t === 'br' ? '\n' : node.c.map(raw).join(''));

  function wrap(text, mark) {
    const core = text.trim();
    if (plain || !core) return text;
    return text.match(/^\s*/)[0] + mark + core + mark + text.match(/\s*$/)[0];
  }

  function inline(node) {
    if (typeof node === 'string') return escape(node);
    if (node.t === 'br') return plain ? '\n' : '  \n';
    if (node.t === 'img') return plain ? `[Image${node.alt ? `: ${node.alt}` : ''}]` : `![${escape(node.alt)}](${node.src})`;
    if (node.t === 'code') return plain ? raw(node) : `\`${raw(node)}\``;
    const text = node.c.map(inline).join('');
    if (node.t === 'a') {
      if (!plain) return `[${text}](${node.href})`;
      return text.trim() === node.href ? text : `${text} (${node.href})`;
    }
    const marks = { strong: '**', em: '*', s: '~~' };
    return marks[node.t] ? wrap(text, marks[node.t]) : text;
  }

  function list(node, depth) {
    const items = node.c.filter((n) => n.t === 'li');
    return items.map((item, i) => {
      const nested = item.c.filter((n) => n.t === 'ul' || n.t === 'ol');
      const rest = item.c.filter((n) => !nested.includes(n));
      const marker = node.t === 'ol' ? `${i + 1}. ` : '- ';
      const line = '   '.repeat(depth) + marker + blocks(rest).join(' ').replace(/\n+/g, ' ');
      return [line, ...nested.map((n) => list(n, depth + 1))].join('\n');
    }).join('\n');
  }

  function blocks(children) {
    const out = [];
    let run = '';
    const flush = () => {
      if (run.trim()) out.push(run.trim());
      run = '';
    };
    for (const node of children) {
      if (typeof node === 'string' || !BLOCKS.has(node.t)) {
        run += inline(node);
        continue;
      }
      flush();
      if (node.t === 'hr') out.push('---');
      else if (node.t === 'pre') out.push(plain ? raw(node) : `\`\`\`\n${raw(node)}\n\`\`\``);
      else if (node.t === 'ul' || node.t === 'ol') out.push(list(node, 0));
      else if (node.t === 'blockquote') out.push(blocks(node.c).join('\n\n').replace(/^/gm, '> '));
      else if (/^h\d$/.test(node.t)) {
        const title = node.c.map(inline).join('').trim();
        if (title) out.push(plain ? title : `${'#'.repeat(Number(node.t[1]))} ${title}`);
      } else out.push(...blocks(node.c));
    }
    flush();
    return out;
  }

  return blocks(nodes).join('\n\n');
}

function toDom(nodes, doc) {
  return nodes.map((node) => {
    if (typeof node === 'string') return doc.createTextNode(node.replace(/[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, ''));
    const el = doc.createElement(node.t);
    if (node.href) el.setAttribute('href', node.href);
    if (node.src) {
      el.setAttribute('src', node.src);
      el.setAttribute('alt', node.alt);
    }
    el.append(...toDom(node.c, doc));
    return el;
  });
}

// Header shared by all formats.
function header(post) {
  const info = [post.author, post.date].filter(Boolean).join(' - ');
  return [
    { t: 'h1', c: [post.title] },
    ...(post.subtitle ? [{ t: 'p', c: [{ t: 'em', c: [post.subtitle] }] }] : []),
    ...(info ? [{ t: 'p', c: [info] }] : []),
    { t: 'p', c: [{ t: 'a', href: post.url, c: [post.url] }] },
    { t: 'hr', c: [] }
  ];
}
