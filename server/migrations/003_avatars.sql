-- Profilbilder: klein zugeschnitten aus der App, je Mitspieler höchstens eins
create table if not exists avatars (
  user_id text primary key references users(id) on delete cascade,
  mime text not null,
  data bytea not null,
  version text not null,
  updated_at timestamptz not null default now()
);
