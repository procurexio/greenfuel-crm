# UI/UX design system — proposal

## Registration history

Registered units link to the authorized unit detail with model code, plant code and UTC date. Newer and Older move through history. A registration label distinguishes initial associations from verified ownership.

## Product Units

Show serials with preserved internal spaces. The model status filter includes retired references. Registration explains permanent fields and requires confirmation. Detail screens keep identity fixed and separate IT oversight from plant editing.

## Product catalog

Master Data uses the existing directory with responsive model rows. The Plant Admin reference catalog omits create, edit, lifecycle controls and audit history. A missing-model message explains the IT handoff.

## Phase 12A.1 administration

Global and plant overviews identify responsibility. Employees, Customers and Dealers show the active administration context. Shared profiles explain when IT must intervene. Navigation includes only implemented routes. Preserve delayed sidebar feedback.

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

Use the shared dark brand and focus tokens, existing Card, responsive sidebar and 44px minimum actions. Below 768px use an inline keyboard disclosure with Escape returning focus. The two-page hierarchy needs no nested breadcrumbs or desktop collapse. Reuse the landscape for Home. Empty grants deny access. Loading uses an announced status and sign-out failures use an alert. Defer additional primitives until a real screen requires them.

## Phase 09B.3 login

Provisional colors are #166534 for actions, #123C2C for the brand panel, #F5F7F5 for the background and #18251E for text. The text wordmark, leaf and landscape are original placeholders. Desktop pairs a green illustration panel with a white form. Narrow layouts collapse to a compact header. Use persistent labels, 52px targets, 16px input text, focus outlines, an accessible visibility toggle and announced errors. Empty Edge captures show [desktop](login-desktop.png) and [mobile](login-mobile.png). The 320px check allows vertical scrolling without horizontal overflow.

Responsive web only. Branding/logo/colors await company assets; no invented brand identity. Build accessible components and coherent navigation.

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
