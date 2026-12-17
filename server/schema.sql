-- One logical partition per Dexie store, plus immutable review cancellations.
create table if not exists sync_records (
  user_id text not null references "user"(id) on delete cascade,
  kind text not null,
  id text not null,
  updated_at bigint not null,
  revision bigint generated always as identity,
  payload jsonb not null,
  primary key (user_id, kind, id)
) partition by list (kind);
create index if not exists sync_changes on sync_records (user_id, revision);
alter table sync_records enable row level security;
alter table sync_records force row level security;
drop policy if exists own_records on sync_records;
create policy own_records on sync_records using (user_id = current_setting('app.user_id', true))
  with check (user_id = current_setting('app.user_id', true));

do $$
declare
  store text;
begin
  foreach store in array array['decks','deckConfigs','notes','cards','reviewLogs','media','undo'] loop
    execute format('create table if not exists %I partition of sync_records for values in (%L)', 'sync_' || store, store);
    -- Only the parent table is used for access.
    execute format('alter table %I enable row level security', 'sync_' || store);
    execute format('alter table %I force row level security', 'sync_' || store);
  end loop;
end $$;
