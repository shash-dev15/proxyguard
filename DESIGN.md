# ProxyGuard Design System — Arctic Slate & Deep Navy

## 1. Typography System
Loaded via Google Fonts in `client/index.html`:
- **Display & Headings**: `Outfit` (weights `600`, `700`, `800`)
- **UI Body, Labels & Tables**: `DM Sans` (weights `400`, `500`, `600`, `700`)
- **Biometric & Telemetry Values**: `JetBrains Mono` (weights `500`, `700`, `800`, `tabular-nums`)

| Role | Classes |
|---|---|
| Page Titles | `font-['Outfit'] text-[28px] leading-[1.2] font-bold tracking-[-0.025em]` |
| Section & Card Headers | `font-['Outfit'] text-[17px] leading-[1.35] font-semibold tracking-[-0.01em]` |
| KPI Metric Numbers | `font-['Outfit'] text-[32px] leading-[1.1] font-bold tabular-nums tracking-[-0.02em]` |
| Body, Inputs & Roster Rows | `font-['DM_Sans'] text-[14px] leading-[1.5] font-normal` |
| Table Headers & Status Badges | `font-['DM_Sans'] text-[11.5px] leading-[1.2] font-semibold uppercase tracking-[0.06em]` |
| Dashboard 6-Digit PIN | `font-['JetBrains_Mono'] text-[52px] font-extrabold tracking-[0.14em] tabular-nums` |
| Fullscreen Projector PIN | `font-['JetBrains_Mono'] text-[96px] font-extrabold tracking-[0.16em] tabular-nums` |

---

## 2. Arctic Slate & Deep Navy Color Tokens

### Light Mode (`proxyguard_theme = 'light'`)
| Token | Hex | Usage |
|---|---|---|
| Page Canvas | `#F3F6FA` | Main viewport background |
| Elevated Cards & Sidebar | `#FFFFFF` | Cards, sidebar, modals (`border: 1px solid #DCE3EE`, `shadow: 0 1px 3px rgba(15, 23, 42, 0.04)`) |
| Hover / Input Surface | `#EBF0F7` | Inputs, table headers, hover fills |
| Primary Text | `#111827` | Headings, table rows, primary labels |
| Secondary Text | `#4B5563` | Subtitles, metadata, secondary labels |
| Brand Accent | `#2563EB` | Primary buttons, active links (Hover `#1D4ED8`) |

### Dark Mode (`proxyguard_theme = 'dark'` — Default)
| Token | Hex | Usage |
|---|---|---|
| Page Canvas | `#0F141F` | Rich Slate Navy viewport background (no pure black) |
| Elevated Cards & Sidebar | `#161E2E` | Cards, sidebar, modals (`border: 1px solid #28344B`) |
| Hover / Input Surface | `#1F293D` | Inputs, table headers, hover fills |
| Primary Text | `#F3F6FC` | Headings, table rows, primary labels |
| Secondary Text | `#94A3B8` | Subtitles, metadata, secondary labels |
| Brand Accent | `#3B82F6` | Primary buttons, active links (Hover `#60A5FA`) |

### Semantic Cutoffs & Projector Stage (Both Themes)
| State | Light | Dark |
|---|---|---|
| Safe (`>= 85%`) | `#059669` | `#10B981` |
| Borderline (`75% – 84.9%`) | `#D97706` | `#F59E0B` |
| Critical (`< 75%`) & Blocked Proxies | `#E11D48` | `#F43F5E` |
| Live Projector Hero & Fullscreen Stage | `#161E2E` (`border #28344B`) | `#161E2E` (`border #28344B`) |
| QR Scan Container | Pure `#FFFFFF` (`bg-white p-4 rounded-2xl`) | Pure `#FFFFFF` (`bg-white p-4 rounded-2xl`) |

---

## 3. Multi-Page Teacher Architecture (`/teacher/*`)
- `/teacher/dashboard`: Executive Overview (compact Live Session banner, 4 KPI cards, Top 4 At-Risk `<85%`, Latest 4 Blocked Proxy Alerts).
- `/teacher/projector`: Live Projector Stage (`#161E2E`, pure `#FFFFFF` QR, `52px`/`96px` PIN, 50ms-interval `5.0s` bar, Live Verified Feed, Fullscreen toggle).
- `/teacher/shortage-radar`: Tier bars with dashed `75%` / `85%` lines, Recharts Subject & Risk charts, Linear-Regression Watchlist, CSV export.
- `/teacher/blocked-proxies`: Attack vector KPI cards, searchable/filterable Forensic Incident Table, Incident Audit CSV.
- `/teacher/roster`: Session selector, search, tier/status filter pills, subject breakdown, device lock badge, Present/Absent pill toggles with `Manual Override` badge, Official Register CSV.
- `/teacher/sessions`: Past & active lecture logs with `Inspect in Roster` and per-session CSV export.
- `/teacher/geofencing`: Classroom calibration, `15m–100m` radius slider, rotation policy (`5.0s / 2.5s`), anti-proxy checklist.
