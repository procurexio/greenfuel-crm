# Administrator commands

The first account is made while the database is set up, with a command. Everybody else is invited from the CRM. Run the commands in PowerShell in the project folder. They ask for passwords. Never write a password into a command or a file.

## On this PC

```powershell
powershell -ExecutionPolicy Bypass -File scripts\migrate-local.ps1 -Stage test -Operation Migrate
powershell -ExecutionPolicy Bypass -File scripts\migrate-local.ps1 -Stage development -Operation Migrate
```

The second line goes straight on to the administrator when there is none yet: login ID, name, email address and password. When one exists without an email address, it asks for that. Otherwise it says that the administrator is ready.

The same steps by themselves, and later changes:

| To | Command |
|---|---|
| Create the administrator (empty database only) | `powershell -ExecutionPolicy Bypass -File scripts\local-access.ps1 -Stage development -Operation Bootstrap` |
| Change the email address for the sign-in codes | `... -Operation AdminEmail` |
| Set a new password | `... -Operation AdminPassword` |
| Check that one administrator with an email exists | `... -Operation CheckAdmin` |
| Add a developer | `... -Operation AddDeveloper` |
| New password for a developer, or end access | `... -Operation DeveloperPassword`, `... -Operation RemoveDeveloper` |

The administrator signs in with a code sent by email. While email is switched off on this PC, the code appears in the window of `npm run dev` instead. On the server the mail settings must work first.

## On the server

Only after approval, and with everything in PRODUCTION_RUNBOOK.md prepared (`@argsDb` is set there).

```powershell
.\deployment\windows\migrate.ps1 @argsDb -Operation deploy
# apply deployment\windows\grants.sql, see the runbook
.\deployment\windows\migrate.ps1 @argsDb -Operation bootstrap
```

`bootstrap` works once, on an empty installation. Later: `admin-email`, `admin-password`, `add-developer`, `developer-password`, `remove-developer`.

## After the first sign-in

The welcome page names the order: zones, states, plants and product models, then one Plant Admin for each plant, then the messages. Each Plant Admin invites the own team.

# Onboarding of everybody else

| Step | Where | Who |
|---|---|---|
| 1. Add the employee | Employees, web or app | Administrator or Plant Admin |
| 2. Invitation | By email. Without email, a link to share. Works once, for 3 days | CRM |
| 3. Create the password | Link in the invitation | Employee |
| 4. Get the app | Next page, only when a version is published. On a computer it shows a QR code for the phone | Employee |
| 5. Sign in | Web or app, with the same login ID and password | Employee |
| 6. Welcome | Three steps for the role. Confirmed once, for web and app together | Employee |

**Getting started** on the page of an employee shows how far they are, in web and app: account, password, first sign-in, mobile app. The list says "Invited" or "Invitation expired". An expired invitation is sent again from the same page.

The first version of the app is published on the web under **Mobile app**.
