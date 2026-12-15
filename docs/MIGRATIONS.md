# Migrations 0027–0030

**All four are live since 15 December 2026** (0027 was already there). All are additive: no table is dropped and no user row is
deleted or changed, except that 0027 moves a host's own *empty* rooms to their age group.

| File | What it adds | Order |
|---|---|---|
| `0027_age_heals_rooms` | (written before this release) rooms follow the host's age group | 1 |
| `0028_launch_plus` | price history, the card-free Plus week, six new limits, companion pals, a point a minute | 2 |
| `0029_shared_homes` | shared homes (five tables) | 3 |
| `0030_product_analytics` | events and the admin report, switched off | 4 |

0022 is still deliberately unapplied, so don't run a plain `supabase db push --include-all`. Apply these four by name.

**Deploy order:** database first, then `supabase functions deploy billing-checkout billing-manage`, then the
website. `billing-checkout` now calls `has_paid_plus()`, which only exists after 0028. The old website keeps
working against the new database.

**Before you start:** take a backup (`supabase db dump`, which needs Docker). The one from just before 0028 is in
`.claude/tmp/live-tables-before-0028.json` and `live-functions-before-0028.json`. It holds personal data: keep it private.

## Undoing them

Turn the features off first; that is usually all you need:

```sql
update billing_settings set value = 'false' where key in ('trial_enabled', 'analytics_enabled');
```

To remove them completely, newest first:

```sql
-- 0030
drop function if exists analytics_report(int), track_event(text, text, text, text);
drop table if exists app_events;

-- 0029: give everyone their furniture back first
do $$ declare r record; begin
  for r in select distinct home_id, placed_by from shared_home_items loop perform return_shared_items(r.home_id, r.placed_by); end loop;
end $$;
drop trigger if exists pass_on_shared_homes on profiles;
drop table if exists shared_home_log, shared_home_items, shared_home_invites, shared_home_members, shared_homes cascade;
delete from feature_limits where feature_id = 'shared-homes';
-- then drop the functions named *shared* listed at the end of 0029

-- 0028: re-run the definitions of billing_save_subscription, has_plus, my_entitlements and my_billing from 0021,
-- and complete_focus_session from 0025, then:
drop trigger if exists profiles_pals on profiles;
delete from feature_uses where feature_id in ('revision-planner', 'sound-mixes', 'house-styles');
delete from feature_limits where feature_id in ('active-companions', 'timer-presets', 'exam-countdowns', 'revision-planner', 'sound-mixes', 'house-styles');
delete from plus_content where kind = 'companion' and id in ('penguin', 'star');
```

Keep `billing_prices` and its trigger even if you undo the rest of 0028. If a price has been changed since, the
old `billing_save_subscription` would reject renewals from people on the earlier price.
