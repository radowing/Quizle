-- ─────────────────────────────────────────────────────────────────
-- Describes the tables of the public schema: columns, constraints, indexes,
-- row level security, policies, triggers and what the API roles may do.
-- One row with one text, to copy whole. Read-only, and it shows no data from
-- the tables: no names, scores or PINs.
-- ─────────────────────────────────────────────────────────────────
with t as (
  select c.oid, c.relname, c.relrowsecurity
  from pg_class c
  where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
),
lines as (
  select relname, 1 as part, 0 as n, format('TABLE %s (row level security: %s)', relname, relrowsecurity) as line from t
  union all
  select t.relname, 2, a.attnum,
         format('  column %s %s%s%s%s', a.attname, format_type(a.atttypid, a.atttypmod),
                case when a.attnotnull then ' not null' else '' end,
                case when a.attidentity <> '' then ' identity ' || a.attidentity::text else '' end,
                coalesce(' default ' || pg_get_expr(d.adbin, d.adrelid), ''))
  from t join pg_attribute a on a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped
         left join pg_attrdef d on d.adrelid = t.oid and d.adnum = a.attnum
  union all
  select t.relname, 3, 0, format('  constraint %s %s', c.conname, pg_get_constraintdef(c.oid))
  from t join pg_constraint c on c.conrelid = t.oid
  union all
  select t.relname, 4, 0, '  ' || pg_get_indexdef(i.indexrelid) from t join pg_index i on i.indrelid = t.oid
  union all
  select t.relname, 5, 0, format('  policy %s: %s for %s to %s using (%s) check (%s)', p.policyname, p.permissive, p.cmd, p.roles, p.qual, p.with_check)
  from t join pg_policies p on p.schemaname = 'public' and p.tablename = t.relname
  union all
  select t.relname, 6, 0, '  ' || pg_get_triggerdef(g.oid) from t join pg_trigger g on g.tgrelid = t.oid and not g.tgisinternal
  union all
  select t.relname, 7, 0, format('  grant %s to %s', x.privilege_type, x.grantee::regrole)
  from t join pg_class c on c.oid = t.oid cross join lateral aclexplode(c.relacl) x
  where x.grantee in (select oid from pg_roles where rolname in ('anon', 'authenticated'))
  union all
  select t.relname, 8, a.attnum, format('  grant %s (%s) to %s', x.privilege_type, a.attname, x.grantee::regrole)
  from t join pg_attribute a on a.attrelid = t.oid cross join lateral aclexplode(a.attacl) x
  where x.grantee in (select oid from pg_roles where rolname in ('anon', 'authenticated'))
)
select string_agg(line, E'\n' order by relname, part, n, line) as tables from lines;
