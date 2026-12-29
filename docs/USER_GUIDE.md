# GreenFuel CRM quick guide

**First time:** open the invitation you received by email (or the link your administrator gave you) and create your password. The next page helps you install the app on your phone. Then sign in, on the web or in the app, with the same login ID and password. **Forgot it?** Use "Forgot password?" on the sign-in page.

Sign in with your login ID or email address. **My work** lists what needs you now. Open a case and follow the green **Your next step** panel. When the panel says someone else has the case, there is nothing for you to do.

At the top of every page:

- **Find a case:** type a customer name, phone, serial or complaint number. Ctrl K also opens it.
- **Bell:** what is new for you. Click a line to open the case.
- **Your name:** profile, password and sign-ins, settings, sign out.

On every case:

- **Photos:** choose what the photo shows, then take or pick it. Up to 15 MB each and 40 per case. They cannot be removed, so check before you add one.
- **Print or save as PDF:** job sheet, GRN and delivery challan, once they exist. For a PDF choose "Save as PDF" as the printer.
- **Notes:** a message to everyone working on the case. They see it under the bell.

**Scan** next to a serial number reads its barcode or QR code with the camera. It appears in Chrome on Android. On an iPhone or a PC, type the number.

Never share your password, password links or dealer QR links.

## Plant Admin

**New employee:** Employees, Add Employee. Enter the name, login ID, email, role and plant. They choose their own password from the invitation. Without email, use "Get a link to share". **Getting started** on their page shows whether they have a password, signed in and use the app. The same page resets a forgotten password.

My work is sorted into groups. Work from top to bottom.

1. **Verify new dealer complaints.** Match the customer or add a new one. Then link the product, or send an engineer if the serial is unknown.
2. **Assign an engineer.** The list shows how many open cases each engineer has.
3. **Approve plant repair.** Read what the engineer found, then approve or reject with a reason.
4. **Identify the product.** Compare the serial on our record with the one seen on the product and choose which is right.
5. **Decide on a repair.** Repair it, return it without repair, or settle and close.
6. **Review and close.** Close the case, or send the engineer again.

**Visit calendar** shows the week of every engineer and who is free. It knows only visits in this CRM, not leave.

**Customer updates** on a case shows which emails the customer and dealer got. Copy the tracking link to send it on WhatsApp. It shows only the status and needs no sign-in. After closing, the rating link and the rating are in the same place.

**Activity log** shows who changed what in your plants.

Register a complaint from **All complaints**. Use **Other actions** on a case to change the engineer, escalate, cancel, reopen or register a repeat. **Open and overdue** shows the oldest cases first. The Overview tab has the numbers.

## Field Engineer

1. **Visits to arrange.** Call the customer and save the date.
2. **Visits to record.** Answer the questions, check your answers, then save. You cannot change a saved visit.

**Visit calendar** shows your week.

Type the serial number exactly as printed, or scan it. If you choose “Must be repaired at the plant”, the request goes to the Plant Admin automatically.

## Plant Team

1. **Arrange returns.** Choose pickup or customer drop-off.
2. **Collect products.** Record the pickup, or why it failed.
3. **Receive at the gate.** Check the serial number and condition.
4. **Enter GRN.**
5. **Hand over to Repair Centre.** If the serial number differs, the Plant Admin settles it first.

## Repair Centre (BRC)

1. **Start diagnosis** and save what is wrong.
2. **Repairs in progress.** Add each part you use. Pause if a part is missing. Finish the repair when it works.
3. **Quality check.** Passed goes to dispatch. Failed goes back to rework.
4. **Get ready to send.** Enter the challan, then the courier, then the dispatch.
5. **Confirm delivery**, or report a delivery problem.

If a product should not be repaired, choose “Ask the Plant Admin to decide”.

## IT Administrator

**Signing in:** after the password, type the 6 numbers from the email. This happens every time. If no email comes, check spam, then "Send a new code". Your email, login ID and password are changed only on the server.

**Employees** are grouped by plant and role. Choose a plant at the top. Each person has one role: use "Change role" when someone moves. A yellow line shows plants without a Plant Admin.

My work lists complaints whose product model is missing. Add the model under Product models, then choose it on the complaint. Plants, Zones, States and Employees are in the menu. You can view every case but not change it.

**Activity log** shows every change by every person, with filters. **Email notifications** switches customer emails on or off.

## Developer

**System** shows whether the application, database, email and photo storage are well. **Errors** lists what went wrong and where in the code. Mark an error as solved after the fix. If it comes back, it opens again. You do not see customers or cases.

## Dealer

Open the QR link or enter your dealer code. Fill in the customer, the product if known, and the problem. Keep the reference number. The confirmation has a tracking link. Open it at any time or pass it to the customer.

## Customer

Open the tracking link to see the stage, the visit date and the courier. After the case is finished an email asks for a rating.

## Report a problem

Say which screen and action, and give the complaint reference. Never send passwords or QR links.

## Demonstrating a missing serial

Use a separate private browser profile for each operator and only fictional details.

1. The North Plant Admin opens U25 Unknown from My work, adds the customer, keeps “The serial is unknown” and assigns the first engineer.
2. The engineer saves a visit date, then records the visit. Enter U25-OBS-07 as the serial number and a later date for the next visit.
3. The Plant Admin opens the case again, chooses “It is a new unit”, enters model code U25M and links it.
4. The engineer saves the next visit date and records the repair with the same serial number. The Plant Admin reviews and closes the case.
