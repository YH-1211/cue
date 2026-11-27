// 危険な URL の判定。
// 「公式サイトへ」「チケット」から飛んだ先で利用者の情報が抜かれる/騙される恐れがあるものを拾う:
//   - 既知の危険ドメイン (乗っ取り・失効して第三者に取得されうる旧公式ドメイン)
//   - IP アドレス直打ち・http(s) 以外のスキーム
//   - 乗っ取られてスパム (消費者金融・カジノ・アダルト等) に変わったページ
//   - 暗号化されていない http ページでパスワード/カード番号を入力させるフォーム
//
// 判定は誤検知より見逃しの方が怖いが、正規の公式URLを消すと利用者が困るので
// 「内容チェック」は複数の強いシグナルが揃ったときだけ危険と判定する。

// 既知の危険ドメイン。サブドメインも含めて一致させる。
// 見つけたらここに足す (理由と確認日を note に残す)。
export const UNSAFE_DOMAINS: { domain: string; note: string }[] = [
  {
    domain: "seibuen-yuuenchi.jp",
    note: "西武園ゆうえんちを名乗るが中身は消費者金融スパム (2026-11-27 確認)",
  },
  {
    domain: "moriartmuseum.or.jp",
    note: "森美術館の旧ドメイン。NS ごと失効しており第三者が取得しうる (正: mori.art.museum)",
  },
  {
    domain: "jindaiji-soba.jp",
    note: "深大寺そば組合を装える未使用ドメイン (正: jindaiji-soba.chofu.com)",
  },
  {
    domain: "kawasakihalloween.com",
    note: "イベント終了で DNS ごと消滅。第三者が取得しうる",
  },
];

export type UnsafeVerdict = { unsafe: true; reason: string } | { unsafe: false };

const SAFE: UnsafeVerdict = { unsafe: false };

function hostOf(raw: string): { url: URL | null; host: string } {
  try {
    const url = new URL(raw);
    return { url, host: url.hostname.toLowerCase().replace(/\.$/, "") };
  } catch {
    return { url: null, host: "" };
  }
}

function matchesDomain(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

// fetch せずに URL の文字列だけで判定する (登録時と日次チェックの両方で使う)。
export function checkUrlStatic(raw: string): UnsafeVerdict {
  const { url, host } = hostOf(raw.trim());
  if (!url) return { unsafe: true, reason: "URLの形式が不正" };
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { unsafe: true, reason: `http(s) 以外のスキーム (${url.protocol})` };
  }
  if (url.username || url.password) {
    return { unsafe: true, reason: "URLにユーザー名/パスワードが埋め込まれている" };
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith("[")) {
    return { unsafe: true, reason: "ドメインではなくIPアドレス直指定" };
  }
  for (const d of UNSAFE_DOMAINS) {
    if (matchesDomain(host, d.domain)) {
      return { unsafe: true, reason: `既知の危険ドメイン ${d.domain}: ${d.note}` };
    }
  }
  return SAFE;
}

// 乗っ取りスパムによく出る語。1語だけでは判定しない (カジノ展・ローン相談会などの正規イベントもありうる)。
const SPAM_PATTERNS: RegExp[] = [
  /消費者金融/,
  /カードローン/,
  /キャッシング/,
  /即日融資/,
  /無利息期間/,
  /審査(基準|に通|が甘|なし)/,
  /闇金/,
  /借り入れ|借入れ/,
  /オンラインカジノ|ネットカジノ|online\s*casino/i,
  /出会い系/,
  /アダルト|セフレ|風俗/,
  /バイアグラ|viagra|cialis/i,
  /slot\s*gacor|judi\s*online|togel/i,
];

function textOf(html: string): { head: string; body: string } {
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "";
  const metas = [
    ...html.matchAll(
      /<meta[^>]+(?:name|property)=["'](?:description|og:title|og:description)["'][^>]*>/gi
    ),
  ]
    .map((m) => /content=["']([^"']*)["']/i.exec(m[0])?.[1] ?? "")
    .join(" ");
  const body = html
    .replace(/<(script|style|noscript)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  return { head: `${title} ${metas}`, body };
}

// 取得したページの中身で判定する (日次チェックで fetch した HTML に対して使う)。
// finalUrl はリダイレクト後の URL。
export function checkPageContent(finalUrl: string, html: string): UnsafeVerdict {
  const redirected = checkUrlStatic(finalUrl);
  if (redirected.unsafe) {
    return { unsafe: true, reason: `転送先が危険: ${redirected.reason}` };
  }

  const { head, body } = textOf(html);
  const headHits = SPAM_PATTERNS.filter((p) => p.test(head)).length;
  const bodyHits = SPAM_PATTERNS.filter((p) => p.test(body)).length;
  // タイトル/説明にスパム語があり本文にも複数 → 乗っ取りとみなす。
  // タイトルが無難でも本文がスパム語だらけ (5種以上) なら同様。
  if ((headHits >= 1 && bodyHits >= 3) || bodyHits >= 5) {
    return {
      unsafe: true,
      reason: `ページ内容がイベントと無関係なスパム (金融/カジノ/アダルト等の語 ${bodyHits}種) に変わっている`,
    };
  }

  let protocol = "";
  try {
    protocol = new URL(finalUrl).protocol;
  } catch {
    // checkUrlStatic で弾いているので来ない
  }
  if (
    protocol === "http:" &&
    /<input[^>]+(type=["']?password|autocomplete=["']?cc-number)/i.test(html)
  ) {
    return {
      unsafe: true,
      reason: "暗号化されていない http ページでパスワード/カード番号を入力させている",
    };
  }

  return SAFE;
}
