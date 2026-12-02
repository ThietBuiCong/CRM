# CloudCRM

## Supabase PostgreSQL

The API connects with Npgsql using `ConnectionStrings:DefaultConnection`. Configure
`ConnectionStrings__DefaultConnection` through .NET User Secrets or the API host's
environment variables with the Supabase PostgreSQL connection string. Do not use
the Supabase publishable key as a database password or commit the connection string.
The `Supabase:Url` and `Supabase:Key` settings are not an Npgsql connection string.

For local development, open PowerShell at the repository root, copy the PostgreSQL
host, port, database, and username from **Supabase Dashboard → Connect → Session
pooler**, then set the secret and start the API:

```powershell
Set-Location .\Backend\CRM.Api
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Host=<pooler-host>;Port=<port>;Database=postgres;Username=<pooler-username>;Password=<database-password>;SSL Mode=Require"
dotnet run --launch-profile http
```

Replace the placeholders locally; do not send the password in chat or commit it.
Use the session pooler settings supplied by your project rather than assuming a
region or host. In production, set the `ConnectionStrings__DefaultConnection`
environment variable on the API host. Verify the API-to-database connection at
`http://localhost:5005/api/health/ready`; a `Ready` response confirms connectivity.

The repository currently has no initial EF Core migration; the SQL files in
`Backend/CRM.Api/Data` are incremental updates for an existing schema. Provision
the CRM tables before pointing the API at an empty Supabase database.

Calendar events can include external email addresses. Before using that feature,
run `Backend/CRM.Api/Data/add_calendar_external_attendees.sql` in the Supabase SQL
Editor. This stores addresses for display only; the application does not send email
invitations.

The opportunity form can optionally link a contact and a company from the same
workspace. The task form can assign any number of current workspace members;
search by name or email and browse five members per page. Selections remain
selected across searches and pages. Assignees share one task status and do not
receive assignment notifications.
Existing opportunity and task-assignee tables are reused; no schema update is needed.

## Workspace reports

The **Tổng quan** page includes current, all-time workspace reports. Conversion is won
opportunities divided by won plus lost; it is unavailable when none are closed.
Charts show opportunity status counts and task indicators, which may overlap and
must not be added together. They show current counts, not trends over time.
Expected values are not actual revenue. A task is overdue when its status is
`todo` or `in_progress` and its due time is earlier than the report time.
Member counts reflect current assignments and current workspace members; a task
assigned to multiple members appears in each member's count. Unassigned tasks are
reported separately.
All workspace members can view the report, as with the existing workspace data.

Run the report tests with `dotnet test Backend\CRM.Api.Tests\CRM.Api.Tests.csproj`.
They exercise the calculations and access checks using in-memory data and verify
PostgreSQL query translation without connecting to a database.

## Database backup and recovery

Database backup and restoration are managed outside the CRM application. In
Supabase Dashboard, open **Database → Backups** and check whether backups and
the desired retention are available for the project's plan. Supabase documents
daily backups for Pro, Team and Enterprise; Free projects should regularly make
logical exports using the [Supabase CLI](https://supabase.com/docs/reference/cli/supabase-db-dump).
Point-in-time recovery is a paid add-on on eligible plans. Check the current
[Supabase backup documentation](https://supabase.com/docs/guides/platform/backups)
and your project's settings; this application does not verify backup status.

Store exports outside the repository in access-controlled, encrypted storage;
never commit backups or credentials. Database backups do not include files in
Supabase Storage, so back up those separately when used. Verify recovery by
restoring an approved backup into a **separate test project/database**, then
checking schema and representative records with the team. Do not restore into
the shared project without explicit approval: restoration replaces current
data and may cause downtime. A workspace archive is not a database backup.
The application's admin backup/restore endpoints remain unconfigured.

## OTP and password change

Before deploying the OTP feature, apply `Backend/CRM.Api/Data/add_user_otp_columns.sql` to the PostgreSQL database. The API encrypts authenticator secrets with ASP.NET Core Data Protection. In production, configure `DataProtection__KeysPath` to a persistent, access-controlled directory (shared by API instances); losing the key ring makes saved OTP secrets unreadable.

Apply `Backend/CRM.Api/Data/add_workspace_archived_column.sql` to add workspace archiving support. Archiving preserves the workspace and its data; workspace owners can restore it from the workspace picker.

For the local `crm-local-postgres` container, run this once from the repository root in PowerShell:

```powershell
Get-Content -Raw .\Backend\CRM.Api\Data\add_user_otp_columns.sql | docker exec -i crm-local-postgres psql -X -v ON_ERROR_STOP=1 -U crm_local -d crm_local
Get-Content -Raw .\Backend\CRM.Api\Data\add_workspace_archived_column.sql | docker exec -i crm-local-postgres psql -X -v ON_ERROR_STOP=1 -U crm_local -d crm_local
```

The script adds nullable columns without changing existing user data. It fails if any of the columns already exist; inspect the schema before applying it to another database. Do not run it against a shared or production database without approval and a backup.

Users can set up OTP in **Dashboard → Hồ sơ** with an authenticator app. Password changes require the account email, a current six-digit authenticator code, and a new password of at least 12 characters.
New authenticator entries use the name `CloudCRM`; existing entries named `CRM`
remain valid and do not need to be set up again.