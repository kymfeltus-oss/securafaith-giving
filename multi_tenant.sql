alter table organizations
add column if not exists slug text unique;
