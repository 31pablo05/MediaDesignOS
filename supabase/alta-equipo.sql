-- ==========================================================
-- ALTA DE PABLO Y YAMILA EN EL WORKSPACE "MediaDesign"
-- Correr DESPUÉS de schema.sql y DESPUÉS de crear los dos usuarios
-- en Authentication → Users → Add user (tildando "Auto Confirm User").
-- Reemplazá los dos emails por los reales antes de correrlo.
-- ==========================================================

insert into profiles (id, name)
select id,
       case when email = 'EMAIL-DE-PABLO' then 'Pablo' else 'Yamila' end
from auth.users
where email in ('EMAIL-DE-PABLO', 'EMAIL-DE-YAMILA');

with ws as (
  insert into workspaces (name) values ('MediaDesign') returning id
)
insert into workspace_members (workspace_id, user_id, role)
select ws.id, p.id, 'admin'
from ws, profiles p;

-- Verificación: tiene que devolver 2 filas
select p.name, m.role, w.name as workspace
from workspace_members m
join profiles p on p.id = m.user_id
join workspaces w on w.id = m.workspace_id;
