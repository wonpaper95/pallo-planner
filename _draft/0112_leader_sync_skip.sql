-- 🚫 전산 자동 추가 막기 (제안 마야·울산점 #76, 12-07): 전산 리더 명단에 있지만 플래너 리더가 아닌 사람(조교 등)
-- 매니저가 '전산에서 자동 추가'된 줄을 지울 때 여기 남김 → 다음 전산 동기화가 같은 사람(전화 뒤 8자리, 없으면 이름)을 다시 안 넣음
-- 권한 = leader_sheet(0108) 와 같게: 매니저 우리 지점·대표 전부, 조교 X, 퇴사 계정 X
create table leader_sync_skip (
  id         bigint generated always as identity primary key,
  team_id    bigint not null references teams on delete cascade,
  name       text not null default '' check (length(name) <= 60),
  phone      text not null default '' check (length(phone) <= 60),
  by_name    text not null default '' check (length(by_name) <= 60),
  created_at timestamptz not null default now()
);
create index on leader_sync_skip (team_id);
alter table leader_sync_skip enable row level security;
create policy team_all on leader_sync_skip for all to authenticated using (is_admin() or team_id = my_team()) with check (is_admin() or team_id = my_team());
create policy no_assistant on leader_sync_skip as restrictive for all to authenticated using ((select not is_assistant())) with check ((select not is_assistant()));
create policy staff_only on leader_sync_skip as restrictive for all to authenticated using ((select is_staff())) with check ((select is_staff()));
revoke all on leader_sync_skip from anon;
grant select, insert, update, delete on leader_sync_skip to authenticated;
grant all on leader_sync_skip to service_role;
