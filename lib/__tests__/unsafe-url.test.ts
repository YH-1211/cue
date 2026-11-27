import { describe, it, expect } from "vitest";
import { checkPageContent, checkUrlStatic } from "@/lib/unsafe-url";

describe("checkUrlStatic", () => {
  it("普通の公式URLは安全", () => {
    expect(checkUrlStatic("https://www.yokohama-akarenga.jp/christmas/").unsafe).toBe(false);
    expect(checkUrlStatic("http://www.hakoneyumoto.com/news/117").unsafe).toBe(false);
  });

  it("既知の危険ドメインはサブドメインも含めて弾く", () => {
    expect(checkUrlStatic("https://www.seibuen-yuuenchi.jp/").unsafe).toBe(true);
    expect(checkUrlStatic("https://seibuen-yuuenchi.jp/event").unsafe).toBe(true);
  });

  it("似ているだけの別ドメインは弾かない", () => {
    expect(checkUrlStatic("https://notseibuen-yuuenchi.jp/").unsafe).toBe(false);
    expect(checkUrlStatic("https://www.mori.art.museum/jp/").unsafe).toBe(false);
  });

  it("http(s) 以外・IP直指定・認証情報入りURLは弾く", () => {
    expect(checkUrlStatic("javascript:alert(1)").unsafe).toBe(true);
    expect(checkUrlStatic("http://192.168.0.1/login").unsafe).toBe(true);
    expect(checkUrlStatic("https://user:pass@example.com/").unsafe).toBe(true);
    expect(checkUrlStatic("not a url").unsafe).toBe(true);
  });
});

describe("checkPageContent", () => {
  const eventPage = `<html><head><title>Christmas Market 2026</title></head>
    <body>開催期間 11月20日〜12月25日 入場料 500円</body></html>`;

  it("普通のイベントページは安全", () => {
    expect(checkPageContent("https://example.jp/xmas/", eventPage).unsafe).toBe(false);
  });

  it("乗っ取られて消費者金融スパムになったページは危険", () => {
    const hijacked = `<html><head><title>レイクの審査は厳しい？審査基準や通らない人の特徴</title></head>
      <body>消費者金融の無利息期間を比較。カードローンの審査基準とキャッシングの注意点。</body></html>`;
    const v = checkPageContent("https://www.seibu-example.jp/", hijacked);
    expect(v.unsafe).toBe(true);
  });

  it("スパム語が1つ出てくるだけの正規イベントは危険扱いしない", () => {
    const page = `<html><head><title>カジノの歴史展</title></head>
      <body>オンラインカジノの仕組みを解説する展示。会期 12月1日〜</body></html>`;
    expect(checkPageContent("https://museum.example.jp/", page).unsafe).toBe(false);
  });

  it("危険ドメインへ転送されたら危険", () => {
    expect(checkPageContent("https://seibuen-yuuenchi.jp/", eventPage).unsafe).toBe(true);
  });

  it("http ページのパスワード入力欄は危険、https なら問題なし", () => {
    const form = `<html><body><form><input type="password" name="pw"></form></body></html>`;
    expect(checkPageContent("http://example.jp/login", form).unsafe).toBe(true);
    expect(checkPageContent("https://example.jp/login", form).unsafe).toBe(false);
  });
});
