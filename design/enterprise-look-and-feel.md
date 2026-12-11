# Enterprise look and feel: concepts

Status: **proposal**. No code is changed. Written on 2026-12-11 against `master` at `4326393`, after
running the app with the e2e fixtures (fake Docker, 6 stacks, 1 host) at 1440×900 in light and dark mode.

## In short

Kontama already looks clean and modern. It has a real token system (`frontend/src/styles/tokens.scss`),
a navy rail, Inter, status shapes that never rely on colour alone, a command palette, roles, SSO and an
audit log. What it lacks for an enterprise audience is not polish. It lacks **calm, consistency,
governance you can see, and branding that the customer controls.**

The ten changes that do the most:

1. **One calm action colour.** Buttons, links, switches and focus in a deep blue; coral stays for the brand mark only. No gradients.
2. **A sidebar with labels and groups** instead of the icon-only rail.
3. **A top bar** with scope (host, later environment or team), search, notifications, help and the user with their role.
4. **A branded sign-in page**, SSO first, with an optional legal notice.
5. **One data table** everywhere: same headers, density switch, column chooser, bulk actions, export.
6. **One vocabulary**: sentence case, one set of status words, the same units on every page.
7. **Settings split** into "My profile" (personal) and "Administration" (server).
8. **Governance you can see**: role badge, the reason a button is disabled, who changed an object and when.
9. **Proper states**: loading skeletons, the same empty and error states everywhere, a notification centre.
10. **White-labeling**: product name, logo, action colour, sign-in text, environment ribbon.

---

## 1. Where Kontama stands

### Already at enterprise level

- **Token architecture.** All colours, radii, spacing, type and motion are `--dk-*` custom properties, switched per theme at runtime. A palette change is mostly a token change.
- **Status is never colour alone.** `DkStatus` gives every state its own shape (dot, diamond, square, ring).
- **Governance features exist**: roles, OIDC, an audit log with filters and CSV export, enforcement with logged overrides.
- **Keyboard first**: command palette (`Ctrl K`), menus that work with the keyboard, labels for screen readers.
- **Two languages**, all text in `lang/en.json` and `lang/de.json`.
- **Actionable home page**: "Needs attention" with a button per item is exactly what operations teams want.

### What still reads as a homelab tool

| Area | Observation | Where |
|---|---|---|
| First impression | The sign-in page has no logo, no product name and an empty heading: two fields on dark navy. | `components/Login.vue` (`<h1 class="h3 mb-3 fw-normal" />`) |
| First impression | The theme is dark by default, whatever the operating system prefers. | `mixins/theme.ts:60` |
| First impression | The home page opens with "Good morning, admin": friendly, but consumer style. | `pages/DashboardHome.vue` |
| Colour | Primary buttons are coral with a gradient. Coral sits close to the danger crimson, so "New stack", "Restart", "Save" and "Turn on scans" all look like warnings. The tokens already work around this: gauges are blue "so coral stays for actions and doesn't read as a warning". | `tokens.scss`, `.btn-primary` in `main.scss` |
| Colour | Switches that are on are coral too. | Settings → General |
| Navigation | Ten icons without labels. Images (cubes), Volumes (drive), Backups (archive) and Logs (list) are hard to tell apart without hovering. | `layouts/Layout.vue` |
| Navigation | "Scan Stacks Folder" sits in the global top bar on every page, Settings and Security included. | `pages/Dashboard.vue:27` |
| Navigation | Settings mix personal and server settings: "General" holds language and theme (this browser only) next to the server's hostname and update check. | `components/settings/context.ts` |
| Navigation | Two different things are called "Security": the settings page (key icon: password, SSO) and the rail page (shield: CVEs). | `context.ts`, `Layout.vue` |
| Navigation | "Users" in the settings menu has no icon: `faUsers` isn't registered. | `icon.ts` |
| Consistency | Table headers are UPPERCASE in Users and the audit log, Title case with sort arrows in Stacks and Images. | `settings/Users.vue`, `logs/AuditLog.vue`, `StacksTable.vue`, `pages/Images.vue` |
| Consistency | Title Case ("Scan Stacks Folder", "Add Agent", "Primary Hostname") next to sentence case ("New stack", "Show update if available"). Status pills: "active", "exited" in lower case, "Degraded · 2/3 up" capitalised. | `lang/en.json` |
| Consistency | Units: the container table shows Docker's raw strings ("842MiB", "1.1GiB"); the chart just below says "883 MB", "1.18 GB"; the stacks list "2.08 GB" in a monospace font. | `stack/StackServices.vue`, `stack/ResourceChart.vue`, `StacksTable.vue` |
| Consistency | Figures are monospace in the stacks table and sans-serif in the images table. | |
| Consistency | Status words: a stack is "active", its containers "running"; stopped is "exited"; never started is "inactive". | `common/util-common.ts`, `DkStatus.vue` |
| Shape | Radii from 6 to 19 px, modals at 16 px with a blurred backdrop: soft and consumer-like. | `tokens.scss`, `.modal` in `main.scss` |
| States | No loading skeletons (only two components use a spinner): pages pop in when data arrives. | |
| States | Feedback is toasts only (about 160 places). Nothing to look back at after a long pull or backup. | |
| Structure | Big pages carry their own styles (782 lines of scoped CSS in `ImageDetail.vue`, 775 in `Security.vue`) and 13 hand-built `<table>`s in 11 files, so the look drifts from page to page. | |

---

## 2. Principles

1. **Calm over lively.** Colour means state, not decoration. Neutral surfaces, one action colour, red only for danger.
2. **Dense but readable.** Admins work through hundreds of rows. Offer a compact density; never cramped.
3. **Same thing, same look.** One table, one page header, one status vocabulary, one number format.
4. **Show who and why.** Role, last change, owner, the reason a button is disabled.
5. **Always clear where you are.** Product, instance, environment, host, session state.
6. **The customer's brand, not ours.** Name, logo and colour can be changed.
7. **Accessible by default.** WCAG 2.2 AA is a procurement checkbox (VPAT).

---

## 3. Three visual directions

### Concept A: "Harbour", the current brand grown up (recommended)

Keep what is distinctive: the navy rail, the harbour-fog background, Inter, the container "K" logo.
Take coral out of every control and give actions one calm, deep blue.

| Role | Light | Dark | Contrast (checked) |
|---|---|---|---|
| Action (primary button, link, switch, focus ring) | `#1F5FAD`, white text | `#6EA8F7`, text `#08101C` | 6.4 : 1 / 7.8 : 1 |
| Action hover | `#194E8F` | `#8AB9FA` | 8.3 : 1 / 9.4 : 1 |
| Action as text on page background | `#1F5FAD` on `#EEF2F7` | `#6EA8F7` on `#0E1928` | 5.7 : 1 / 7.2 : 1 |
| Brand (logo, 3 px active marker in the sidebar, illustrations) | `#F26B5B` | `#F26B5B` | 5.9 : 1 on the navy rail |
| Danger (delete, failed) | `#C8102E` (unchanged) | `#F7506D` (unchanged) | 5.9 : 1 with white |
| Warning, success, neutrals | unchanged | unchanged | |

Other changes in this direction:

- No gradients (`--dk-gradient-accent` goes).
- Radii 4 / 6 / 8 / 12 px instead of 6 to 19. Modals 12 px, no blur, a plain 40 % scrim.
- Cards: 1 px border, no shadow. Shadows only for menus, popovers and modals.
- Default theme: **Auto** (follows the system), not dark.

### Concept B: "Control plane", neutral and dense

A light grey shell, a white sidebar with labels, near-black text, an indigo action colour, 4 px radii,
borders instead of shadows, compact density by default. It looks like a cloud console. The most
"enterprise" of the three and the least distinctive; a bigger change, and the navy identity is lost.

### Concept C: "White label", neutral base plus the customer's accent

A greyscale interface whose action colour and logo come from settings. For managed service providers,
resellers and internal platform teams that want "their" tool. This is a capability on top of A or B,
not a look on its own (see 4.11).

**Recommendation:** A as the look, C as a capability, and B's density and radii for tables.

---

## 4. Concepts by area

### 4.1 App shell

```
┌─────────────────────────────────────────────────────────────────────────────────────┐
│ PRODUCTION · Acme container platform                                                │ ← optional ribbon, colour set by an admin
├────────────────┬────────────────────────────────────────────────────────────────────┤
│ [K] Kontama    │ Host: All hosts ▾  │ Search or jump to…        Ctrl K │ (!) 3  ?  AK ▾ │
│                ├────────────────────────────────────────────────────────────────────┤
│ OPERATE        │ ⚠ Connection lost. Retrying in 5 s…                       Retry now │ ← system banner area
│ ▌ Overview     ├────────────────────────────────────────────────────────────────────┤
│   Stacks    12 │ Stacks › nextcloud                                                 │
│   Console      │                                                                    │
│ RESOURCES      │ nextcloud  ◆ Degraded (2/3)                   Edit  Update  Restart ⋯│
│   Images       │ This host · Git main@3f2a1c · Deployed by anna 2 h ago             │
│   Volumes      │ ────────────────────────────────────────────────────────────────── │
│   Networks     │ Overview  Logs  Storage  Compose  Terminal  History                │
│   Backups      │                                                                    │
│ GOVERNANCE     │                                                                    │
│   Security   3 │                                                                    │
│   Logs         │                                                                    │
│ ADMINISTRATION │                                                                    │
│   Settings     │                                                                    │
│                │                                                                    │
│ « Collapse     │                                                                    │
└────────────────┴────────────────────────────────────────────────────────────────────┘
```

- **Sidebar**: icon plus label, grouped (Operate, Resources, Governance, Administration), 232 px wide,
  collapsible to the current 64 px rail (remembered per user). Counters for things that need action
  (stacks that need attention, KEV findings). The active item gets the coral marker; everything else
  stays neutral.
- **Top bar**: scope switcher (host today; environment or team later), a search field that opens the
  existing command palette, a notification bell, a help menu, and the user menu with name, role badge and
  sign-out. Breadcrumbs move into the page header.
- **Page actions stay on their page.** "Scan stacks folder" moves to the Stacks page's overflow menu.
- **Environment ribbon**: an admin sets a name and colour ("PRODUCTION" in red, "STAGING" in amber). It
  also goes into the browser tab title and the favicon. This is the most useful single affordance for an
  operations tool: it prevents changes on the wrong instance.
- **System banners** below the top bar, one style for all: connection lost (today a crimson bar over the
  page), maintenance, read-only role, enforcement on, certificate or token about to expire.

### 4.2 Sign-in and session

```
┌───────────────────────────────────────────┐
│               [K]  Kontama                │
│        Acme container platform (prod)     │
│                                           │
│  ┌─────────────────────────────────────┐  │
│  │      Sign in with Entra ID          │  │  ← primary when SSO is on
│  └─────────────────────────────────────┘  │
│   ── or use a local account ▸ ──          │  ← collapsed when SSO is on
│                                           │
│  Authorised use only. Activity on this    │  ← legal notice, set by an admin
│  system is logged and monitored.          │
│                                           │
│  v1.0.0 · Help · Privacy                  │
└───────────────────────────────────────────┘
```

- Logo, product name and instance name always visible; fill the empty `<h1>`.
- SSO is the primary button when it is on; the local form is one click away (the first admin and agent
  accounts still need it).
- Optional legal or consent notice, with an "I accept" checkbox if the admin wants one (common in
  government and regulated industries).
- "Remember me" off by default (see `review/19-frontend.md`, 19.2).
- After sign-in, a short "Last sign-in: yesterday 17:02 from 10.0.4.12" in the user menu.
- A session timeout warning ("You'll be signed out in 2 minutes. Stay signed in"), once tokens expire
  (`review/01-core-server.md`, 1.1).

### 4.3 Visual foundations

- **Colour**: Concept A above. Split today's `--dk-color-accent` into `--dk-color-brand` (coral) and
  `--dk-color-action` (blue), so the two can never be confused again.
- **Type**: keep Inter and JetBrains Mono. Scale 12 / 13 / 14 / 16 / 20 / 24. Page title 24 px semibold,
  section title 16 px semibold, table text 13–14 px. **Tabular numerals** (`font-variant-numeric:
  tabular-nums`) for every figure, instead of a monospace font. Monospace only for identifiers: image
  references, digests, paths, commands, log lines.
- **Icons**: Font Awesome *solid* reads heavy and playful. Move to one *line* icon set (Lucide or Tabler,
  both MIT): 1.5 px stroke, 16 and 20 px. Always with a label in navigation.
- **Elevation**: three levels only: flat, card (border), overlay (shadow).
- **Motion**: 150–200 ms, no bounce; respect `prefers-reduced-motion`.

### 4.4 Data tables

One `DkDataTable` for all 13 tables:

- **Header**: sentence case, 12 px semibold, muted; sort arrows only on sortable columns; sticky.
- **Density**: comfortable (44 px rows) and compact (32 px), saved per user.
- **Columns**: show, hide and reorder; saved per user.
- **Saved views and shareable filters**: filters live in the URL, so "unhealthy stacks on host prod-2"
  can be sent as a link. Named views ("My stacks", "Needs update").
- **Bulk actions**: checkboxes and a bar that appears with "4 selected · Start · Stop · Update · Scan".
- **Size**: "Showing 1–50 of 412" with paging, or virtual scrolling over 200 rows.
- **Export** CSV and JSON on every table, not only the audit log.
- **Numbers** right-aligned, one unit format (4.10).
- **Row actions**: one visible action plus an overflow menu. Today a container row has five icon buttons
  (logs, terminal, restart, stop, expand).
- **Filter tiles become a filter bar.** The five large cards on Stacks and Images become one line:
  `All 6 · Running 4 · Stopped 1 · Not deployed 1 · Needs attention 2`. That saves about 100 px and
  looks less like a consumer dashboard.

```
Stacks  6                                          Git repositories  From template  [+ New stack] ⋯
All 6 · Running 4 · Stopped 1 · Not deployed 1 · Needs attention 2        [Search stacks…]  Columns ▾
┌──┬──────────────┬────────────────┬────────────┬────────┬─────────┬──────────┬─────────────────┐
│☐ │ Stack ↑      │ Status         │ Containers │    CPU │  Memory │ Host     │                 │
├──┼──────────────┼────────────────┼────────────┼────────┼─────────┼──────────┼─────────────────┤
│☐ │ nextcloud    │ ◆ Degraded 2/3 │        2/3 │ 12.3 % │ 2.08 GB │ this host│      Restart  ⋯ │
│☐ │ jellyfin     │ ● Running      │        2/2 │ 14.1 % │ 2.25 GB │ this host│      Restart  ⋯ │
│☐ │ paperless    │ ■ Stopped      │        0/1 │      – │       – │ this host│        Start  ⋯ │
└──┴──────────────┴────────────────┴────────────┴────────┴─────────┴──────────┴─────────────────┘
Showing 1–6 of 6                                                          Density: Comfortable ▾  Export ▾
```

### 4.5 Page templates

Four templates, each built from shared components, used on every page:

1. **List page**: page header (title, count, description, primary action, overflow) → filter bar → table.
2. **Detail page**: breadcrumbs → name, status, one metadata line (host, Git source, last deployed by and
   when) → actions → tabs. New tabs: **History** (the audit entries for this object) and, where it
   applies, **Settings**.
3. **Settings page**: section nav → form sections with a label column (240 px) and a control column. One
   saving rule for all: either save at once with a "Saved" toast, or a sticky bar "Unsaved changes ·
   Discard · Save". Today both are mixed (General has a "Save" button for the hostname and instant switches
   below).
4. **Overview**: a widget grid (4.6).

### 4.6 Overview (home)

- Title **"Overview"** with the scope; the status sentence that is already there ("2 stacks need attention
  across 1 host") replaces the greeting.
- **Fleet first** when there are several hosts: one row per host with stacks, containers, CPU, memory,
  last seen and agent version.
- One **time range** (1 h / 24 h / 7 d) for all widgets.
- Smaller KPI cards with a trend (sparkline or change since yesterday).
- A **security posture** widget once scans are on: KEV findings, unsigned images, blocked deploys.
- Keep "Needs attention" as is.
- Later: users arrange their own widgets.

### 4.7 Governance you can see

- **Role badge** in the user menu and the users list; a slim "Read-only access" banner for viewers.
- **Disabled with a reason** instead of hidden: a viewer sees "Deploy" greyed out with "Editors and admins
  can deploy". People learn what exists and whom to ask. Admin-only *areas* stay hidden.
- **Metadata line** on stacks, images and volumes: "Deployed by anna · 2 h ago · from Git main@3f2a1c".
- **History tab** per object, filtered from the audit log, with a link to the full log.
- **Destructive actions, one pattern**: impact summary ("Removes 3 containers and 2 volumes"), type the name
  for anything that deletes data (already done for volumes), an optional reason that goes into the audit log.
- **Enforcement override** as a clearly different dialog with a required reason (an admin can deploy
  anyway; today the dialog logs the override but asks for no justification).
- Later: a second person approves deploys on hosts marked as production.

### 4.8 Feedback and states

- **Skeletons** for tables, cards and charts while data loads.
- **Empty state**, one pattern: icon, title, one sentence, primary action, "Learn more" link. The Security
  page's "Vulnerability scans are off" already does this well; use it everywhere.
- **Error state**, one pattern: what failed, the message, what to do, details to expand, and "Copy details"
  with time, host and a request ID for support.
- **Notification centre** behind the bell: long tasks (pull, deploy, backup, scan) with progress, result
  and a link. Toasts stay only for instant confirmations ("Saved").
- A **"2 running"** indicator in the top bar while tasks run.

### 4.9 Settings: "My profile" and "Administration"

**User menu → My profile** (every role): account and password, language, theme, density, time zone and
12 / 24 h clock, sessions, later API tokens.

**Administration** (admins):

| Group | Pages |
|---|---|
| Organisation | Users, Roles, Single sign-on, Branding *(new)*, Sign-in notice *(new)* |
| Infrastructure | Hosts & agents, Registries, Git repositories, Template catalogs, Global .env |
| Security & compliance | Vulnerability scans, Image signatures, Enforcement, Audit retention, Session policy *(new)* |
| Automation | Scheduled jobs, Image updates |
| System | General (hostname, update check), Certificates & proxy, About & licences, Support bundle *(new)* |

Name the settings page "Sign-in & SSO" and keep "Security" for the CVE page (or call that one
"Vulnerabilities").

### 4.10 Words, numbers and time

- **Sentence case** everywhere: buttons, menus, headers, table headers. A small check over `en.json` and
  `de.json` in CI keeps it that way.
- **One status vocabulary** for stacks and containers:

  | Today | Proposed | Shape |
  |---|---|---|
  | active, running, healthy | Running (Healthy when there is a healthcheck) | ● |
  | Degraded · 2/3 up, unhealthy, restarting | Degraded (2/3), Unhealthy, Restarting | ◆ |
  | exited | Stopped; the exit code as detail ("exit 137, killed") | ■ |
  | inactive | Not deployed | ○ |

- **One formatter** for bytes, percentages, durations and dates. Pick decimal (MB, GB) or binary
  (MiB, GiB) once, put a space between number and unit, and never show Docker's raw strings.
- **Time**: relative ("2 h ago") with the exact time on hover; a user setting for time zone and clock;
  a UTC switch in the logs (the audit log already has a UTC column).
- **Tone**: neutral and short; no greeting, no emoji in the product (one ⚠️ in `About.vue`).

### 4.11 Branding and white-labeling

Administration → Branding:

- Product name (tab title, sign-in page)
- Logo for light and dark, favicon
- Action colour, with a live preview and a contrast check before saving
- Sign-in notice
- Environment name and colour (the ribbon)
- Support link and contact
- "Powered by Kontama" in the footer (keeps the MIT credit)

The tokens are runtime custom properties, so the action colour can be set from a stored setting with no
rebuild.

### 4.12 Accessibility and compliance

- Target **WCAG 2.2 AA**; run axe (`@axe-core/playwright`) in the e2e suites.
- A visible focus ring in the action colour, 2 px with 2 px offset, on every control.
- A **high-contrast theme** as a third token set.
- Keyboard: a shortcut overlay on `?`, a "Skip to content" link.
- Publish an accessibility statement or VPAT.

### 4.13 Help and support

- **Help menu (?)**: documentation, keyboard shortcuts, what's new (release notes), report a problem, and
  a **support bundle** download (versions, settings and logs, secrets masked; `backend/mask.ts` exists).
- "Learn more" links in empty states and settings descriptions.
- **About**: version, build date, commit, image signature, third-party licences (enterprises ask for the
  list).

---

## 5. How to build it

The groundwork is there:

- **Tokens.** Concept A is mostly new values for `--dk-color-accent*`, `--dk-gradient-*` and
  `--dk-color-text-on-accent`, plus the new `--dk-color-action*` and `--dk-color-brand`. Bootstrap's
  compile-time `$primary` in `vars.scss` has to follow.
- **`DkButton`** already says "when the visual refresh lands only this file needs to change".
- **New shared components**: `DkSidebar`, `DkTopBar`, `DkPageHeader`, `DkDataTable`, `DkFilterBar`,
  `DkEmptyState`, `DkErrorState`, `DkSkeleton`, `DkBanner`, `DkNotificationCenter`, `DkFormSection`.
- **Migrate** the 13 tables and the pages with the most own CSS first (`ImageDetail`, `Security`, `Images`,
  `Backups`).
- **One formatting module** for bytes, percentages, durations and dates (`hostData.ts` has `gigabytes`
  and `memoryBytes`; `StackServices.vue` shows Docker's strings).
- **Tests.** The e2e suites select by class and id (`.kpi__number`, `.home__greeting`, `#floatingInput`).
  Add `data-testid` attributes *before* restyling so `dash`, `area`, `theme`, `mobile5` and others don't
  break on renamed classes.
- **Bootstrap 5.3** can stay; most of the look comes from tokens and own components.
- The `dk-` prefix comes from Dockge. Renaming it touches everything for no visible gain; only worth it
  together with the component migration.

---

## 6. Roadmap

| Phase | Content | Size |
|---|---|---|
| 1. Quick wins | Blue action colour and no gradients (tokens only); new radii; Auto theme by default; branded sign-in page; sentence case pass over `en.json` / `de.json`; status vocabulary; one unit format; missing icons; move "Scan stacks folder"; "Overview" title | about 1 week |
| 2. Shell | Labelled sidebar; top bar with scope, search, help, user and role; `DkPageHeader`; settings split into My profile and Administration; rename the duplicate "Security"; system banners | 2–3 weeks |
| 3. Data and states | `DkDataTable` (density, columns, bulk actions, export, saved views); filter bar instead of tiles; skeletons; empty and error states; notification centre with task progress | 3–4 weeks |
| 4. Governance and branding | Branding page and environment ribbon; sign-in notice; metadata line and History tab; disabled with a reason; override with a reason; session timeout (needs token expiry in the backend); support bundle; axe checks; high-contrast theme | 3–4 weeks |

---

## 7. To decide first

1. **Who is it for?** Internal platform teams, service providers, regulated industries? This sets how
   early white-labeling and the sign-in notice come.
2. **Keep coral?** Concept A keeps it for the logo and the active marker only.
3. **Teams or tenants?** If they are planned, the scope switcher becomes "Team / project", not only "Host".
4. **One edition or two?** If there will be an enterprise edition, decide which of branding, approvals and
   session policy belong to it.
5. **Desktop first?** The phone layout stays, but density work targets 1280 px and wider.
