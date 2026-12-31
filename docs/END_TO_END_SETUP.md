# Keycloak Identity Integration: Securing a .NET API and Angular App

In this step-by-step lab you build **IDCoder Profile**, a small, working application with single sign-on:

- an **Angular** website that makes users log in,
- a **.NET Web API** that only answers logged-in users,
- **Keycloak**, the identity server that checks passwords and issues tokens.

Everything you need is on this page: every command and the full content of every file you write. Start in an empty folder and work from top to bottom. Each step ends with a **Checkpoint**. Do not continue until the checkpoint passes; if it doesn't, go to [Troubleshooting](#11-troubleshooting).

## Contents

1. [What you will build](#1-what-you-will-build)
2. [Install the tools](#2-install-the-tools)
3. [Start Keycloak](#3-start-keycloak)
4. [Configure Keycloak](#4-configure-keycloak)
5. [Build the .NET API](#5-build-the-net-api)
6. [Create the Angular app](#6-create-the-angular-app)
7. [Add the Angular code](#7-add-the-angular-code)
8. [Run everything](#8-run-everything)
9. [Test it](#9-test-it)
10. [How it works](#10-how-it-works)
11. [Troubleshooting](#11-troubleshooting)
12. [Stop, restart and clean up](#12-stop-restart-and-clean-up)

---

## 1. What you will build

| Part | Technology | Address |
|------|------------|---------|
| Website (UI) | Angular 16 | https://localhost:7100 |
| API | .NET 10 Web API | http://localhost:5143 |
| Identity server | Keycloak 26 in Docker | http://localhost:8081 |

The user opens the website and is sent to Keycloak to log in. Keycloak sends the user back with a one-time code, which the website exchanges for an **access token**. The website sends that token to the API. The API checks the token, asks Keycloak for the user's profile, and returns it.

These names must be **identical everywhere**. Most problems come from a mismatch here:

| Name | Value |
|------|-------|
| Project folder | `C:\Projects\idcoder-profile` |
| Keycloak realm | `idcoder-realm` |
| Keycloak client ID | `campus-internal-team2` |
| Redirect URI | `https://localhost:7100/authorization` |
| Test user / password | `testuser` / `testuser` |
| Keycloak admin / password | `admin` / `admin` |

> These passwords, and Keycloak's development mode, are for learning on your own computer only.

---

## 2. Install the tools

You need Windows 10 or 11 (64-bit), an internet connection, and permission to install software.

### 2.1 Install Node.js, .NET, VS Code and Chrome

Open **PowerShell** from the Start menu and run these one at a time. Skip any you already have.

```powershell
winget install OpenJS.NodeJS.LTS
winget install Microsoft.DotNet.SDK.10
winget install Microsoft.VisualStudioCode
winget install Google.Chrome
```

No `winget`? Download the installers from https://nodejs.org, https://dotnet.microsoft.com/download, https://code.visualstudio.com and https://www.google.com/chrome.

Windows blocks the `npm` and `npx` scripts by default. Allow them for your user account, and answer `Y` if asked:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

### 2.2 Install Docker

Choose **one** option.

**Option A: Docker Desktop (easiest)**

```powershell
winget install Docker.DockerDesktop
```

Restart the computer, open **Docker Desktop**, accept the terms, and wait until it reports that the engine is running. Larger companies need a paid licence for Docker Desktop; if that applies to you, use option B.

**Option B: Docker inside WSL, without Docker Desktop**

1. Open PowerShell **as Administrator**, run this, then restart the computer:

   ```powershell
   wsl --install -d Ubuntu
   ```

2. Open **Ubuntu** from the Start menu and create a Linux username and password when asked. In the Ubuntu window, install Docker:

   ```bash
   curl -fsSL https://get.docker.com | sudo sh
   sudo usermod -aG docker $USER
   ```

3. Back in PowerShell, restart WSL so the change takes effect:

   ```powershell
   wsl --shutdown
   ```

4. Open **Ubuntu** again and keep that window open while you work, so that WSL keeps running.

With option B, put `wsl` in front of every `docker` command in this guide. For example, `docker ps` becomes `wsl docker ps`.

### Checkpoint 2

Close PowerShell, open a **new** window, and run:

```powershell
node -v
npm -v
dotnet --list-sdks
docker run --rm hello-world
```

- `node -v` prints `v18.10` or higher.
- `dotnet --list-sdks` has a line starting with `10.`
- The last command prints `Hello from Docker!`

---

## 3. Start Keycloak

Copy this as a single line:

```powershell
docker run -d --name idcoder-keycloak -p 8081:8080 -e KC_BOOTSTRAP_ADMIN_USERNAME=admin -e KC_BOOTSTRAP_ADMIN_PASSWORD=admin quay.io/keycloak/keycloak:26.8.4 start-dev
```

`-p 8081:8080` makes Keycloak available on port **8081** of your computer. Port 8080 is often taken by IIS or other software, so this guide avoids it.

The first run downloads the image. Keycloak then usually needs one to three minutes to start, depending on your computer.

### Checkpoint 3

Open http://localhost:8081 and log in with `admin` / `admin`. You see the Keycloak admin console. If the page doesn't load, Keycloak is still starting: wait and refresh. A notice about a temporary admin user is normal here. To see what Keycloak is doing, run `docker logs idcoder-keycloak`.

---

## 4. Configure Keycloak

You need three things: a **realm** (a separate space for users and apps), a **client** (your website, registered with Keycloak) and a **user**.

First create the project folder, which both options and all later steps use:

```powershell
mkdir C:\Projects\idcoder-profile\keycloak
cd C:\Projects\idcoder-profile
```

Then choose **one** option. Option A is faster. Option B shows you what each setting does.

### Option A: import a file

1. Create an empty file and open it:

   ```powershell
   New-Item keycloak\idcoder-realm.json -ItemType File
   code keycloak\idcoder-realm.json
   ```

2. Paste this and save:

   ```json
   {
     "realm": "idcoder-realm",
     "enabled": true,
     "clients": [
       {
         "clientId": "campus-internal-team2",
         "name": "IDCoder Profile UI",
         "enabled": true,
         "protocol": "openid-connect",
         "publicClient": true,
         "standardFlowEnabled": true,
         "implicitFlowEnabled": false,
         "directAccessGrantsEnabled": false,
         "rootUrl": "https://localhost:7100",
         "baseUrl": "https://localhost:7100",
         "redirectUris": ["https://localhost:7100/authorization"],
         "webOrigins": ["https://localhost:7100"],
         "attributes": {
           "pkce.code.challenge.method": "S256",
           "post.logout.redirect.uris": "https://localhost:7100/authorization"
         }
       }
     ],
     "users": [
       {
         "username": "testuser",
         "email": "testuser@example.com",
         "emailVerified": true,
         "firstName": "Test",
         "lastName": "User",
         "enabled": true,
         "credentials": [
           { "type": "password", "value": "testuser", "temporary": false }
         ]
       }
     ]
   }
   ```

3. Copy the file into the container, log in, and import it. Run the three commands one at a time:

   ```powershell
   docker cp keycloak/idcoder-realm.json idcoder-keycloak:/tmp/idcoder-realm.json
   docker exec idcoder-keycloak /opt/keycloak/bin/kcadm.sh config credentials --config /tmp/kcadm.config --server http://localhost:8080 --realm master --user admin --password admin
   docker exec idcoder-keycloak /opt/keycloak/bin/kcadm.sh create realms --config /tmp/kcadm.config -f /tmp/idcoder-realm.json
   ```

   Port 8080 is correct here, because these commands run *inside* the container. The last one prints `Created new realm with id 'idcoder-realm'`.

### Option B: use the admin console

**Create the realm**

1. In the admin console, click **Manage realms**, then **Create realm**.
2. **Realm name**: `idcoder-realm`. Click **Create**.
3. Make sure `idcoder-realm`, not `master`, is now shown as the current realm.

**Create the client**

1. Click **Clients**, then **Create client**.
2. **Client type**: OpenID Connect. **Client ID**: `campus-internal-team2`. Click **Next**.
3. Leave **Client authentication** and **Authorization** off. A website cannot keep a secret, so it is a *public* client.
4. Keep **Standard flow** ticked and leave the other flows unticked. Turn **Require PKCE** on, and choose `S256` if you are asked for a method. Click **Next**.
5. Fill in the addresses exactly, without extra slashes or spaces:

   | Field | Value |
   |-------|-------|
   | Root URL | `https://localhost:7100` |
   | Home URL | `https://localhost:7100` |
   | Valid redirect URIs | `https://localhost:7100/authorization` |
   | Valid post logout redirect URIs | `https://localhost:7100/authorization` |
   | Web origins | `https://localhost:7100` |

6. Click **Save**.

**Create the user**

1. Click **Users**, then **Create new user** (or **Add user** if the realm already has users).
2. Turn **Email verified** on, and fill in *all* of these. If one is missing, Keycloak asks for it at the first login.

   | Field | Value |
   |-------|-------|
   | Username | `testuser` |
   | Email | `testuser@example.com` |
   | First name | `Test` |
   | Last name | `User` |

3. Click **Create**, open the **Credentials** tab, and click **Set password**.
4. Enter `testuser` twice, turn **Temporary** off, and save.

### Checkpoint 4

```powershell
(Invoke-RestMethod http://localhost:8081/realms/idcoder-realm/.well-known/openid-configuration).issuer
```

This prints exactly `http://localhost:8081/realms/idcoder-realm`.

---

## 5. Build the .NET API

### 5.1 Create the project

```powershell
cd C:\Projects\idcoder-profile
dotnet new webapi --use-controllers --no-openapi --framework net10.0 -n IDCoder.Profile.Api -o IDCoder.Profile.Api\IDCoder.Profile.Api
cd IDCoder.Profile.Api\IDCoder.Profile.Api
New-Item Controllers\ProfileController.cs -ItemType File
code .
```

`code .` opens the project in VS Code. For each file below, open it, **replace everything in it**, and save. The template also creates a sample `WeatherForecast` endpoint, which you can ignore.

### 5.2 `IDCoder.Profile.Api.csproj`

This adds the package that validates tokens.

```xml
<Project Sdk="Microsoft.NET.Sdk.Web">

  <PropertyGroup>
    <TargetFramework>net10.0</TargetFramework>
    <Nullable>enable</Nullable>
    <ImplicitUsings>enable</ImplicitUsings>
  </PropertyGroup>

  <ItemGroup>
    <PackageReference Include="Microsoft.AspNetCore.Authentication.JwtBearer" Version="10.0.0-*" />
  </ItemGroup>

</Project>
```

### 5.3 `Properties/launchSettings.json`

This fixes the port. The template picks a random one, but the website expects 5143.

```json
{
  "$schema": "https://json.schemastore.org/launchsettings.json",
  "profiles": {
    "http": {
      "commandName": "Project",
      "dotnetRunMessages": true,
      "launchBrowser": false,
      "applicationUrl": "http://localhost:5143",
      "environmentVariables": {
        "ASPNETCORE_ENVIRONMENT": "Development"
      }
    },
    "https": {
      "commandName": "Project",
      "dotnetRunMessages": true,
      "launchBrowser": false,
      "applicationUrl": "https://localhost:7095;http://localhost:5143",
      "environmentVariables": {
        "ASPNETCORE_ENVIRONMENT": "Development"
      }
    }
  }
}
```

### 5.4 `Program.cs`

This validates each token against Keycloak, and uses CORS to allow calls from the website.

```csharp
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);

// Keycloak realm URL (used for UserInfo and JWT validation)
const string keycloakAuthority = "http://localhost:8081/realms/idcoder-realm";

// Add services to the container.
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.Authority = keycloakAuthority;
        options.RequireHttpsMetadata = false; // dev only
        options.TokenValidationParameters = new TokenValidationParameters
        {
            NameClaimType = "preferred_username",
            ValidateAudience = false, // Keycloak access tokens often have variable/missing aud
            ValidateIssuer = true,
            // Keycloak may use issuer with or without trailing slash
            ValidIssuers = new[] { keycloakAuthority.TrimEnd('/'), keycloakAuthority.TrimEnd('/') + "/" },
        };
        options.Events = new JwtBearerEvents
        {
            OnAuthenticationFailed = ctx =>
            {
                Console.WriteLine("[JWT] Auth failed: " + ctx.Exception.Message);
                return Task.CompletedTask;
            },
            OnChallenge = ctx =>
            {
                Console.WriteLine("[JWT] Challenge (no/invalid token): " + (ctx.AuthenticateFailure?.Message ?? "No token or invalid"));
                return Task.CompletedTask;
            }
        };
    });

builder.Services.AddHttpClient("Keycloak", client =>
{
    // Trailing slash required so relative path "protocol/..." resolves to .../realms/idcoder-realm/protocol/...
    client.BaseAddress = new Uri(keycloakAuthority.TrimEnd('/') + "/");
});

builder.Services.AddAuthorization();
builder.Services.AddControllers();

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        policy.WithOrigins("https://localhost:7100", "http://localhost:4200")
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

var app = builder.Build();
app.UseCors();
app.UseAuthentication();
app.UseAuthorization();

// Configure the HTTP request pipeline.
// app.UseHttpsRedirection(); // disabled for local dev to avoid cert issues

app.MapControllers();

app.Run();
```

### 5.5 `Controllers/ProfileController.cs`

This is the protected endpoint. `[Authorize]` rejects anyone without a valid token.

```csharp
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace IDCoder.Profile.Api.Controllers
{
    [ApiController]
    [Route("api/profile")]
    public class ProfileController : ControllerBase
    {
        // Relative to Keycloak realm BaseAddress (no leading slash so BaseAddress path is kept)
        private const string KeycloakUserInfoPath = "protocol/openid-connect/userinfo";
        private readonly IHttpClientFactory _httpClientFactory;

        public ProfileController(IHttpClientFactory httpClientFactory)
        {
            _httpClientFactory = httpClientFactory;
        }

        /// <summary>
        /// Gets the current user's profile from Keycloak (UserInfo endpoint) and returns it to the UI.
        /// </summary>
        [Authorize]
        [HttpGet]
        public async Task<IActionResult> GetProfile(CancellationToken cancellationToken)
        {
            var authHeader = Request.Headers.Authorization.FirstOrDefault();
            if (string.IsNullOrEmpty(authHeader) || !authHeader.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
            {
                return Unauthorized();
            }

            var accessToken = authHeader["Bearer ".Length..].Trim();
            var client = _httpClientFactory.CreateClient("Keycloak");
            var request = new HttpRequestMessage(HttpMethod.Get, KeycloakUserInfoPath);
            request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", accessToken);

            var response = await client.SendAsync(request, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                return StatusCode((int)response.StatusCode, "Failed to get profile from Keycloak");
            }

            var profileJson = await response.Content.ReadAsStringAsync(cancellationToken);
            return Content(profileJson, "application/json");
        }
    }
}
```

### Checkpoint 5

Start the API and leave it running:

```powershell
dotnet run --launch-profile http
```

It prints `Now listening on: http://localhost:5143`. In a **second** PowerShell window, run:

```powershell
curl.exe -i http://localhost:5143/api/profile
```

The first line is `HTTP/1.1 401 Unauthorized`. **This is the correct result**: you sent no token, so the API refused.

---

## 6. Create the Angular app

Use the second PowerShell window and leave the API running in the first.

### 6.1 Create the project

```powershell
cd C:\Projects\idcoder-profile
npx --yes @angular/cli@16 new idcoder-profile-ui --routing --style=css --skip-git --defaults
cd idcoder-profile-ui
npm install keycloak-js@26.2.3
```

This takes a few minutes. Messages about deprecated packages, vulnerabilities or an unsupported Node.js version are warnings, not errors. They appear because Angular 16 is an older release; choose a supported version for a real product.

### 6.2 Set the port and turn on HTTPS

```powershell
npx ng config projects.idcoder-profile-ui.architect.serve.options.port 7100
npx ng config projects.idcoder-profile-ui.architect.serve.options.ssl true
```

If Angular asks about sharing usage data, either answer is fine.

### 6.3 Create the files

```powershell
npx ng generate component dashboard --skip-tests
npx ng generate component authorization --skip-tests --inline-template --inline-style
mkdir src\app\auth, src\app\profile
New-Item src\keycloak-js.d.ts, src\app\keycloak.ts, src\app\auth\auth.service.ts, src\app\auth\auth.interceptor.ts, src\app\profile\profile.model.ts, src\app\profile\profile.service.ts -ItemType File
code .
```

### Checkpoint 6

```powershell
npx ng config projects.idcoder-profile-ui.architect.serve.options
```

The output contains `"port": 7100` and `"ssl": true`.

---

## 7. Add the Angular code

All paths are inside `idcoder-profile-ui`. For each file, **replace everything in it** and save. VS Code may underline errors until you have finished them all.

### 7.1 `src/keycloak-js.d.ts`

Tells TypeScript what the `keycloak-js` library looks like.

```typescript
/**
 * Type declaration for keycloak-js so TypeScript resolves the module.
 * The package uses "exports" in package.json which classic moduleResolution doesn't use.
 */
declare module 'keycloak-js' {
  interface KeycloakConfig {
    url: string;
    realm: string;
    clientId: string;
  }

  interface KeycloakInstance {
    init(options?: { onLoad?: string; redirectUri?: string; pkceMethod?: string }): Promise<boolean>;
    updateToken(minValidity?: number): Promise<boolean>;
    token?: string;
    authenticated?: boolean;
    logout(options?: object): void;
  }

  interface KeycloakConstructor {
    new (config: KeycloakConfig): KeycloakInstance;
  }

  const Keycloak: KeycloakConstructor;
  export default Keycloak;
}
```

### 7.2 `src/app/keycloak.ts`

The connection to Keycloak: server, realm and client.

```typescript
import Keycloak from 'keycloak-js';

/**
 * Keycloak client. In Keycloak Admin, client campus-internal-team2 must have
 * Valid Redirect URI: https://localhost:7100/authorization
 */
const keycloak = new Keycloak({
  url: 'http://localhost:8081',
  realm: 'idcoder-realm',
  clientId: 'campus-internal-team2'
});

export default keycloak;
```

### 7.3 `src/main.ts`

Logs the user in *before* Angular starts.

```typescript
import { platformBrowserDynamic } from '@angular/platform-browser-dynamic';

import { AppModule } from './app/app.module';
import keycloak from './app/keycloak';

keycloak.init({
  onLoad: 'login-required',
  redirectUri: 'https://localhost:7100/authorization',
  pkceMethod: 'S256'
}).then((authenticated: boolean) => {
  if (authenticated) {
    platformBrowserDynamic().bootstrapModule(AppModule)
      .catch(err => console.error(err));
  }
});
```

### 7.4 `src/app/auth/auth.service.ts`

Supplies the access token, refreshing it when it is about to expire, and logs out.

```typescript
import { Injectable } from '@angular/core';
import keycloak from '../keycloak';

const ACCESS_TOKEN_KEY = 'access_token';

@Injectable({ providedIn: 'root' })
export class AuthService {

  isAuthenticated(): boolean {
    return keycloak.authenticated === true;
  }

  /**
   * Returns the access token for API calls. Uses Keycloak's token (refreshes if needed) and persists to sessionStorage.
   */
  getAccessToken(): string | undefined {
    const token = keycloak.token;
    if (token) {
      sessionStorage.setItem(ACCESS_TOKEN_KEY, token);
      return token;
    }
    return sessionStorage.getItem(ACCESS_TOKEN_KEY) ?? undefined;
  }

  /**
   * Ensures the token is valid (refreshes if expired) and returns the access token. Call before API requests.
   */
  getValidAccessToken(): Promise<string | undefined> {
    return new Promise((resolve) => {
      keycloak.updateToken(30).then((refreshed: boolean) => {
        if (refreshed && keycloak.token) {
          sessionStorage.setItem(ACCESS_TOKEN_KEY, keycloak.token);
        }
        resolve(keycloak.token ?? sessionStorage.getItem(ACCESS_TOKEN_KEY) ?? undefined);
      }).catch(() => {
        resolve(sessionStorage.getItem(ACCESS_TOKEN_KEY) ?? undefined);
      });
    });
  }

  getStoredAccessToken(): string | null {
    return sessionStorage.getItem(ACCESS_TOKEN_KEY);
  }

  logout(): void {
    sessionStorage.removeItem(ACCESS_TOKEN_KEY);
    keycloak.logout();
  }
}
```

### 7.5 `src/app/auth/auth.interceptor.ts`

Adds the token to every request that goes to the API.

```typescript
import { Injectable } from '@angular/core';
import { HttpRequest, HttpHandler, HttpEvent, HttpInterceptor } from '@angular/common/http';
import { Observable, from, switchMap } from 'rxjs';
import { AuthService } from './auth.service';

const API_BASE = 'http://localhost:5143';

@Injectable()
export class AuthInterceptor implements HttpInterceptor {

  constructor(private auth: AuthService) { }

  intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    if (!req.url.startsWith(API_BASE)) {
      return next.handle(req);
    }
    return from(this.auth.getValidAccessToken()).pipe(
      switchMap((token) => {
        const cloned = token
          ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
          : req;
        return next.handle(cloned);
      })
    );
  }
}
```

### 7.6 `src/app/profile/profile.model.ts`

The shape of the profile data.

```typescript
/** Profile from Keycloak UserInfo (returned by .NET API) */
export interface Profile {
  sub?: string;
  name?: string | null;
  preferred_username?: string | null;
  given_name?: string | null;
  family_name?: string | null;
  email?: string | null;
  email_verified?: boolean;
}
```

### 7.7 `src/app/profile/profile.service.ts`

Calls the API.

```typescript
import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, catchError, from, of } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { AuthService } from '../auth/auth.service';
import { Profile } from './profile.model';

const API_BASE = 'http://localhost:5143/api';

@Injectable({ providedIn: 'root' })
export class ProfileService {

  constructor(
    private http: HttpClient,
    private auth: AuthService
  ) { }

  getProfile(): Observable<Profile | null> {
    return from(this.auth.getValidAccessToken()).pipe(
      switchMap((token) => {
        if (!token) {
          return of(null);
        }
        const headers = new HttpHeaders({
          Authorization: `Bearer ${token}`
        });
        return this.http.get<Profile>(`${API_BASE}/profile`, { headers }).pipe(
          catchError(() => of(null))
        );
      })
    );
  }
}
```

### 7.8 `src/app/authorization/authorization.component.ts`

The page Keycloak returns to. It forwards the user to the dashboard.

```typescript
import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';

/**
 * Handles the Keycloak redirect after login (https://localhost:7100/authorization?code=...).
 * Keycloak-js exchanges the code for tokens in main.ts before Angular bootstraps.
 * This component just redirects to dashboard.
 */
@Component({
  selector: 'app-authorization',
  template: '<p>Completing sign-in...</p>',
  styles: ['p { padding: 2rem; text-align: center; }']
})
export class AuthorizationComponent implements OnInit {

  constructor(private router: Router) {}

  ngOnInit(): void {
    this.router.navigate(['/dashboard'], { replaceUrl: true });
  }
}
```

### 7.9 `src/app/dashboard/dashboard.component.ts`

```typescript
import { Component, OnInit } from '@angular/core';
import { AuthService } from '../auth/auth.service';
import { ProfileService } from '../profile/profile.service';
import { Profile } from '../profile/profile.model';

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent implements OnInit {
  profile: Profile | null = null;
  profileError: string | null = null;
  loading = true;

  constructor(
    public auth: AuthService,
    private profileService: ProfileService
  ) {}

  ngOnInit(): void {
    this.auth.getAccessToken();
    this.loadProfile();
  }

  loadProfile(): void {
    this.loading = true;
    this.profileError = null;
    this.profileService.getProfile().subscribe({
      next: (p) => {
        this.profile = p;
        this.loading = false;
      },
      error: () => {
        this.profileError = 'Failed to load profile';
        this.loading = false;
      }
    });
  }
}
```

### 7.10 `src/app/dashboard/dashboard.component.html`

```html
<div class="dashboard">
  <h1>Dashboard</h1>
  <p>You are logged in. Access token is stored and available for API calls.</p>

  <section class="profile-section" aria-label="Profile from API">
    <h2>Profile (from .NET Web API)</h2>
    <button type="button" class="btn-refresh" (click)="loadProfile()" [disabled]="loading" title="Refresh profile from Keycloak">
      {{ loading ? 'Refreshing…' : 'Refresh profile' }}
    </button>
    <p class="loading" *ngIf="loading">Loading profile…</p>
    <p class="error" *ngIf="!loading && profileError">{{ profileError }}</p>
    <dl class="profile-dl" *ngIf="!loading && !profileError && profile">
      <dt>Name</dt>
      <dd>{{ profile.name || profile.preferred_username || '—' }}</dd>
      <dt>Username</dt>
      <dd>{{ profile.preferred_username || '—' }}</dd>
      <dt>Email</dt>
      <dd>{{ profile.email || '—' }}</dd>
      <dt>Given name</dt>
      <dd>{{ profile.given_name || '—' }}</dd>
      <dt>Family name</dt>
      <dd>{{ profile.family_name || '—' }}</dd>
    </dl>
    <p *ngIf="!loading && !profileError && !profile">No profile data.</p>
  </section>

  <button type="button" (click)="auth.logout()">Logout</button>
</div>
```

### 7.11 `src/app/dashboard/dashboard.component.css`

```css
.dashboard {
  padding: 1.5rem;
  max-width: 960px;
  margin: 0 auto;
}

.dashboard h1 {
  margin: 0 0 1rem;
}

.dashboard button {
  margin-top: 1rem;
  padding: 0.5rem 1rem;
  cursor: pointer;
}

.profile-section {
  margin-top: 1.5rem;
  padding: 1rem;
  border: 1px solid #eee;
  border-radius: 8px;
  background: #fafafa;
}

.profile-section h2 {
  margin: 0 0 0.75rem;
  font-size: 1.1rem;
}

.btn-refresh {
  margin-bottom: 0.75rem;
  padding: 0.4rem 0.75rem;
  cursor: pointer;
  font-size: 0.9rem;
}

.btn-refresh:disabled {
  cursor: not-allowed;
  opacity: 0.7;
}

.profile-dl {
  margin: 0;
}

.profile-dl dt {
  font-weight: 600;
  color: #555;
  margin-top: 0.5rem;
}

.profile-dl dt:first-child {
  margin-top: 0;
}

.profile-dl dd {
  margin: 0.25rem 0 0;
}

.loading {
  color: #666;
  font-style: italic;
}

.error {
  color: #c00;
}
```

### 7.12 `src/app/app-routing.module.ts`

```typescript
import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AuthorizationComponent } from './authorization/authorization.component';
import { DashboardComponent } from './dashboard/dashboard.component';

const routes: Routes = [
  { path: '', redirectTo: '/dashboard', pathMatch: 'full' },
  { path: 'authorization', component: AuthorizationComponent },
  { path: 'dashboard', component: DashboardComponent },
  { path: '**', redirectTo: '/dashboard' }
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule { }
```

### 7.13 `src/app/app.module.ts`

Registers the components and the interceptor.

```typescript
import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { HttpClientModule, HTTP_INTERCEPTORS } from '@angular/common/http';

import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { AuthorizationComponent } from './authorization/authorization.component';
import { DashboardComponent } from './dashboard/dashboard.component';
import { AuthInterceptor } from './auth/auth.interceptor';

@NgModule({
  declarations: [
    AppComponent,
    AuthorizationComponent,
    DashboardComponent
  ],
  imports: [
    BrowserModule,
    HttpClientModule,
    AppRoutingModule
  ],
  providers: [
    { provide: HTTP_INTERCEPTORS, useClass: AuthInterceptor, multi: true }
  ],
  bootstrap: [AppComponent]
})
export class AppModule { }
```

### 7.14 `src/app/app.component.html`

The generated file contains a long welcome page. Replace all of it.

```html
<div class="toolbar" role="banner">
  <span>IDCoder Profile</span>
  <div class="spacer"></div>
</div>
<main class="content">
  <router-outlet></router-outlet>
</main>
```

### 7.15 `src/app/app.component.css`

```css
.toolbar {
  display: flex;
  align-items: center;
  height: 56px;
  padding: 0 16px;
  background-color: #1976d2;
  color: white;
  font-weight: 600;
}
.spacer {
  flex: 1;
}
.content {
  padding: 0;
}
```

### 7.16 `src/app/app.component.spec.ts`

The unit tests, updated for the new page.

```typescript
import { TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { AppComponent } from './app.component';

describe('AppComponent', () => {
  beforeEach(() => TestBed.configureTestingModule({
    imports: [RouterTestingModule],
    declarations: [AppComponent]
  }));

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it(`should have as title 'idcoder-profile-ui'`, () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app.title).toEqual('idcoder-profile-ui');
  });

  it('should render title', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.toolbar span')?.textContent).toContain('IDCoder Profile');
  });
});
```

### 7.17 `src/index.html`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>IDCoder Profile</title>
  <base href="/">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="icon" type="image/x-icon" href="favicon.ico">
</head>
<body>
  <app-root></app-root>
</body>
</html>
```

### Checkpoint 7

```powershell
npm run build
```

The build finishes without a line starting with `Error:`. Warnings are fine. If there is an error, it names the file to check.

---

## 8. Run everything

You need all three parts running at once.

**1. Keycloak**

```powershell
docker start idcoder-keycloak
```

**2. The API**, in its own PowerShell window. Skip this if it is still running from checkpoint 5.

```powershell
cd C:\Projects\idcoder-profile\IDCoder.Profile.Api\IDCoder.Profile.Api
dotnet run --launch-profile http
```

**3. The website**, in another PowerShell window:

```powershell
cd C:\Projects\idcoder-profile\idcoder-profile-ui
npm start
```

### Checkpoint 8

The last window prints `Compiled successfully`. Open https://localhost:7100 in Chrome. Chrome warns that the connection is not private, because the development certificate is self-signed. Click **Advanced**, then **Proceed to localhost (unsafe)**. The Keycloak login page appears.

---

## 9. Test it

1. **Log in** with `testuser` / `testuser`. You arrive at `https://localhost:7100/dashboard`.
2. **Check the profile.** The dashboard shows:

   | Field | Value |
   |-------|-------|
   | Name | Test User |
   | Username | testuser |
   | Email | testuser@example.com |
   | Given name | Test |
   | Family name | User |

3. **Look at the token.** Press **F12**, open the **Network** tab, and click **Refresh profile** on the page. Select the `profile` request with status 200. Its request headers include `Authorization: Bearer ...`.
4. **Log out.** Click **Logout**. You are back at the Keycloak login page.
5. **Run the unit tests.** Stop the website with **Ctrl+C**, then:

   ```powershell
   npm test -- --watch=false --browsers=ChromeHeadless
   ```

   The result is `3 SUCCESS`.

If all five work, you have built the complete solution.

---

## 10. How it works

This login method is called the **Authorization Code flow with PKCE**.

```mermaid
sequenceDiagram
  participant U as User
  participant B as Angular app
  participant K as Keycloak
  participant A as .NET API

  U->>B: Open the website
  B->>K: Redirect to login with code_challenge
  U->>K: Enter username and password
  K->>B: Redirect back with a one-time code
  B->>K: Exchange code and code_verifier for tokens
  K->>B: Access token and refresh token
  B->>A: GET /api/profile with the access token
  A->>K: Get signing keys, on first use
  A->>A: Validate the token
  A->>K: GET userinfo with the same token
  K->>A: User profile
  A->>B: User profile
  B->>U: Show the dashboard
```

| Idea | Meaning | Where in the code |
|------|---------|-------------------|
| Authorization code | A short-lived, single-use code. The website never sees the password. | `main.ts` |
| PKCE | The website invents a secret (`code_verifier`) and first sends only its hash (`code_challenge`). A stolen code is useless without the secret. | `pkceMethod: 'S256'` in `main.ts` |
| Access token (JWT) | A signed statement of who the user is. The API checks the signature, issuer and expiry. | `AddJwtBearer` in `Program.cs` |
| Token refresh | Tokens expire quickly. The website renews one with less than 30 seconds left. | `updateToken(30)` in `auth.service.ts` |
| CORS | Browsers block calls between different addresses unless the API allows them. | `WithOrigins` in `Program.cs` |
| UserInfo | The Keycloak endpoint that returns the user's details. | `ProfileController.cs` |

**Before using this in production:** use HTTPS everywhere and remove `RequireHttpsMetadata = false`; turn on audience validation in `Program.cs`, so the API accepts only tokens meant for it; avoid keeping tokens in `sessionStorage`; run Keycloak in production mode with a real database and strong passwords; and move to a supported Angular version.

---

## 11. Troubleshooting

### Tools and startup

| Problem | Fix |
|---------|-----|
| `running scripts is disabled on this system` | Run the `Set-ExecutionPolicy` command in [2.1](#21-install-nodejs-net-vs-code-and-chrome). |
| `node`, `dotnet`, `docker` or `code` is not recognized | Open a new PowerShell window. If it still fails, restart the computer or reinstall the tool. Instead of `code`, you can use any text editor. |
| `error during connect` or `Cannot connect to the Docker daemon` | Start Docker Desktop and wait for the engine. With option B, open the Ubuntu window. |
| `The container name "/idcoder-keycloak" is already in use` | It already exists. Run `docker start idcoder-keycloak`. |
| `port is already allocated` or `address already in use` | Another program uses the port. Find it with `Get-NetTCPConnection -LocalPort 8081 -State Listen` (or 5143, or 7100), and close it if it is yours. |
| `Realm idcoder-realm already exists` | The import was already done. Continue with checkpoint 4. |
| `Connection refused` or `The response ended prematurely` in step 4 | Keycloak is still starting. Wait until `docker logs idcoder-keycloak` shows a line containing `started in`, then run the step again from its first command. |
| Checkpoint 4 returns 404 | The realm name is wrong. Realm names are case-sensitive. |

### Login

| Problem | Fix |
|---------|-----|
| `Invalid parameter: redirect_uri` | In the client, **Valid redirect URIs** must be exactly `https://localhost:7100/authorization`. |
| `Invalid redirect uri` when logging out | In the client, **Valid post logout redirect URIs** must be exactly `https://localhost:7100/authorization`. |
| `Client not found` | The client ID in `keycloak.ts` differs from Keycloak, or you created the client in the `master` realm. |
| Keycloak asks to update account information | The user has no email, first name or last name. Fill in the form or edit the user. |
| `Invalid username or password` | Set the password again on the user's **Credentials** tab, with **Temporary** off. `admin` belongs to the `master` realm and cannot log in to the website. |
| Blank page | Press **F12** and read the **Console**. A CORS error means **Web origins** in the client is not `https://localhost:7100`. Otherwise, check that Keycloak is running. |

### Dashboard shows "No profile data"

The call to the API failed. Press **F12**, open **Network**, click **Refresh profile**, and look at the `profile` request:

| You see | Fix |
|---------|-----|
| Connection refused | The API is not running, or not on port 5143. Repeat [checkpoint 5](#checkpoint-5). |
| CORS error | `WithOrigins` in `Program.cs` must contain `https://localhost:7100`. Restart the API after the change. |
| 401 | Read the line starting with `[JWT]` in the API window. An issuer error means `keycloakAuthority` in `Program.cs` differs from the address printed at [checkpoint 4](#checkpoint-4). |
| 404 | `BaseAddress` in `Program.cs` must end with `/`, and the path in `ProfileController.cs` must *not* start with `/`. |

### Build

| Problem | Fix |
|---------|-----|
| `Unknown argument: ssr` | That option doesn't exist in Angular 16. Use the command in [6.1](#61-create-the-project) as written. |
| `Cannot find module 'keycloak-js'` | Run `npm install keycloak-js@26.2.3` in `idcoder-profile-ui`, and check that `src/keycloak-js.d.ts` exists. |
| `Property 'updateToken' does not exist` | `src/keycloak-js.d.ts` is incomplete. Paste it again from [7.1](#71-srckeycloak-jsdts). |
| `NETSDK1045` | The .NET 10 SDK is missing. Repeat [2.1](#21-install-nodejs-net-vs-code-and-chrome). |
| `No binary for Chrome browser` when testing | Install Google Chrome. |

---

## 12. Stop, restart and clean up

**Stop:** press **Ctrl+C** in the API and website windows, then:

```powershell
docker stop idcoder-keycloak
```

**Restart:** follow [step 8](#8-run-everything). Your realm and user are kept.

**Reset Keycloak:** this deletes the container **with its realm and users**. Afterwards, repeat steps 3 and 4.

```powershell
docker rm -f idcoder-keycloak
```
