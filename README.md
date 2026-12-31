# Keycloak Identity Integration: Securing a .NET API and Angular App

**IDCoder Profile** is a practice lab: an Angular website and a .NET Web API secured with **Keycloak** (OpenID Connect, Authorization Code flow with PKCE). Users sign in through Keycloak, the website calls the API with an access token, and the API validates the token and returns the user's profile.

| Part | Technology | Address (dev) |
|------|------------|---------------|
| Website (UI) | Angular 16 | https://localhost:7100 |
| API | .NET 10 Web API | http://localhost:5143 |
| Identity server | Keycloak 26 | http://localhost:8081 |

## Where to start

- **Learn by building it yourself:** follow [docs/END_TO_END_SETUP.md](docs/END_TO_END_SETUP.md). It starts from an empty folder and contains every command and all the code.
- **Run this finished copy:** use the steps below.
- **Use your company's Keycloak:** see [Use an enterprise Keycloak](#use-an-enterprise-keycloak).

## Run this copy

You need Node.js 18.10+, the .NET 10 SDK and Docker. [Step 2 of the guide](docs/END_TO_END_SETUP.md#2-install-the-tools) explains how to install them. Run all commands in PowerShell from this folder.

**1. Start Keycloak**

```powershell
docker run -d --name idcoder-keycloak -p 8081:8080 -e KC_BOOTSTRAP_ADMIN_USERNAME=admin -e KC_BOOTSTRAP_ADMIN_PASSWORD=admin quay.io/keycloak/keycloak:26.8.4 start-dev
```

Wait until http://localhost:8081 opens, which can take a few minutes.

**2. Import the realm, client and test user**

```powershell
docker cp keycloak/idcoder-realm.json idcoder-keycloak:/tmp/idcoder-realm.json
docker exec idcoder-keycloak /opt/keycloak/bin/kcadm.sh config credentials --config /tmp/kcadm.config --server http://localhost:8080 --realm master --user admin --password admin
docker exec idcoder-keycloak /opt/keycloak/bin/kcadm.sh create realms --config /tmp/kcadm.config -f /tmp/idcoder-realm.json
```

**3. Start the API**

```powershell
cd IDCoder.Profile.Api\IDCoder.Profile.Api
dotnet run --launch-profile http
```

**4. Start the website**, in a second PowerShell window opened in this folder

```powershell
cd idcoder-profile-ui
npm install
npm start
```

**5. Open https://localhost:7100**, accept the certificate warning, and log in with `testuser` / `testuser`.

Next time, run `docker start idcoder-keycloak` instead of steps 1 and 2. If something fails, see [Troubleshooting](docs/END_TO_END_SETUP.md#11-troubleshooting).

## Configuration

| Setting | File | Default |
|---------|------|---------|
| Keycloak realm URL (API) | `IDCoder.Profile.Api/IDCoder.Profile.Api/Program.cs` → `keycloakAuthority` | `http://localhost:8081/realms/idcoder-realm` |
| Allowed website addresses (CORS) | Same file → `WithOrigins(...)` | `https://localhost:7100`, `http://localhost:4200` |
| API port | `IDCoder.Profile.Api/IDCoder.Profile.Api/Properties/launchSettings.json` | `5143` |
| Keycloak URL, realm and client ID (UI) | `idcoder-profile-ui/src/app/keycloak.ts` | `http://localhost:8081`, `idcoder-realm`, `campus-internal-team2` |
| Redirect URI | `idcoder-profile-ui/src/main.ts` → `redirectUri` | `https://localhost:7100/authorization` |
| API address (UI), in **two** files | `idcoder-profile-ui/src/app/profile/profile.service.ts` and `idcoder-profile-ui/src/app/auth/auth.interceptor.ts` → `API_BASE` | `http://localhost:5143/api` and `http://localhost:5143` |
| Website port and HTTPS | `idcoder-profile-ui/angular.json` → `serve.options` | `7100`, `ssl: true` |

## Use an enterprise Keycloak

If another team manages Keycloak, send them this request.

> **Subject:** Request to create a Keycloak client for IDCoder Profile
>
> **Application:** IDCoder Profile (Angular single-page application and .NET Web API)
>
> | Item | Value | Notes |
> |------|-------|-------|
> | Realm | `idcoder-realm` | Or a realm you assign |
> | Client ID | `campus-internal-team2` | Or an ID you assign |
> | Client type | Public | No client secret |
> | Standard flow (Authorization Code) | Enabled | With PKCE, method S256 |
> | Valid redirect URIs | `https://localhost:7100/authorization` | Plus the production address, e.g. `https://idcoder-profile.mycompany.com/authorization` |
> | Valid post logout redirect URIs | `https://localhost:7100/authorization` | Plus the production address |
> | Web origins | `https://localhost:7100` | Plus the production origin, e.g. `https://idcoder-profile.mycompany.com` |
>
> The API validates tokens issued by this realm and calls its UserInfo endpoint. Please confirm the **Keycloak base URL**, **realm name** and **client ID**.

When they reply, update two files.

`idcoder-profile-ui/src/app/keycloak.ts`:

```typescript
const keycloak = new Keycloak({
  url: 'https://keycloak.mycompany.com',
  realm: 'idcoder-realm',
  clientId: 'campus-internal-team2'
});
```

`IDCoder.Profile.Api/IDCoder.Profile.Api/Program.cs`:

```csharp
const string keycloakAuthority = "https://keycloak.mycompany.com/realms/idcoder-realm";
```

In the same file, delete the line `options.RequireHttpsMetadata = false;`, because the company Keycloak uses HTTPS. Then do steps 3 to 5 above and log in with your company account.

## Project structure

```
├── README.md
├── docs/END_TO_END_SETUP.md       # Build-it-yourself guide
├── keycloak/idcoder-realm.json    # Realm, client and test user to import
├── IDCoder.Profile.Api/           # .NET Web API
│   └── IDCoder.Profile.Api/
│       ├── Program.cs
│       └── Controllers/ProfileController.cs
└── idcoder-profile-ui/            # Angular website
    ├── angular.json
    └── src/
        ├── main.ts
        ├── keycloak-js.d.ts
        └── app/                   # keycloak.ts, auth, authorization, dashboard, profile
```
