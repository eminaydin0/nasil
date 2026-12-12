/**
 * Haber kaynağı linkinden düz metin çeker (admin "kaynaktan taslak" için).
 * Güvenlik: yalnız http(s), iç ağ / localhost adresleri reddedilir, 8 sn zaman aşımı, 2 MB sınır.
 */
import { lookup } from 'node:dns/promises';
import net from 'node:net';

const MAX_BYTES = 2 * 1024 * 1024;
const MAX_TEXT = 15000;
const TIMEOUT_MS = 8000;

function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) ||
      a >= 224
    );
  }
  const v = ip.toLowerCase();
  return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80') || v.startsWith('::ffff:');
}

export async function assertPublicUrl(rawUrl) {
  let url;
  try {
    url = new URL(String(rawUrl || '').trim());
  } catch {
    throw new Error('Kaynak linki geçersiz.');
  }
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Yalnız http/https linkleri kabul edilir.');
  if (url.username || url.password) throw new Error('Kullanıcı adı içeren link kabul edilmez.');
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('Bu adrese erişilemez.');
  }
  const addresses = net.isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
  if (!addresses.length || addresses.some(({ address }) => isPrivateIp(address))) {
    throw new Error('Bu adrese erişilemez.');
  }
  return url;
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };

function decodeEntities(text) {
  return text
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z#0-9]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m);
}

function metaContent(html, name) {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]*content=["']([^"']*)["']`, 'i');
  const re2 = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${name}["']`, 'i');
  return decodeEntities((html.match(re) || html.match(re2) || [])[1] || '').trim();
}

/** HTML → okunabilir metin. Önce <article>/<main>, yoksa <body>. */
export function htmlToText(html) {
  const source = String(html || '');
  const title = metaContent(source, 'og:title') || decodeEntities((source.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1] || '').trim();
  const description = metaContent(source, 'og:description') || metaContent(source, 'description');
  const published = metaContent(source, 'article:published_time');

  const pick =
    source.match(/<article[\s\S]*?<\/article>/i)?.[0] ||
    source.match(/<main[\s\S]*?<\/main>/i)?.[0] ||
    source.match(/<body[\s\S]*?<\/body>/i)?.[0] ||
    source;

  const text = decodeEntities(
    pick
      // Tırnak içindeki öznitelik değerleri '>' içerebilir; önce onları at
      .replace(/\s[a-z-:]+="[^"]*"/gi, '')
      .replace(/\s[a-z-:]+='[^']*'/gi, '')
      .replace(/<(script|style|noscript|svg|nav|footer|header|aside|form|iframe)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<(br|\/p|\/h[1-6]|\/li|\/div|\/section)[^>]*>/gi, '\n')
      .replace(/<li[^>]*>/gi, '\n- ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n\n')
    .trim();

  return { title, description, published, text: text.slice(0, MAX_TEXT) };
}

export async function fetchSourceText(rawUrl) {
  let url = await assertPublicUrl(rawUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    // Yönlendirmeleri elle izle: her adımda adres yeniden denetlenir
    let res;
    for (let hop = 0; hop < 4; hop += 1) {
      res = await fetch(url, {
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'user-agent': 'Mozilla/5.0 (compatible; KuralineNewsDesk/1.0; +https://kuraline.xyz)',
          accept: 'text/html,application/xhtml+xml',
          'accept-language': 'tr,en;q=0.8',
        },
      });
      if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
        url = await assertPublicUrl(new URL(res.headers.get('location'), url).toString());
        continue;
      }
      break;
    }

    if (!res.ok) throw new Error(`Kaynak sayfa açılamadı (${res.status}). Metni elle yapıştırın.`);
    const type = res.headers.get('content-type') || '';
    if (!/text\/html|application\/xhtml/i.test(type)) throw new Error('Kaynak bir web sayfası değil. Metni elle yapıştırın.');

    const reader = res.body.getReader();
    const chunks = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) break;
      chunks.push(value);
    }
    const joined = new Uint8Array(chunks.reduce((n, c) => n + c.byteLength, 0));
    let offset = 0;
    for (const chunk of chunks) {
      joined.set(chunk, offset);
      offset += chunk.byteLength;
    }
    const html = new TextDecoder('utf-8').decode(joined);
    return { url: url.toString(), ...htmlToText(html) };
  } catch (err) {
    if (err.name === 'AbortError') throw new Error('Kaynak sayfa zaman aşımına uğradı. Metni elle yapıştırın.');
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
