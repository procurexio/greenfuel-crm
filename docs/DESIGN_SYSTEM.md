# UI/UX design system — proposal

## Phase 25B interface

One question drives each screen: what do I do next?

- My work is the home page for every role. It groups cases by action, with dated work first. Cases waiting for someone else are folded away. Plant Admins and IT also have an Overview tab with numbers and charts.
- A case page has four parts in fixed order. Customer and progress, the green next-step panel with its form, customer and problem, then folded history. When it is someone else's turn the panel says who has it.
- Use ActionPicker for alternatives so one form shows at a time. Pass ask for real decisions so nothing is preselected. Use Wizard for longer forms. It ends with a check page and saves once.
- Dates default to today and people default to the signed-in employee where that is the usual answer.
- Labels are plain questions or nouns. Show dates through src/lib/time.ts. Never show raw timestamps, UUIDs or status codes.
- Shared pieces are in src/components/ui (badge, panel, list, choice, action-picker, wizard) and src/features/journey (steps, progress, case-header, board). Colours and controls are defined once in src/app/globals.css.

## Registration history

Registered units link to the authorized unit detail with model code, plant code and UTC date. Newer and Older move through history. A registration label distinguishes initial associations from verified ownership.

## Product Units

Show serials with preserved internal spaces. The model status filter includes retired references. Registration explains permanent fields and requires confirmation. Detail screens keep identity fixed and separate IT oversight from plant editing.

## Product catalog

Master Data uses the existing directory with responsive model rows. The Plant Admin reference catalog omits create, edit, lifecycle controls and audit history. A missing-model message explains the IT handoff.

## Phase 12A.1 administration

Global and plant overviews identify responsibility. Employees, Customers and Dealers show the active administration context. Shared profiles explain when IT must intervene. Navigation includes only implemented routes. Preserve delayed sidebar feedback. Search, bell and profile menu sit in the top bar of every page. Account is reached from the profile menu only. Pages before sign-in share AuthFrame. Emails follow the same colors and plain wording.

## Contacts

Contact lists show name, reference and status. Detail pages present read-only information for scoped users and editable fields for global administrators. A shared phone or email requires explicit acknowledgement when a match is detected.

## Reference directories

Plants, states and zones share responsive directory rows, form actions, inline status confirmation and recent activity. Geographic codes remain visible and disabled after creation.

## Sidebar transitions

Keep the current workspace visible until the destination is ready. Announce pending navigation inside the clicked link, delaying the visual indicator by 200ms to avoid flashing on quick transitions. Respect reduced motion. Mobile navigation closes when the new page opens.

## Employee screens

Directory status, role and sorting filters wrap on small screens. Profile, current memberships, access controls and the latest 25 administrative events use separate sections. Email warnings appear for engineers without an address. Never display a verifier or session identifier.

## Administration

Use labelled search and status filters, responsive linked records, visible text status, paginated results, explicit form labels and pending buttons. Inline confirmations precede lifecycle changes. Retain a bounded recent activity panel.

## Phase 10A workspace

Use the shared dark brand and focus tokens, existing Card, responsive sidebar and 44px minimum actions. The sidebar menu scrolls without drawing a scrollbar. Below 768px use an inline keyboard disclosure with Escape returning focus. The two-page hierarchy needs no nested breadcrumbs or desktop collapse. Reuse the landscape for Home. Empty grants deny access. Loading uses an announced status and sign-out failures use an alert. Defer additional primitives until a real screen requires them.

## Phase 09B.3 login

Provisional colors are #166534 for actions, #123C2C for the brand panel, #F5F7F5 for the background and #18251E for text. The landscape is an original placeholder. The CRM has its own mark, separate from the GreenFuel company logo: a service loop around a power bolt, ending in a leaf. src/components/layout/logo.tsx draws it in the sidebar, sign-in and dealer pages. icon.svg, favicon.ico and apple-icon.png in src/app are the browser and phone icons. Change them together. Desktop pairs a green illustration panel with a white form. Narrow layouts collapse to a compact header. Use persistent labels, 52px targets, 16px input text, focus outlines, an accessible visibility toggle and announced errors. The 320px check allows vertical scrolling without horizontal overflow.

Responsive web only. The company logo is not reproduced. Final colors await company assets. Build accessible components and coherent navigation.

## Shared UI
- Desktop: sidebar/navigation, top bar with account/notifications, filtered data tables, clear detail pages and event history.
- Mobile: engineer-focused list/cards and visit form, touch-friendly targets, no essential desktop-only controls, avoid wide table overflow. Dealer intake simple mobile-friendly form with no CRM navigation or data search.
- Use consistent labels, form errors, empty/loading states, keyboard focus, accessible contrast and readable spacing. Never rely on color alone. Confirm supported browsers.
- Status and SLA are distinct: status reflects process stage; SLA reflects age. Suggested accessible badges: Green (0–2 days), Yellow (3–5), Red (6–7), darker Critical Red (8+). Always show label and age, not just color.

## Role screens (proposed)
- App Administrator: global dashboard, plants/users/RBAC/system settings, global reports and audit read views.
- Plant Admin: plant dashboard, complaints create/list/detail, assignment and RTP review queue, scoped master data/reports.
- Field Engineer: my complaints, notifications, product history, visit scheduling, actual SN and remarks, outcome or RTP request.
- Plant Team: approved RTP queue, pickup/drop-off, gate receipt, GRN and BRC handover.
- BRC: repair queue, diagnosis, repair work, formal parts, QC, DC/dispatch, delivery.
- Dealer: code/QR intake, complaint form and minimal acknowledgement. No internal read/list.

Design wireframes for complaint list/detail and mobile visit first, then validate representative workflows before implementing. Use synthetic records in prototypes.

## Long lists

| Component | Use |
|---|---|
| `Pager` (ui/list.tsx) | The server reads one page at a time. The page number is in the address. `stay` keeps the scroll position |
| `Paged` (ui/paged.tsx) | The rows are already loaded because they belong to one case or person. `latest` opens on the last page, for notes |

Lists show 10 rows (reports 25, photos 12, search 8, sign-ins, emails and earlier service 5). The controls disappear when one page is enough. Never page form fields: a hidden checkbox is not sent. Printed papers are never paged by these components.

## Adding something

Every new record opens in `Modal` (ui/modal.tsx) above its list, with a `Wizard` inside. Two or more groups of questions become steps with a closing check. One group is saved directly. The address holds `new=1`, so links and Back work. Closing asks first when something was typed. On phones the window comes from the bottom. After saving, the record opens. Use `Directory`'s `form` for a new list.
