-- =========================================================
-- 要確認フラグに unsafe_link (危険なURLを自動で削除した) を追加
-- =========================================================
-- 日次 healthcheck は公式/チケットURLが危険 (乗っ取りでスパムサイト化・既知の危険ドメイン・
-- http で個人情報を入力させる等) と判定すると、その場で URL を外し (official_url は空文字、
-- ticket_url / affiliate_url は NULL)、このフラグを立てる。
-- URL を外すので次回以降は再検出されないが、正しい公式URLを入れ直すまでは管理者に
-- 見てもらう必要があるため、cron は unsafe_link を自動で resolved にしない。
-- =========================================================

alter table public.event_review_flags
  drop constraint if exists event_review_flags_reason_check;

alter table public.event_review_flags
  add constraint event_review_flags_reason_check
  check (reason in ('dead_link', 'date_mismatch', 'stale_soon', 'date_tbd', 'unsafe_link'));
