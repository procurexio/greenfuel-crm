# GreenFuel CRM quick guide

Use the account issued to you. Check your role and plant under Account. Never share passwords. Sign out before switching roles. For testing, use only the demonstration references supplied by the facilitator.

## Application Administrator

Under Plants add a unique code and name. In Employees create the Plant Administrator and select the correct plant. Maintain Zones, States and Product Models independently. Review shared records, dashboards, Reports and Email Notifications. Leave operational decisions to the plant and keep event settings unchanged during testing.

## Plant Administrator

Add operational employees for your plant. Link customers, set the dealer's routing plant and register units under Product Units. Keep serial case, punctuation and leading zeros. In All Complaints register the issue, select or add a customer and unit, or record pending identification. Refer missing models to IT. Verify the dealer customer first. Link known units before assignment. When the serial is unknown, assign for inspection only. After the visit verify the exact observed serial and link or register that unit before resuming. Never guess a serial.

Assign the engineer. Give a reason for transfers and check outstanding work before deactivation. Monitor Pending Complaints and record escalation follow-ups. Review RTP Approvals and explain rejections. Close only after verified site resolution or confirmed delivery. Reopen a premature closure with a reason. For a new incident register a repeat instead.

## Field Engineer

Open My Complaints and schedule a visit. If nobody is available, record the attempt and remarks, then schedule again. At inspection copy the physical serial exactly. For inspection-only assignments select Further Visit Required, give the reason and a later date, then wait for Plant Admin verification before service. Record discrepancies, findings, repairs and parts remarks. Record site resolution or recommend return and submit the RTP request. After rejection review the reason before another visit.

## Plant Team

Open Plant Operations and locate the approved return. Record pickup planning and actual collection separately or use customer drop-off. Record failures before replanning. At the gate verify the serial, enter the external GRN and hand over to BRC. Stop on unresolved identity differences.

## BRC

Open the incoming queue. Record diagnosis, waiting periods, actual repair and spare parts consumed. Complete repair and record QC. After failure record rework, complete again and repeat QC. When ready, enter the external Delivery Challan, verify missing destination details and record courier, tracking and actual dispatch. Confirm delivery only after receipt.

## Dealer

Use the authorized dealer code or current QR link. Enter contact, product and issue details, submit once and retain the complaint reference. No employee login is required. Contact the plant for corrections.

## Review

Use available dashboard and report filters. Narrow Excel exports above 2,000 rows. SMTP acceptance alone does not prove inbox receipt. Report problems with the screen, action and synthetic reference. Never include passwords or QR links.

## Demonstrating a missing serial

Use separate private browser profiles for each operator. Never use a real customer or forward a QR link. The demo is confined to this computer.

1. North Plant Admin opens Complaints and finds U25 Unknown. Expand Register new customer, validate the fictional details, choose Individual and confirm. Leave the unit unlinked. Choose Assign Engineer and select the first demo engineer.
2. The assigned engineer opens My Complaints, selects View complaint and Schedule visit. Record visit with availability and inspection set to Yes. Use the fictional label U25-OBS-07. Enter condition, reported problem and findings. Select Further Visit Required. Enter a verification reason and a later date. Save and confirm once.
3. Check that the engineer sees the waiting message. Further scheduling, repair, resolution and RTP must stay unavailable. Report any exception immediately.
4. North Plant Admin refreshes the record. In Register physical unit confirm the exact observed characters and enter model code U25M. If that serial already exists, stop and review the authorized association before linking. Never create a duplicate or change the observation.
5. The engineer refreshes the case and checks that scheduling is available again. Record both the blocked and resumed steps in the feedback sheet.

For a separate known-serial test use U25 QR. Verify both customer and unit before assigning. Use Dealers → View dealer QR on the local PC. A phone cannot follow a PC loopback link. Do not expose the server to work around this.
