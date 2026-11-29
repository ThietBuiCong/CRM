# CRM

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