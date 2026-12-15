// publishable key는 공개돼도 안전함: 데이터 접근은 로그인 + RLS(자기 것만)가 막는다.
// localhost 로 열면 로컬 Supabase(~/.cache/pallo-planner-dev), 그 외엔 운영.
globalThis.CONFIG = /^(localhost|127\.0\.0\.1)$/.test(location.hostname)
  ? { SUPABASE_URL: "http://127.0.0.1:54321", SUPABASE_KEY: "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH" }
  : { SUPABASE_URL: "https://macmini.tail3ae42c.ts.net", SUPABASE_KEY: "sb_publishable_7Q5o3-FwoYetpWQG0gQ4Wx_5uAxQBki" } // 12-15 맥미니 직접 설치로 이전 (옛 supabase.co 는 전송량 초과로 막힘);
