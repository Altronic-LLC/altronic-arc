// =============================================================================
// Application changelog.
//
// HOW TO UPDATE: When making a meaningful user-visible change, add a new
// entry to the TOP of this array (newest first). Bump the version using
// semver-lite rules:
//   - MAJOR (1.x.x → 2.0.0): big rework, breaking changes to data model
//   - MINOR (0.1.x → 0.2.0): new feature (Kanban view, comment editor, etc.)
//   - PATCH (0.1.0 → 0.1.1): bug fix, copy change, small UI polish
//
// Keep entries succinct — one line each, written from the user's POV.
// Group related changes under one version.
// =============================================================================

export interface ChangelogEntry {
  version: string;
  date: string; // YYYY-MM-DD
  changes: string[];
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: "0.248.0",
    date: "2026-12-04",
    changes: [
      "New Human Resources department, shown only to people HR gives access to",
      "New Hires: HR submits somebody starting, and the people who add them to SAP and raise the IT ticket, and their manager, are emailed",
      "A new hire's page has a kick-off checklist — Added to SAP, IT ticket raised, IT account created, Computer set up — and tells the submitter and the manager when everything is ready",
      "HR Access lets HR choose who sees each HR app",
      "New Hire emails come from the ARC mailbox, and replying reaches the HR person",
      "A new hire's page checks SAP's employee list and shows whether they're in SAP yet, with their employee number",
    ],
  },
  {
    version: "0.246.0",
    date: "2026-12-03",
    changes: [
      "Shop Floor: the work center kiosks show production orders (SAP order type ZP01) only. A prototype, a repair or any other order type stays off the kiosk unless somebody has already started it, and it is never Next up",
      "Supervisor screens still show every order type, with a chip naming the type when the kiosks don't show it; the M (hidden on kiosk) tile is now Hidden on kiosk and counts both",
      "The Build requests page shows each order's SAP order type",
    ],
  },
  {
    version: "0.245.0",
    date: "2026-12-03",
    changes: [
      "Suppliers have a Category (what they mainly supply) and Sub-Categories (the other things they supply). Sub-Category is the field that used to be called Core Competency",
      "The supplier list has Category and Sub-Category columns and filters; a supplier's side panel sets both, and New supplier can set the Category",
      "A supplier's page now lists SAP's quality notifications against that supplier, overdue ones first, with how many are open and overdue; SAP reloads them nightly",
      "A supplier's page now lists the MRB entries for that supplier: those caused by the vendor first, then every other category below for reference, each with how many are live, how many need a disposition and the total cost",
      "MRB entries are found by the vendor name: the BP number an older entry starts with, or the supplier's company name, and the page says which spellings it matched",
      "An MRB entry links to the supplier its vendor matches",
      "When you add or edit an MRB entry, the Vendor Name box suggests the suppliers' names, so new entries show on the right supplier's page",
      "Suppliers are named company first, then BP number (\"Pulp Packaging – 103124\"), and the list sorts alphabetically by company",
      "A supplier's header has its own Edit button for the company name, BP number, address and website, and the address shows under the name",
      "The side panel's Edit now edits the side panel: Primary Supply Focus, Panels Only, Supplier Score and Supplier Identifier, which now show there",
      "What does Class mean? under a supplier's performance figures explains SAP's A, B and C",
      "A supplier's page has a Documents card with a place for its NDA, W-9, Liability Certification, Quality Certifications and Miscellaneous files, kept in the Supplier Documents library in SharePoint: add, download, rename, move to another type, or remove",
      "W-9s are kept in a locked folder only Supply Chain and Accounting can open; everyone else sees the W-9 type as restricted",
      "The supplier's other attachments, and files attached to comments, are under Other attachments",
      "Supplier contacts have nine more categories: Sales, Operations, Shipping, Project Manager, Quoting, Purchasing, General Manager, Administration and General Inbox",
    ],
  },
  {
    version: "0.244.0",
    date: "2026-12-03",
    changes: [
      "Insourcing Quotes: each line can have a note and an MOQ / Mult (minimum order quantity and order multiple, typed as you want it shown), both printed under the line's description on the customer PDF",
      "A line's notes can include a table — name its columns and add rows, or paste cells from Excel — to itemize something like an NRE charge; it prints under the line on the customer PDF and doesn't change the line's price or the total",
      "Quote status and customer type offer exactly the choices on the SharePoint list, always; a choice added there shows up in ARC with no update",
      "Drag files onto a quote's Project folder to upload them into the folder you're in, or onto any subfolder to upload them straight into it",
      "Adding a quantity break fills in its quantity from the line's quantity quoted (100, then 200, 300…); change it if you want something else",
      "A quote can carry a lead time and the revision of the customer's data it was priced from, both printed on the customer PDF",
      "New quote statuses: Labor/Component quotes in process and Ready to quote",
      "A status note beside a quote's status says where it stands, in words; it shows on the quotes list too and is never printed",
      "A quote can be Assigned to the person working it, from the quote page; they're emailed that it's theirs and added as a watcher, and the quotes list has an Assigned column you can sort and filter. Internal, never printed",
    ],
  },
  {
    version: "0.243.0",
    date: "2026-12-02",
    changes: [
      "Shop Floor: SAP's order priority now shows. A HOT order (priority 1) carries a violet HOT badge on the kiosk's Next up and job rows and on the supervisor screens, which also get a Hot tile, a Hot column and a Hot jobs only filter",
      "Orders planners have marked M (waiting on parts) no longer show on the kiosk boards unless somebody is already on them, so they're never Next up and the kiosk's counts leave them out; supervisors still see them, marked M · parts, with their own tile",
      "Build request orders carry a Build request chip on the supervisor screens; other priority codes show as Priority and the code",
      "New Build requests page for the Manufacturing Engineer: every build-request order with all its steps, grouped Not released, In work and Completed, with what's done, the step it's at, and where each open step stands on the floor now",
      "Shop floor areas can be ticked Build requests: their supervisors, and ARC admins, can open the Build requests page, and such an area needs no work centers",
      "The Shop Floor Management work center list fits the screen with no sideways scrolling: long names shorten, Next up always shows, and on narrower screens Area, Started in SAP, Behind and Waiting step out (they stay on the tiles and each work center's page)",
      "A work center's page, and an area on Shop Floor Management, can switch between Queue and Orders: Orders lists every order with a step there, opened out to its whole route — which steps are done (from SAP's confirmations), where it is now, what's left and which work center it waits on — with this work center's steps marked Here. The choice is remembered",
      "The kiosk shows each job's operation description: under the order and op number in the queue, on its own line above the material on Next up (the card stays the same size), and first on the running cards",
    ],
  },
  {
    version: "0.242.1",
    date: "2026-12-01",
    changes: [
      "On a work center's kiosk board, the job list below Next up scrolls by touch, with no scroll bar, so jobs behind very late ones can be reached and started; it says how many more are below, offers Back to top, and returns to the top after a minute untouched",
    ],
  },
  {
    version: "0.242.0",
    date: "2026-12-01",
    changes: [
      "New under Operations: Shop Floor Management — every work center's open operations from SAP, plant-wide and per work center, in plant time, with when SAP's schedule was last loaded (amber if over an hour old)",
      "Every job shows where it stands: Running, in the queue, Late (its order is past due, red), Behind (past its scheduled start, amber), At risk, Started in SAP, Missing parts, or Waiting on an earlier step",
      "At risk marks a queued job whose order has more standard work left — plus the jobs ahead of it — than its work center has working time before the order is due, from SAP's factory calendar and each work center's own shift in SAP, breaks taken off; hover the chip for the figures",
      "Each work center shows its next-up job and opens to its whole queue in SAP's order, with each job's standard time left and its whole order's work left (No std time where SAP has none); columns sort and filter",
      "A full-screen kiosk board for each work center (Open kiosk board): tap a job, scan your badge and press Start or Finish. Two people can't start one job, starting another closes your first, and a finished job leaves the board until SAP confirms it",
      "The kiosk updates itself when SAP reloads, shows two running jobs with + more for the rest, and turns a job amber once it's run past its work center's limit — closing it and putting it back in the queue where that's allowed",
      "Areas: ARC admins group work centers into areas with supervisors. A supervisor's screen opens on their areas, with a Late and behind list across them; All work centers shows each area's totals, and the area is in the link",
      "Shop floor settings (ARC admins): for each work center the automatic close and its limit, shifts a day and jobs at once where SAP's hours and people are wrong; the plant's shift times; the areas; and every open job, which an admin or the area's supervisor can release",
      "Shop floor settings lists every work center's shift, breaks and people from SAP, and which hours At risk uses for it",
      "Started in SAP is split into Active in SAP (confirmed in SAP today or on the two working days before) and Idle in SAP (how many days since); idle jobs go to the end of the board",
      "A Performance tab on each kiosk board: good pieces, first-pass yield and earned hours confirmed in SAP, today and this week, earned hours by day, and the work center's late and at-risk jobs; efficiency and utilization follow once badge time is recorded",
      "Shop Floor Management is in a pilot with ARC admins and area supervisors; everyone else sees it as coming soon. The kiosk boards work for everyone",
    ],
  },
  {
    version: "0.241.0",
    date: "2026-11-30",
    changes: [
      "Suppliers: a contact's card has a Primary point of contact switch that makes it the supplier's Point of Contact in the side panel, replacing whoever it was",
      "Suppliers: Add contact asks whether the new contact is the primary point of contact",
      "Suppliers: the primary contact is marked Primary contact and listed first",
      "Suppliers: when SharePoint won't let you remove a contact, the message now says so in plain words and suggests setting it to Not Active instead",
    ],
  },
  {
    version: "0.240.1",
    date: "2026-11-30",
    changes: [
      "Parts List: on a new 722 or 723 controlled part, the control category for a part that isn't SIL is now COO-CNTL instead of Other, and it saves the description as COO-CNTL - CAPACITOR - CERAMIC",
    ],
  },
  {
    version: "0.240.0",
    date: "2026-11-30",
    changes: [
      "ECNs: raising a new ECN now emails everyone in its ticked distribution roles that it exists, with a link to review it — information only",
      "The sign-off distribution email is unchanged: it still goes the first time Sign-off status is filled in",
    ],
  },
  {
    version: "0.239.0",
    date: "2026-11-25",
    changes: [
      "Engineering tasks: a From library button on Attachments links files already in the project folder library, so they are no longer copied to the top of the project folder",
      "The library opens at the task's project folder; go into any subfolder, or up to Project Folders, and tick the files to link",
      "A file that isn't in SharePoint yet can be uploaded into the folder it belongs in, from the same window, then linked",
      "Linked files are listed on the task with the folder each is in, and still open after they are renamed or moved in SharePoint",
      "Unlink takes a file off the task and leaves it where it is in SharePoint",
      "Comments on Engineering tasks have From library too: the comment links the file instead of uploading a copy, and the file is linked to the task",
    ],
  },
  {
    version: "0.238.0",
    date: "2026-11-25",
    changes: [
      "Comments: if someone your comment will email is out of office, the comment box says so before you send — with their automatic reply, and the date they're back when it's scheduled",
      "People you @-mention are checked as you pick them; the item's watchers and assignees once you start writing",
      "If ARC can't check, nothing is shown and your comment goes out as normal",
    ],
  },
  {
    version: "0.237.0",
    date: "2026-11-25",
    changes: [
      "Suppliers: a supplier's website now shows under its name — click it to open the site in a new tab",
      "A supplier with no website has an Add website link that opens Details",
      "Suppliers: Core Competency offers the choices set in SharePoint, so new ones (Packaging, Raw Material, Freight, Machinery & Equipment, Services) appear without an ARC update",
      "A Core Competency ARC didn't recognise is no longer hidden, or lost the next time the supplier is edited",
      "Supplier contacts have a Category — Quality, Accounting or Customer Service — set when adding a contact or on its card, and shown on the contact's row",
    ],
  },
  {
    version: "0.236.1",
    date: "2026-11-25",
    changes: [
      "The footer stays one row on a computer: a SharePoint access notice too long to fit now scrolls sideways instead of making the footer taller — hover to pause it, click to read it in full",
      "The footer names the maintainer as Ray White (still a link to email him) rather than spelling out the address",
      "On a phone the footer is two rows: the access alert icon now sits beside the About and version buttons",
    ],
  },
  {
    version: "0.236.0",
    date: "2026-11-24",
    changes: [
      "Application Photos opens as a photo gallery — folders as tiles, then a picture of every photo in the folder",
      "Click a photo to preview it larger before opening it: Previous / Next (or the arrow keys) step through the folder, and Open, Download, Rename and Delete are on the preview",
      "Application Photos: a Gallery / List switch, so the table is still there when you want it",
    ],
  },
  {
    version: "0.235.0",
    date: "2026-11-24",
    changes: [
      "Parts List: the SAP admin can replace a part's datasheet with a newer PDF from the part's page — Replace datasheet, beside Open datasheet",
      "The replaced datasheet keeps the same link, and the old PDF stays in its SharePoint version history",
    ],
  },
  {
    version: "0.234.2",
    date: "2026-11-24",
    changes: [
      "Insourcing Quotes: a customer's edit form now says Status: Active / Retired, and explains that Retired hides the customer from New quote",
      "Insourcing Quotes: the customer list always shows every customer — retired ones are marked Retired rather than hidden — so a manager can switch a customer between Active and Retired at any time",
      "Insourcing Quotes: New quote names any retired customers it leaves out of the picker, with a link to the customer list to make one Active again",
    ],
  },
  {
    version: "0.234.1",
    date: "2026-11-24",
    changes: [
      "Insourcing Quotes: when ARC has been updated since the page was opened, generating the customer PDF now says to reload the page instead of showing a file error",
    ],
  },
  {
    version: "0.234.0",
    date: "2026-11-24",
    changes: [
      "Suppliers: a new Cold Call Log keeps suppliers we don't do business with yet — company, website, commodity, who you spoke to and notes — so anyone looking for a new source can start there",
      "Open it from its own card on the Dashboard, the Cold Call Log button on the Suppliers list, or Departments → Supply Chain; anyone can add, edit or remove an entry",
    ],
  },
  {
    version: "0.233.0",
    date: "2026-11-24",
    changes: [
      "Keep a task, EIR, build request or any other record open: press Keep open at the top of its page, and it joins a row of tabs under the header so you can switch between the records you're working on",
      "Drag a tab to move it, or press Ctrl+Shift+← / → on it; × closes a tab without changing the record",
      "Up to 10 records can be kept open; on a phone they're an Open menu",
      "The tabs are kept in this browser, so they're still there after a refresh",
    ],
  },
  {
    version: "0.232.0",
    date: "2026-11-24",
    changes: [
      "Insourcing Quotes: statuses now match the SharePoint list — Draft is gone, and Waiting on labor, Waiting on customer, Waiting on material quotes, Revisiting COGS and Engineering Task in process are offered. A new quote starts with no status",
      "Insourcing Quotes: the quotes list shows Annual Revenue (price × estimated EAU) in place of Total, and no longer shows Created, Expires or the Assemblies count",
      "Insourcing Quotes: a line's customer target is entered in USD or EUR — in EUR it is converted to dollars at the EUR → USD rate, which starts at 1.12 (the 2026 average) and can be changed",
      "Insourcing Quotes: Target & volume shows each part on its own, with its own target, price, EAU and annual revenue, instead of quote totals",
      "Insourcing Quotes: the customer PDF leads each line with the customer's part number, and the quantity and subtotal no longer wrap",
      "Insourcing Quotes: a line's Altronic part number is optional — a line needs the customer's part number or an Altronic one, and is shown by the customer's number first",
      "Insourcing Quotes: each quote has a Project folder in General / IC Quotes on the Altronic_PMO site — name and create it from the quote, or link one already there, then open subfolders, create subfolders and upload files without leaving the quote. Every revision of the quote shares it",
      "Insourcing Quotes: field labels on a quote are shown in red, so a label and its value are easier to tell apart",
      "Insourcing Quotes: sections on a quote are shaded so they stand apart — totals and the quoted quantity in green, Target & volume in blue, Alternates in yellow",
    ],
  },
  {
    version: "0.231.0",
    date: "2026-11-23",
    changes: [
      "Tasks: a Category filter on the task List and Kanban shows only tasks filed under the categories you pick — Label Change or Drawing, say — rather than every task that mentions the word",
      "Operations tasks: the same filter, as Task Type",
      "Tasks: New Child Task now starts with the parent task's watchers, and you can add or remove anyone before creating it",
    ],
  },
  {
    version: "0.230.0",
    date: "2026-11-23",
    changes: [
      "Admin: the Admin page is now a set of buttons grouped by department, with a search box, in place of the long list of links on the Admins page",
      "Admin: the Admin link on every admin screen now goes back to the Admin page, rather than to the list of admins",
      "Parts List: a datasheet chosen on the New Part form now uploads even if the PDF is renamed, moved or saved again before the part is added — it used to fail, and had to be uploaded again from the part's page",
      "If the chosen PDF can't be read, the New Part form says so straight away, so you can choose it again before the part is added",
      "Report issue now includes why a new part's datasheet didn't upload, and no longer lists a part with no datasheet yet as an error",
    ],
  },
  {
    version: "0.229.1",
    date: "2026-11-23",
    changes: [
      "Pricing: the Tour's demo screens now match the real Requests list, form and request page, step by step",
      "Pricing: the customer is optional on a new request, for a generic price request; a customer PDF of one prints with no customer",
    ],
  },
  {
    version: "0.229.0",
    date: "2026-11-23",
    changes: [
      "Pricing is open: everyone on the Pricing Roles list can use it, and it is no longer shown as Coming soon",
      "Pricing: a Tour on the Pricing bar walks you through requesting a price and what happens on the pricing side, on demo screens, with every email it sends",
      "Pricing now reads all of its SAP figures live, comparable parts included, so nothing needs typing in while SAP has it",
      "Parts SAP is still setting up (new parts not yet released) are found in SAP instead of reading as not in SAP",
      "New Product Pricing: a button on each component and part pulls SAP's current cost into its base cost",
      "Pricing: a new request needs only the customer's name — the sold-to number is optional, for a prospect or a new account",
    ],
  },
  {
    version: "0.228.0",
    date: "2026-11-23",
    changes: [
      "Parts List: list 722 is now called Controlled Parts instead of SIL — every 722 part is controlled, and only some of them are SIL",
      "723 is a new Controlled Parts list linked to 722: once 722 is full, New part takes the next free 723 number, and a search on either list covers both",
      "On a new controlled part, the SIL category dropdown is now Control category, with an Other choice for a controlled part that isn't SIL; Other saves the description as CONTROLLED - CAPACITOR - CERAMIC",
    ],
  },
  {
    version: "0.227.0",
    date: "2026-11-23",
    changes: [
      "Quality Control: the Quality Fixture Log — every custom QC fixture, tester and gauge (QF numbers), with where it's kept, what it tests, a comment and its attachments, readable and searchable by everyone",
      "Fixture Log editors add fixtures (the next free QF number is filled in), edit them, attach photos and drawings, and retire a fixture taken out of service; a retired fixture stays on the log and its number is never reused",
      "Who can edit is the new Quality Fixture Roles list, under Roles on the log, managed by a Fixture Log admin or an ARC admin",
    ],
  },
  {
    version: "0.226.0",
    date: "2026-11-23",
    changes: [
      "Build Requests: a Create Build Request button on EIRs, Gray Market requests and FAITs raises a build request from that record — its title, project and part are filled in, its comments are copied across, and the two are linked",
      "The new build request picks the record's linked task for you when there is one (an EIR's promoted task, or the task of the EIR a Gray Market request or FAIT names); you can still change it or create a new task",
      "The record's part is added as the build request's first part — from a Gray Market request with its Qty of Parts for BR — and you can change or clear it before creating",
      "EIRs, Gray Market requests and FAITs show the build requests raised from them; a build request shows the record it was raised from",
      "Link existing, beside Create Build Request, links a build request that already exists to the EIR, Gray Market request or FAIT; it asks first if that build request is linked to another one, and each linked build request has an Unlink button",
      "A build request raised from a Gray Market request writes its number into that request's Build Request No",
    ],
  },
  {
    version: "0.225.0",
    date: "2026-11-19",
    changes: [
      "EIRs: the stock and cost entered when an EIR is raised are now Initial Stock and Initial Cost, and new Current Stock and Current Cost fields beside them can be updated at any time by anyone with the Supply Chain role",
      "EIRs: the EIR number now leads the EIR page in large type",
      "FAITs: new status, Pending EIR Review & Response, for a FAIT waiting on an EIR to be answered",
      "FAITs: an engineer can approve their sign-off and tick Notify Initiator in the same save — it used to be refused as not fully signed off",
      "An arrow at the left of the footer slides it out of the way, so it no longer covers the bottom of the page; the tab at the bottom left brings it back, and it returns when you reload",
    ],
  },
  {
    version: "0.224.0",
    date: "2026-11-19",
    changes: [
      "Panels: Panel Orders, Panel Tasks, Panel Engineering Capacity and the new Panel Project Dashboard are in live testing with the panel Super Users; everyone else sees them as Coming soon until they open",
      "Panels: new Panel Project Dashboard — every panel project with its orders, open work and latest activity; open one to see all its orders, tasks, BOMs and comments in one place, read-only, each linking to its own page",
      "Panel Project Dashboard: a project built for several customers shows a pill per customer with its order count — click one to see just that customer's orders, tasks, BOMs and comments; the project list counts each project's customers",
      "Panel Project Dashboard: the project list fits the page without scrolling sideways, and every list on these pages is cards on a phone, with a Sort by picker",
      "Panel Orders: an order's page now opens read-only — press Edit on the title, Order, Customer or Order Notes section to change it, then Save changes",
      "Panel Orders: an order's Project Reference is now a link to that project's Panel Project Dashboard",
      "Panel Orders: new Drawing Number field on each order — on the New Panel Order form, the order page and the order list, and searchable. Orders moved from the old Panel Job Dashboard get the drawing number they had there",
      "Panel Orders: orders moved from the old Panel Job Dashboard are linked to their Panel Project Reference where the drawing number names exactly one project",
    ],
  },
  {
    version: "0.223.0",
    date: "2026-11-18",
    changes: [
      "Operations: new Plant Map — the plant's layouts drawn to scale over each building's walls, with every machine, bench, rack and desk where it stands. Only the people on its roles list see it",
      "Plant Map: open a layout to see it to scale — scroll to zoom, drag to pan, click an item for its details; each layout is checked for anything that overlaps, or sits on a wall, aisle or no-go area, and problems are outlined in red. Items may sit outside the building, such as fire extinguishers and emergency exits on an outside wall",
      "Plant Map: editors drag symbols from the palette onto the plan, then move, turn and resize them; they snap to a grid and line up with nearby items along a dotted guide. Lock, duplicate, link to the equipment register, undo and keyboard shortcuts are all there",
      "Plant Map: draw your own aisles and no-go areas on a layout and label them; anything placed in one is flagged by name",
      "Plant Map: a Plant Map admin publishes a draft once its placement check passes, and the version it replaces becomes Superseded; a published layout is never changed — Edit starts a new draft version of it",
      "Plant Map: publishing also saves the layout for Power BI — a drawing of the whole plan and a table of every item and area, with its position, layer and linked asset. The layout page lists both, to open or download, and a Plant Map admin can save them again",
      "Plant Map: a Plant Map admin can delete a draft or superseded layout version. Its walls drawing goes too unless another layout still uses it, and the confirmation says which",
      "Plant Map: the Layouts list has a tab per building. A new layout in an existing building reuses its walls drawing; a new building's drawing is reviewed before it's saved — confirm its size and pick which keep-outs become editable areas",
      "Plant Map: a Symbols tab shows the symbol library, and a Plant Map admin can add a symbol from an SVG, a CAD DXF or a picture ARC traces to an outline",
      "Plant Map: a Plant Map admin can replace a symbol with a new version — new details, or a new drawing at a new size. Layouts keep the version they were drawn with; in a draft, Update symbols moves them to the latest",
      "Plant Map: a Plant Map admin can retire a symbol, taking it off the palette — the confirmation names the layouts that use it, and they keep it — and restore it later",
      "Plant Map: symbols can also be Safety (extinguishers, exits, first aid, severe-weather shelters), Utility or Zone",
      "Plant Map: a symbol that isn't a rectangle, such as an L-shaped bench, is checked by its real outline, so something tucked into its corner no longer counts as an overlap",
      "Plant Map: when adding or replacing a symbol, draw that outline by clicking its corners on the preview, or type them",
      "Plant Map: area and room labels from CAD now show their names inside the label, sized to fit, and a symbol can be marked as a label when it's added",
      "Plant Map: an item's label runs along its long side and turns with it, and is never upside down",
      "Plant Map: layouts can have layers, such as Safety (extinguishers, fire exits, medical, severe-weather shelters). Show or hide each layer, or one of its groups, beside the plan; Safety starts hidden, and hidden items are still checked for problems",
      "Plant Map: in the editor, set an item's layer and group in the panel on the right; a new copy of a symbol joins the layer its other copies are on, and the item list has a Layer column",
      "Plant Map: in the editor, make a new layer under Layers, give it groups, rename either, choose whether it starts hidden, and remove one once nothing is on it — saved with the draft, and undoable",
      "Plant Map: Plant Map admins choose who is a viewer, editor or admin under Roles; ARC admins reach Roles from the Admin page",
    ],
  },
  {
    version: "0.222.0",
    date: "2026-11-17",
    changes: [
      "New under Harness: Pull Tests, a log of pulls on the Mark-10 WT3-200 tester at the start of a run, in process and at the end, judged against each terminal's minimum pull force",
      "In Chrome or Edge, connect the tester over USB and each pull's peak fills the next box by itself; pulls can still be typed, and each test records whether they were read or typed",
      "Pull Test Specs hold each terminal and wire gauge's minimum, from the manufacturer or an industry standard such as IPC/WHMA-A-620, which can cover any terminal on a gauge; ARC admins manage them",
      "Each spec says how many pulls a test needs at Start, In process and End, from 1 to 5 each (three when left blank); the test form asks for that many, and every test keeps the count it was taken under",
      "A pull test spec can be duplicated: the Duplicate button, or Start from an existing spec when adding one, fills the form from that spec so you only change what differs",
      "A test with any pull below its minimum emails the people chosen for failed pull tests on Harness → Who's notified",
      "Each test records how it failed, such as the wire broke or it pulled out of the crimp, picked from the answers already used or typed new",
      "After each reading from the tester the cursor moves to the next empty pull box, then to How it failed",
      "The test form and the manual list the tester settings that work, and what to do for a pull under 10 lbF",
    ],
  },
  {
    version: "0.221.0",
    date: "2026-11-13",
    changes: [
      "Panel Orders can hold the old Panel Job Dashboard orders: finished ones are marked Archived and hidden from the list until you pick Archived or All",
      "An order moved from the old list says so on its page, and shows the date it was created there",
      "The Panel Orders list shows the first 150 orders with a Show all button, so a long list stays quick",
      "Archived orders aren't offered when linking a BOM to an order, don't count on the Dashboard card, and don't offer to create standard tasks",
    ],
  },
  {
    version: "0.220.1",
    date: "2026-11-12",
    changes: [
      "Crimp height readings and averages now show to 5 decimals when the micrometer gives them (0.03875), so a reading just over a limit no longer looks in spec",
      "A crimp reading taken in millimetres now says to switch the micrometer to inches, instead of calling the check out of spec",
      "The user manual describes sending each reading with the orange button on the micrometer's U-WAVE Bluetooth adaptor",
    ],
  },
  {
    version: "0.220.0",
    date: "2026-11-12",
    changes: [
      "Crimp specs now list the machines they run on, picked from the crimp presses in the asset list; one spec can name several presses",
      "A new crimp height check starts by picking the press, and then offers only that press's specs, plus any spec with no machine set yet",
      "ARC remembers the press you last recorded a check on, on that computer",
      "The crimp log and the out-of-spec email show the press a check was taken on, and the log's Machine column sorts and filters",
    ],
  },
  {
    version: "0.219.0",
    date: "2026-11-11",
    changes: [
      "MRB entries can be marked as coming from the panel department: a Panel department Yes/No on New Entry and on the Nonconformance card, starting at No",
      "The MRB register has a Panel column you can sort and filter, and a Panel department filter that works on a phone too and can be shared as a link",
      "The MRB meeting export splits each section into a Main plant table and a Panels table; the Excel workbook has a Plant column to filter on",
      "The MRB export can be just the entries needing a disposition: pick Needs disposition only and the Decided section and the Disposition column are left out",
      "The MRB export PDF fits on fewer pages: dates as mm/dd/yy, the Altronic Part Number column headed Old Material, every column but Reason kept to one line, and each row only as tall as its Reason",
      "The MRB list fits the screen without scrolling sideways: long descriptions and vendors are shortened (hover for the full text), and on narrower screens Altronic Part Number and Where Caused are hidden",
    ],
  },
  {
    version: "0.218.0",
    date: "2026-11-06",
    changes: [
      "Task, EIR and build request emails are now laid out in three parts: the item, what's new, and its description, so you can tell what an email is about without opening ARC",
      "A task email shows its parent task above the task, and a build request email shows the task it's linked to; both are links",
      "Task and EIR emails now include the description, cut at 600 characters with a link to read the rest; build request emails show the product, type, sample phase, ship date and customer",
      "The email sent when an EIR is promoted now shows the EIR, names the new task as a link, and its button opens the task",
      "PM schedule owner emails now say PM schedule, and their button opens that schedule in the PM library instead of an unrelated work order",
      "Completing a work order from the Complete form now emails the status it moved from, instead of \"— → Complete\"",
      "Panel \"Ready to start\" emails sent when an order comes off hold now name the step that finished",
      "The coil potting sample alert now uses the standard ARC email layout; everyone on the list is still in To so Reply all works, and a send that fails now says so",
    ],
  },
  {
    version: "0.217.1",
    date: "2026-11-05",
    changes: [
      "Pickers near the bottom of the screen (like a task's Watchers) now open upward when there isn't room below, instead of disappearing under the footer",
      "Feature requests: a file attached to a comment is now saved and linked, instead of disappearing when the comment posts, and each request has an Attachments card",
    ],
  },
  {
    version: "0.217.0",
    date: "2026-11-05",
    changes: [
      "Panels: new Panel SAP BOM Builder — pick parts and kits from the panel parts list and copy SAP-ready BOM lines (Item, L, Qty, SAP #) into SAP",
      "BOM Builder: starts as a limited preview for panel Super Users; it shows as Coming soon for everyone else until it opens to the panel team",
      "BOM Builder: parts are grouped by cluster and category, with search, Preferred only, Standard only and Hide Do-Not-Quote; a kit adds all its parts, and extras picked on top are added to the same line",
      "BOM Builder: item numbers band by cluster (10, 20… then 1000, 2000…); parts with no SAP #, or not on the parts list, are listed to enter in SAP by hand",
      "BOM Builder: Copy for SAP copies in blocks of about 28 rows, ticking each block as it's copied; CSV downloads the BOM named after the Panel System #",
      "BOM Builder: cost is SAP's current cost, read for you from SAP; it's hidden if your account can't read SAP costs",
      "BOM Builder: save a BOM with its Panel System # and, now or later, its Panel Order; Saved BOMs lists them, and a Panel Order's page shows its BOMs and can start or link one",
      "BOM Builder: a panel Super User or an ARC admin keeps the parts and kits up to date in ARC",
      "BOM Builder: Saved BOMs and Parts & kits have a Back button, and the Parts & kits table keeps its column names in view as you scroll",
    ],
  },
  {
    version: "0.216.0",
    date: "2026-11-05",
    changes: [
      "Panels: new Panel Engineering Capacity view shows each panel engineer's task hours day by day (or week by week) against 8 hours a day, blue up to 85%, amber over 85% and red over 100%",
      "Capacity: everyone with the Engineer role on Panel User Roles gets a row, and an ARC admin can give anyone else one with the new On capacity setting there; a task assigned to anyone else waits in the backlog, saying so, until it's dragged onto someone with a row",
      "Capacity: a panel Super User or an ARC admin can change where amber starts",
      "Capacity: click a person to see their tasks as bars, or a day to see the tasks behind its hours; tasks without an assignee, dates or hours wait in a backlog that says what's missing",
      "Capacity: hover a task bar to see its hours a day, total and dates",
      "Capacity: plan in Days view by dragging — move a bar, drag an end to change its start or due date, drag a bar onto another person to hand their part of it over, or drag a backlog task onto a person and a day to assign and schedule it; the total hours stay the same and the hours a day adjust",
      "Capacity: nothing is saved while you plan — press Save changes to save the lot, which is when the assignment emails go out (one per newly assigned task, with its due date), or Discard to throw the plan away; a plan you leave without saving is kept in your browser and comes back when you return",
      "Panel Tasks use the panel team's Wrike Panel Workflow statuses — New, Pending Scheduling, Ready, In Progress, Revision Needed, Awaiting Pre-Req, Possible Support, Completed, On Hold - Approval, On Hold - Internal and Canceled — grouped as Active, On Hold, Completed and Canceled; the list's pills count by group, and a new task starts as New",
      "Panel Tasks now have a start date, a due date and estimated hours, on the new-task form and the task page; the hours are spread evenly over the working days between the two dates",
      "Panel Tasks can have more than one person assigned; Capacity splits the hours evenly between them",
      "Panel Tasks gain the BOM and Programming task types",
      "Panel Tasks gain Work Type (Production Order, Non-Production, Improvement / Internal) and Priority (High, Medium, Low), as in Wrike: picked on the new-task form and the task page, shown on the list, and filterable there; a Panel Order's standard tasks are Production Order",
      "Creating a Panel Order can create its standard tasks — Drawing Creation, BOM Creation, SOO Creation and Programming — on the order's project with their usual hours, assigned to the order's engineer (or to nobody if none is picked); they wait in the Capacity backlog to be scheduled, and the engineer gets one email listing them",
      "A Panel Order's standard tasks run in order: the first starts as New and the rest wait as Awaiting Pre-Req; when one is Completed (or Canceled) the next becomes Ready and the people assigned to it get an email, and a waiting task's page says what it's waiting for",
      "Putting a Panel Order On Hold puts its open tasks On Hold - Internal; taking it off hold puts each task back to the status it had",
      "Panel Orders and Panel Tasks have a SAP # field, separate from the Sales Order; an order's standard tasks start with the order's SAP #",
      "A Panel Order's page lists its tasks, and Create standard tasks adds any it's missing; a task's page links back to its order",
      "Panel managers change the standard tasks — their names, types, hours and order — on the new Standard tasks screen, linked from Panel Orders",
      "New Panel Time Off, the panel team's own \"Where am I?\": record who is out and for how many hours a day, and Capacity lowers their hours to match",
      "Panel Time Off is a month calendar like Where Am I?: click a day's date to see everyone off that day, or the + on a day to add time off starting then; a List view shows past time off too",
      "A panel Super User or an ARC admin can mark time off as a company holiday: no person to pick, and Capacity takes the day off everyone",
      "Panel Engineering Capacity and Panel Time Off are for people on Panel User Roles and ARC admins; ARC admins add people there",
    ],
  },
  {
    version: "0.215.0",
    date: "2026-11-05",
    changes: [
      "ECNs: every ECN now has a Distribution list, the same roles as the DISTRIBUTION block on the paper ECN form",
      "ECNs: a new ECN starts with the roles the paper form ticks (VP Operations Eng. through Purchasing Manager); untick or add any before raising it",
      "ECNs: the first time an ECN's Sign-off status is filled in, everyone in its ticked roles is emailed the ECN, and the ECN records who it went to and when",
      "ECNs: the Distribution card on an ECN shows who each ticked role reaches, warns about a role nobody is set up for, and has a Send now button if a signed-off ECN was never sent",
      "ECNs: ARC admins choose who is in each distribution role from the new Distribution groups screen",
      "ECNs: the Serial numbers Waiting filter now also lists every ECN whose Serial Numbers field says \"Please provide serial numbers\", whatever its In House Stock",
    ],
  },
  {
    version: "0.214.0",
    date: "2026-11-04",
    changes: [
      "Drawing File Logs: every register's columns can now be sorted, and short columns such as Size, Rev and Ventura can be filtered",
      "Engineering Sketches opens with the newest sketch number at the top",
      "Adding a sketch fills in the next free sketch number, which you can change before saving — and the form tells you if the number is already used",
    ],
  },
  {
    version: "0.213.0",
    date: "2026-11-04",
    changes: [
      "Operations: new Conformal Coating Checks log for the start-of-shift coating thickness check — measure an uncoated board three times and a coated board three times, in millimetres or inches",
      "Conformal Coating Checks: ARC averages each board, works out the coating thickness, shows it in mm, inches and mils, and says straight away whether it's in spec",
      "Conformal Coating Checks: a spec can be entered in millimetres or inches (inches to three decimals, like 0.001), and a check measured in either unit is judged against it in the unit the spec was entered in",
      "Conformal Coating Checks: each entry records the machine, the operator and the date and time it was measured",
      "Conformal Coating Checks: the Machine list shows the machines already used on checks, and typing searches the whole equipment list for a new one; Operator works the same way with the staff directory",
      "Conformal Coating Checks: a check outside the spec's minimum or maximum emails the people chosen for it, and says how many were told",
      "Conformal Coating Checks: ARC admins set the coating specs (a minimum and maximum, and whether one side or both sides are coated), shown in mm and inches, and choose who is emailed, with no wait for a new version",
      "Conformal Coating Checks: anyone signed in can record and correct a check; only ARC admins can delete one",
      "Boxes that suggest earlier values (machine, clock numbers, CAD initials and others) now show every suggestion when opened, instead of an empty list when the box already holds a value",
    ],
  },
  {
    version: "0.212.0",
    date: "2026-11-04",
    changes: [
      "ECNs: a new Serial numbers filter shows the ECNs still waiting for their first serial numbers to be recorded, or the ones that have them",
      "ECNs: an ECN counts as waiting when its In House Stock is set to modify stock and its Serial Numbers field is empty or only asks for them, such as \"Please provide serial numbers\"",
    ],
  },
  {
    version: "0.211.1",
    date: "2026-11-03",
    changes: [
      "Suppliers: setting a supplier's Assigned Buyer now saves and stays set, instead of snapping back to No buyer assigned",
      "Suppliers: if a buyer can't be saved, the page now says why instead of quietly clearing the field",
      "Suppliers: the Assigned Buyer is now added to the supplier's watchers, so they hear about its comments",
    ],
  },
  {
    version: "0.211.0",
    date: "2026-11-02",
    changes: [
      "Build Requests: a new build request names its task — pick one (the request's project's tasks come first), or pick Create a task for this, which creates the task in the request's project and links the two",
      "Build Requests: a request with no task says so on its page and can be linked to a task, or have a new task created for it; a linked request's task can be changed, after you confirm the move",
      "Build Requests: a Not linked to a task box on the list shows only the requests with no task, each marked No task",
      "Build Requests and tasks: comments made before the two were linked stay where they were posted, and each page shows the other's earlier comments in a collapsed Earlier discussion panel",
      "Engineering tasks, EIRs and Operations tasks remember whether you last picked List or Kanban, so the Dashboard and the Departments menu open the view you use",
    ],
  },
  {
    version: "0.210.0",
    date: "2026-10-30",
    changes: [
      "Insourcing Quotes: a Won quote has a Create task button that turns it into an Engineering or Operations task — the quote's discussion, watchers and attachments carry over, and the quote records the task and its project under Linked work",
      "Insourcing Quotes: from then on, a comment on the quote is copied to its task and a comment on the task is copied to the quote, each marked with where it was posted",
      "Engineering and Operations tasks created from a quote show a From quote link back to it",
    ],
  },
  {
    version: "0.209.0",
    date: "2026-10-30",
    changes: [
      "Insourcing Quotes: each line now takes the part's final Material, Labor and Overhead (a percent of material, 18% unless changed) and turns them into the selling price at the line's target GM — component rows and the Final assembly / Part choice are gone",
      "Insourcing Quotes: a line's Altronic part # is now labelled Part Number",
      "Insourcing Quotes: a Customer reference / description on the quote, printed under Prepared for on the PDF",
      "Insourcing Quotes: a customer's notes from the customer list show on every one of their quotes (never printed)",
      "Insourcing Quotes: a Customer type on the quote — Cooper, Arcline or External (never printed) — shown as a column in the quotes list, with a filter by type",
      "Insourcing Quotes: each line takes the customer's target price and estimated EAU, and a Target & volume card shows where our price sits against their target, a year's revenue at the EAU, its GM and GM in dollars, and a Project context note (none of it printed)",
      "Insourcing Quotes: the quotes list shows each quote's customer reference / description, and the search finds it",
      "Insourcing Quotes: link a quote to an Engineering or Operations task and project from the right-hand panel, with a link straight to the task",
      "Insourcing Quotes: an Alternates table — each row names the part's designator and up to three options, each a manufacturer, its part number and lead time, plus why the alternate was chosen — typed or pasted straight from your Excel sheet, header row and all, and printed on its own page of the PDF under Alternate 1, 2 and 3",
      "Insourcing Quotes: a new revision carries the reference, customer type, project context, alternates and links forward with the lines (target price and EAU included) and discussion",
    ],
  },
  {
    version: "0.208.1",
    date: "2026-10-30",
    changes: [
      "Build Requests: every email about a part now names its build request as well as the part number — \"672255-01 on BR_2026-0081 — CPU-95 controller retrofit\" — so two open requests for the same part can be told apart in your inbox. Part emails start a new Outlook conversation from today; older ones stay where they are",
    ],
  },
  {
    version: "0.208.0",
    date: "2026-10-29",
    changes: [
      "Crimp Height Checks: a check now records the work order the run is for — a required box beside Harness or assembly (a check saved before today can still be corrected without one), its own column in the log, searchable, and included in the out-of-spec email",
    ],
  },
  {
    version: "0.207.2",
    date: "2026-10-29",
    changes: [
      "Supply Chain Files, Sales Documentation and Application Photos: uploading a file at the top of the folder works again — it was refused with an error, while uploads into a subfolder were fine",
    ],
  },
  {
    version: "0.207.1",
    date: "2026-10-28",
    changes: [
      "Gray Market Requests: the Title box on a new request now says SAP P/N, and the new-request email labels it SAP P/N, instead of the misleading Altronic assembly number",
    ],
  },
  {
    version: "0.207.0",
    date: "2026-10-28",
    changes: [
      "QC Forms: QCFRM-035, the Series X Controller GE Transportation Log Sheet, is now a digital form — one log sheet per Series X controller, with the fifteen inspection checks, ship firmware revision, a work order for each of the eleven boards, inspector, date and notes",
      "Series X: the 681 105 board is recorded as 105-3, as operators now write it, and search finds a unit by any board's work order",
      "Series X: Blank form and Export print the QCFRM-035 Rev 0 paper page, including its “No populated VD board.” line",
    ],
  },
  {
    version: "0.206.0",
    date: "2026-10-27",
    changes: [
      "Harness is now its own department on the Dashboard and in the Departments menu, with the Harness Production Log moved there from Operations; old links to the log still work",
      "New Crimp Height Checks under Harness replace the paper Terminal Crimp Verification Chart: record three micrometer readings at the start of a run, every 100 terminations and the end of the run",
      "Each reading shows In spec, Low or High as it's entered, against the terminal's crimp height and tolerance",
      "The micrometer's Enter moves to the next reading, and a reading that looks like millimetres is refused",
      "A check with any reading out of spec emails the people chosen for it, and tells you how many were emailed",
      "ARC admins choose who is emailed about out-of-spec checks and part number requests on a new Who's notified screen, a button for them on both Harness logs and a link on the Admin page; changes apply straight away",
      "Anyone who isn't an ARC admin can request a new or retired harness part number from the Harness Production Log; it's emailed to the people chosen for part number requests",
      "ARC admins manage the crimp specs, one per terminal, applicator and wire gauge; every check keeps the spec it was measured against",
      "Quick Links and feature requests can now be tagged Harness",
      "The Admin page links to the Harness admin screens: Who's notified, Crimp Specs and Part Numbers",
    ],
  },
  {
    version: "0.205.1",
    date: "2026-10-27",
    changes: [
      "Renaming a task now updates its name in the task list and on the Kanban board too, not only on the task's own page — for tasks numbered by the old app (most of them) the list kept showing the old name",
    ],
  },
  {
    version: "0.205.0",
    date: "2026-10-27",
    changes: [
      "A comment on a promoted EIR is now copied to its task, and a comment on the task is copied to the EIR, each marked with where it was posted and a link back to reply there",
      "Those copies email the other side's watchers too, without sending anyone the same comment twice",
      "The From EIR button on a task now opens the EIR in ARC for tasks promoted by the old Power App, and shows the EIR number instead of a SharePoint address",
      "Every promoted task now shows its From EIR button, including tasks whose link back to the EIR had never saved",
      "Promoting an EIR no longer warns that the task's link back to the EIR didn't save",
      "Older promoted EIRs and their tasks are linked both ways, and each pair's two comment threads have been merged so the history shows on both",
    ],
  },
  {
    version: "0.204.4",
    date: "2026-10-26",
    changes: [
      "Comment and update emails now go out as one email per reason (mentioned, watching, assigned…) with everyone blind-copied, so they send in a second or two instead of one at a time",
      "People you @-mention are emailed first",
      "Your browser now asks before you close or reload ARC while notification emails are still sending, so nobody is missed",
      "An email to several people starts \"Hello,\" — one sent only to you still greets you by name",
    ],
  },
  {
    version: "0.204.3",
    date: "2026-10-26",
    changes: [
      "Parts List: a part's page opens in about a second — ARC reads just that part instead of downloading all 14,000 first",
      "Opening one list (309, 701 …) loads only that list's parts, in about a second; a component list still searches its whole category",
      "Global Search, the Parts Book and New part still load every part, as they need all of them",
      "New part waits for both lists before filling in the next free number, so it can no longer offer a number that's already taken",
    ],
  },
  {
    version: "0.204.2",
    date: "2026-10-26",
    changes: [
      "Engineering tasks: the List and Kanban show the 200 most recently updated tasks within about a second, then fill in the rest as soon as they arrive — a note says so while they load",
      "While the rest load, Kanban cards can't be dragged yet, and New Task waits before creating so the new task gets the right number",
    ],
  },
  {
    version: "0.204.1",
    date: "2026-10-26",
    changes: [
      "Engineering tasks: commenting, changing a status, assigning someone or watching a task now saves faster — ARC reads back just that task instead of reloading the whole task list",
      "An open task checks only itself for new comments every 20 seconds, instead of reloading every task each time, which eases the load on SharePoint for everyone",
      "Test Sheets opens and saves faster — it uses the task list ARC already has instead of downloading it again",
    ],
  },
  {
    version: "0.204.0",
    date: "2026-10-26",
    changes: [
      "Operations: Manufacturing Change Notices (MCNs) are in ARC — one record per MCN with every box on MFGFRM-021, numbered MCNyy### for you",
      "Attach supporting files (a test report, photos) while raising a new MCN — they upload as soon as it's saved",
      "Raise an MCN as a draft, submit it for approval, and the approver approves and sends it to the departments ticked for distribution — adding or removing anyone first",
      "Approval locks the content; only the implementation details can change, and anything else means reopening it to Draft, which is recorded",
      "Approvers are emailed when an MCN is submitted; the originator and engineer when it is rejected; the distribution list when it is approved and when it is implemented",
      "MCN Settings: MCN admins manage the Manufacturing Team, the approvers and the eight distribution groups",
      "MCNs are in a limited pilot — the Manufacturing Team, approvers and admins see them; everyone else sees Coming soon",
    ],
  },
  {
    version: "0.203.0",
    date: "2026-10-26",
    changes: [
      "QC Forms: GET-1, the GE Transportation Log Sheet, is now a digital form — one log sheet per GE ECU, with the fifteen inspection checks, ship firmware revision, a work order for each board, inspector, date and notes",
      "GET-1: the 681 105 board is recorded as 105-3, the board actually fitted, and search finds a unit by any board's work order",
      "GET-1: Blank form and Export print the GET-1 Rev 3 paper page, with N/A and No written beside a check's box",
    ],
  },
  {
    version: "0.202.1",
    date: "2026-10-23",
    changes: [
      "QC Forms: CPU-95 test sheets now run on a shared form engine, so more paper QC forms can follow — nothing changes in how you fill in, save or export a sheet",
    ],
  },
  {
    version: "0.202.0",
    date: "2026-10-22",
    changes: [
      "EIRs: add attachments on the New EIR form — they upload as soon as the EIR is saved",
      "A new EIR opens only once SharePoint has confirmed it and every file, with each upload's progress shown, and the browser warns before a refresh or close would lose the files",
      "Adding several attachments at once no longer reports a failure for files that actually saved",
      "No more \"Save Failed\" emails for attachments, or for changes that did save",
      "Parts List: a datasheet is no longer required to add a part — attach one on the New Part form or later from the part's page",
    ],
  },
  {
    version: "0.201.1",
    date: "2026-10-22",
    changes: [
      "Report issue sends again — since late August it had no address to send to and every report was refused",
      "Report issue can now go to more than one maintainer, and its recipients are checked on Admin → Notification recipients",
      "Duplicate staff accounts that are meant to be hidden are hidden from the people pickers again",
    ],
  },
  {
    version: "0.201.0",
    date: "2026-10-22",
    changes: ["Parts List: Export components downloads the whole Component List as a CSV file, from the Parts Book page"],
  },
  {
    version: "0.200.0",
    date: "2026-10-22",
    changes: [
      "Pricing: a New Products only role — sees and works New Product Pricing and nothing else in Pricing",
      "New Product Pricing: Collapse all and Expand all for sub-assemblies and parts",
      "A row's own selling price folds to one line",
      "Smaller field labels, and the fields on each sub-assembly and part line up",
      "Compare to SAP is no longer in the right-hand column",
    ],
  },
  {
    version: "0.199.0",
    date: "2026-10-22",
    changes: [
      "New Product Pricing: collapse any sub-assembly or part to one line, and open it again",
      "Add several: part numbers SAP couldn't be checked for stay in the box to try again instead of being added blank, and a pasted column header is ignored",
      "The panel down the right of a worksheet no longer slides over itself as you scroll",
    ],
  },
  {
    version: "0.198.0",
    date: "2026-10-22",
    changes: [
      "Supplier performance comes from SAP — the supplier, quality and logistical scores and delivery count, with SAP's A / B / C class",
      "The Suppliers list has a sortable Class column, and its Performance column uses SAP's score",
      "Where SAP has no figures for a supplier, the scores entered in ARC still show (marked * on the list) and can still be edited",
    ],
  },
  {
    version: "0.197.0",
    date: "2026-10-22",
    changes: [
      "New Product Pricing: a new worksheet asks whether to add a sub-assembly or parts, instead of starting with an empty section",
      "Sub-assemblies and parts each have their own section",
      "Type an SAP or Altronic number on a new component or part and ARC looks it up as you type, bringing in the other number, the description and the base cost",
      "Add several components to a sub-assembly, or several parts, by pasting a list of part numbers — each is looked up in SAP",
    ],
  },
  {
    version: "0.196.0",
    date: "2026-10-22",
    changes: [
      "Pricing brings in SAP list prices — on New Product Pricing's SAP comparison and on SAP parts added to a customer quote",
      "The SAP comparison shows its figures instead of saying SAP isn't connected",
    ],
  },
  {
    version: "0.195.0",
    date: "2026-10-21",
    changes: [
      "CPU-95 (QCFRM-012) test sheets now live on a new list, laid out for every CPU-95 unit — the sheets entered in ARC since September 18 were copied across",
      "Each check is answered Yes, No or N/A, so a check that doesn't apply to a unit is recorded as such",
      "The form shows each unit's own checks: the CPU-95C (791955-16), the EVS (791963-16A and 791963-16E) and the 791956-16, and only the firing-angle rows its cylinder count has",
      "Firing angles have an \"All firing actuals at spec\" answer — say Yes and there's nothing more to type, or record just the cylinders that were off",
      "A new test sheet fills in the standard firing-angle specs for the part number entered (791950-08/-16/-18, 791952-18, 791962-18, 791955-16 and others) — change any cylinder that's a special case; an existing sheet offers Fill standard specs for its blanks, and a blank form printed for one unit has its standard specs printed on it",
      "Record the oven ON and OFF date and time, the SAP Number, Memory No. (Application on a CPU-95C) and the Post Test Inspection points on the sheet itself",
      "QC Forms: CPU-95 (QCFRM-012) has a Blank form button on the list — download the paper test sheet and its Post Test Inspection page as a PDF to fill in by hand",
      "Pick the unit beside Blank form (8, 16, 18 or 20 cylinder, 791952/62-18, 791956-16, CPU-95C or EVS) to get a sheet with only its firing rows, its own checks, and the lines it doesn't use marked N/A — or leave it on every variant",
      "An open CPU-95 test sheet has an Export button that downloads it as the filled-in paper form, showing only the fields that apply to its part number, followed by the Post Test Inspection page, which every unit gets",
      "The four \"On 791956-16\" checks now show only on a 791956-16 test sheet — they had been showing on 791952-18 and 791962-18 sheets instead",
      "The filled form puts firing angles in the TEST columns (a line for all at spec), the oven times on the ON/OFF line, and ticks, No or N/A on every check and inspection point; it lists CPU-95C and EVS checks and any flagged defects above Comments, and carries comments too long for the sheet on to a last page",
    ],
  },
  {
    version: "0.194.0",
    date: "2026-10-20",
    changes: [
      "MRB has an Export button for the MRB meeting — pick the dates to cover and download a PDF to print or an Excel workbook",
      "The export lists entries needing a disposition first, then those already decided, each with a cost total; the printed PDF leaves room to write the board's decision in",
      "Every entry still waiting on a disposition is included by default, even one older than the dates picked",
    ],
  },
  {
    version: "0.193.2",
    date: "2026-10-20",
    changes: ["Faster SAP part and cost lookups in Pricing"],
  },
  {
    version: "0.193.1",
    date: "2026-10-20",
    changes: [
      "Coil Defect Log shows each entry's real date — an entry logged today no longer shows as yesterday",
    ],
  },
  {
    version: "0.193.0",
    date: "2026-10-19",
    changes: [
      "New Application Photos under Customer Service / Sales — the Sales team's photo storehouse (Documents › General › A-Application Photos), with subfolders, upload, download, rename and delete",
      "On a phone or iPad, Take photo opens the camera and saves the picture straight to the folder, named by when it was taken",
    ],
  },
  {
    version: "0.192.0",
    date: "2026-10-19",
    changes: [
      "Pricing requests look the part up in SAP as you type — enter either the SAP or the Altronic number and the other fills in",
      "Pick the customer from SAP by sold-to number or by name, as you type; the customer group comes with it",
      "Faster SAP part lookups",
    ],
  },
  {
    version: "0.191.3",
    date: "2026-10-17",
    changes: [
      "Icon set updated; the Feature Requests GitHub button now shows the GitHub mark drawn by ARC itself, since the icon set no longer ships brand logos",
    ],
  },
  {
    version: "0.191.2",
    date: "2026-10-16",
    changes: [
      "On a browser where more than one person has signed in, ARC now asks which account is yours instead of picking one — so nothing is recorded under someone else's name",
      "Creating or moving a Project Folder now checks every existing folder, not just the first thousand",
      "Part-number lookups and the sign-in user lookup handle an apostrophe in the value correctly",
    ],
  },
  {
    version: "0.191.1",
    date: "2026-10-16",
    changes: [
      "The three-month FPY charts now label each bar's figures: Total tested, with the number Failed right below it",
      "The Defect Breakdown legend is much larger on the kiosk display, so each defect can be read from across the room",
      "The kiosk donut's center caption now fits inside the ring instead of running into it",
    ],
  },
  {
    version: "0.191.0",
    date: "2026-10-16",
    changes: [
      "The Build Requests list now opens on open requests, matching the Dashboard card's count",
      "New Search all build requests checkbox beside the search box finds a request whatever its status, Complete included",
      "When your search finds nothing open, the list says how many requests in other statuses match, with a link to search them all",
    ],
  },
  {
    version: "0.190.2",
    date: "2026-10-16",
    changes: [
      "A comment that gets a new reply now moves to the top of the discussion, so the latest conversation is always the first thing you see",
      "Replies under a comment still read oldest to newest, and comments with no replies keep their place",
    ],
  },
  {
    version: "0.190.1",
    date: "2026-10-16",
    changes: [
      "Release notes tidied up",
      "The Calculator's SAP lookup is faster: it gets ready as the Calculator opens, and looks the part up as soon as the 10th digit is typed",
    ],
  },
  {
    version: "0.190.0",
    date: "2026-10-13",
    // Deliberately SHORT (Ray, 2026-10-16): these notes are readable by
    // everyone signed in, so they say WHAT exists, never HOW a price is worked
    // out — no discounts, margins or rounding rules. The detail lives in
    // CLAUDE.md and the pricing team's own screens.
    changes: [
      "New Pricing tool, in review — only the reviewer can open it for now; everyone else still sees Pricing as Coming soon",
      "Pricing requests: ask the pricing team for a price on a part, and see the final price when it's set",
      "Tools for the pricing team: pricing new products, customer quotes, and a quick price calculator",
      "Pricing is called Pricing on the Dashboard and in the Departments menu",
      "The top bar fits the window at every width — no more sideways scrolling on laptop-sized and tablet screens",
    ],
  },
  {
    version: "0.189.0",
    date: "2026-10-13",
    changes: [
      "New My Agenda page: your Engineering tasks and EIRs that are overdue or coming due, grouped as Overdue, Today, Tomorrow and each day after",
      "Choose how far ahead it looks (7, 14, 30 or 90 days) and whether to include items you're only watching; ARC remembers your choice",
      "A My Agenda button in the header shows how many of your items are overdue or due today",
      "Overdue items stay on the agenda until they're done or re-dated, and a list that can't load says so rather than looking empty",
      "Where Am I?: each week now grows to fit its busiest day, so entries no longer get squashed into slivers; a day with more than six shows \"+N more\"",
      "Click a day's date on the Where Am I? calendar to open that day on the right, with every entry in full, previous / next day arrows and Add to this day; click the date again to close it",
      "The Where Am I? calendar uses more of the screen width",
      "The Dashboard shows its cards straight away instead of a loading screen: a card still waiting on SharePoint says Loading… and opens once its count arrives",
      "When the Dashboard refreshes, each card keeps its last count and stays clickable, with a small Updating marker until the new numbers land",
    ],
  },
  {
    version: "0.188.0",
    date: "2026-10-13",
    changes: [
      "Changing a task's Parent Project now renumbers it: the task takes the next number in the new project, so T3-0017-EMI sweep moved to 0042 becomes T7-0042-EMI sweep",
      "Editing a task's title keeps its number and changes only the text after it; the number shows beside the title box in the Edit form",
      "The Edit form says what a project change will renumber the task to before you save, and Undo puts the old project and number back",
      "An EIR promoted into a task keeps its link when the task is renumbered or retitled — its Task Reference is updated for you",
      "Changing an Operations task's Project Ref gives it the next Task number under the new project's code",
    ],
  },
  {
    version: "0.187.0",
    date: "2026-10-13",
    changes: [
      "Closing an EIR now emails Glenn Terry, Brandon Mirto and Sheila Horn, as well as the watchers, assigned engineers and reporter — nobody gets the same close twice",
      "Only Glenn Terry, Brandon Mirto, Sheila Horn and Ray White can change an EIR's Status or Assigned engineers; for everyone else both fields are locked, with a padlock saying who to ask",
      "Dragging an EIR to another column on the board is refused for anyone else, and the card stays where it was",
      "Completing a task promoted from an EIR still closes that EIR, whoever completes the task",
    ],
  },
  {
    version: "0.186.1",
    date: "2026-10-13",
    changes: [
      "A new EIR's number is now taken when you press Create, from the latest EIRs list, so a form left open while you write can no longer reuse a number someone else has taken since",
      "If two EIRs are saved with the same number at the same moment, the later one moves to the next free number on its own",
    ],
  },
  {
    version: "0.186.0",
    date: "2026-10-13",
    changes: [
      "Gray Market Requests have a Part Manufacturer field, shown on the Request card; a new request can't be logged without it",
      "The new-request email to the Gray Market intake list now names the part manufacturer",
      "Admins can delete a project from the Engineering Project Log, for removing a duplicate — the bin icon beside each project",
      "A project can only be deleted once nothing points at it: the confirmation lists the tasks, EIRs, ECNs, test sheets, build requests, FAITs and project folders still using it, so they can be moved to the project you're keeping first",
    ],
  },
  {
    version: "0.185.0",
    date: "2026-10-13",
    changes: [
      "The Engineering and Operations task lists can now show each other's tasks — switch to Engineering + Operations (or Operations + Engineering) at the top of either list",
      "In the combined list each task is marked with its department, and clicking it opens that task's own page",
      "The combined list's status pills group both departments' statuses (Not started, In progress, On hold, Complete, Canceled), and a Department filter takes the place of Project",
      "Both task lists have a Sort by picker — Created, Due date, Title, Status or Department — with an arrow to flip the order",
      "If you can't open the other department's task list, the combined view says so and still shows your own department's tasks",
    ],
  },
  {
    version: "0.184.0",
    date: "2026-10-12",
    changes: [
      "There is a new Sales Documentation tool under Customer Service / Sales, showing Altronic's documentation folder (Altronic Documentation › Main Channel) and every folder and file in it right inside ARC",
      "You can create subfolders, upload files (drag and drop, several at once), edit Word, Excel and PowerPoint files in the browser, download, rename and delete files and folders",
      "A deleted file or folder goes to the SharePoint recycle bin and can be restored for 93 days",
    ],
  },
  {
    version: "0.183.0",
    date: "2026-10-12",
    changes: [
      "Every email about one item now lands in a single Outlook conversation — comments, mentions, replies, status and assignment changes, and sign-off requests are grouped together, so they're easier to review, sort and archive",
      "An email's subject is now the item's own name (e.g. \"EIR_2026-0245 — Pump seal supplier change\"); what happened shows as the preview line under it",
      "Build request emails all name the request the same way — \"BR No — title\" — instead of sometimes just the BR number",
      "A quote component's comments join the quote's email conversation, and the email saying an EIR was promoted joins the EIR's",
    ],
  },
  {
    version: "0.182.1",
    date: "2026-10-10",
    changes: [
      "A new build request now starts as Pending Submission — it's being worked on and hasn't been handed to production yet",
      "Submitted is gone from the Build Requests status filters — Pending Submission takes its place at the front, and older Submitted requests show as Pending Submission",
      "Once every part is Ready for Production, a note beside the Ready for Production button says to press it now to submit the build request to production",
    ],
  },
  {
    version: "0.182.0",
    date: "2026-10-10",
    changes: [
      "A task can't be marked Complete while a build request raised from it isn't Complete — Mark Complete, the Status picker, the Edit form and a Kanban drag all say which build request is holding it",
      "Build requests no longer have a Status dropdown — the buttons on the request and on each part move it along",
      "A build request at Production Complete now has a Mark Build Request Complete button for the reviewer (or an admin), which closes it once every part is still Production Complete",
      "On a gray market request, Testing Required has moved from the sidebar to the Engineering card, and is changed with that card's Edit button",
    ],
  },
  {
    version: "0.181.1",
    date: "2026-10-10",
    changes: [
      "Project folders can now be edited in ARC: a pencil on each top-level folder lets you fix its name and its project tag, so typos can be corrected without going to SharePoint",
      "A folder can't be given a project that already has a different folder, and the Miscellaneous folder is left alone",
    ],
  },
  {
    version: "0.181.0",
    date: "2026-10-10",
    changes: [
      "There is a new Supply Chain Files tool under Supply Chain, showing the team's General / Supply Chain Files folder right inside ARC",
      "You can create subfolders, upload files (drag and drop, several at once), edit Word, Excel and PowerPoint files in the browser, download, rename and delete files and folders",
      "A deleted file or folder goes to the SharePoint recycle bin and can be restored for 93 days",
    ],
  },
  {
    version: "0.180.0",
    date: "2026-10-09",
    changes: [
      "There is a new Insourcing Quotes tool for building quotes from final assemblies and the components they are made of — or from parts quoted on their own",
      "Components carry cost and material overhead, and each final assembly has one target gross margin that prices it, with up to three quantity breaks and an optional manual price",
      "A standalone part can be its own quote line: enter its cost, optional overhead and target gross margin, with no components",
      "Each line has a quoted quantity (one unless you change it), priced at its quantity break into a Subtotal, and the quote shows a Total",
      "SAP part numbers are entered as ####-####-##, formatted as you type",
      "A Quote Customers list gives each customer a short code, and quotes are numbered automatically, like IQ-COO-0042-R1",
      "Create a new rev to change a quote that was sent — the earlier rev keeps exactly what the customer received — or update the current rev in place",
      "Generate the customer's PDF quote, with optional budgetary wording and notes, and save it to the IC Quotes folder when you choose to",
      "The PDF lists every line in one Quoted Items table — part numbers, description, price breaks, quantity and subtotal — and names whoever generated it under Prepared by, so the customer knows who to contact",
      "Comment, watch and attach files on quotes and on each component",
      "Viewer, quoter and manager roles decide who can see and change quotes; viewers never see cost or margin",
      "Insourcing Quotes is listed under Supply Chain for now, on the Dashboard and in the Departments menu",
      "On laptop-width screens the header's Refresh, Suggest a feature and Report issue buttons show as icons, so pages no longer scroll sideways",
      "Comment box buttons wrap as whole buttons on narrow screens instead of breaking a word across two lines",
    ],
  },
  {
    version: "0.179.0",
    date: "2026-10-09",
    changes: [
      "Parts List: every new part needs its datasheet PDF attached before it can be added, except a drawing number (third digit 9 — wire diagrams, sales drawings and the like)",
      "Parts List: a new part on a full 701 or 711 list now takes the next free number in the next linked list (711, then 712), and the form says which lists were full; the same goes for 601 and 611",
      "Parts List: when every linked list in a category is full, the New Part form offers a button to ask the SAP admin to create the next one",
      "Parts List: each Parts Book tile now names its product line from EWI-005, for example 300 is Altronic III Ignition",
      "Parts List: the 800 book is labelled Special Products",
      "Parts List: each list tile says what its number means, by assembly level and device type, for example 309 is Components / Hardware · Wire Diagram / Sales Drawing",
      "Parts List: hover over a tile, or a list's subtitle, to see each digit explained in EWI-005's own words",
    ],
  },
  {
    version: "0.178.1",
    date: "2026-10-08",
    changes: [
      "An EIR promoted to a task now shows the right linked task — it could show a different task with the same T-number from another project",
      "An EIR's Linked Task also recognises a pasted ARC task link",
      "When a Task Reference fits several tasks, the EIR lists them so you can pick the right one, instead of guessing",
      "Promoting an EIR to a task now copies every Project Reference on the EIR onto the task's Related Projects — before, an EIR with several projects passed on only the one chosen as Parent Project",
    ],
  },
  {
    version: "0.178.0",
    date: "2026-10-08",
    changes: [
      "New Harness Production Log under Operations, replacing the Access database on the production PC: log each harness built with its work order, part number, quantity, rework, who built it and who did the visual check",
      "Part numbers are picked from a dropdown instead of typed, so the same part is always spelled the same way",
      "A new Harness Part Numbers list behind that dropdown — anyone can see it, and ARC admins can add, rename or retire part numbers (a retired part stays on old entries but is no longer offered)",
      "Every year back to 2018 can be viewed, plus All years, with filters for part number and builder, a search box, sortable columns, and quantity and rework totals",
      "Built By and Visual Check suggest the clock numbers and initials used in the last 12 months, most-used first, and still accept a new one",
      "Anyone signed in can add and correct entries; only ARC admins can delete one",
      "Entries carried over from the old database show what was tidied on import (a part number's spelling, an unreadable date) next to the part number",
    ],
  },
  {
    version: "0.177.0",
    date: "2026-10-07",
    changes: [
      "The About page's Data model can be zoomed and moved around: zoom buttons, Fit and 100%, Ctrl + scroll or a pinch, drag to move, and a full-screen view",
      "Tables are grouped by department and laid out so none overlap, and the lines between them run in the gaps instead of behind other tables",
      "Hover over or tap a table to highlight its relationships and fade everything else; tap again to clear",
      "Links to Person, Comment and Attachment are hidden until you switch them on, since half the tables point at them",
      "Fixed two relationship lines (ECN Checklist to ECN, and Panel QC Issue to its defect category) that pointed at the wrong row",
      "The User Manual's Build Requests section now opens with a workflow diagram: each step from raising a request to closing it, who takes it, the status it lands in, and who is emailed",
      "The diagram also shows the order a part's own status moves through, and the statuses a request can be set to at any time",
      "The User Manual's FAITs section now has a workflow diagram of the SQE, Engineering and KAM sign-off chain, including a failed SQE sign-off going back to the initiator and closing with Notify Initiator",
      "The User Manual's EIRs section now has a workflow diagram: raising, adding the project, assigning an engineer, the response, and accepting it or sending it back",
      "The User Manual's Parts List section now has a workflow diagram of both approval paths, for a new component and a new Part List part",
      "The FAITs section of the manual now explains that a KAM sign-off is only owed when OEM Impact is Yes, and that Notify Initiator closes the FAIT once every sign-off is approved",
    ],
  },
  {
    version: "0.176.1",
    date: "2026-10-07",
    changes: [
      "CAD Drawings: 'Completed' is now 'Drawing Completed' and 'Date' is now 'Sheet Date', on screen and on the printed work sheet",
      "A new CAD drawing's Sheet Date starts at today — change it if you need to",
      "The Log Book Date is read-only — older drawings still show it, but it's no longer entered or printed",
      "Drawing dates can be picked back to 1950, for documenting older drawings",
      "The printed Drawing History no longer shows the slot number, and its Date column is narrower to leave room for the ECN #",
      "The printed Drawing History keeps even spacing whether a drawing has one revision or sixteen",
    ],
  },
  {
    version: "0.176.0",
    date: "2026-10-07",
    changes: [
      "Reports — fixed KPI dashboards built into ARC, available for testing. Not in the top nav yet",
      "Six reports: Board Test & FPY, and a Defect Breakdown donut, for each of Teradyne, Digital QC and Ignition QC",
      "Each FPY chart shows boards/units tested, boards/units failed (with the passed count inside the blue segment), and First Pass Yield, for the trailing 3 calendar months, always ending at the current month",
      "Each Defect Breakdown shows the latest month's total tested and a breakdown by defect category, as its own report and its own card on the Reports page",
      "Every report leads with this month's figure so far and a green or red arrow showing the change from last month: FPY on the trend charts, failure rate on the Defect Breakdowns. The arrow waits until enough has been tested this month to be meaningful",
      "Every report refreshes itself automatically every couple of minutes, so a screen left open on a monitor stays current, and shows an \"Updated <time>\" note in the lower-right corner",
      "A new Kiosk view cycles through all six reports automatically — a trend chart, then that source's Defect Breakdown, for each of Teradyne, Digital QC and Ignition QC — one minute each, with a fade between them, in a larger, chrome-less layout built for a spare monitor",
    ],
  },
  {
    version: "0.175.1",
    date: "2026-10-07",
    changes: [
      "A new Operations task takes the number one past the highest already used in its project, so a number is never handed out twice — counting tasks used to slip backwards after a delete and repeat numbers such as Task 0000-11",
      "If someone else numbers a task in the same project at the same moment, ARC refreshes the list and takes the next free number instead of failing",
    ],
  },
  {
    version: "0.175.0",
    date: "2026-10-07",
    changes: [
      "Supply Chain has a new SCNs app: browse, search and sort the SCN Dashboard list, with status pills and Category and Year filters",
      "Raise an SCN from ARC — Product, Description and Approval Status are required, and the SCN# is numbered automatically",
      "Open an SCN to edit its Notice, Parts, Review and Outcome cards, tick the Preliminary Reviews, Secondary Review and Project Status checklists, and set Assigned to and Owner",
      "Pick an SCN's Project Reference from Engineering's projects and its Task from Engineering's tasks, in the right panel — each links straight to the project or task",
      "Watch an SCN, comment on it with @-mentions (a pasted screenshot is saved as an attachment), and add files to it",
      "Open the SCN Documents library from ARC — browse and create folders, upload files, and edit Office files in Word or Excel for the web",
      "Rename and delete files and folders in the SCN Documents library — deleted items go to the SharePoint recycle bin for 93 days",
      "An SCN is never deleted — set its SCN Status to Cancelled instead",
    ],
  },
  {
    version: "0.174.0",
    date: "2026-10-06",
    changes: [
      "Every comment has a Reply button, and your reply appears indented directly under the comment it answers instead of at the top of the thread",
      "A reply starts with a short line saying who and what it answers, so it still makes sense in SharePoint and the old Power Apps form",
      "Replying to a reply keeps it in the same thread, one level deep",
      "The person you reply to is emailed that you replied to their comment, even if they aren't watching",
      "On a phone, a comment's author name sits on its own line under the date instead of wrapping partway",
    ],
  },
  {
    version: "0.173.1",
    date: "2026-10-06",
    changes: [
      "The email you get when you're assigned an Operations task now shows the task's due date and description, the same as an Engineering task's",
    ],
  },
  {
    version: "0.173.0",
    date: "2026-10-06",
    changes: [
      "ARC Feature Requests has a GitHub column for Ray and Tim, linking each request to the BusinessIT issue already tracking it",
      "An Issue Status column beside Status shows where that issue sits on the Business IT Tasks board (Backlog, In progress, In review, On Hold, Done)",
      "Create issue opens a request as an \"ARC: …\" BusinessIT issue, labelled by department and priority, and puts it in Backlog on the Business IT Tasks board",
      "When an existing issue looks like the request (similar title or description, or it names the same requester), ARC offers to Link it instead of creating a duplicate",
    ],
  },
  {
    version: "0.172.0",
    date: "2026-10-06",
    changes: [
      "Changing a gray market request's Testing Required, or any field on its Engineering or Production card, now emails Alexandra Russell and everyone watching the request",
      "The email lists each field that changed, with its old and new value; re-saving a card without changing anything sends nothing",
    ],
  },
  {
    version: "0.171.1",
    date: "2026-10-06",
    changes: [
      "The New Task form has an Add myself as an assignee checkbox under Assigned, so you can put yourself on a task you're creating in one click",
    ],
  },
  {
    version: "0.171.0",
    date: "2026-10-05",
    changes: [
      "The email you get when you're assigned an Engineering task now shows the task's due date, so you can see how urgent it is at a glance",
      "That email also includes the task's description, so you have the context without opening the link",
      "Each part on a build request has a red Mark as Ready for Production button next to Print part, in place of the Part Status dropdown",
      "The button only works once the part is ready: every checklist box ticked for a PCB or Harness part, or Part Number, Qty, Part Description, Part Type and Disposition filled in for any other part — until then it says what's left",
      "Amanda Hoagland (or an admin) then moves the part to In Production, On Hold or Production Complete with the same buttons",
    ],
  },
  {
    version: "0.170.0",
    date: "2026-10-05",
    changes: [
      "Parts List searches take * as a wildcard: 15k* finds values starting with 15k, *50 values ending with 50, and *50* values with 50 anywhere",
      "Parts List searches ignore spaces around a dash, so CAPACITOR-CERAMIC also finds CAPACITOR - CERAMIC",
      "When a component list is narrowed to one kind of part, its Rating A/B/C columns are named for it, like Resistance (A), Power (B) and Working voltage (C) for resistors",
      "A resistor's Rating B now reads Power and Rating C Working voltage, matching how resistors were entered, so a part page no longer shows a wattage under Working voltage",
    ],
  },
  {
    version: "0.169.11",
    date: "2026-10-05",
    changes: [
      "A build request's Status and each part's Part Status now offer exactly the statuses set up in SharePoint, so a status added or removed there shows up in ARC with no update",
      "The status pills on the Build Requests list and the Dashboard's Build Requests card follow the same SharePoint list",
      "A request or part whose status isn't one ARC already knew now shows that status, instead of \"Submitted\" or \"No status\"",
    ],
  },
  {
    version: "0.169.10",
    date: "2026-10-05",
    changes: [
      "In the Parts List's rating, tolerance and temperature boxes a number only matches where a number starts, so 1uF finds 1uF and not .1uF, .01uF or 11uF",
    ],
  },
  {
    version: "0.169.9",
    date: "2026-10-05",
    changes: [
      "The PCB checklist on a task has two new items after Schematic Part Number: Fiducials on top and bottom of actual PCB, and Design Rule Checks Completed and Resolved",
    ],
  },
  {
    version: "0.169.8",
    date: "2026-10-02",
    // Written while the Parts List was hidden; the real bullet is in v0.168.0.
    changes: ["More work on the Parts List"],
  },
  {
    version: "0.169.7",
    date: "2026-10-02",
    changes: [
      "A comment that is only an attachment now emails as \"Name added an attachment\", listing the files, instead of a blank-looking new comment",
      "This applies to every comment thread, EIRs included",
    ],
  },
  {
    version: "0.169.6",
    date: "2026-10-01",
    changes: [
      "A comment that fails to post now goes back in the comment box everywhere in ARC, not just on tasks — EIRs, ECNs, FAITs, build requests and their parts, Operations, maintenance, Panels, Panel QC, suppliers, customers and the rest",
      "Its @-mentions and files come back with it, so pressing Send again doesn't lose anyone or upload anything twice",
    ],
  },
  {
    version: "0.169.5",
    date: "2026-10-01",
    changes: [
      "A task comment with pictures attached no longer fails with a Microsoft Graph error while the pictures finish saving to the task",
      "If a task comment does fail to post, it goes back in the comment box with its @-mentions and files, ready to send again",
      "Sending a failed comment again doesn't upload its files a second time",
      "When a comment can't post, the message says so in plain words instead of blaming the attachment",
    ],
  },
  {
    version: "0.169.4",
    date: "2026-09-30",
    changes: [
      "Picking a date on an EIR no longer shows the day before for a few seconds while it saves",
      "The same fix applies to task and Operations task due dates and to a build request's quoted ship date",
    ],
  },
  {
    version: "0.169.3",
    date: "2026-09-30",
    changes: [
      "Coil Defect Log now saves the Other faults table in the format the QCCoils list expects, so saved Other defects read correctly outside ARC",
    ],
  },
  {
    version: "0.169.2",
    date: "2026-09-29",
    // Written while the Parts List was hidden; the real bullets are in v0.168.0.
    changes: ["More work on the Parts List"],
  },
  {
    version: "0.169.1",
    date: "2026-09-29",
    changes: [
      "Build Request Production Complete can now be pressed only by Amanda Hoagland or an admin — the assigned engineer presses Ready for Production, and production signs off that it's done",
    ],
  },
  {
    version: "0.169.0",
    date: "2026-09-29",
    changes: [
      "Build requests have a production hand-off button: Ready for Production once every part is Ready for Production, then Build Request Production Complete once every part is Production Complete",
      "Only the assigned engineer or an admin can press it, and the status picker follows the same rule",
      "New statuses: Ready for Production and Production Complete on build requests, and Production Complete on parts",
      "Going Ready for Production emails Amanda Hoagland, Sheila Horn, the assigned engineer, the requestor and the watchers",
      "A part reaching Production Complete emails the assigned engineer, the requestor, the request's watchers and the part's watchers",
      "A build request reaching Production Complete asks Sheila Horn to review it and set it to Complete; once she does, the watchers, Amanda Hoagland, the assigned engineer and the requestor are told",
    ],
  },
  {
    version: "0.168.1",
    date: "2026-09-29",
    // Written while the Parts List was hidden; the real bullet is in v0.168.0.
    changes: ["More work on the Parts List"],
  },
  {
    version: "0.168.0",
    date: "2026-09-29",
    // The Parts List shipped hidden and went live later. These are its notes,
    // including bullets written during the hidden period, whose own entries
    // (v0.168.1, v0.169.2, v0.169.8) just say "More work on the Parts List".
    changes: [
      "New Parts List under Engineering: every Altronic part number in one place, replacing the Altronic Component List app's 175 separate lists",
      "Pick a Parts Book and a list, or type a list number, a part number or a description into the box at the top",
      "From inside a list, the Parts Book link at the top goes back to that book's lists",
      "On a phone, an open Parts Book shows just its lists, and a list shows each part as a card with a Sort by picker",
      "Global Search looks through the Part List and the HCO Component List at once",
      "Each list has the old app's search panel — one box per field, with & to search several things in one box — plus search everything, sorting and column filters",
      "A search from the 701, 711 or 712 list looks through all three, and one from 601 or 611 looks through both, as the old app's Surface Mount and Through Hole lists did",
      "A component's page says what Rating A, B and C mean for that kind of part",
      "On New part, a component's three rating boxes are named for the Description picked, as in the old app — Resistance, Working voltage and Power for a resistor; Voltage, Current and Pin count for an IC",
      "A part's page links to its datasheet whenever the PDF is in the Datasheets folder — components and Part List parts alike — and a component's page says when its Has Data Sheet setting disagrees",
      "Attach a datasheet PDF when adding a new part — it's saved under the part number, and a component's Has Data Sheet is set for you",
      "A part with no datasheet has an Upload datasheet button on its page for anyone who can edit it or add parts to its list; ARC never replaces a datasheet that's already there",
      "Range search is back: the R button beside a component's ratings, tolerance and temperatures searches From/To — and reads 4K7, .1uF and 250mW as the values they are",
      "The SAP admin can delete a part number, with a reason; it leaves every list, its fields are cleared and its datasheet is moved aside",
      "A deleted number is reused: Next free offers the lowest deleted number in the list first, and the new part starts completely fresh",
      "Engineering can add parts with New part — the next free number in the list is filled in, and a taken or wrong-list number is refused",
      "Only the SAP admin can start a new parts list. Anyone else who types a number on a list that doesn't exist yet is told so, with an Ask the SAP admin button that emails them the request",
      "A new component's description is picked, as in the old app: a Description, then a Type from its list — with a SIL category first on the 722 list — saved in capitals like CAPACITOR - CERAMIC",
      "The SAP admin and the reviewing engineers manage those description lists from Descriptions on the Parts List page",
      "New components go to the reviewing engineers and then the SAP admin; new parts go to the SAP admin. Each approval, with its comment, is kept in the part's history",
      "The reviewing engineers' email for a new component lists every field under its label, with each rating named for that kind of part",
      "The SAP admin's email for a new part — or for a component that has passed engineering review, with the reviewer's comments added — lists every field and has three answers — Added to SAP, Does not need to be added to SAP, and Will be added to SAP but requires more information. Each opens the part with that answer picked, approves it once confirmed, and tells whoever added the part which it was",
      "Approvers see what's waiting for them on the Parts List landing page",
      "Editing a part doesn't send it back for approval, but the SAP admin is emailed what changed",
      "New Admin → Parts Roles page to choose who can add, edit and approve parts",
      "Adding a part and editing one are separate: the Add role adds parts, and a Parts editor, the reviewing engineers or the SAP admin edits them",
      "Anyone who can add parts but not edit one has a Suggest a correction button on its page, which emails the reviewing engineers and the SAP admin what should change",
    ],
  },
  {
    version: "0.167.2",
    date: "2026-09-29",
    changes: [
      "Uploading a large file to a task no longer hangs — it finishes as soon as the file is in the project folder, and the extra copy on the task carries on in the background",
      "Posting a task comment with a large attachment no longer waits on that extra copy",
      "When a large attachment on an EIR, ECN or other list is cut off before SharePoint receives it, ARC now says so and names the file instead of showing a bare network error",
    ],
  },
  {
    version: "0.167.1",
    date: "2026-09-28",
    changes: [
      "Report issue no longer opens your own email by itself when it can't send from the notifications mailbox — it stays open, says why, and offers Try again or Use my email instead",
      "When the reason is missing access to the notifications mailbox, Report issue names the access to ask IT for",
    ],
  },
  {
    version: "0.167.0",
    date: "2026-09-28",
    changes: [
      "Admins can now delete an ECN from its page, after confirming — for a duplicate or a notice entered by mistake. A superseded ECN should still be revised rather than deleted",
    ],
  },
  {
    version: "0.166.3",
    date: "2026-09-25",
    changes: [
      "Someone you @-mention in a comment now shows as a watcher the moment you press Post, instead of a few seconds after the comment saves",
      "A mentioned watcher no longer briefly disappears and reappears while the comment finishes saving",
      "If a mentioned person can't be added as a watcher because they have no SharePoint account, ARC now says so instead of skipping them silently",
    ],
  },
  {
    version: "0.166.2",
    date: "2026-09-25",
    changes: [
      "On a build request, the HI-POT Test box now appears on the Harness checklist instead of the PCB data-package checklist",
    ],
  },
  {
    version: "0.166.1",
    date: "2026-09-25",
    changes: [
      "The QC Time Tracking Hold Reason dropdown now shows whatever reasons are configured on the SharePoint list, so a new one you add there appears in ARC without waiting on a code change",
    ],
  },
  {
    version: "0.166.0",
    date: "2026-09-24",
    changes: [
      "Guests (external partners signed in with a company invite) can now be assigned tasks and @-mentioned, the same as staff — they were being silently left out of every picker in the app",
    ],
  },
  {
    version: "0.165.1",
    date: "2026-09-24",
    changes: [
      "Assembly, Operations and Testing on a build request part can be ticked again — every selection was being refused by SharePoint",
      "The same fault was fixed on a supplier's Core Competency and a customer's Customer Type, where it hadn't been reported yet",
    ],
  },
  {
    version: "0.165.0",
    date: "2026-09-24",
    changes: [
      "ARC now tells you, anywhere in the app, when a screen's SharePoint data can't be loaded for your account — instead of showing an empty list as though there were nothing to see",
      "The notice sits in the footer, names the app and the SharePoint site to ask an admin about, and has a Check again action for the moment access is granted — on a narrow screen it collapses to an alert icon you can tap for the same message",
      "ARC checks your access as soon as it loads, so an app you can't use is locked from the start rather than after you've opened it and been turned away",
      "Dashboard cards and Departments menu entries for those apps are locked, so you aren't sent to a screen that can only turn you away",
      "Nothing is hidden — a locked app still shows its name and a padlock, so you can see it exists and ask for it",
      "An app whose data ARC can't read is locked too, with wording that says which it is — a folder ARC can't find, or a list whose records are all hidden from you, no longer looks like an app with nothing in it",
      "Digital QC, Ignition QC, Coil Defect Log, Potting Sample Log and the Teradyne Log explain a missing list in place of the table, including when only a reference list behind the screen is unreachable",
      "Add entry is unavailable on those screens until every list they need can be reached, so an entry can't be lost to a refused save",
      "Customers and the Open Orders Report now say when their data couldn't be read at all, instead of showing an empty list or \"no master dashboard yet\" as though nothing had been created",
    ],
  },
  {
    version: "0.164.5",
    date: "2026-09-24",
    changes: [
      "When a part on a build request can't be saved, the message now says why — whether SharePoint refused it, or the part was removed by someone else — instead of just \"changes reverted\"",
    ],
  },
  {
    version: "0.164.4",
    date: "2026-09-24",
    changes: [
      "Promoting an EIR to a task no longer loses the EIR's discussion when the task's link back to the EIR can't be saved — the comments are written first, on their own, and still carry their original author, timestamp and a \"carried over from EIR\" note",
      "If something does fail to save during a promotion, the message now says the discussion can be copied across from the EIR rather than just \"by hand\"",
    ],
  },
  {
    version: "0.164.3",
    date: "2026-09-23",
    changes: [
      "If your browser blocks the sign-in window, ARC now tells you where the setting is instead of showing a developer error — and what to do if your browser settings are managed and you can't change them",
    ],
  },
  {
    version: "0.164.2",
    date: "2026-09-22",
    changes: [
      "Fixed the month and year dropdowns in the date picker rendering unreadably in dark mode — black text on white over the dark calendar",
      "Every native dropdown, scrollbar and form control in ARC now follows the theme instead of always painting light",
    ],
  },
  {
    version: "0.164.1",
    date: "2026-09-22",
    changes: [
      "Date pickers: the month and year at the top of the calendar are now dropdowns — pick a year directly instead of clicking the arrow a month at a time",
      "Most useful on CSA Listings, where a Date Certified can be years back; it applies to every date field in ARC",
      "A record's existing year is always offered, however old, so an old certificate's date can still be changed",
    ],
  },
  {
    version: "0.164.0",
    date: "2026-09-22",
    changes: [
      "A comment on a task or its linked build request now appears on both — one conversation, two places",
      "A comment on a build request PART also appears on the task and the build request, flagged as coming from that part",
      "Each copy links straight back to the thread it came from, so you reply where the rest of that discussion lives",
      "Watchers on each side are emailed once — being on both lists no longer means two emails for one comment",
    ],
  },
  {
    version: "0.163.0",
    date: "2026-09-22",
    changes: [
      "Create Build Request from a task — the button is on the task page, next to New Child Task",
      "The new request opens prefilled with the task's name and project, and the task reference is locked in",
      "The task's whole discussion is copied across, keeping each comment's original author and time",
      "Task and build request link to each other — each page shows the other, with its status",
    ],
  },
  {
    version: "0.162.0",
    date: "2026-09-21",
    changes: [
      "New: MRB — the Material Review Board register, under Supply Chain. Nonconforming material, why it was rejected, where it was caused and what the board decided to do with it",
      "The list opens on 'Needs disposition' — the live entries where nobody has recorded a decision yet — with tabs for Decided, Archive and All, each showing its count",
      "The list shows the Altronic Part Number beside the SAP Number — the field SharePoint calls 'Old Part Number', named the way people actually refer to it, as on the Teradyne Log",
      "On a phone the list is a set of tappable cards instead of a nine-column table you had to scroll sideways",
      "Search and filters start collapsed on a phone so the entries fill the screen — the panel opens on a tap, and opens by itself, with a count, whenever a filter is actually narrowing the list",
      "Several thousand rows imported from the old Excel workbooks sit under Archive, labelled as history: they stay searchable but never appear in the queue",
      "Filter by vendor, where it was caused or year, search every field including the reason text, and sort or narrow any column",
      "The line above the table totals the cost of whatever is on screen, so narrowing to one vendor or year answers what it cost",
      "New Entry fills in Price Per Issue as Price Per Unit x Quantity as you type, and lets you type over it when the invoice disagrees",
      "An older entry whose stored total doesn't match unit x quantity is flagged rather than quietly recalculated — both figures stay exactly as recorded",
      "Each card on an entry has one Edit button, and saving writes only the fields you changed",
      "MRB entries take attachments, and a Discussion thread with @-mentions and watchers — mentioning someone emails them and starts them watching, and a pasted screenshot is saved as an attachment",
      "The thread is called Discussion rather than Comments, because an MRB entry already has a Comments field of its own that notifies nobody",
      "Attachments sit beside the Cost card rather than in a full-width panel underneath it",
      "The 'From the source workbook' card only appears on archive entries — a live one no longer shows a card containing just a spreadsheet row number",
      "MRB entries cannot be deleted",
      "The Supply Chain dashboard has an MRB card showing how many entries are waiting on a disposition",
    ],
  },
  {
    version: "0.161.1",
    date: "2026-09-18",
    changes: [
      "Potting Sample Log: the entry form is now hidden behind an 'Add entry' button instead of always sitting open on the page — it opens as a modal on desktop and a full screen on a phone, with Cancel to back out without saving",
      "The date/time field defaults to right now each time you open the entry form, not just once when the page loaded",
    ],
  },
  {
    version: "0.161.0",
    date: "2026-09-17",
    changes: [
      "QC Forms is live — a searchable dashboard of controlled QC/test forms, reached from the Quality Control department",
      "The first form is QCFRM-012, the CPU-95 ignition module electrical test and inspection sheet, covering the CPU-95, CPU-95C, Varispark, EVS and multi-application 16/18/20-cylinder paper variants",
      "The form shows only the fields that apply to the unit's Altronic Part Number, automatically",
      "The 18-cylinder firing angle grid now includes its two extra columns (G and H) that the 16-cylinder grid doesn't have",
      "The CPU-95 test sheet list shows a status LED on each row — yellow while in process, blue while queued (only Serial Number and Altronic Part Number filled in), red once In Repair is checked, green once Final Inspection is signed off — sorted that way by default (in process, then queued, then in repair, then complete, newest tested first within each)",
      "The 791950-08 form now labels its firing angle grid '8 Cyl', only shows the 8 columns that unit actually uses, and labels them 8A-8L instead of 16A-16L",
      "Altronic Part Number now suggests the known CPU-95 variants as you type or scan them, to help catch a typo before it silently picks the wrong test sheet — any other value is still accepted",
      "Pressing Enter while filling out a CPU-95 test sheet now moves to the next field, like Tab, instead of saving the form early — Save only fires once Enter (or Tab) has actually reached the Save button, and a barcode scanner's CR now moves cleanly from field to field",
      "The CPU-95 test sheet list is now mobile-friendly — a phone shows a card per sheet instead of a wide table, and the firing angle grid on the form shows two fields per row on a phone for easier reading and tapping",
    ],
  },
  {
    version: "0.160.0",
    date: "2026-09-17",
    changes: [
      "A half-written comment is kept if you navigate away — go and look up another task, come back, and it's still there",
      "The same for a new task's title and description, and for the other create forms",
      "A restored draft says so, with Discard and Keep, so text in a box is never a surprise",
      "Drafts survive a refresh or a closed tab too, and are forgotten once you post or after a week",
    ],
  },
  {
    version: "0.159.1",
    date: "2026-09-17",
    changes: [
      "Fixed editing a comment erasing its formatting — bold, italic, underline, lists and links now survive an edit",
      "A formatted comment opens the editor in rich text automatically; a plain one still opens as plain text so @-mentions keep working",
    ],
  },
  {
    version: "0.159.0",
    date: "2026-09-16",
    changes: [
      "A pasted web address is now a clickable link wherever ARC shows it — comments, descriptions, ECN and Gray Market cards, supplier and cost impact notes, and the print views",
      "This applies to everything already saved too, so old comments and descriptions become clickable without anything being re-entered",
      "Part numbers and references like QMP-4.3 or ALT.III are left alone — only a full http:// or https:// address becomes a link",
      "A full stop or bracket at the end of a sentence stays out of the link, so the address still works",
    ],
  },
  {
    version: "0.158.0",
    date: "2026-09-16",
    changes: [
      "Comments have a Rich text button — bold, italic, underline and lists. It warns first, because rich text turns off the @-mention picker for that comment; current watchers are still notified either way",
      "Task descriptions have the same button, and it warns that rich text turns off the checklist function",
      "A description that already HAS checkboxes can't be switched — the button says why, so nobody loses a checklist they've been ticking",
      "Whatever you've already typed carries across when you switch, and you can switch back at any time",
    ],
  },
  {
    version: "0.157.0",
    date: "2026-09-16",
    changes: [
      "Visit Reports, ECNs, FAITs, Suppliers, CSA Listings, the Teradyne Log and Gray Market Requests all sort by any column now — click the arrows beside a column name",
      "Clicking a column name instead opens a checkbox list of its values, so you can narrow to one project, supplier or status",
      "Dates and numbers sort properly rather than as text, and a blank always sinks to the bottom instead of floating to the top",
    ],
  },
  {
    version: "0.156.1",
    date: "2026-09-16",
    changes: [
      "Fixed the deploy, blocked by a test that opened the ECN project picker before the project list had loaded",
    ],
  },
  {
    version: "0.156.0",
    date: "2026-09-16",
    changes: [
      "Task and Operations lists can filter by Watching, so you can find what you're tracking without being assigned to it — your own name is first in the list",
      "QC Time Tracking sorts and filters by any column, the same way the Panel QC Issue Tracker does — including Hours, so long jobs are one click away",
      "A QC Time panel can be marked On Hold with a reason; those rows are flagged amber and there's a one-click \"on hold\" button to see just them",
      "Admins can delete a QC Time entry, for when two techs log the same panel twice",
    ],
  },
  {
    version: "0.155.0",
    date: "2026-09-16",
    changes: [
      "New ARC feature requests now email the person who acts on them — nothing watched that list, so a suggestion could sit unseen",
      "Moving a feature request's status emails its watchers and the requester, so whoever suggested it hears when it goes In Work or Completed",
      "Certificates on a CSA listing can be opened by anyone — click the paperclip. Before, the files were only reachable inside the admin-only Edit form, so everyone else could see that a certificate existed and had no way to get at it",
      "Admins can add and remove those certificates straight from the register too",
    ],
  },
  {
    version: "0.154.1",
    date: "2026-09-16",
    changes: [
      "Fixed the deploy, which was blocked by a test that had been written to expect the Gray Market requestor bug rather than the fix",
    ],
  },
  {
    version: "0.154.0",
    date: "2026-09-16",
    changes: [
      "Gray Market Requests show the Requestor and Parts Location again — both read as \"Not set\" even when the SharePoint list had somebody in them",
      "Screenshots pasted or dropped into a comment now actually save, on EIRs, ECNs, tasks, Operations tasks, Panel orders and tasks, Build Requests, work orders, Suppliers and Cost Impact Notices — before, only FAITs kept them and everywhere else dropped them silently",
      "A person who can't be matched on the list's own site shows as \"User #n\" rather than as blank, so a field that IS filled in never looks empty",
    ],
  },
  {
    version: "0.153.2",
    date: "2026-09-16",
    changes: [
      "Fixed the deploy, which was blocked by slow tests timing out rather than by anything wrong with the app",
    ],
  },
  {
    version: "0.153.1",
    date: "2026-09-16",
    changes: [
      "Fixed the wrong person being added as a watcher or requestor on Gray Market Requests — raising a request could attach somebody who had nothing to do with it",
      "Same fix reaches Operations tasks, Panel orders and tasks, Panel QC issues, Suppliers, Supplier Contacts, Supplier Issues and CRM customer records, which all had it",
      "A person is now always looked up on the site being written to, so an assignee, requestor or watcher can no longer come out as a different person",
      "If someone genuinely can't be found on that site, the field is left empty instead of naming the wrong person",
    ],
  },
  {
    version: "0.153.0",
    date: "2026-09-15",
    changes: [
      "ECNs now carry the Cross-Functional ECN Checklist (Form# MFGFRM-038) — all 84 review steps across 10 sections, filled out on the ECN's own page",
      "Every new ECN gets its checklist automatically; an older ECN gets one from the Create checklist button",
      "Mark each step Complete, N/A or Flagged and record your findings — N/A so a checklist on an ECN that doesn't touch chemicals or CSA files can still reach 100%",
      "Each step shows whether details must be on the ECN and whether it needs a department review before release, straight off the form",
      "A \"Who is involved? (RACI)\" link opens the form's role matrix as reference — including per-step, from the steps that have one",
      "Changes save on their own, with a progress bar and per-section counts; there is no Save button to forget",
    ],
  },
  {
    version: "0.152.1",
    date: "2026-09-09",
    changes: [
      "Corrected what the app tells you when notification email can't send: you need BOTH Send As and Full Access on the notifications mailbox, not Send As alone — the old message sent people to ask for the wrong permission",
      "User Manual says the same, in the troubleshooting and comment-notification sections",
    ],
  },
  {
    version: "0.152.0",
    date: "2026-09-09",
    changes: [
      "New Refresh button in the header — pulls fresh data from SharePoint without reloading the page, so open forms, filters and half-typed comments survive",
      "Supplier contacts show up again — every contact was being read without its supplier link, so supplier pages listed none of them",
      "Supplier issues are linked to their supplier the same way, so they list correctly too",
      "Pick the supplier when adding a contact, instead of being stuck with the page you opened it from",
      "A contact can't be saved with no supplier — it would never appear anywhere",
      "Primary Supply Focus now shows and edits on a supplier",
      "New Yes/No 'Panels Only' field on a supplier, settable when adding one and editable after",
      "Edit a supplier's four performance scores from the sidebar; a supplier with none can now have its first recorded",
      "A score that has never been recorded reads 'Not recorded' rather than being hidden",
    ],
  },
  {
    version: "0.151.2",
    date: "2026-09-09",
    changes: [
      "Fixed the Panel QC label's print sizing leaking into every other printed page in ARC (Drawing Work Sheets, tasks, build request parts, …), shrinking them into a tiny corner of the print preview instead of a full page",
    ],
  },
  {
    version: "0.151.1",
    date: "2026-09-09",
    changes: [
      "Corrected the Panel QC label's printed size from 2 × 2 inches to 3 × 2 inches to match the real label printer",
    ],
  },
   {
    version: "0.151.0",
    date: "2026-09-09",
    changes: [
      "Added Panel QC Issue Tracker for recording panel and board defects through resolution, backed by the PANEL COMPONENT FAILURES and PANEL COMPONENT DEFECTS lists on the ALTRONICPANELTEAM SharePoint site",
      "Defect categories come from a shared list and can be added directly while recording an issue",
      "Panel QC issues open newest dated records first, keep undated records at the bottom, and can be sorted by any issue field",
      "Panel QC assigns the next P-YYYY-#### TAG Number automatically when a new issue is created, and shows existing tags in the edit header",
      "Panel QC lists TAG Number first and keeps desktop column headers spaced with horizontal scrolling when needed",
      "Panel QC New Issue and edit actions open dedicated views instead of modal dialogs, using the full list width",
      "New Panel QC entries default to the browser's local date",
      "Existing Panel QC entries can open a printer-ready 2 × 2 inch label, with zero margins, showing their TAG Number, serial note, part details, and date",
      "Panel QC issues have a real Communication comment thread with @-mentions and email notifications, Watchers with an immediate Watch/Unwatch button and auto-watch when someone is mentioned, and file attachments",
      "Panel QC issue search also matches the comment thread and watcher names, and the list shows a comment count and a paperclip icon for issues with attachments",
      "Panel QC fields are grouped into Panel Department and Repair Department sections in both the new-issue and edit views — the Repair Department section stays hidden until the issue exists",
      "Panel QC issue fields renamed to match the SharePoint list — Panel Serial Number, Panel Part Number, Sub Component Part Number, Sub Component Serial Number, Failure Reported, Panels Resolution, Repair Technician, Repair Defect Category, Repair Issue Found, Repair Resolution — plus a new Status field",
      "The Panel QC edit view shows the issue's current Status next to its TAG Number, with a Status picker beside Save changes; new issues always start at Created",
      "New Panel QC issues can have files attached before saving — they upload automatically once the issue is created, with the Cancel/Add issue buttons sitting below Attachments on that form",
      "Failure Reported now carries a reminder to attach any relevant photos, configuration files, and documents related to the failure",
      "Panel QC issue list columns can now be filtered — click a column name to check/uncheck which values to show, with a search box for long lists and a Clear filters button once any are active",
      "Fixed the column filter panel disappearing when unchecking Select all (or otherwise matching zero rows) before you could pick specific values",
      "Fixed the column filter panel getting squeezed into a tiny scrollable box instead of overlaying the page, when the table area behind it was short",
      "Fixed the column filter panel closing itself the instant it opened",
      "The Status picker on a Panel QC issue is now wide enough to read its longer choices (\"Repair In-Process\", \"Panels Completed\") without truncating them",
      "Every searchable dropdown in ARC now shows a truncated option's full text on hover",
      "The app header and footer stay visible while you scroll, with reserved space so page content remains accessible",
      "Printing a Panel QC label can now go straight to a configured network printer with no print dialog, when QZ Tray is installed and that printer is available — otherwise the usual print preview opens as before",
      "Fixed a printer check that could hang indefinitely instead of falling back to the print dialog when no network printer was available",
      "Fixed a clearable dropdown's ✕ button rendering nested inside its own trigger, which browsers accepted visually but wasn't valid — now two separate buttons side by side",
      "Panel QC's silent network printing can now optionally be cryptographically signed, so a machine set up to trust it skips QZ Tray's one-time \"Allow this site to print?\" prompt entirely",
      "Increased the font size on the Panel QC 2 × 2 label for easier reading",
      "Fixed saving a new Panel QC issue failing outright with a permissions error",
    ],
  },
  {
    version: "0.150.0",
    date: "2026-09-08",
    changes: [
      "Open Orders: a new Include customer material number option on each customer adds a Customer Material Number column — their own part number — to that customer's workbook only",
      "Where the SAP extract carries two same-named part-number columns, they're combined into one: Customer Material Number is used where it has a value, Customer material number where it doesn't, and blank where neither does",
      "The master report always carries the combined column, whatever the individual customers are set to",
      "An upload whose extract has neither column now says so, rather than the column silently going missing from those customers' files",
      "The customer list shows a Cust. material no. tag on the customers set to receive it",
    ],
  },
  {
    version: "0.149.0",
    date: "2026-09-04",
    changes: [
      "A parent task can no longer be marked Complete while any of its child tasks are still open — the Mark Complete button, the sidebar Status dropdown, and dragging a card to the Complete column on the Kanban board all refuse it and explain how many child tasks need finishing first",
    ],
  },
  {
    version: "0.148.0",
    date: "2026-09-04",
    changes: [
      "Task detail: added a New Child Task button — opens the New Task form pre-filled and locked to this task's parent and project, so you only fill in the rest",
    ],
  },
  {
    version: "0.147.0",
    date: "2026-09-04",
    changes: [
      "Task detail: Watchers is now a picker in the sidebar, like Assigned — add or remove anyone directly, instead of only being able to watch/unwatch yourself",
    ],
  },
  {
    version: "0.146.2",
    date: "2026-09-04",
    changes: [
      "The EIR-resolved review alert now has its own row on Admin → Notification recipients, instead of being buried in the assign-an-engineer row's description",
    ],
  },
  {
    version: "0.146.1",
    date: "2026-09-04",
    changes: [
      "Admin → Notification recipients now notes that the EIR assign-an-engineer list is also who's asked to review an EIR once it's Resolved",
    ],
  },
  {
    version: "0.146.0",
    date: "2026-09-04",
    changes: [
      "When an EIR's Resolution is set to Resolved, Glenn Terry and Brandon Mirto are now emailed to review it and decide whether the response is accepted",
    ],
  },
  {
    version: "0.145.3",
    date: "2026-09-04",
    changes: [
      "Moved the KAM field back under Assigned Engineer on a FAIT's sidebar",
    ],
  },
  {
    version: "0.145.2",
    date: "2026-09-03",
    changes: [
      "Fixed: the KAM person field on a FAIT's sidebar now actually hides when there's no OEM Impact (it was only hiding the sign-off requirement note, not the picker itself) — unless a KAM is already assigned, in which case it stays visible so that assignment isn't hidden",
    ],
  },
  {
    version: "0.145.1",
    date: "2026-09-03",
    changes: [
      "Moved the KAM field ahead of Assigned Engineer on a FAIT's sidebar",
      "A FAIT with no OEM Impact no longer shows a KAM sign-off requirement — the KAM fields hide, and closing the FAIT no longer waits on a signature that isn't owed",
    ],
  },
  {
    version: "0.145.0",
    date: "2026-09-03",
    changes: [
      "Checking Notify Initiator on a FAIT now closes it and emails the initiator + watchers that all sign-offs are complete — it only works once SQE, Engineering and (if one is assigned) KAM have all signed off, otherwise the change is refused with an explanation",
    ],
  },
  {
    version: "0.144.0",
    date: "2026-09-03",
    changes: [
      "FAIT comments now support real file attachments (screenshots included) — the same upload used elsewhere in ARC, not a temporary preview that disappeared on refresh",
      "The FAIT initiator can no longer be removed from Watchers, in the picker or by any write — they always keep seeing updates on the FAIT they raised",
      "Added a note explaining what the Notify Initiator checkbox on a FAIT actually does: it emails the initiator and watchers that an update is available — it does not close the FAIT or change its status",
    ],
  },
  {
    version: "0.143.1",
    date: "2026-09-02",
    changes: [
      "New Gray Market Request now shows a Requestor field, defaulted to you — change it if you're filing on someone else's behalf",
    ],
  },
  {
    version: "0.143.0",
    date: "2026-09-02",
    changes: [
      "Fixed a sign-in bug on shared computers: if more than one person had ever signed into ARC on the same browser, the app could silently continue as whichever one signed in first, instead of asking who's actually there — on a shared workstation, this could put someone else's name on things you submitted, like a Gray Market Request's Requestor",
      "You'll now see Microsoft's own account picker if more than one Microsoft account is remembered on that browser, instead of ARC guessing",
    ],
  },
  {
    version: "0.142.3",
    date: "2026-09-02",
    changes: [
      "Fixed ARC Feature Requests: manually adding someone as a watcher who wasn't already known to the app silently did nothing",
    ],
  },
  {
    version: "0.142.2",
    date: "2026-09-02",
    changes: [
      "Fixed ARC Feature Requests: watchers added by @-mentioning someone in a comment could silently disappear moments later",
    ],
  },
  
  {
    version: "0.142.1",
    date: "2026-09-02",
    changes: [
      "ARC Feature Requests now connects to the real SharePoint list — requests you submit are saved for real, not just in a demo",
    ],
  },
  {
    version: "0.142.0",
    date: "2026-09-02",
    changes: [
      "Added ARC Feature Requests — a new \"Suggest a feature\" button in the header (next to Report issue) opens a place to ask for a new ARC feature or change",
      "Any signed-in user can submit a request, comment on one, and change its status, priority or target version — no admin approval needed",
      "Requests show a summary, description, department and priority, sorted with open requests first",
    ],
  },
  {
    version: "0.141.0",
    date: "2026-09-01",
    changes: [
      "Fixed several forms across the app zooming in unexpectedly when you tap a text field on an iPhone",
      "QC Time Tracking now shows a card per entry on a phone instead of a cramped table, with every field labelled",
    ],
  },
  {
    version: "0.140.1",
    date: "2026-09-01",
    changes: [
      "QC Time Tracking now has its own card on the Dashboard, under Panels",
      "QC Time Tracking entries now list newest first by the actual date logged, rather than by the bare Week number",
    ],
  },
  {
    version: "0.140.0",
    date: "2026-09-01",
    changes: [
      "Panels: new QC Time Tracking log — record who did QC work on a panel, when, and how long, from the Departments dropdown's Panels group",
      "Any signed-in user can add or edit a QC time entry; there's no delete, comments, or watchers on this one — it's a straightforward log",
    ],
  },
  {
    version: "0.139.0",
    date: "2026-09-01",
    changes: [
      "Maintenance → Assets: you can now add a new asset to the register with the Add asset button, limited to maintenance admins — deleting one is still not offered, since a retired machine is set to Retired instead",
    ],
  },
  {
    version: "0.138.1",
    date: "2026-09-01",
    changes: [
      "Open Orders: the Raw extracts folder now starts collapsed and opens on click, instead of always showing its files",
    ],
  },
  {
    version: "0.138.0",
    date: "2026-09-01",
    changes: [
      "Editing your own comment now supports attaching files — drag a file onto the editor, paste a screenshot, or use the new Attach button, the same as writing a new comment",
    ],
  },
  {
    version: "0.137.0",
    date: "2026-09-01",
    changes: [
      "FAIT sign-off emails (SQE review, engineer/KAM sign-off requests, a failed SQE sign-off) now also reach everyone watching the FAIT, not just the person or queue being asked to act",
      "The FAIT Sign-off card's 'Notify Initiator' checkbox now actually does something: checking it emails the initiator and every watcher that an update is available",
    ],
  },
  {
    version: "0.136.0",
    date: "2026-09-01",
    changes: [
      "Departments & Locations management moved into the Maintenance module (Maintenance → Departments & Locations), no longer requires app-wide admin access",
      "Anyone can now view Departments & Locations from inside Maintenance; adding, renaming or retiring a value is still limited to maintenance admins",
      "The old Admin → Maintenance reference lists link now redirects to its new home",
    ],
  },
  {
    version: "0.135.0",
    date: "2026-09-01",
    changes: [
      "Coil Defect Log is now available under Coils, showing failures and every named defect count",
      "You can add and edit coil records, expand the table for every defect column, and see an Other-fault table with each defect, count and comment",
      "Other fault names load from the saved QCCoils defect table, and Coil part numbers and Other defect types can be added through their plus controls",
      "The entry form keeps the focus on defects: Produced is hidden, Other fault details appear only when needed, and their picker opens clear of the dialog controls",
      "The Coil Defect Log keeps its long table in its own scroll area, while phones use compact record cards and a full-screen entry form",
      "Open Orders: combine two sold-to accounts into one workbook, each on its own tab — use Combine… next to Build report on the customer list",
      "Open Orders: download every customer workbook for a week in one zip, alongside the existing per-file downloads",
      "Open Orders: dates in both the raw/master table and every customer workbook now read mm/dd/yyyy",
    ],
  },
  {
    version: "0.133.0",
    date: "2026-09-01",
    changes: [
      "Scheduled maintenance can now run on machine hours as well as dates — every 500 hours, counted off the asset's hour meter",
      "A run-hours PM shows what it's waiting for: due at 5,200 hrs, now 5,043, 157 to go",
      "A run-hours PM appears on the calendar only once it's actually due — no invented due dates",
      "A PM whose machine has no hour reading says 'can't tell' rather than quietly looking fine",
      "A machine whose reading looks out of date is flagged as such, and says it's a guess",
      "Being late on a run-hours PM once no longer makes it late for ever — the next one counts from the hours it was actually done at",
      "New Run-hours PMs card on the maintenance dashboard, leading with what's due now and what can't be judged",
      "Work order list and board can now filter to Scheduled, One-off or Both, the same as the calendar",
      "Manuals and instruction sheets can be attached to a PM schedule itself, instead of to every work order it raises",
      "Deleting an attachment now names what it belongs to — a supplier, an asset, an ECN — instead of calling everything a task",
    ],
  },
  {
    version: "0.132.0",
    date: "2026-08-31",
    changes: [
      "FAIT sign-off now walks itself along — SQE, then the assigned engineer, then the KAM, each told when it reaches them",
      "Being assigned to a FAIT as engineer or KAM tells you straight away, marked as a heads-up with nothing to do yet",
      "A FAIT's status moves to This is with ENG / This is with KAM on its own as each sign-off lands",
      "A FAIT that needs no KAM finishes at the engineer instead of waiting on a signature nobody owes",
      "Closing a FAIT tells everyone watching, and nobody gets the same news twice",
      "New asset register under Operations → Maintenance → Assets: every machine, searchable, with its tag, hours, criticality and status editable",
      "A 'needs attention' view shows what's missing across the register, and each count is one click away from the rows behind it",
      "Machine hours can be updated straight from the table — the reading scheduled maintenance counts against",
      "Editing the asset register, departments and locations now needs the maintenance Admin level",
      "Cost impact notice recipients now appear on the Admin → Notification recipients check",
    ],
  },
  {
    version: "0.131.0",
    date: "2026-08-31",
    changes: [
      "Departments and locations are now managed inside ARC — admins add, rename and retire them at Admin → Departments & Locations, instead of editing a SharePoint column",
      "Retiring a value takes it out of the pickers but leaves every record already using it working and readable",
      "Renaming a department or location carries every saved filter, bookmark and dashboard grouping with it",
      "A department or location that was set is never shown as blank, even if the value was since retired or removed",
      "The admin screen flags values that look like duplicates of each other, and leaves the decision to you",
      "Equipment still shows its old department and location where the new one hasn't been filled in yet",
    ],
  },
  {
    version: "0.130.0",
    date: "2026-08-28",
    changes: [
      "Maintenance roles — a Tech level for completing work orders and logging scheduled maintenance, and an Admin level that also manages PM schedules and the asset register",
      "Any tech can close any work order; completing an unassigned one puts your name on it",
      "Raising a work order stays open to everyone — you don't need a role to report that something is broken",
      "Only maintenance admins can create or edit a PM schedule, or switch one off",
      "Admins manage who holds which level at Admin → Maintenance Roles",
      "Work orders and PM schedules now carry their own Department, Location and Operations Project, filled in from the equipment you pick and editable after",
      "A work order no longer needs a machine — a light bulb or a leaking pipe is logged against a department and location instead",
      "The calendar has a New work order button, and every maintenance screen links to the others",
      "Logging a scheduled job now shows what it involves before you commit to it",
      "Fixed the frequency unit being squashed out of view on the schedule form",
      "Fixed comment edits sometimes not notifying anyone, or offering no undo",
    ],
  },
  {
    version: "0.129.0",
    date: "2026-08-27",
    changes: [
      "New Maintenance section under Operations — work orders, scheduled maintenance and the plant's asset register, all in one place",
      "Maintenance calendar shows everything due in a month; scheduled jobs appear automatically as dashed outlines until someone starts, completes or skips them",
      "A scheduled job that goes overdue stays on the calendar and in the overdue count until it's closed out — it never quietly rolls forward",
      "Skipping a scheduled job asks for a reason, and the reason is kept on the record",
      "Each maintenance schedule is set Fixed (the due date never moves) or Floating (the clock restarts when the job is actually done)",
      "Work order board with an Awaiting Parts column, so work blocked on supply is visible rather than lumped in with On Hold",
      "Only the assigned person or an admin can mark a work order Complete; completing an unassigned one assigns it to you",
      "Maintenance dashboard — workload per person, overdue, PM compliance, planned vs unplanned, downtime by machine and machines currently down",
      "Every maintenance chart groups by Department, and says out loud how many assets have no Department set rather than hiding them",
      "Asset pages show a machine's details, open jobs, full maintenance history, its schedules and its manuals",
      "Equipment list is now a full asset register — criticality, in-service status, parent machine, warranty and responsible tech",
    ],
  },
  {
    version: "0.128.1",
    date: "2026-08-28",
    changes: [
      "Dashboard: Quick Links now shows as its own labelled subsection above a department's cards, instead of a bare row of buttons",
    ],
  },
  {
    version: "0.128.0",
    date: "2026-08-27",
    changes: [
      "Dashboard: each department can show a row of Quick Links buttons above its cards — shortcuts to a SharePoint site or another tool",
      "Admin → Quick Links: add, rename, reorder and remove the buttons shown on the Dashboard, grouped by department",
    ],
  },
  {
    version: "0.127.0",
    date: "2026-08-27",
    changes: [
      "FAITs: Assigned Engineer, KAM and Initiator now show and save — every FAIT read them as nobody before, whatever SharePoint held",
      "FAITs: change the Status straight from the sidebar; it was only reachable inside an unlabelled Edit modal",
      "FAITs: the sidebar is now grouped into Workflow (status, sign-offs, project) and People (initiator, engineer, KAM, watchers), each control saving as you change it",
      "FAITs: an assignment ARC can't save is refused and explained, instead of quietly clearing the field",
      "FAITs: raising one warns you if the Initiator couldn't be set, rather than leaving it silently blank",
      "FAITs: a change that saved but couldn't be re-read no longer looks like it failed and reverts on screen",
      "FAITs: Failed First Pass Date and Waived Date are picked from a calendar — a mistyped date used to clear the field",
      "FAITs: an assigned person ARC can't look up shows as a placeholder rather than as 'Not set'",
    ],
  },
  {
    version: "0.126.0",
    date: "2026-08-27",
    changes: [
      "FAITs: assign (or clear) an Assigned Engineer and a KAM from the sidebar — there was no way to do this before",
      "FAITs: a KAM sign-off you don't need hides itself once no KAM is assigned, instead of sitting there blank",
      "FAITs: closing one now also emails the same people who were told when it was first raised",
    ],
  },
  {
    version: "0.125.1",
    date: "2026-08-27",
    changes: [
      "Fix downloading an attachment (CSA Listings and everywhere else) doing nothing on phones — it now fetches the file directly instead of relying on a browser sign-in that isn't there on mobile",
    ],
  },
  {
    version: "0.125.0",
    date: "2026-08-27",
    changes: [
      "Loading screens now rotate fun facts about ARC — how it's built, and real numbers about the app and its data — while you wait",
      "Supply Chain's dashboard cards now use four distinct colors instead of mostly red",
      "'Coming soon' dashboard cards now always sit at the end of their department section",
    ],
  },
  {
    version: "0.124.0",
    date: "2026-08-27",
    changes: [
      "Add Cost Impact Notices for Supply Chain — raise a notice when a purchased part's cost changes, with comments and attachments",
      "Raising a cost impact notice emails Keith Brooks, Ray White, David Bell, Matthew Traina, Mark Balent and Katie Fleming",
    ],
  },
  {
    version: "0.123.1",
    date: "2026-08-27",
    changes: [
      "Customers and Suppliers dashboard cards now describe the tool instead of showing a count",
    ],
  },
  {
    version: "0.123.0",
    date: "2026-08-27",
    changes: [
      "Add and remove a supplier's logo right from their detail page — no more going to SharePoint",
      "Fix the Suppliers page header wrapping into a squeezed, one-word-per-line column on some phones",
    ],
  },
  {
    version: "0.122.4",
    date: "2026-08-27",
    changes: [
      "Add a Supplier Onboarding link on the Suppliers page, opening Medius (Cooper's SAP supplier-onboarding tool) in a new tab",
    ],
  },
  {
    version: "0.122.3",
    date: "2026-08-26",
    changes: [
      "Fix supplier logos still not showing after the previous fix — a second, deeper cause (CORS on the raw file link) was silently falling back to the same placeholder icon",
    ],
  },
  {
    version: "0.122.2",
    date: "2026-08-26",
    changes: [
      "Fix supplier logos not showing — they were failing to load with a broken-image icon",
    ],
  },
  {
    version: "0.122.1",
    date: "2026-08-26",
    changes: [
      "Show a supplier's logo, when SharePoint has one on file, in the Suppliers list and on the supplier's own page",
    ],
  },
  {
    version: "0.122.0",
    date: "2026-08-26",
    changes: [
      "Add the SRM Tool for Supply Chain — Suppliers at /supply-chain/suppliers",
      "Add a Suppliers card to the Dashboard, replacing the Supplier List/Contacts/Issue Tracking placeholders",
      "Open a supplier to see their contacts and open issues, each with its own comments, watchers and attachments",
      "Search suppliers by company name or BP number, and filter by Status or Core Competency",
    ],
  },
  {
    version: "0.121.2",
    date: "2026-08-26",
    changes: [
      "Fix the app icon shown when installing ARC or adding it to a phone's home screen",
      "It's now the Altronic spark mark on Cooper Red, not a plain letter placeholder",
    ],
  },
  {
    version: "0.121.1",
    date: "2026-08-26",
    changes: [
      "Add a Customers card to the Dashboard's Customer Service / Sales section",
      "Retire the old placeholder cards for Customers, Customer Contacts List, Special Pricing and Capacity Tracking — all covered by the new Customers card",
    ],
  },
  {
    version: "0.121.0",
    date: "2026-08-26",
    changes: [
      "Add the CRM Tool for Customer Service / Sales — Customers at /sales/customers",
      "Open a customer to see their notes, CSR/KAM, contacts, special pricing and capacity commitments in one place",
      "Comments on a customer reach only whoever you @-mention — there are no watchers on this list",
      "Search customers by name or SAP number, and filter by Group",
    ],
  },
  {
    version: "0.120.2",
    date: "2026-08-26",
    changes: [
      "The User Manual's Notifications page now covers every alert added recently: EIR triage (project reference / assign an engineer), EIR Response Accepted / Not Accepted, gray market intake, and FAIT intake + status changes — including how the intake-list alerts differ from watching an item",
    ],
  },
  {
    version: "0.120.1",
    date: "2026-08-26",
    changes: [
      "Admin → Notification recipients now also checks the new FAIT intake addresses against the staff directory",
    ],
  },
  {
    version: "0.120.0",
    date: "2026-08-26",
    changes: [
      "Raising a FAIT now emails Jerrod Waldron, Alexandra Russell and Katie Fleming so a new one doesn't sit unnoticed",
      "Changing a FAIT's Status now emails its watchers and the people it's assigned to, the same as EIRs and other requests",
    ],
  },
  {
    version: "0.119.1",
    date: "2026-08-26",
    changes: [
      "Admin → Engineering Project Log now has a search box — matches any word in any order across every project, same as every other list in ARC",
    ],
  },
  {
    version: "0.119.0",
    date: "2026-08-26",
    changes: [
      "Open Orders reports now always match this week's raw file exactly — same columns, same order, same headers, whatever SAP added, dropped, or renamed since last time, instead of assuming the file always looks the same",
    ],
  },
  {
    version: "0.118.2",
    date: "2026-08-26",
    changes: [
      "Fixed: promoting an EIR to a task with no project chosen numbered the task \"0000\" — Promote to Task now requires a parent project, same as New Task, so the number always carries a real project code",
    ],
  },
  {
    version: "0.118.1",
    date: "2026-08-26",
    changes: [
      "Fixed: searching or filtering Tasks or EIRs could slow the whole app (and the computer) to a crawl on a big list — the list now shows the first 150 matches with a \"show all\" link, the same fix already in place for ECNs and the Teradyne Log",
    ],
  },
  {
    version: "0.118.0",
    date: "2026-08-26",
    changes: [
      "Promoting an EIR to a task now copies over the EIR's attachments too, alongside its title, description, discussion, and a link back to it",
      "Promoting an EIR to a task now opens the new task right away instead of briefly showing \"Task not found\"",
      "If a promoted task's link back to the EIR, its carried-over discussion, or its copied attachments fail to save, you'll now see a warning naming what to add by hand — this used to fail silently",
    ],
  },
  {
    version: "0.117.1",
    date: "2026-08-26",
    changes: [
      "Fixed: Promote to Task on an EIR was failing with a Graph error — the new task's link back to the EIR and its carried-over discussion are now saved right after the task is created instead of in the same request",
    ],
  },
  {
    version: "0.117.0",
    date: "2026-08-25",
    changes: [
      "The past-due count on the open orders reports now excludes repair orders, and says how many it left out — on the 8-21 extract that's 146 lines rather than 505",
      "Only admins can add or remove a customer from the open orders report list; everyone else can still edit anyone on it, including setting them to not active to take them off the weekly run",
    ],
  },
  {
    version: "0.116.0",
    date: "2026-08-25",
    changes: [
      "New for admins: Notification recipients, under Admin — every address ARC emails for each alert, checked against the staff directory, so an address with no mailbox behind it is visible instead of silently bouncing",
      "It suggests the likely correct address when one is wrong, which catches a name on the wrong domain",
    ],
  },
  {
    version: "0.115.2",
    date: "2026-08-25",
    changes: [
      "A customer-list change SharePoint refuses now explains itself instead of showing a raw error — it names what to ask an admin about, and points out you can set a customer to not active instead of removing them",
      "Trying to remove a customer somebody else already removed now says so, rather than blaming permissions",
    ],
  },
  {
    version: "0.115.1",
    date: "2026-08-25",
    changes: [
      "EIR rows now show the date the EIR was raised, next to the EIR number — hover it for the exact time",
    ],
  },
  {
    version: "0.115.0",
    date: "2026-08-25",
    changes: [
      "At Risk Parts now lists every active at-risk part, open or closed — the status pills no longer narrow it, and they show as a breakdown of what's on screen instead of a filter",
      "Setting an EIR to Response Accepted emails Sheila Horn and Ray White asking for it to be closed",
      "Setting an EIR to Response Not Accepted emails the assigned engineers asking them to revisit and give a more detailed response",
      "If no engineer is assigned, that request goes to the assigners instead so it doesn't land nowhere",
      "Neither alert fires when a status is re-saved without actually changing, and an engineer who rejects their own response isn't asked to revisit it — that request goes to the assigners instead",
      "Switching to At Risk Parts clears a status you had selected, so it can't quietly narrow the list again when you switch back",
    ],
  },
  {
    version: "0.114.2",
    date: "2026-08-25",
    changes: [
      "The EIRs card on the dashboard now opens the full EIR list — it was quietly filtering to your own EIRs, which made it look like EIRs were missing",
      "A project you picked on the dashboard still travels through, since that's a choice you made rather than a default applied for you",
    ],
  },
  {
    version: "0.114.1",
    date: "2026-08-25",
    changes: [
      "Fixed the past-due figure being labelled EUR when it's USD — money is now labelled with the currency it's actually in, and two currencies are shown separately rather than one being picked alphabetically",
    ],
  },
  {
    version: "0.114.0",
    date: "2026-08-24",
    changes: [
      "Add a customer after the week has already been built and press Build report on their row — ARC makes just their workbook from the extract already in SharePoint, with no need to re-run everything",
      "The one-off report lands in the same week folder and uses the same run date as the rest of that week, so it lines up with the files sent alongside it",
      "It says why it can't rather than writing an empty file — no run to add to, no stored extract, or nothing open for that customer",
    ],
  },
  {
    version: "0.113.2",
    date: "2026-08-24",
    changes: [
      "Open Orders workbooks now carry the real Altronic wordmark instead of styled text",
      "Rows are banded light grey and white like an ordinary table — the gold shading that used to mark past-due lines is gone",
      "A past-due ship date is shown in bold instead, so it's still easy to pick out",
    ],
  },
  {
    version: "0.113.1",
    date: "2026-08-24",
    changes: [
      "Customer workbooks are a single sheet now too — their standard orders and their repair orders still sit in separate tables on it, each with its own totals",
      "The customer's headline figures — open lines, open value, past due — moved onto one line under the title, replacing the Summary tab",
    ],
  },
  {
    version: "0.113.0",
    date: "2026-08-24",
    changes: [
      "Open Orders workbooks are now on the Altronic brand — black and white with grey structure and a gold accent on what's past due, replacing the Cooper red styling",
      "Both the master and the customer workbooks keep the raw SAP export's columns in the export's own order, so they can be read against it side by side",
      "The master is one consolidated sheet instead of six tabs — every open line, filterable, with the header frozen and the totals at the bottom",
      "Net Value is carried through, so nothing from the raw export is dropped",
      "The build tool closes itself when a run finishes and the file lists refresh on the week you just built",
    ],
  },
  {
    version: "0.112.6",
    date: "2026-08-24",
    changes: [
      "Open Orders is now wired for the live site — the customer list setting is passed through at build time, which it wasn't, so setting it could never have taken effect",
      "Re-running a week can no longer wipe that week's folder before rewriting it",
      "Downloads no longer fail on a file whose link Graph didn't return the first time",
    ],
  },
  {
    version: "0.112.5",
    date: "2026-08-24",
    changes: [
      "The Open Orders customer list now says up front when it hasn't been created in SharePoint yet, with the steps to do it — instead of looking empty and then refusing after you'd typed a customer in",
      "Adding and importing are switched off in that state rather than failing on save",
      "A customer list that exists but won't load now reports that as its own problem, not as \"not set up yet\"",
    ],
  },
  {
    version: "0.112.4",
    date: "2026-08-24",
    changes: [
      "Fixed the blank page when opening or leaving the Open Orders screens — they now load and navigate without needing a refresh",
      "A page that fails to draw no longer takes the whole app down with it: you get an explanation and a Reload button, and moving elsewhere in ARC still works",
      "A tab left open across an update now says a newer version is available instead of going blank",
    ],
  },
  {
    version: "0.112.3",
    date: "2026-08-24",
    changes: [
      "Open Orders is open to anyone signed in — running the weekly job, editing the customer list and downloading all work without a role, the same as Visit Reports",
    ],
  },
  {
    version: "0.112.2",
    date: "2026-08-24",
    changes: [
      "Dropped Regional Manager from the Open Orders customer list — it wasn't earning its keep on the form or in the reports",
      "The customer list search now covers notes instead",
    ],
  },
  {
    version: "0.112.1",
    date: "2026-08-24",
    changes: [
      "Open Orders now opens on the reports themselves — the latest dashboard, then this week's customer workbooks already listed, ready to download",
      "Building a new set moved behind a \"Build this week's reports\" button below the files, so the screen isn't a job to do when you only came to fetch a report",
    ],
  },
  {
    version: "0.112.0",
    date: "2026-08-24",
    changes: [
      "New under Customer Service / Sales: the Open Orders Report Tool — upload the weekly SAP open-orders export and ARC builds a branded master dashboard plus one Excel workbook per customer, ready to send",
      "Reports are written to SharePoint under General/Order Management/OPEN ORDERS: master dashboards at the top, customer workbooks in a folder per week, and the raw extract kept in RAW UPLOADS",
      "Download any report straight from ARC — no hunting through SharePoint",
      "The master dashboard has six tabs: Dashboard, By Customer, Aging, Open Orders, Repairs and Coverage — Coverage names the customers who had nothing open, which answers \"why did my customer get no report\"",
      "Each customer workbook has a Summary tab and an Open Orders tab, with their standard orders in one table and their repair orders in a separate table below",
      "Aging runs on the Ship Date against the run date you pick, so a report re-run later still shows that day's numbers",
      "Before anything is written, the screen shows what it read — line count, customers, past-due value — plus anything odd it found: mixed currencies, unpriced lines, columns it doesn't use",
      "Manage who gets a weekly workbook at Open Orders → Customer list, including importing the accounts straight out of an extract",
      "Running the weekly job needs the new report-manager role, granted at Admin → Open Orders Roles; everyone else can still download",
    ],
  },
  {
    version: "0.111.1",
    date: "2026-08-24",
    changes: [
      "Restored five dashboard cards that 0.111.0 turned back into greyed-out \"Coming soon\" tiles: ECNs, Where Am I?, Gray Market Requests, FAITs and Visit Reports — all clickable again, with their counts back",
      "The version in the footer matches the build again, so the \"new version available\" banner stops appearing on the latest build",
    ],
  },
  {
  version: "0.111.0",
  date: "2026-08-21",
  changes: [
    "Digital QC and Ignition QC forms: pressing Enter in a form field no longer saves the entry — Enter is only submitted when focus is on the Save button (via Tab or click), so a stray Enter while typing can't trigger an accidental save",
    "Digital QC and Ignition QC defect logs: defect-breakdown columns now collapse behind a \"Show defect breakdown\" toggle, so the default view has fewer, wider columns instead of a dozen mostly-zero fields",
    "Digital QC and Ignition QC: tapping a row now opens it read-only first, with an Edit button to unlock it — the pencil button still jumps straight to editable",
    "Digital QC and Ignition QC: leaving an entry with unsaved changes (Add entry, Change product family, or switching rows) now prompts to save, discard, or keep editing instead of silently dropping the edits",
    "Digital QC and Ignition QC forms now take over the screen while open — the record list hides and the page scrolls to the form automatically, so it's never left open below your scroll position",
    "Digital QC and Ignition QC: the To RP toggle's knob was overflowing its track and stayed white regardless of state — fixed the sizing and it now shows black when on, white when off",
    "Digital QC and Ignition QC list views now show a proper mobile card layout below tablet width instead of a squeezed table",
    "Digital QC and Ignition QC mobile cards: press-and-hold the comment icon to preview the full comment, since touch screens have no hover tooltip",
    "Digital QC and Ignition QC: Date Tested now defaults to your browser's current local time when opening a new entry, instead of showing UTC or a stale timestamp from when the page first loaded",
    "Digital QC and Ignition QC: Date Tested is now required, and Quantity Rejected must equal the sum of the defect fields — both are enforced live with inline errors, and Save is disabled until they match",
    "Dashboard: department sections (Engineering, Panels, Operations, etc.) can now be collapsed by clicking the section header, with a chevron indicating state",
    "Dashboard: added a Collapse all / Expand all button next to the Mine/Company toggle, and nudged the project filter and toggle over slightly to make room",
    "Dashboard: collapsed/expanded state of department sections now persists across sessions (localStorage), the same way your light/dark theme preference does",
  ],
},
  {
    version: "0.109.5",
    date: "2026-08-20",
    changes: [
      "Steve Pirko is back in the people pickers — 0.109.4 mistook his two email spellings for a duplicate account and hid him",
      "ARC now identifies you by your real mailbox rather than the name you sign in with, so EIR role tags apply and the Assigned filter's \"me\" default finds your own work when the two differ",
    ],
  },
  {
    version: "0.109.4",
    date: "2026-08-20",
    changes: [
      "EIR role tags are now matched against your real mailbox, read from your Microsoft account — not just the name you sign in with, which isn't always the same address",
      "The duplicate \"Steve Pirko\" is hidden from the people pickers; Steven Pirko is the one that stays",
    ],
  },
  {
    version: "0.109.3",
    date: "2026-08-20",
    changes: [
      "EIR role tags now work for people whose sign-in name differs from their email address — being tagged \"engineer\" left every gated field read-only for them",
      "Admin → EIR Roles marks the row for whoever is signed in using the same rule the gating uses, so the two can't disagree",
      "Admin → EIR Roles flags a row whose email column holds a name instead of an address — those grant nothing, silently",
    ],
  },
  {
    version: "0.109.2",
    date: "2026-08-20",
    changes: [
      "The duplicate \"David Phillips\" is gone from the Assigned dropdown for real this time — he was reaching it with only a name attached, and the previous two fixes both matched on email address",
      "A hidden account is now matched however its name is written — \"David Phillips\", \"Phillips, David\" or the address — while the real Dave Phillips keeps his place",
    ],
  },
  {
    version: "0.109.1",
    date: "2026-08-20",
    changes: [
      "The duplicate \"David Phillips\" is now gone from the filter bars too — the Assigned dropdown on a list builds its options from the tasks themselves, so it needed fixing separately from the directory",
    ],
  },
  {
    version: "0.109.0",
    date: "2026-08-20",
    changes: [
      "Disabled accounts no longer appear in the Assigned, Engineer, Watcher and @-mention pickers — leavers and duplicate accounts drop out on their own",
      "The duplicate \"David Phillips\" account no longer appears in Assigned, Watcher or @-mention pickers — only the real Dave Phillips does",
    ],
  },
  {
    version: "0.108.2",
    date: "2026-08-20",
    changes: [
      "When attachments stop working because your Microsoft sign-in needs refreshing, the message now says so and gives you a Sign in again button — instead of telling you to go and find an admin",
      "The admin instructions still show when the app genuinely is missing the SharePoint permission",
    ],
  },
  {
    version: "0.108.1",
    date: "2026-08-20",
    changes: [
      "Related projects on a task now actually save — they were being rejected by SharePoint every time, so the change was always undone",
      "Escape closes an open dropdown without closing the form behind it, so a half-filled New Task survives",
    ],
  },
  {
    version: "0.108.0",
    date: "2026-08-20",
    changes: [
      "Supply Chain gets FAITs — First Article Inspection Tests, reading and writing the same SharePoint list you already use",
      "Opens on the open ones, with filters for project, supplier and whoever it's sitting with, and a search across every field",
      "Work a FAIT through five cards — Part, Request, Inspection, Results, Sign-off — each with one Edit button that writes only what you changed",
      "FAITs now carry comments, watchers and attachments like the rest of ARC",
    ],
  },
  {
    version: "0.107.0",
    date: "2026-08-20",
    changes: [
      "A new EIR raised without a project reference now emails Sheila Horn asking her to add one",
      "Once a project reference is set, Glenn Terry and Brandon Mirto are asked to assign an engineer — and an EIR raised with a project already on it goes straight to them",
      "Each email says what happens next, so everyone can see where they sit in the chain",
      "Changing an EIR's project later doesn't re-send the request, and an EIR that already has an engineer is never chased for one",
    ],
  },
  {
    version: "0.106.1",
    date: "2026-08-20",
    changes: [
      "A sign-in problem you have to fix — an expired password, an account flagged at risk — now says so on the sign-in screen, once, instead of showing a wall of Microsoft error codes on every dashboard card",
      "The message tells you what to do about it, and keeps the code so you can quote it to IT",
    ],
  },
  {
    version: "0.106.0",
    date: "2026-08-20",
    changes: [
      "Engineering can create a project folder from ARC — New project folder on the Project Folders page",
      "The new folder is tagged with its project automatically, so files uploaded from a task on that project land in it straight away instead of going to Miscellaneous",
      "A project that already has a folder is marked as such and can't be given a second one",
    ],
  },
  {
    version: "0.105.0",
    date: "2026-08-19",
    changes: [
      "Yes/No and other short choices are now buttons you click, everywhere — no more opening a dropdown to answer a two-option question",
      "Covers Gray Market's Inspection Flag, Inspection Flag Updated, GM Notes Removed, In Circuit and Final Assy results and Testing Required, and the ECN's On Hold",
      "Lead Free (RoHS) on build requests is now a Yes/No pick instead of a checkbox",
      "Fields that were never answered stay that way — there's a Not set option, so opening a record and saving no longer answers a question for you",
    ],
  },
  {
    version: "0.104.0",
    date: "2026-08-19",
    changes: [
      "ECNs can be tied to a project — pick one when you raise the notice, or change it later from Edit Details",
      "The ECN list shows each notice's project and filters by it, and the filter is in the address bar so a filtered view can be shared",
      "The dashboard's ECN card now counts the notices on file, with the on-hold ones marked on the bar",
      "Picking a project on the dashboard narrows the ECN count with everything else, and clicking the card opens the list already filtered to it",
    ],
  },
  {
    version: "0.103.0",
    date: "2026-08-19",
    changes: [
      "Dropdowns close when you move to another field — no more clicking an empty part of the page to get rid of one",
      "Opening a dropdown closes any other one that was open, so filter bars stop stacking panels on top of each other",
      "Multi-select dropdowns (project, assigned, people) now have a Done button, since those stay open on purpose so you can tick several",
      "Tabbing past a dropdown closes it instead of leaving it open behind you",
    ],
  },
  {
    version: "0.102.0",
    date: "2026-08-19",
    changes: [
      "Gray Market requests and ECNs now have one Edit button per card instead of an Edit link on every other field — press it, change what you need in the box that opens, and Save changes",
      "Only the fields you actually touched get written, so two people working different parts of the same record don't overwrite each other",
      "Yes/No fields are now a labelled Yes or No to pick, rather than a checkbox you had to interpret",
      "Cancel really does cancel — nothing is saved until you press Save changes",
    ],
  },
  {
    version: "0.101.1",
    date: "2026-08-19",
    changes: [
      "The New ECN form no longer waves a duplicate Log# through if you hit Save before the existing numbers have loaded — it says to try again in a moment",
    ],
  },
  {
    version: "0.101.0",
    date: "2026-08-19",
    changes: [
      "Engineering gets ECNs — every Engineering Change Notice, reading and writing the same SharePoint list you already use",
      "Search covers the Detailed Description, so \"which ECN changed 711478?\" is a question you can answer by typing the part number",
      "Filter by stock disposition, whether the drawings are done, and whether a notice is on hold",
      "Raise a new ECN, then fill in the change, the disposition and the sign-off in place — each field saves on its own",
      "You type the Log# yourself, since a revision keeps the number of the notice it revises; the form won't let you reuse one",
      "Attach the marked-up drawing or the ECN form to a notice",
      "Comments on an ECN reach the person who submitted it and anyone you @-mention — ECNs have no watchers, and the page says so above the comment box",
    ],
  },
  {
    version: "0.100.0",
    date: "2026-08-19",
    changes: [
      "Engineering gets Where Am I? — the team's out-of-office calendar, reading and writing the same SharePoint list you already use",
      "On a computer it's a month grid: click a day to put yourself on it, click an entry to reword it, move it or take it off",
      "On a phone you get an upcoming agenda instead — Today, Tomorrow, then the days after, with who's out under each",
      "Away for a week? Set a Through date and it adds one entry per day for you, telling you how many before it saves",
      "Search matches names and reasons, so you can pull up one person's days out",
    ],
  },
  {
    version: "0.99.2",
    date: "2026-08-19",
    changes: [
      "Gray Market Requests really is under Supply Chain only now — v0.99.1 said so but the two files that remove it from Engineering didn't make it through the merge",
    ],
  },
  {
    version: "0.99.1",
    date: "2026-08-19",
    changes: [
      "Gray Market Requests now appears under Supply Chain only — it was also listed under Engineering, which made one list look like two features",
    ],
  },
  {
    version: "0.99.0",
    date: "2026-08-19",
    changes: [
      "Supply Chain joins ARC with Gray Market Requests — parts bought outside normal distribution, tracked from the request through purchasing, engineering test, inspection and production sign-off",
      "The request page lays the workflow out as five cards and every field saves on its own, so purchasing, engineering, inspection and production can each fill in their part without waiting for anyone",
      "Requests carry the full comment thread: @-mention someone and they're emailed and start watching, the same as a task or an EIR",
      "Attachments — supplier paperwork, photos, test results — drag straight onto the request",
      "The list opens on open requests with Open / Complete / All counts, filters for requestor and testing required, and a search that matches part numbers, POs and vendors",
      "New requests are numbered GMR_YYYY-### automatically, and whoever raises one watches it",
      "Gray Market Requests appears under both Supply Chain and Engineering, because both teams work the same list",
    ],
  },
  {
    version: "0.98.0",
    date: "2026-08-18",
    changes: [
      "Visit Reports has a month Calendar view — every visit on its day, with List / Calendar buttons under the top nav",
      "Click any day on the calendar to file a visit for that date, with the date already filled in; click a visit to open it",
      "Move through the months with the arrows, or jump back with Today; each visit carries a coloured dot for its customer status",
      "The RM, year, reason, status and search filters work the same on both views and travel with you when you switch",
      "The calendar is a desktop and large-tablet view — a seven-column month can't be read on a phone, so there it's hidden and a calendar link opens the list",
    ],
  },
  {
    version: "0.97.1",
    date: "2026-08-18",
    changes: [
      "Visit dates now match the SharePoint list — every visit was showing a day early",
      "Fixed the white boxes in the New/Edit forms on Visit Reports, EIRs and Test Sheets — those fields had never been styled and ignored the dark theme",
      "Editing a visit report now saves only what you changed, so correcting a typo on an older report no longer fails because of a regional manager who has since left",
      "The Visit Reports table shows 500 rows before it truncates, and says clearly when there are more rather than looking like entries are missing",
    ],
  },
  {
    version: "0.97.0",
    date: "2026-08-18",
    changes: [
      "Customer Service / Sales joins ARC with Visit Reports — the regional managers' record of customer visits, reading and writing the same SharePoint list the team already uses",
      "File a visit with New Visit Report: customer, RM, reason, date, customer status and summary, plus action items, product, city and state",
      "Everything edits in place on the report page, and photos or quotes can be dragged onto its Attachments card",
      "Filter by RM, year, reason or customer status and search every field at once — a filtered view can be shared as a link",
      "The RM picker lists the current managers plus anyone already on an existing report, so older reports keep whoever actually filed them",
      "Visit reports can't be deleted from ARC — a report is a record of something that happened, so correcting one is an edit",
    ],
  },
  {
    version: "0.96.1",
    date: "2026-08-18",
    changes: [
      "Customer Service / Sales joins ARC with Visit Reports — the regional managers' record of customer visits, reading and writing the same SharePoint list the team already uses",
      "File a visit with New Visit Report: customer, RM, reason, date, customer status and summary, plus action items, product, city and state",
      "Everything edits in place on the report page, and photos or quotes can be dragged onto its Attachments card",
      "Filter by RM, year, reason or customer status and search every field at once — a filtered view can be shared as a link",
      "The RM picker lists the current managers plus anyone already on an existing report, so older reports keep whoever actually filed them",
      "Visit reports can't be deleted from ARC — a report is a record of something that happened, so correcting one is an edit",
    ],
  },
  {
    version: "0.96.0",
    date: "2026-08-18",
    changes: [
      "You now automatically watch anything you create — tasks, EIRs, Operations tasks, panel orders, panel tasks, build requests and their parts — so you hear about comments and changes on your own work",
      "Assigning something to someone adds them as a watcher too, on the create form and on every later reassignment",
      "Being unassigned no longer stops you watching — use Unwatch when you want off a thread",
      "Comment threads now read in the order they were actually posted; comments from people in other time zones were being shuffled in among the rest",
      "Comment times are shown in your own local time whoever wrote them",
    ],
  },
  {
    version: "0.95.0",
    date: "2026-08-18",
    changes: [
      "EIR text now keeps its formatting when you save — paragraphs and line breaks were being collapsed into one run-on block",
      "You can bold, italicise, underline and make bulleted or numbered lists in an EIR's Description, Engineering Response and Where Used, with Ctrl+B / Ctrl+I / Ctrl+U",
      "Pasting from Word or Outlook into those fields keeps the formatting but drops the source's fonts and colours, so nothing lands unreadable on the dark theme",
      "A Description holding a checklist still uses the plain editor — checklist lines are text by design",
      "Drag files straight onto the Attachments card on a task or EIR — it highlights while you drag, and takes several files at once",
      "Picking multiple files with the Add file button now attaches all of them instead of just the first",
    ],
  },
  {
    version: "0.94.2",
    date: "2026-08-18",
    changes: [
      "Related Projects is now a searchable dropdown instead of a list of pills — open it and type to find the project rather than reading through every one",
      "This applies both on the task form and in the task detail sidebar, where the projects on the task stay above it as chips that open the project",
      "You can now take a project OFF a task from the detail sidebar — untick it in the dropdown; before this the sidebar could only add",
      "The New/Edit Task form shows each related project as a chip with its own ✕, and leaves the task's parent project out of the list",
    ],
  },
  {
    version: "0.94.1",
    date: "2026-08-18",
    changes: [
      "The User Manual now covers Quality Control — how the Digital QC and Ignition QC Defect Logs work, picking a product family, adding and editing entries, filtering and sorting, and the Pyrometer serial tiles",
      "The User Manual now covers the Coils department's Potting Sample Log, including the out-of-limit alert email and the Spec Limits / PSR Notification List screens",
      "The manual's Quick start and Dashboard sections now list every department that's live, instead of showing Panels, Operations, Coils, and Quality Control as coming soon",
      "Fixed the \"new version of ARC is available\" banner showing an older version number than the footer",
    ],
  },
  {
    version: "0.94.0",
    date: "2026-08-17",
    changes: [
      "Added the Coils department's Potting Sample Log — operators log a sample's date, volume, and weight, with today's date and a volume of 125 filled in by default",
      "A saved sample outside the spec limits automatically emails the Coil PSR Notification List with the entry's values and the current limits",
      "Any signed-in user can edit the Lower/Upper Spec Limit and manage the PSR Notification List from a \"Manage lists\" menu on the Potting Sample Log page, same as Teradyne's reference lists",
    ],
  },
  {
    version: "0.93.2",
    date: "2026-08-17",
    changes: [
      "Added the Ignition QC Defect Log, with 36 product families each backed by their own live SharePoint list",
      "Ignition QC has the same add/edit form, all-fields filter, sortable columns, and hoverable Comments icon as Digital QC",
      "Ignition QC entries resolve each SharePoint list's actual column names before loading or saving",
      "The About page now documents the Ignition QC view, hook, API, and 36 SharePoint lists",
      "The Ignition QC Defect Log card on the Dashboard now links to the real page instead of showing \"Coming soon\"",
      "Digital QC and Ignition QC now show the product-family buttons full width first; picking one opens that family's table and a \"Change product family\" button brings the buttons back",
    ],
  },
  {
    version: "0.93.1",
    date: "2026-08-14",
    changes: [
      "Digital QC now has a live product-family selector with family-specific records and a form for adding defect entries",
      "Digital QC forms now include Comments, StartSN, EndSN, To RP, and Other, with numeric fields defaulting to 0",
      "Digital QC entries resolve each SharePoint list's actual column names before loading or saving",
      "Digital QC lists can now be filtered across all fields and sorted by any data column",
      "Comments now appear as a hoverable icon in the list and as a larger multiline field at the bottom of the form",
      "The Physical Damage label is corrected in the form while preserving the existing SharePoint column name",
      "The QC department now includes a working Digital QC page backed by live SharePoint product-family lists",
      "Pyrometer now shows the latest EndSN used this calendar month for each tracked Old Material number",
      "The About page now documents the Digital QC views, hook, API, 18 SharePoint lists, and shared data shape",
    ],
  },
  {
    version: "0.91.1",
    date: "2026-08-14",
    changes: [
      "Fixed the Assigned filter finding none of your tasks — your sign-in spells your address with capitals while SharePoint stores it lowercase, and the two weren't being treated as the same person",
      "This also fixes the list opening empty on \"Assigned to me\", and the same problem on the Created By filter and the Operations task list",
      "Someone assigned under two spellings of their name is now one entry in the dropdown that finds all of their tasks",
      "Filter links shared before this fix still work",
    ],
  },
  {
    version: "0.91.0",
    date: "2026-08-14",
    changes: [
      "Every date in the app is now picked from a calendar instead of typed — click the field, click the day",
      "This ends the save errors when entering a date: a typed date briefly looked like the year 0002 while you were still typing it, and that was being sent to SharePoint",
      "Dates now read as \"May 1, 2026\" rather than 2026-05-01, with Today and Clear shortcuts and arrow-key navigation",
    ],
  },
  {
    version: "0.90.0",
    date: "2026-08-14",
    changes: [
      "Fixed tasks refusing to save with \"Invalid request\" whenever a label was picked — creating or editing a labelled task works again",
      "A task now takes one label instead of several, which is all the SharePoint list has ever been able to store; picking a label replaces the current one",
      "Existing tasks keep the label they already have",
    ],
  },
  {
    version: "0.89.3",
    date: "2026-08-14",
    changes: [
      "Fixed \"Couldn't save changes — reverted. Graph 404 Not Found\" when typing a date: the field saved after the first digit of the year, sending a year like 0002 that SharePoint can't store",
      "Date fields now wait for a real year before saving, so you can type the whole date without an error",
      "Every date field in the app now refuses years before 1900 or after 2999 instead of accepting a typo",
    ],
  },
  {
    version: "0.89.2",
    date: "2026-08-14",
    changes: [
      "An EIR's LTB Date is now a Supply Chain field once the EIR is submitted — anyone can still enter one on the New EIR form, but only Supply Chain can change it afterwards",
      "The locked field shows a padlock and says who can edit it, instead of just refusing to change",
      "The EIR Roles admin page now lists LTB Date among what the Supply Chain role unlocks",
    ],
  },
  {
    version: "0.89.1",
    date: "2026-08-14",
    changes: [
      "A task's Assigned field is now a dropdown with a search box — type a few letters to find someone instead of scanning a wall of names",
      "Watchers changed the same way on tasks, EIRs, build requests, build request parts, panel orders and panel tasks, so every people field in the app now works alike",
      "The people already picked stay visible as chips you can remove one at a time",
      "Anyone already on an item still appears in the list even if they've since dropped out of the staff directory",
    ],
  },
  
  {
    version: "0.89.0",
    date: "2026-08-11",
    changes: [
      "Admin → EIR Roles: adding someone is now a search over people already in the system — pick a name and their email fills itself in, instead of typing an address that has to match exactly",
      "Someone already on the roles list is no longer offered a second time, which used to create a duplicate row whose roles silently did nothing",
      "If the staff directory can't be loaded, the page says so and still lets an admin enter an email by hand rather than leaving them stuck",
      "The EIR Roles page now spells out what each role unlocks — Engineer covers Engineering Response and Technical Priority, Supply Chain covers Buyer Code, Risk Part and Risk Part Level — and states plainly that every other EIR field stays open to everyone",
      "EIR Roles is now linked from the Panel Projects admin page too, so it's reachable from every page in the Admin Center",
    ],
  },
  {
    version: "0.88.2",
    date: "2026-08-11",
    changes: [
      "An EIR's Assigned engineers is now a dropdown with a search box — type a few letters to find someone instead of hunting through every name in the company",
      "The people already assigned stay visible as chips you can remove individually, and anyone currently assigned still appears in the list even if they've since left the staff directory",
    ],
  },
  {
    version: "0.88.1",
    date: "2026-08-11",
    changes: [
      "Naming a pasted screenshot now handles a name pasted in from somewhere else: a line break or tab inside it reads as a space, so \"pump curve.png\" comes out as you'd expect instead of \"pumpcurve.png\"",
      "Stray invisible characters in a typed name are dropped silently rather than leaving a stray dash in the filename",
      "Internal: the filename module no longer stores those invisible characters in its own source, which had made the file unreadable to code review",
    ],
  },
  {
    version: "0.88.0",
    date: "2026-08-11",
    changes: [
      "Uploads now go up to 250 MB instead of 4 MB — a big drawing, a photo set or a short video attaches like any other file; anything over about 4 MB is sent in chunks, so it just takes longer rather than being refused",
      "Paste a screenshot straight into a comment with Ctrl+V — take it with Win+Shift+S and paste",
      "Pasting a screenshot now asks you to name it before it attaches, instead of silently filing it away as screenshot-date-time.png; Cancel discards the paste instead of attaching it",
      "The named screenshot uploads to the task's SharePoint project folder like any other attachment, not as a picture pasted into the comment itself",
      "Ctrl+V also works in the Attachments card — click the card first so it has focus, then paste",
      "Naming a file the same as one already in the project folder no longer overwrites it — it's saved as name (2).ext instead",
      "Copying cells from Excel or text from Word still pastes as text, not as a picture of it",
      "A failed large upload no longer leaves a half-written file behind, and a dropped chunk is retried before the upload gives up",
    ],
  },
  {
    version: "0.87.0",
    date: "2026-08-11",
    changes: [
      "Comments now email whoever the item is assigned to as well as its watchers, whether or not anyone was @-mentioned — an update on a task, EIR, Operations task, build request, panel order or panel task no longer reaches only the people tagged in it",
      "The email says why it arrived: mentioned, assigned to you, or watching",
      "Build request parts don't have an Assigned field, so comments on a part still go to its watchers and anyone mentioned",
    ],
  },
  {
    version: "0.86.0",
    date: "2026-08-03",
    changes: [
      "Saving a task edit now closes the form straight away instead of waiting on SharePoint \u2014 the change was already showing on the page behind it",
      "Checking or unchecking a box by editing the description text now records your name and the time, the same as clicking the checkbox does; a timestamp left over from an earlier click no longer contradicts the box beside it",
      "Saving a task you didn't change no longer rewrites its due date, which was a wasted write on every save and could shift the date a day",
    ],
  },
  {
    version: "0.85.0",
    date: "2026-08-03",
    changes: [
      "If you don't have permission to send notification email, posting a comment now tells you so and names who wasn't notified, instead of looking like it worked \u2014 the message says to ask IT for Send As on the notifications mailbox",
      "The same message appears when a change alert can't be sent, and an ordinary send failure (a network blip, a bad address) is reported separately so it isn't mistaken for a permissions problem",
      "Either way the comment or change is still saved \u2014 the message says so, so nothing gets retyped",
    ],
  },
  {
    version: "0.84.0",
    date: "2026-08-03",
    changes: [
      "Selecting text in a form no longer closes the window and loses what you typed \u2014 dragging past the edge of a dialog to highlight (backwards or forwards) used to be read as clicking outside it",
      "Indent a checklist line with Tab to make it a sub-task of the item above it; Shift+Tab outdents, and the parent shows how many of its sub-tasks are done",
      "Filters now survive switching between List and Kanban, in both directions and for Operations tasks too \u2014 the Assigned filter no longer snaps back to just your own tasks",
      "The @-mention list reaches everyone who matches instead of stopping at six, scrolls with the arrow keys, and says when there are more matches to narrow down; the comment edit box got the same fix",
      "Task edits show up immediately and the save no longer waits on one round-trip per changed field; a failed write rolls back and tells you",
      "Single-select dropdowns no longer show checkboxes, which promised you could tick several",
      "The Report Issue description box grows as you type, and its window scrolls instead of pushing Send off-screen",
      "Report Issue now sends every captured console error rather than trimming the list, and shows them in full instead of cut off",
    ],
  },
  {
    version: "0.83.0",
    date: "2026-08-03",
    changes: [
      "Every dropdown in every form now has a search box — Status, Priority, Category, Parent Project, Parent Task, EIR request type and buyer code, Operations task type and location, Panel task type, Build Request type, lead time, sample phase, part type and disposition, and the project picker when promoting an EIR",
      "Type to filter instead of scrolling: picking a project out of a long list no longer means hunting through it",
      "Fields that must always hold a value (a task Status, an EIR request type) no longer offer a way to empty them by mistake",
    ],
  },
  {
    version: "0.82.3",
    date: "2026-07-30",
    changes: [
      "Cleaner top half on the Drawing Work Sheet: the underline is gone from any field that already has a value, and stays only on the fields you fill in by hand",
    ],
  },
  {
    version: "0.82.2",
    date: "2026-07-30",
    changes: [
      "Bigger type on the Drawing Work Sheet's top three sections, using up the extra height the blank lines didn't need — the change history keeps its smaller type so its columns still fit",
      "More space above each of the sheet's three section rules, so it sits better on the page",
    ],
  },
  {
    version: "0.82.1",
    date: "2026-07-30",
    changes: [
      "The print dialog for a Drawing Work Sheet now opens as soon as the sheet is ready instead of after a fixed pause",
      "A drawing with a long change log no longer pushes the panel past the screen: the header stays put — so the Work Sheet button is always reachable — and the change log scrolls inside it",
      "Delete and Edit details stay pinned at the bottom of the panel for the same reason",
    ],
  },
  {
    version: "0.82.0",
    date: "2026-07-30",
    changes: [
      "New Work Sheet button on a CAD drawing prints the Drawing Work Sheet (FORM #E006) on 8.5 × 11, filled in from the register and ready to accompany the drawing",
      "The printed sheet includes what the old form left off — the Entered By and By initials, and the second half of the change history (revisions 9–16); all sixteen slots print, numbered",
      "Prototype / Preliminary / Production, the checked-approved, entered-in-system and to-mylar dates, and the whole Print Distribution block print as blank ruled lines to complete by hand",
    ],
  },
  {
    version: "0.81.2",
    date: "2026-07-30",
    changes: [
      "Dropped the \"Entry name (built automatically)\" box from the Teradyne entry form — it only repeated the product and defective parts you'd just entered; the name is still built for you when you save",
    ],
  },
  {
    version: "0.81.1",
    date: "2026-07-30",
    changes: [
      "The Teradyne clock-number list now shows just the numbers — the name appeared twice, once in each box, and the Employee field beside it already says who it is",
    ],
  },
  {
    version: "0.81.0",
    date: "2026-07-30",
    changes: [
      "On a Teradyne log entry you can now pick the clock number as well as the name, and each fills the other in — pick a person and their number appears, pick a number and their name appears",
      "Clock numbers read as \"#Clock · Name\" in their own list, so you can find someone by number without knowing the spelling of their name",
      "Clearing either the name or the clock number clears both, since they're two ways of naming the same person",
    ],
  },
  {
    version: "0.80.1",
    date: "2026-07-30",
    changes: [
      "Signing back in after a timeout now works on the first try — one password prompt puts the whole page back, instead of leaving a row of red \"couldn't load\" errors that had to be cleared with repeated Retry clicks",
      "When your sign-in expires you now get the sign-in screen, which says what happened and that nothing has been lost, rather than the app half-loaded behind a warning banner",
      "Sign-in problems are explained in plain words instead of the raw Microsoft error text",
    ],
  },
  {
    version: "0.80.0",
    date: "2026-07-30",
    changes: [
      "Change-log entries on a drawing can now be corrected, not just added — hover a row and use the pencil; clearing all three values empties that slot and frees it for reuse",
      "CAD drawings now carry By, Entered By and Software, which work like drop-downs built from the values already in use while still letting you type a new one — a new value becomes a choice for everyone once saved",
      "Removed the New Drawing field from the add and edit forms for CAD drawings; existing values still show on the drawing's panel",
      "A task's project reference now shows read-only directly under the task title, so which project a task belongs to no longer needs hunting for",
    ],
  },
  {
    version: "0.79.0",
    date: "2026-07-29",
    changes: [
      "Anyone can now correct a Teradyne log entry, not just admins — deleting one is still admin-only, since an edit leaves a corrected record where a delete leaves nothing",
      "You can find yourself in the Employee box by typing either your name or your clock number; each person now reads as \"Name · #Clock · Work centre\"",
    ],
  },
  {
    version: "0.78.0",
    date: "2026-07-29",
    changes: [
      "Fixed the CAD Drawings tab showing empty rows — CAD stores its drawing title, CAD number, dates and size under different column names from the other registers, and the app was looking for the wrong ones",
      "Each register now shows its own columns: CAD has a drawing number and a separate CAD number, completed and drawing dates; CCC and CEC keep part number and description; Sketches keeps its sketch number and Ventura reference",
      "Recording a change updates whichever revision and date columns that particular register uses",
      "Searching a register now covers every field it actually has, including its ECNs",
    ],
  },
  {
    version: "0.77.0",
    date: "2026-07-29",
    changes: [
      "The Dashboard's Drawing File Logs and Teradyne Log cards now describe what they hold instead of showing a count — neither is \"open work\", so a running total said little",
      "The Dashboard loads faster as a result: it no longer pulls the drawing and Teradyne registers just to put a number on a card",
    ],
  },
  {
    version: "0.76.1",
    date: "2026-07-29",
    changes: [
      "CAD Drawings now appears as the fourth tab on Drawing File Logs",
    ],
  },
  {
    version: "0.76.0",
    date: "2026-07-29",
    changes: [
      "New under Engineering: Drawing File Logs — CCC Drawings, CEC Drawings and Engineering Sketches as tabs on one screen, with CAD Drawings to follow",
      "Click any drawing for its full record and its change log — the revisions and ECNs that SharePoint keeps spread across 48 columns, shown as a readable table",
      "Search finds a drawing by its ECN as well as by number, part number or description, so you can ask which drawing a change notice affected",
      "Admins can add drawings, edit details, and record a change — which also updates the drawing's current revision",
      "Recording a change is refused, with an explanation, once a drawing's sixteen change slots are used, rather than overwriting the oldest entry",
      "Engineering Sketches is shown with its own columns and no change log, because the list genuinely doesn't have one",
    ],
  },
  {
    version: "0.75.1",
    date: "2026-07-29",
    changes: [
      "Adding, editing and deleting a CSA listing is now blocked for non-admins at the point of saving as well as in the UI, so the restriction holds however the app grows",
    ],
  },
  {
    version: "0.75.0",
    date: "2026-07-29",
    changes: [
      "New under Engineering: CSA Listings — the register of Altronic's CSA certification files, with the products and part numbers each file covers, when it was certified, and its history",
      "Certificates and supporting documents attach to a listing",
      "One search box covers everything including the long fields, so you can find a file by a part number listed inside it — not just by file number or product",
      "Adding, editing and deleting listings is limited to admins, since these are compliance records; reading and searching are open to everyone",
      "A CSA Listings card on the Dashboard shows how many files are on record",
    ],
  },
  {
    version: "0.74.0",
    date: "2026-07-28",
    changes: [
      "Admins can now pull up a past year on the Teradyne Log (five years back) — so an entry made in late December can still be corrected in January instead of disappearing on the 1st",
      "While a past year is showing, the page says so and offers a one-click way back to the current year; new entries are still logged against today's date",
      "Everyone else continues to see the current year only",
    ],
  },
  {
    version: "0.73.0",
    date: "2026-07-28",
    changes: [
      "Removed the year picker from the Teradyne Log — it shows the current year, and the header says so; older entries are read in SharePoint where the reporting lives",
    ],
  },
  {
    version: "0.72.2",
    date: "2026-07-28",
    changes: [
      "Removed the \"loading the slow way\" notice from the Teradyne Log — the entries shown were always the year you picked, so it flagged a fault where there wasn't one",
      "The log stops re-trying a filter SharePoint has already refused, saving a wasted request on every load",
    ],
  },
  {
    version: "0.72.1",
    date: "2026-07-28",
    changes: [
      "Fixed the Teradyne Log loading every row instead of just the chosen year — the date filter sent to SharePoint was malformed, so it was being rejected",
      "The \"loading the slow way\" notice no longer blames a missing column index (wrong below 5,000 rows) — it now shows exactly what SharePoint said, so the real cause is visible",
    ],
  },
  {
    version: "0.72.0",
    date: "2026-07-28",
    changes: [
      "The Teradyne Log now opens on the current year instead of loading every entry — with the legacy history imported the list runs past 16,000 rows, and pulling all of it made the page slow for no benefit",
      "Added a Year picker: any of the last five years, or All years when you really need the archive. The year is part of the link, so a shared URL opens on the same year",
      "The Dashboard's Teradyne card now counts entries logged this year (it used to say \"last 30 days\", which would have quietly undercounted each January)",
      "Reference lists still check every year before letting you delete a product, employee or remark — so a row used only by legacy entries can't be removed",
      "If SharePoint can't filter the log by year, the app says so and names the fix instead of just being slow",
    ],
  },
  {
    version: "0.71.0",
    date: "2026-07-28",
    changes: [
      "Editing and deleting Teradyne log entries is now limited to admins — anyone signed in can still add an entry",
      "Non-admins no longer see an Actions column on the log, with a note under the table explaining who to ask when something needs correcting",
      "Operator notes now show in the table under Defective Parts, so everyone can read them without opening an entry",
    ],
  },
  {
    version: "0.70.0",
    date: "2026-07-28",
    changes: [
      "\"Old SAP Number\" on a Teradyne log entry is now \"Altronic Part Number\"",
      "The log table gives the SAP number and the Altronic part number their own columns, instead of showing whichever one was filled in under a single \"SAP\" heading",
      "Searching the log still matches both numbers, and the manual finds the field under either its old or new name",
    ],
  },
  {
    version: "0.69.1",
    date: "2026-07-28",
    changes: [
      "The Dashboard's Teradyne Log card no longer shows an empty status bar reading \"Nothing active right now\" — the log is a record of what happened, not open work with statuses",
    ],
  },
  {
    version: "0.69.0",
    date: "2026-07-28",
    changes: [
      "Clock numbers on a Teradyne log entry are now view-only — they fill in from the employee you pick and are maintained in one place, under Manage lists → Employees",
      "If a picked employee has no clock number, the entry now says so instead of showing an empty box",
      "Teradyne Remarks now show their remark number, and you enter one when adding a remark",
      "A remark's number can be corrected later with the pencil, and remarks without a number are clearly marked",
    ],
  },
  {
    version: "0.68.2",
    date: "2026-07-28",
    changes: [
      "Clearer wording when a Teradyne log entry is missing its product — the message no longer just repeats the dropdown's own \"Pick a product\" text",
    ],
  },
  {
    version: "0.68.1",
    date: "2026-07-28",
    changes: [
      "Teradyne Log now handles its real size (~1,470 entries and growing): the table shows the newest 200 matching entries with a \"Show all\" button underneath, so searching and filtering stay quick",
      "Filters, the entry count and the board totals still cover the whole log — only the rows drawn on screen are limited",
      "The log loads in fewer round trips from SharePoint",
    ],
  },
  {
    version: "0.68.0",
    date: "2026-07-28",
    changes: [
      "New under Operations: the Teradyne Log — board test failures off the Teradyne / Spea stations, as a filterable table with a form for adding and editing entries",
      "Filter the log by Product, Remark or Employee, or search across everything including SAP numbers and operator notes; the filters live in the URL so you can share exactly what you're looking at",
      "An entry's name is built for you as \"Product - Defective Parts\" and previewed as you type, so it can never drift from the fields it's made of",
      "Picking an employee fills in their clock number automatically, and you can still override it",
      "New \"Manage lists\" menu on the Teradyne Log for editing its three lookup lists — Employees, Products and Remarks — with no admin rights needed",
      "Each lookup row shows how many log entries use it, and rows still in use can't be deleted, so past entries can't be broken by tidying up",
      "A Teradyne Log card on the Dashboard shows how many entries were logged in the last 30 days",
    ],
  },
  {
    version: "0.67.1",
    date: "2026-07-28",
    changes: [
      "Fixed the \"session expired\" screen that could block sign-in: a stale session no longer takes over the whole page or signs you out — the app just loads",
      "If a request does find your Microsoft sign-in has gone stale, you now get a banner at the top instead, with a \"Sign in again\" button that reloads the page's data in place (and a × to dismiss it)",
      "Attachment and site-user calls that SharePoint rejects no longer make the whole app claim your session expired — they show the existing \"attachments unavailable\" notice on their own",
      "A freshly completed sign-in no longer briefly reports itself as expired",
    ],
  },
  {
    version: "0.67.0",
    date: "2026-07-23",
    changes: [
      "You can now edit your own older / imported comments across every area (Engineering, EIRs, Operations, Build Requests, Panels) — the Edit pencil now recognizes a comment as yours by your name as well as your email, so comments carried over from the previous system are editable too",
    ],
  },
  {
    version: "0.66.0",
    date: "2026-07-20",
    changes: [
      "The About page now shows a live \"Staff directory\" status — how many people the assign / @-mention pickers loaded from the company directory, or the exact reason it couldn't — so a \"can't see certain people\" problem is no longer invisible",
      "Added a \"Retry / grant access\" button there that re-requests directory access without a full sign-out: it recovers a session that predates the permission, and pops the Microsoft consent prompt if User.ReadBasic.All still needs admin approval",
      "If the directory ever comes back empty, the app now retries it shortly after instead of caching the empty result for hours, so the pickers recover on their own once access is fixed",
    ],
  },
  {
    version: "0.65.1",
    date: "2026-07-20",
    changes: [
      "The assign / @-mention people list now draws from the whole company directory (all Entra users, external guests excluded) instead of a specific group — simpler and always current",
    ],
  },
  {
    version: "0.65.0",
    date: "2026-07-20",
    changes: [
      "You can now assign or @-mention anyone at Altronic — the person pickers and mention dropdown list the whole staff directory, not just people already on an item",
      "Picking someone the app has never seen wires up their SharePoint access automatically the first time you assign or mention them, so it just works",
      "Until IT enables the staff directory, the pickers safely fall back to people already known to the app — nothing breaks in the meantime",
    ],
  },
  {
    version: "0.64.1",
    date: "2026-07-17",
    changes: [
      "Detail pages now show which section you're in at the top — a labelled chip (Engineering Tasks, EIRs, Build Requests, Panel Orders, Panel Tasks, Operational Tasks, Test Sheets) next to the Back button, and clicking it jumps straight to that section's list",
    ],
  },
  {
    version: "0.64.0",
    date: "2026-07-17",
    changes: [
      "New Panel Tasks feature in the Panels department — track drawings, SOOs, quotes, and admin work from the new Panels menu entry and Dashboard card",
      "Each panel task has a status (Pending/In Process/On Hold/Complete), a task type, an assignee, a project reference, watchers, attachments, comments with @-mentions, and a Description that supports checklists",
      "Status pills (Open = not Complete), project/assignee/search filters, and a 'mine' view from the Dashboard card (your tasks = assignee or watcher)",
      "Status changes, assignee changes, comments, and checklist toggles on panel tasks send the same email alerts as everywhere else",
    ],
  },
  {
    version: "0.63.0",
    date: "2026-07-17",
    changes: [
      "If a change you make ever fails to save to SharePoint, ARC now emails you a copy of exactly what you entered plus the reason it failed — so your work is never silently lost, even when a save can't go through",
      "The recovery email includes the specific fields or comment text you typed and plain-language guidance on what to do next",
    ],
  },
  {
    version: "0.62.1",
    date: "2026-07-17",
    changes: [
      "Saves and loads now automatically wait out SharePoint throttling and brief network blips — the app retries in the background (honoring SharePoint's requested wait time) instead of failing and reverting your edit",
      "Creates and emails never auto-retry after a network drop, so a hiccup can't double-post an item or double-send a notification",
    ],
  },
  {
    version: "0.62.0",
    date: "2026-07-17",
    changes: [
      "New Panels department: Panel Orders — track panel sales orders (status, sales/purchase order numbers, customer, engineer, watchers) from the new Panels menu and Dashboard card",
      "Panel order detail page with inline editing, comments with @-mentions, file attachments, and Order Notes that support checklists (who/when stamps + email alerts included)",
      "Status pills (Open = not Shipped), project/engineer/search filters, and a 'mine' view from the Dashboard card (your orders = engineer or watcher)",
      "Two new admin pages: Panel Projects (/admin/panel-projects) manages the project reference numbers orders pick from; Panel User Roles (/admin/panel-roles) tags panel team members with roles for future field-level permissions",
      "Status changes, engineer changes, comments, and checklist toggles on panel orders send the same email alerts as other departments",
    ],
  },
  {
    version: "0.61.1",
    date: "2026-07-17",
    changes: [
      "@-mentioning someone now shows them in the watchers list immediately — no more waiting on the SharePoint save and list refresh (applies to tasks, Operations tasks, EIRs, and build requests + parts)",
    ],
  },
  {
    version: "0.61.0",
    date: "2026-07-17",
    changes: [
      "Checking or unchecking a Description checklist box now emails the item's watchers and assigned people — the email names the item and whether it was checked (✓) or unchecked (✗)",
      "Works on Engineering tasks, Operations tasks, and EIRs; as always, you're never emailed for your own action",
    ],
  },
  {
    version: "0.60.1",
    date: "2026-07-17",
    changes: [
      "Checking a checklist box is now instant — no confirmation pop-up; your name and the time are still recorded next to the item",
      "Unchecking a checklist box now asks \"Are you sure?\" and records who unchecked it and when (✗ stamp), instead of silently clearing the record",
    ],
  },
  {
    version: "0.60.0",
    date: "2026-07-17",
    changes: [
      "Checking a Description checklist box now records who checked it and when, shown in small print next to the item (works on Engineering tasks, Operations tasks, and EIRs)",
      "Checklist boxes now ask \"Are you sure?\" before checking or unchecking, so an accidental click doesn't record a false check or wipe an existing record",
    ],
  },
  {
    version: "0.59.4",
    date: "2026-07-17",
    changes: [
      "User Manual now fully documents build request notifications — part comments going to the part's own watchers, Engineer Assigned and Part Status alerts, the requestor's role as a recipient, and which edits deliberately stay quiet",
    ],
  },
  {
    version: "0.59.3",
    date: "2026-07-16",
    changes: [
      "Fix the Build Request detail sidebar spilling its fields outside the card when a project chip was long (same latent fix applied to the Task and Operations detail sidebars)",
    ],
  },
  {
    version: "0.59.2",
    date: "2026-07-16",
    changes: [
      "When you don't have access to another team's SharePoint site, the Dashboard now shows a friendly note in that team's section (naming the site to request access to) instead of a scary red error — and reassures you the rest of ARC still works",
    ],
  },
  {
    version: "0.59.1",
    date: "2026-07-16",
    changes: [
      "Fix the part print dialog opening before the page finished loading (it was snapshotting the loading screen)",
    ],
  },
  {
    version: "0.59.0",
    date: "2026-07-16",
    changes: [
      "Lead Free (RoHS) build requests now show a green Lead Free flag on the list and detail pages",
      "Each build request part has a Print part button — a printer-friendly page for the production floor with quantities, drawings, WO No, process selections, checklist state, and a large Lead Free warning banner when applicable",
      "Removed the Product field from the build request header — parts already carry the product details",
    ],
  },
  {
    version: "0.58.1",
    date: "2026-07-16",
    changes: [
      "You now always appear in the people filter dropdowns (Assigned, Engineer, Requestor, Created By) on every list, even before you're on any item — so a Dashboard \"Mine\" click-through visibly shows who it's filtered to",
      "Clicking the Build Requests card in Mine scope now shows a clear \"Showing your build requests\" banner with a Show-all button, and correctly matches the card's count (requests you made OR are the engineer on)",
    ],
  },
  {
    version: "0.58.0",
    date: "2026-07-16",
    changes: [
      "New: Build Requests — the full workflow from the old Power Apps dashboard, now in ARC (Engineering menu → Build Requests, plus a Dashboard card)",
      "Each request gets an auto-assigned BR number and carries status, type, lead time, requestor, engineer, and customer info, with any number of parts underneath",
      "Parts expand in place to edit everything inline — WO No, Part Status, Assembly/Operations/Testing — with the PCB data-package checklist on PCB parts and the harness checklist on Harness parts",
      "Comments work at two levels: on the request and on each individual part, each with @-mentions, watchers, emails, and attachments — part mentions email a link that opens the request with that part expanded",
      "Searching a part number finds its build request, and old comments migrated from Power Apps keep their @-mentions working",
    ],
  },
  {
    version: "0.57.2",
    date: "2026-07-16",
    changes: [
      "The Dashboard's load-error banner now names exactly which data source failed (and why), with a Retry button that refetches just the failed ones — no more full-page refresh guessing",
    ],
  },
  {
    version: "0.57.1",
    date: "2026-07-16",
    changes: [
      'Rewrite the search box placeholder in plain language ("Search anything — add words to narrow")',
    ],
  },
  {
    version: "0.57.0",
    date: "2026-07-16",
    changes: [
      "Fix the search box freezing the app — typing is now instant, with results updating a beat after you stop typing",
      "Search now looks at every field on an item (people, projects, statuses, part numbers, comments, dates), on every list — Tasks, EIRs, Operations Tasks, Test Sheets",
      "Search multiple keywords by separating them with spaces (each must match somewhere), and use \"double quotes\" for an exact phrase",
      "Loading messages are now themed for what we do: Sparking, Arcing, Cranking, Priming, Firing up…",
    ],
  },
  {
    version: "0.56.0",
    date: "2026-07-16",
    changes: [
      "Everything now updates instantly on screen instead of waiting for SharePoint: admin lists (Admins, EIR Roles, both Project Logs), the Operations task Project Ref and Equipment pickers, and attachment deletes all apply immediately and quietly revert if the save fails",
      "Changing an Operations task's Project Ref or Equipment now offers Undo in the confirmation toast, matching Engineering tasks",
    ],
  },
  {
    version: "0.55.0",
    date: "2026-07-15",
    changes: [
      "Mentioning someone who's never been assigned to or watched anything now adds them as a watcher — before, they'd get the mention email but the watcher add was silently skipped",
      "The @-mention dropdown now also lists every admin, so brand-new people show up in the picker at all",
      "Editing a comment now has the same @-mention picker as posting a new one, so mentions added during an edit actually notify and auto-watch that person",
    ],
  },
  {
    version: "0.54.3",
    date: "2026-07-15",
    changes: [
      "Editing a comment to add a new @-mention now adds that person as a watcher too, on tasks, EIRs, and Operations tasks alike (previously this only happened when posting a brand-new comment)",
    ],
  },
  {
    version: "0.54.2",
    date: "2026-07-15",
    changes: [
      "Operations tasks now show both the task number and the title on the list, board, and detail views (previously only one showed, hiding the other)",
    ],
  },
  {
    version: "0.54.1",
    date: "2026-07-15",
    changes: [
      "Simplify the Add admin form to just an email address — the name shown in the table is always derived from the email",
    ],
  },
  {
    version: "0.54.0",
    date: "2026-07-15",
    changes: ["Admins can now add and edit a description for each Operations project"],
  },
  {
    version: "0.53.2",
    date: "2026-07-15",
    changes: [
      "Fix Operations tasks still not showing the assigned person — the field wasn't requested from SharePoint at all",
    ],
  },
  {
    version: "0.53.1",
    date: "2026-07-15",
    changes: ["Fix Operations tasks not showing the assigned person's name"],
  },
  {
    version: "0.53.0",
    date: "2026-07-15",
    changes: [
      "Added Operations Tasks — the second department wired into ARC. Same List/Kanban/Detail flow as Engineering Tasks (comments, @-mentions, watchers, checklists, attachments), backed by the Operations Task List and Operations Projects on the Altronic_PMO site, with a single-person Assigned picker plus new Task Type, Location, and Equipment fields.",
      "Added an admin page for managing Operations Projects at /admin/operations-projects.",
      "The Dashboard's Operational Tasks card and the Departments menu's Operations group now link to the real Operations task list instead of showing \"Coming soon.\"",
    ],
  },
  {
    version: "0.52.0",
    date: "2026-07-15",
    changes: [
      "Fixed the app going blank/showing all-zero counts after sitting open a long time — a stale sign-in session is now detected automatically and signs you out to the sign-in page so a fresh sign-in brings your real data back, instead of silently rendering everything as empty.",
      "The Dashboard now shows a warning banner instead of silently showing \"0\" everywhere when part of it fails to load.",
    ],
  },
  {
    version: "0.51.1",
    date: "2026-07-14",
    changes: [
      "Fixed a new task briefly showing \"Task not found\" right after creation, before its detail page loaded — most noticeable when connected to real SharePoint rather than demo data.",
    ],
  },
  {
    version: "0.51.0",
    date: "2026-07-14",
    changes: [
      "Task and EIR descriptions now support custom checklists — click \"Turn into checklist\" while editing, or type \"- [ ] item\" / \"- [x] item\" lines yourself, and check items off directly from the detail page.",
    ],
  },
  {
    version: "0.50.3",
    date: "2026-07-14",
    changes: [
      "The User Manual TOC's scrollbar is now hidden — it still scrolls the same way, just without a visible bar cluttering the small panel.",
    ],
  },
  {
    version: "0.50.2",
    date: "2026-07-14",
    changes: [
      "The User Manual's table of contents now scrolls on its own when the section list is taller than your window, instead of relying on scrolling the whole page to reach the bottom entries.",
    ],
  },
  {
    version: "0.50.1",
    date: "2026-07-14",
    changes: [
      "\"Notify everyone again\" on an edited comment now also reaches anyone who was @-mentioned in the comment's previous version, not just people mentioned in the edited text.",
      "Documented \"Notify everyone again\" in the User Manual's notifications reference table.",
    ],
  },
  {
    version: "0.50.0",
    date: "2026-07-14",
    changes: [
      "Editing a comment on a task or EIR now shows a \"Notify everyone again\" checkbox — check it to re-email every watcher and mentioned person about the update instead of the usual silent edit.",
    ],
  },
  {
    version: "0.49.2",
    date: "2026-07-14",
    changes: [
      "Fixed clicking the Engineering Tasks or EIRs card while \"Mine\" was selected loading an empty list instead of your assigned items — your email was getting double-encoded in the link.",
    ],
  },
  {
    version: "0.49.1",
    date: "2026-07-14",
    changes: [
      "The User Manual's table of contents now lists sections in the same order they appear in the manual, instead of always putting Tasks/Engineering requests/Admin ahead of Quick Start and the Dashboard.",
    ],
  },
  {
    version: "0.49.0",
    date: "2026-07-14",
    changes: [
      "The Dashboard's Project Folders card now narrows to just the one folder tagged for the picked project, instead of always showing the whole library's folder count.",
    ],
  },
  {
    version: "0.48.2",
    date: "2026-07-14",
    changes: [
      "Fixed long project names in the Dashboard's project filter overlapping the Mine/Company toggle instead of truncating with an ellipsis. Root cause was broader than the Dashboard: the shared dropdown/select styling only loaded on pages that also happened to render the task filter bar, so any picker used elsewhere (Dashboard, task/EIR/test-sheet forms, admin pages) was missing its width and truncation styling. It's now loaded globally.",
    ],
  },
  {
    version: "0.48.1",
    date: "2026-07-14",
    changes: [
      "Fixed the Dashboard's project filter and Mine/Company toggle crowding together with no visible gap between them.",
    ],
  },
  {
    version: "0.48.0",
    date: "2026-07-14",
    changes: [
      "Added a project filter to the Dashboard, right next to Mine / Company — pick a project and every card's count and mini-bar narrows to that project in place, then carries through to the Tasks/EIRs list when you click a card.",
      "The project rollup page (opened from project chips throughout the app) now also shows EIRs and Test Sheets linked to that project, not just tasks.",
    ],
  },
  {
    version: "0.47.0",
    date: "2026-07-09",
    changes: [
      "Admins can now edit an existing project's number and name in the Engineering Project Log — hover a project and click the pencil to rename it inline. Changing the leading number automatically moves it to the matching table.",
    ],
  },
  {
    version: "0.46.0",
    date: "2026-07-09",
    changes: [
      "New Project Folders section (Engineering) — browse the General/Project Folders document library right inside ARC: navigate into project folders and their subfolders with a breadcrumb, open any file or folder in SharePoint, and upload files into the folder you're in (up to 4 MB).",
      "Added a Project Folders card to the dashboard's Engineering section and a link in the Departments menu.",
    ],
  },
  {
    version: "0.45.3",
    date: "2026-07-09",
    changes: [
      "Reworked the Engineering Project Log into a clean 2×2 quadrant of card tables: New Projects (3-digit number + initials), Legacy Projects (the 2000-series, now separate again), Engineering Items (0xxx), and Insourcing (5xxx), each with a colour dot, count, and short description. Other appears below when needed.",
    ],
  },
  {
    version: "0.45.2",
    date: "2026-07-09",
    changes: [
      "Engineering Project Log tables are now three wide on computer screens, New and Legacy projects are combined into one \"New & Legacy Projects\" table, and every table is sorted by project title descending.",
    ],
  },
  {
    version: "0.45.1",
    date: "2026-07-09",
    changes: [
      "The Engineering Project Log tables now lay out as a 2×2 grid on computer screens (one below another on smaller screens), and each table lists the highest project numbers first.",
    ],
  },
  {
    version: "0.45.0",
    date: "2026-07-09",
    changes: [
      "The Engineering Project Log now groups projects into tables by number series: New Projects (next number + engineer initials), Engineering Items (0xxx, non-product), Insourcing (5xxx), Legacy Projects (2xxx), and an Other table for anything without a leading number.",
    ],
  },
  {
    version: "0.44.2",
    date: "2026-07-08",
    changes: [
      "When creating a project fails, the error toast now shows the actual reason from SharePoint (e.g. a permissions or required-field error) instead of a generic \"please retry\", so the problem can be fixed.",
    ],
  },
  {
    version: "0.44.1",
    date: "2026-07-08",
    changes: [
      "Renamed the admin \"Project References\" page to \"Engineering Project Log\" (the master list of projects). The cross-page links from the other admin pages and the user manual were updated to match. It's the same list under the hood — the source for every Project Reference picker across tasks, EIRs, and test sheets.",
    ],
  },
  {
    version: "0.44.0",
    date: "2026-07-08",
    changes: [
      "Added a Panels department to the dashboard and the Departments menu, with Coming soon cards for the Panel Dashboard (panel-order tracking), Panel Tasks (tied to that dashboard), and Project Folders.",
    ],
  },
  {
    version: "0.43.1",
    date: "2026-07-08",
    changes: [
      "Rotating a phone to landscape no longer unlocks the Kanban board. The tablet check now uses the device's physical screen size instead of the current window width, so a phone stays on the List view in any orientation while real tablets and desktops keep Kanban.",
    ],
  },
  {
    version: "0.43.0",
    date: "2026-07-08",
    changes: [
      "Kanban is now available only on tablets larger than an iPad mini and on desktop. On phones the Kanban option is hidden and any Kanban link opens the List view instead — the board needs more width than a phone offers. (This replaces the phone-only \"Move to…\" control from the previous update.)",
    ],
  },
  {
    version: "0.42.0",
    date: "2026-07-08",
    changes: [
      "Kanban now works on phones: since drag-and-drop is disabled on touch, each card has a \"Move to…\" status dropdown so you can move work across columns right on the board — no need to open each task. Drag-and-drop is unchanged on tablet and desktop.",
    ],
  },
  {
    version: "0.41.2",
    date: "2026-07-08",
    changes: [
      "The top-nav Departments dropdown now mirrors the dashboard exactly — same departments in the same order (Engineering, Operations, Supply Chain, Customer Service / Sales) with the same items, including all the Coming soon placeholders. Longer than before, so the menu scrolls if it doesn't fit.",
    ],
  },
  {
    version: "0.41.1",
    date: "2026-07-08",
    changes: [
      "Filled in the real Coming soon cards for two departments. Supply Chain now shows Grey Market Part Requests, Supplier Issue Tracking, Supplier List, Supplier Contacts, Cost Impact Notices, and FAIT. Customer Service / Sales now shows Customer Feedback, Visit Reporting, Customers, Customer Contacts List, Special Pricing, Capacity Tracking, and Pricing Requests.",
    ],
  },
  {
    version: "0.41.0",
    date: "2026-07-08",
    changes: [
      "The dashboard is now split into department sections — Engineering, Operations, Supply Chain, and Customer Service / Sales — each with a divider heading and its own cards, so you can see the whole platform at a glance.",
      "Engineering holds the live cards (Engineering Tasks, EIRs, Test Sheets) plus Build Requests and ECNs; Operations, Supply Chain, and Customer Service / Sales show Coming soon placeholder cards for the tools each team will get.",
    ],
  },
  {
    version: "0.40.0",
    date: "2026-07-08",
    changes: [
      "Dashboard cards now count YOUR items by default — a new Mine / Company switch (top right) flips every count and status bar between your own work and the whole company's.",
      "The Tasks card is now titled Engineering Tasks, to sit alongside the coming Operational Tasks and Maintenance Tasks.",
      "Each status now has its own distinct colour in the dashboard mini-bars, so look-alike states (e.g. Backlog vs On Hold) are easy to tell apart.",
    ],
  },
  {
    version: "0.39.0",
    date: "2026-07-08",
    changes: [
      "The dashboard is now organised by work type: one card each for Tasks, EIRs, and Test Sheets, each showing its count of active items, a colour-coded status mini-bar, and a click-through to that type's page.",
      "Work types that aren't wired up yet — Build Requests, ECNs, Operational Tasks, and Maintenance Tasks — show as dimmed \"Coming soon\" placeholder cards so the shape of the platform is visible before the data exists.",
    ],
  },
  {
    version: "0.38.1",
    date: "2026-07-08",
    changes: [
      "The dashboard now shows count cards instead of item lists: Assigned to me, Watching, Created / reported, and Updated this week — each with the total and a task/EIR split. The Assigned and Created cards click through to your filtered task list. Show completed still toggles whether finished work is counted.",
    ],
  },
  {
    version: "0.38.0",
    date: "2026-07-08",
    changes: [
      "The home page is now a personal My Dashboard: it lists the tasks and EIRs you're assigned to, watching, and created or reported — plus a Recently updated feed — instead of the old engineering metric cards. Completed tasks and closed EIRs are hidden until you tick Show completed.",
      "Each dashboard row shows a Task/EIR badge and its status and links straight to the item; a compact stat row up top counts your assigned, watching, and created work.",
      "Promoting an EIR to a task now emails the EIR's watchers and reporter with a link to the new task, so followers know where the work moved.",
    ],
  },
  {
    version: "0.37.1",
    date: "2026-07-08",
    changes: [
      "The User Manual's Notifications section now documents every email scenario in one place — comments, @-mentions, status/resolution changes, and assignee add/remove/reassign — with an at-a-glance table of what triggers each email, who receives it, and the subject line.",
    ],
  },
  {
    version: "0.37.0",
    date: "2026-07-08",
    changes: [
      "Tasks and EIRs now send change alerts by email: changing a Status, an EIR's Resolution, or the assignees notifies the watchers, current assignees, and (for EIRs) the reporter — so people stay in the loop without watching the whole thread.",
      "Assignment emails are personal: the person added gets a \"You've been assigned\" note, the person removed gets a \"You've been unassigned\" note, and everyone else watching gets a short \"assignees changed\" summary of who was added or removed.",
      "Status / Resolution alerts spell out the change (\"changed from X to Y\") and who made it. You're never emailed about a change you made yourself.",
    ],
  },
  {
    version: "0.36.1",
    date: "2026-07-08",
    changes: [
      "When promoting an EIR to a task, you can now edit the task's title in the confirmation window before creating it (it still defaults to the EIR's title). The preview task number updates as you type.",
    ],
  },
  {
    version: "0.36.0",
    date: "2026-07-08",
    changes: [
      "You can now promote an EIR to a task: use the \"Promote to Task\" button at the top of the EIR, or set its Resolution to \"Promoted to Task\" — either opens a confirmation window to create a linked task, carrying over the EIR's title, description, project, watchers, and its full comment thread (each comment tagged as coming from the original EIR).",
      "Promoted tasks show a \"From EIR\" link at the top that opens the source EIR, and the EIR's Linked Task card points back at the new task.",
      "When you mark a task that came from an EIR as Complete, a prompt now asks for the final resolution. That text is added to the original EIR's Engineering Response, and the EIR is marked Resolved and Closed.",
    ],
  },
  {
    version: "0.35.5",
    date: "2026-06-16",
    changes: [
      "Fix the cross-page links (Admins, Projects admin, EIR Roles) overlapping the page description on the EIR Roles and Admins admin pages. They now sit cleanly to the right and wrap to their own row on narrow screens.",
    ],
  },
  {
    version: "0.35.4",
    date: "2026-06-09",
    changes: [
      "Non-admins who open an admin URL (/admin/...) directly are now redirected to the dashboard instead of seeing the admin page with a 'not authorised' notice. The Admin link already stays hidden for them.",
    ],
  },
  {
    version: "0.35.3",
    date: "2026-06-09",
    changes: [
      "Harden the Admins and EIR Roles lists so only admins can add, remove, or change entries — the edit actions now refuse to run for non-admins, not just hide the buttons.",
    ],
  },
  {
    version: "0.35.2",
    date: "2026-06-05",
    changes: [
      "Fix UI freezing in the Tasks list, Kanban, and EIRs list — the mention-badge feature was rescanning every comment for every visible row on each interaction. Long lists are now smooth to click and scroll.",
    ],
  },
  {
    version: "0.35.1",
    date: "2026-06-05",
    changes: [
      "Mention badges now disappear as soon as the row or card becomes visible on screen, so they clear when you scroll to them rather than requiring you to open the item.",
    ],
  },
  {
    version: "0.35.0",
    date: "2026-06-05",
    changes: [
      "Show a red 'Mentioned' badge on tasks and EIRs when you've been @-mentioned in a comment, and keep the badge highlighted until you open that item.",
    ],
  },
  {
    version: "0.34.2",
    date: "2026-06-05",
    changes: [
      "Keep the footer version badge highlighted until the user clicks it, so new release tracking stays visible after refresh.",
    ],
  },
  {
    version: "0.34.1",
    date: "2026-06-05",
    changes: [
      "Update the Departments navigation so Engineering Tasks appear first and keep Operations Tasks separate.",
    ],
  },
  {
    version: "0.34.0",
    date: "2026-06-05",
    changes: [
      "Make every User Manual section heading red so the manual is easier to scan, and publish the new app version.",
    ],
  },
  {
    version: "0.32.3",
    date: "2026-06-05",
    changes: [
      "Show a live version alert when a newer deployed ARC release is available, with a NEW badge on the footer version link and a top-page refresh banner.",
    ],
  },
  {
    version: "0.32.2",
    date: "2026-06-05",
    changes: [
      "Show a top-page banner when a newer deployed app version is available, with a Refresh button to load the latest build.",
      "Group task-specific manual sections under a Tasks heading so the company-wide app manual is easier to scan.",
    ],
  },
  {
    version: "0.32.1",
    date: "2026-06-05",
    changes: [
      "Add standalone in-app manual sections describing ECNs and Build Requests alongside Tasks, EIRs, and Test Sheets.",
    ],
  },
  {
    version: "0.32.0",
    date: "2026-06-04",
    changes: [
      "Watchers now get an email on every new comment on a task or EIR (not only when @-mentioned), so the whole thread stays in the loop. Mentioned people get the 'You were mentioned' email; other watchers get a 'New comment on…' email",
      "You're no longer emailed for your own comment, even if you're a watcher — unless you @-mention yourself",
      "@-mentioning someone still auto-adds them as a watcher",
    ],
  },
  {
    version: "0.31.1",
    date: "2026-06-04",
    changes: [
      "You can now press Tab (as well as Enter) to accept the highlighted person in the @-mention dropdown",
    ],
  },
  {
    version: "0.31.0",
    date: "2026-06-04",
    changes: [
      "Text boxes now auto-grow to fit what you type or paste instead of scrolling inside a fixed box — applies to task & EIR descriptions, the EIR Engineering Response, all comment boxes, and the test-sheet / report-issue fields",
    ],
  },
  {
    version: "0.30.1",
    date: "2026-06-04",
    changes: [
      "Notification email header now includes a one-line intro and the ARC tagline ('Every team. One ARC. Always forward.') so it's less plain",
    ],
  },
  {
    version: "0.30.0",
    date: "2026-06-04",
    changes: [
      "EIR comments now send @-mention email notifications, the same as tasks — mentioned people get an email with the EIR title, the comment, and an 'Open this EIR' button",
      "Notification email header restyled to the Cooper Red brand bar (was a near-black bar that Outlook's dark mode washed out to muddy grey); applied to both the @-mention and Report-issue emails",
      "Fixed the email's 'Open' button link dropping the /altronic-arc/ path — it now points at the correct deployed URL",
    ],
  },
  {
    version: "0.29.0",
    date: "2026-06-04",
    changes: [
      "New EIRs are now auto-numbered on submit as EIR_YYYY-#### — the next sequence for the current year — and written to the EIR No field (the calculated EIR Log No. derives from it)",
    ],
  },
  {
    version: "0.28.2",
    date: "2026-06-04",
    changes: [
      "Tidied the Part Details layout on the EIR detail page — fields now sit in an even three-column grid with uniform widths, instead of two stretched columns sized to their potential contents",
    ],
  },
  {
    version: "0.28.1",
    date: "2026-06-04",
    changes: [
      "Buyer Code dropdown now uses the official choice list (001 Patricia Scarnecchia, 002 Adele Riffle, 003 Katie Fleming, 004 Danielle Opatich, 005 Michelle Evans, 081 Panels) instead of inferring options from existing data",
    ],
  },
  {
    version: "0.28.0",
    date: "2026-06-04",
    changes: [
      "Buyer Code is now a dropdown (choice) instead of free text, on both the EIR detail and the New EIR form's Purchasing section",
      "Added Risk Part, Risk Part Level, and Technical Priority as editable choice fields on the EIR detail and the New EIR form",
      "Role gating: Risk Part, Risk Part Level, and Buyer Code are editable by the Supply Chain role; Technical Priority by the Engineer role (locked for others, like Engineering Response)",
    ],
  },
  {
    version: "0.27.2",
    date: "2026-06-04",
    changes: [
      "EIR cards now show the LTB (last-time-buy) date as a chip when one is set, so you can see it at a glance in any list/view",
    ],
  },
  {
    version: "0.27.1",
    date: "2026-06-04",
    changes: [
      "The LTB view now sorts by LTB date, soonest first, so the most urgent last-time-buys are at the top",
    ],
  },
  {
    version: "0.27.0",
    date: "2026-06-04",
    changes: [
      "Added an 'LTB' view tab to the EIRs list — shows every EIR that has an LTB (last-time-buy) date set. Shows a live count like the other view tabs",
    ],
  },
  {
    version: "0.26.2",
    date: "2026-06-04",
    changes: [
      "The RiskPart Level groups in the At Risk Parts view can now be collapsed and expanded — click a group header (chevron) to toggle it",
    ],
  },
  {
    version: "0.26.1",
    date: "2026-06-04",
    changes: [
      "The At Risk Parts view now groups EIRs by RiskPart Level (Unassigned first, then Level 1/2/3), each group with its own header and count — matching the SharePoint At Risk View layout",
    ],
  },
  {
    version: "0.26.0",
    date: "2026-06-04",
    changes: [
      "Added an 'At Risk Parts' view tab to the EIRs list — shows every EIR whose part is flagged at risk (RiskPart = Active), mirroring the SharePoint At Risk View. Shows a live count like the other view tabs",
    ],
  },
  {
    version: "0.25.2",
    date: "2026-06-04",
    changes: [
      "Fixed the EIRs list hiding closed items by default: it no longer pre-applies an 'Open' status filter, so every view (All / New / Needs Assigned) now shows EIRs of every status until you click a status pill. Click 'Open' to narrow to open items",
    ],
  },
  {
    version: "0.25.1",
    date: "2026-06-04",
    changes: [
      "Moved to the new home URL https://altronic-llc.github.io/altronic-arc/ after the repository was renamed to altronic-arc. Update any bookmarks to the old /altronic-engineering-tasks/ address",
    ],
  },
  {
    version: "0.25.0",
    date: "2026-06-04",
    changes: [
      "Rebranded to ARC — the Altronic Resource Center: a company-wide platform that brings every department's tools into one app. 'Every team. One ARC. Always forward.' Engineering is the first team aboard; more departments to follow",
      "Updated the app title, header, sign-in screen, print header, About page, User Manual, and notification emails to the ARC branding",
    ],
  },
  {
    version: "0.24.0",
    date: "2026-06-02",
    changes: [
      "Added workflow View tabs to the EIRs list: 'New' (EIRs with no project reference and no engineer assigned) and 'Needs Assigned' (a project reference is set but no engineer yet), alongside 'All'. Each tab shows a live count",
      "The selected view is saved in the URL alongside the existing status and filter selections, so a view is shareable as a link",
    ],
  },
  {
    version: "0.23.1",
    date: "2026-06-02",
    changes: [
      "Reordered the New EIR form so LTB Date now sits after the MFG P/N field (was between MFG and MFG P/N)",
    ],
  },
  {
    version: "0.23.0",
    date: "2026-06-01",
    changes: [
      "New Admin → EIR Roles page (/admin/eir-roles) where admins tag users as Engineer and/or Supply Chain. Only admins can manage the list",
      "EIR fields are now permission-gated: only Engineers can edit an EIR's Engineering Response, and only Supply Chain can edit the Buyer Code. Everyone else can still edit every other EIR field. Locked fields show a small lock icon explaining which role is needed",
      "Gating stays off until the EIR Roles list is set up in SharePoint, so nothing changes for existing users until an admin configures it",
    ],
  },
  {
    version: "0.22.8",
    date: "2026-06-01",
    changes: [
      "On an EIR, the Project Reference field now lists each selected project on its own line with a ✕ to remove it, instead of collapsing to 'First +N' — so you can see everything assigned at a glance. Click 'Add / edit' to change the selection",
      "In multi-select dropdowns, the options you've already selected now sort to the top of the list when you open it (and stay put while you toggle, so rows don't jump under your cursor)",
    ],
  },
  {
    version: "0.22.7",
    date: "2026-05-29",
    changes: [
      "Fixed the EIR detail sidebar stretching wider than its card when a Project Reference (or any field) had a long value — the panel and all its dropdowns now stay within the card and long selections truncate cleanly instead of pushing the layout out",
    ],
  },
  {
    version: "0.22.6",
    date: "2026-05-29",
    changes: [
      "Reverted the accent colour back to Cooper Red — links, primary buttons, @-mention chips, active filter pills, and other highlights return to the red used before v0.22.5, with white text on the red fills",
    ],
  },
  {
    version: "0.22.5",
    date: "2026-05-29",
    changes: [
      "The app's accent colour is now Altronic Gold instead of Cooper Red — links, primary buttons, @-mention chips, and other highlights pick up the new brand colour in both light and dark themes",
      "On the light theme the gold is deepened slightly so links stay legible against the near-white background; the dark theme uses the brighter brand gold, which already stands out on dark surfaces",
      "Primary buttons, active filter pills, and selected options now use dark text on their gold fill instead of white — much more readable on gold in both themes",
    ],
  },
  {
    version: "0.22.4",
    date: "2026-05-27",
    changes: [
      "Fixed the 'interaction_in_progress' + 'popup_window_error' cascade on first page load. The signed-in user's SharePoint LookupId is resolved by three different components on mount (DetailView, CommentComposer, Header) and each was firing its own Graph token request in parallel. MSAL only allows one interactive auth at a time, so the 2nd/3rd hit `interaction_in_progress` and the popup fallback got blocked. Concurrent callers now share a single in-flight promise per email — one Graph call instead of three, no popup fights.",
    ],
  },
  {
    version: "0.22.3",
    date: "2026-05-27",
    changes: [
      "Fixed a cosmetic but loud bug: @-mention and Report-issue sends were succeeding (the email actually went out) but the app reported them as failures in the console because Graph returns 202 Accepted with an empty body for sendMail, and our HTTP helper unconditionally called response.json(), which threw on the empty body. Empty 2xx responses now resolve cleanly to undefined",
    ],
  },
  {
    version: "0.22.2",
    date: "2026-05-22",
    changes: [
      "@-mention and Report-issue emails now go out for every user with Send-As on the shared mailbox, not just users with FullAccess. The Graph sendMail call no longer asks Exchange to save a copy to the shared mailbox's Sent Items folder (which silently required FullAccess on top of Send-As and made the call 404 for everyone without it)",
      "Trade-off: the shared mailbox no longer accumulates a copy of every notification it triggers — for an internal notification system this is arguably better (no Sent Items inbox-bloat) but if you ever want a record of what went out, recipients still have it in their inboxes",
    ],
  },
  {
    version: "0.22.1",
    date: "2026-05-22",
    changes: [
      "Graph 4xx errors in the browser console now include the access token's claims (scp, roles, aud, appid, tid, upn, exp) alongside the existing request/response dump — the only reliable way to confirm whether a missing scope is the cause of an otherwise-mysterious 404 (Graph hides missing-scope errors as 404 rather than 403). The full token is never logged; only the JWT payload claims, which aren't secret",
    ],
  },
  {
    version: "0.22.0",
    date: "2026-05-22",
    changes: [
      "Task attachments now write to BOTH places: the SharePoint list item on the task itself (so they show up inline in the SharePoint UI), and the project folder in the Documents library (so engineering artefacts stay attributable to the project, not the task)",
      "The Attachments card on each task now shows two sub-lists — 'On this task' (task-specific list-item attachments, shown first because they take priority) and 'From <project folder>' (the project-folder files). Each entry has its own open / remove controls",
      "Deletes are scoped: removing a file from 'On this task' only deletes the list-item attachment; removing from the project folder only deletes the file in SharePoint. The other copy is untouched",
      "Best-effort list-item upload: if the user's tenant hasn't admin-consented to AllSites.Manage on the Entra app, the list-item path silently no-ops and uploads still land in the project folder (so attachments never break completely)",
    ],
  },
  {
    version: "0.21.3",
    date: "2026-05-22",
    changes: [
      "Report issue button now falls back to opening a mailto: draft whenever the Graph sendMail call fails (404 ErrorItemNotFound from a misconfigured shared mailbox, 403 Forbidden, 401 SessionExpired, etc.) — previously the toast just said 'couldn't send' and the user was stuck. Now the maintainer always gets the report, even when the Exchange config is broken for the signed-in user",
      "Underlying cause if you've been seeing 404s on automation@altronic-llc.com: the signed-in user almost certainly lacks Send-As permission on the shared mailbox, or Mail.Send.Shared wasn't admin-consented on the app registration; check Exchange admin → mailbox delegation",
    ],
  },
  {
    version: "0.21.2",
    date: "2026-05-22",
    changes: [
      "About page now opens with a 'What an SPA is' primer above the System flow and Data model diagrams — explains how the app actually works (browser is the runtime, GitHub Pages serves static files, Microsoft Graph is the data backend), why this architecture was chosen over Power Apps (sub-100ms interactions, zero infra cost, no delegation limits), what it costs (first-load latency, JS expertise required, framework churn), and the mental shift required for engineers coming from server-rendered frameworks; collapsible via a 'Read primer / Hide primer' affordance so it doesn't dominate the page for people who already know the model",
    ],
  },
  {
    version: "0.21.1",
    date: "2026-05-21",
    changes: [
      "'Report issue' button now also appears on the sign-in page (top right) so users who can't log in still have a path to flag the problem",
      "When the button is pressed without a signed-in user, it opens a pre-filled draft in your default mail client (mailto:) instead of going through Graph sendMail — same destination, same captured-error attachment, you compose from your own mailbox so the maintainer knows exactly who reported it",
    ],
  },
  {
    version: "0.21.0",
    date: "2026-05-21",
    changes: [
      "New 'Report issue' button in the header (life-buoy icon) — visible on every screen; opens a modal with a description field and previews the browser console errors captured during the session, then emails the whole bundle to the app manager with you CC'd so you have a paper trail",
      "Console errors, warnings, uncaught exceptions, and unhandled promise rejections are now captured into a bounded in-memory buffer (last 100 entries) the moment the app boots — DevTools output is unaffected; the buffer clears after a successful report",
      "Report destination defaults to ray.white@altronic-llc.com but is overridable via the `VITE_APP_MANAGER_EMAIL` repo variable; sends FROM the existing shared mailbox via Graph sendMail (same path as @-mention notifications)",
    ],
  },
  {
    version: "0.20.0",
    date: "2026-05-21",
    changes: [
      "@-mentioned users on a task or EIR comment now automatically become watchers on that item — works for both lists; resolved against the existing people directory to get a real SharePoint LookupId before writing, falls through silently if the mentioned person isn't in the directory yet; toast confirms 'X is now watching this task / EIR' so the original commenter sees what happened",
      "Removing yourself from the Watchers field is the off-switch — but a fresh @-mention will re-add you, so the mentioner needs to stop pinging if they actually want you to disengage; documented this in the User Manual's mention section",
    ],
  },
  {
    version: "0.19.2",
    date: "2026-05-21",
    changes: [
      "Modified date on Task + EIR sidebars now also shows who last touched it as a small 'by Name' caption underneath — pulled from Graph's default `lastModifiedBy.user`; small and indiscrete so it doesn't compete with the rest of the sidebar",
      "User Manual got a new 'PCB checklist' section covering how the card appears on category=PCB tasks, what the 17 items are, how the done/total counter works, optimistic save + undo, and what the 'column missing' note means if a row shows up red",
    ],
  },
  {
    version: "0.19.1",
    date: "2026-05-21",
    changes: [
      "Added a 'Modified' date/time field next to 'Created' on both the Task and EIR detail sidebars — pulled from SharePoint's default lastModifiedDateTime so it's free; useful for telling at a glance when a record was last touched and for spotting stale items",
    ],
  },
  {
    version: "0.19.0",
    date: "2026-05-21",
    changes: [
      "New PCB Checklist card on tasks with category 'PCB' — mirrors the two-column layout from the original Power Apps form with 13 Yes/No checkboxes and 4 Choice radio groups; the card resolves SharePoint internal column names at runtime by display-name match (via a new `useTaskColumns` hook) so we don't have to guess at the encoded internal names, and a small `n/N` progress badge in the card header shows how many items are complete",
      "Checkbox + radio changes write through the existing `useUpdateTaskFields` mutation (toast + undo) and patch the raw-fields cache for instant optimistic feedback; if SharePoint rejects the write, the field flips back",
      "Card only renders when the task's category is 'PCB' — other categories see no change",
    ],
  },
  {
    version: "0.18.3",
    date: "2026-05-21",
    changes: [
      "Misc-folder filename prefix is no longer dropped on tasks without a parent project — the resolver now derives the prefix from (1) the parentProject title, (2) the projects catalogue if the task came in with a blank title, (3) a `LID-<n>` stub for orphaned lookupIds, and (4) the task's numbered title as a final fallback (`T15-AMP-coil-replacement_drawing.pdf`) so files are still attributable",
      "Miscellaneous folder is now matched case-insensitively (`Miscellaneous`, `Misc`, `MISC`, etc.) so a renamed folder doesn't silently kill the fallback",
      "Every task file upload now logs a one-liner to the browser console showing which folder it picked + the final filename, so future routing surprises are diagnosable from DevTools without re-deploying",
      "Added 9 unit tests pinning the misc-prefix behaviour (all four fallback layers + case-insensitive folder name) so this can't regress",
    ],
  },
  {
    version: "0.18.2",
    date: "2026-05-21",
    changes: [
      "About diagrams updated for the new attachments routing — system flow now lists the Documents library under SharePoint storage and the `projectFiles` API + `useTaskFiles` hook on the SPA tier; ER diagram adds ProjectFolder + ProjectFile entities with foreign keys to Project, and the EIR-only Attachment entity is now correctly scoped to EIR.id (the Task → Attachment link is gone)",
      "User Manual got a dedicated 'Task attachments' section walking through the project-folder routing, the Miscellaneous fallback with filename prefix, the 5-most-recent display + 'View all' link, and how comment attachments piggyback on the same path; the Comments section's Attachments sub-heading was rewritten to call out the task vs EIR difference",
      "README rewritten — frames the app as the canonical home for every internal Altronic engineering tool going forward (Tasks + EIRs + Test Sheets today, anything new should land here as a new view), documents the Project Folders attachment routing up front, and lists every env var the deploy needs",
    ],
  },
  {
    version: "0.18.1",
    date: "2026-05-21",
    changes: [
      "Task comment attachments now also route to the SharePoint Project Folder — files dropped or selected in the comment composer upload to the same folder as the Attachments card, and a clickable hyperlink to each one is inlined at the bottom of the comment HTML; the legacy in-memory blob shape stays in place for the EIR composer until EIRs migrate to project folders too",
    ],
  },
  {
    version: "0.18.0",
    date: "2026-05-21",
    changes: [
      "Task attachments now route through the Project Folders document library instead of the legacy list-item attachments — when you upload a file from a task, the app looks up the task's Project Reference, finds the matching folder under `Documents/General/Project Folders/` via the folder's Project Reference metadata, and uploads there; if no folder matches, the file goes into the shared Miscellaneous folder with the project code prefixed onto the filename so it's still findable",
      "Task Attachments card shows the 5 most-recently-modified files in the project folder with each filename as a hyperlink to SharePoint, plus a 'View all in SharePoint →' link that opens the full folder",
      "No new IT permission needed — this uses the existing Microsoft Graph `Sites.Selected` scope (the SharePoint REST `AllSites.Manage` permission I asked for last time is only required if EIRs ever migrate to this same model; EIRs continue to use the list-item attachment path until then)",
    ],
  },
  {
    version: "0.17.11",
    date: "2026-05-21",
    changes: [
      "Data model redrawn as a proper ER diagram on a single SVG canvas — tables are positioned next to one another with crow's-foot connectors running between them, the same Visio-style schema diagram the user requested; PK rows carry a red PK badge with a dashed separator below, FK rows carry a blue FK badge and a connector to the referenced table; cardinality is marked at each connector end (open circle = one, three-prong = many)",
    ],
  },
  {
    version: "0.17.10",
    date: "2026-05-21",
    changes: [
      "Added EIRs and Admins quick-links to the About page header — both jump to the SharePoint list in a new tab; the Admins link only appears for users with admin access",
      "Redrew the About page data model as a proper ER-diagram view — each entity is a table card with header (entity name + SharePoint source list), then columns listed with type and Primary-Key / Foreign-Key flags, and FK rows show the target column (`→ Project.id`, `→ Person.id[]`, etc.); array types call out multi-value relationships explicitly so the schema reads like a relational database drawing",
    ],
  },
  {
    version: "0.17.9",
    date: "2026-05-21",
    changes: [
      "Navigating from a list (Tasks, EIRs, Test Sheets, etc.) into a detail page now scrolls to the top of the new page automatically — previously the scroll position carried over from the list so the detail header was below the fold; filter / query-string changes within the same page still keep their scroll position",
    ],
  },
  {
    version: "0.17.8",
    date: "2026-05-21",
    changes: [
      "EIR Project Reference is correctly typed as a multi-value Lookup column now (matching the SharePoint type list confirmed by the user) — the read mapper extracts an array of {lookupId, title} pairs from the expanded lookup objects, and writes go through the standard `multiLookupField` helper to `ProjectReferenceLookupId` with the Collection(Edm.Int32) annotation Graph requires; this is the same shape the Tasks list's Related Projects field uses, so the 400 'value is not a valid choice' Bad Request goes away",
      "Renamed `Eir.parentProject` to `Eir.parentProjects: ProjectReference[]` to reflect that multiple projects can be selected; EirRow, EIR detail sidebar picker, EIRs filter, and dashboard EIR project scoping all updated to iterate the array (chips render one per project, filter matches if any chip is the selected project)",
    ],
  },
  {
    version: "0.17.7",
    date: "2026-05-21",
    changes: [
      "Every failed Graph request now logs the full request body + response body to the browser console (in addition to the toast) — so when a write fails we get the actual error message instead of just a 400 stack trace, which we need to diagnose the EIR Project Reference 400",
    ],
  },
  {
    version: "0.17.6",
    date: "2026-05-21",
    changes: [
      "Project Reference picker on the EIR detail page now fetches the actual configured Choice values from the SharePoint column definition (via `/lists/{id}/columns?$select=name,choice`) and uses those as the option list — this was the 400 Bad Request root cause: PATCH-ing with a value not in the column's allowed choices is rejected; if the column allows free-text entry (or until the column metadata loads) we still surface every project from the Projects list as a fallback",
    ],
  },
  {
    version: "0.17.5",
    date: "2026-05-21",
    changes: [
      "Project Reference write payload simplified — dropped the `@odata.type: Collection(Edm.String)` annotation that v0.17.4 added; for Graph v1.0 multi-choice Choice columns a plain string array is the correct shape, and the annotation can cause the value to be silently dropped",
      "EIR save errors now include the underlying Graph error message in the toast instead of a generic 'Couldn't save changes' line, so failures (especially this Project Reference one) are diagnosable from the UI without DevTools",
      "Added a one-time browser-console log of the exact PATCH body the next time the Project Reference field is written — pasted-back output will let us see what Graph actually receives if writes still don't persist",
    ],
  },
  {
    version: "0.17.4",
    date: "2026-05-21",
    changes: [
      "Project Reference writes from the EIR detail picker now send the canonical Graph multi-choice payload — added a `multiChoiceField` helper that emits the `@odata.type: Collection(Edm.String)` annotation Graph requires for multi-select Choice columns; without it some tenants silently dropped the value on save",
      "EIR Title is now editable inline on the detail page — hover the title to reveal a small edit pencil, click to enter an input, Enter saves (Escape cancels); the save is optimistic via the same useUpdateEirFields path everything else uses, with toast + undo",
      "EIR Description is now editable too — swapped the read-only BodyCard for the same EditableTextCard pattern Engineering Response and Where Used already use, with HTML rendering for display and a textarea for editing",
    ],
  },
  {
    version: "0.17.3",
    date: "2026-05-21",
    changes: [
      "EIR Reporter now resolves to a real display name even when Graph only returns the bare ReporterLookupId — added a best-effort fetch of the SharePoint User Information List during the EIR load and use it as the authoritative directory for lookupId-to-name resolution; if the directory call fails (permissions etc.) we still fall back to cross-pollination from peer EIRs and ultimately a 'User #N' placeholder, but the common case is now a proper name",
      "Added `ReporterLookupId` to the EIR $select so the bare integer is always in the response — previously only `Reporter` was requested, and on EIRs where Graph didn't expand the column the field came back missing entirely",
    ],
  },
  {
    version: "0.17.2",
    date: "2026-05-21",
    changes: [
      "EIR Reporter now renders even when Graph returns just the bare ReporterLookupId instead of the expanded person object — the mapper falls back to building a placeholder Person from the lookupId, then attachEirReferences cross-pollinates real names from any other EIR in the response where the same person did come back expanded, so the list and detail show the right name in either case",
      "Added a one-time browser-console diagnostic for the Reporter field on the first EIR — logs the value of `Reporter` (object?), `ReporterLookupId` (int?), and the resolved Person after mapping, so we can confirm which shape Graph is actually returning",
    ],
  },
  {
    version: "0.17.1",
    date: "2026-05-21",
    changes: [
      "New-EIR form is now just General Information + Purchasing Information — dropped the optional Project Reference / Task Reference / Assigned Engineers section; everything past the required fields is set from the EIR detail page after Save",
      "Renamed the header dropdown from 'Engineering Lists' to 'Engineering Requests' (the short mobile label too) — Manual updated to match",
      "Reporter now renders again on EIR detail — brought back an explicit Graph $select that asks for Reporter / AssignedEngineer / Watchers by name so the person columns come back expanded with LookupValue + Email instead of just the bare LookupId",
      "EIR Project Reference is editable from the detail sidebar again — replaced the read-only chip list with a real multi-select picker that uses Project titles from the Projects list as the allowed choices and writes the multi-choice array back to SharePoint",
    ],
  },
  {
    version: "0.17.0",
    date: "2026-05-21",
    changes: [
      "New-EIR form now covers every field from the original Power Apps form: General Information up top (Request Type, Reporter, Requested Priority, Requested Completion Date, Subject, Description) and a Purchasing Information section below (EAU, Current Stock, Current Price, MFG, LTB Date, MFG P/N, Altronic Part Number, Where Used)",
      "Required-field set on create now matches the original form: Subject, Description, Reporter, Requested Priority, Request Type — Save button stays disabled until those five are filled in",
      "Added EAU / Current Stock / Current Price / LTB Date / Buyer Code through the create API too (they were already on the Eir type but unreachable from the form), so values typed in the new sections actually persist",
      "Optional in-app extras (Project Reference, Task Reference, Assigned Engineers) live in a separate 'Optional' subsection at the bottom of the form with a hint that Project Reference writes aren't wired up to the multi-choice column yet — set the project from the detail page after creating",
    ],
  },
  {
    version: "0.16.7",
    date: "2026-05-20",
    changes: [
      "Data model on the About page now reads as a proper three-tier hierarchy — Project at the top, Task in the middle (with its 'Parent Task' self-link called out), and EIR + Test Sheet at the bottom; between each tier a labelled bar lists every SharePoint column that carries the reference and which entity each one comes from, so Project Reference and Task Reference relationships are visually obvious",
      "Shared concepts (Person, Comments, Attachments, Admin) moved below the hierarchy with a short note for each describing which entities touch it and via which field",
    ],
  },
  {
    version: "0.16.6",
    date: "2026-05-20",
    changes: [
      "Replaced the About page Mermaid diagrams with a hand-built HTML/Tailwind layout — same information laid out as tier cards (System flow) and entity cards with bulleted relationships (Data model), colour-coded with the Cooper palette and zero chance of 'syntax error in text' on the live page",
    ],
  },
  {
    version: "0.16.5",
    date: "2026-05-20",
    changes: [
      "Redesigned About page diagrams from scratch — simpler shapes, no nested parens-in-quotes (which kept choking the Mermaid 11 parser), and colour-coded so different parts of the system stand out: red for the SPA, blue for Graph / SharePoint gateways, green for SharePoint lists, purple for Entra ID, grey for demo/mailbox; data-model diagram uses the same red/blue palette to separate entities from shared concepts",
    ],
  },
  {
    version: "0.16.4",
    date: "2026-05-20",
    changes: [
      "Adding an admin no longer 400s — turned out Graph rejects the whole POST when even one field name doesn't exist (not 'silently ignored' as I'd assumed), so removed the speculative `Display_x0020_Name` write key; writes now go to the real DisplayName column only",
      "About-page Mermaid diagrams no longer render 'Syntax error in text' — the trapezoid shape combined with parentheses in the quoted label was crashing the Mermaid 11 parser; rewrote both diagrams with simpler labels (no nested parens in quoted node text)",
    ],
  },
  {
    version: "0.16.3",
    date: "2026-05-20",
    changes: [
      "About-page diagrams updated: system flow now shows the SharePoint REST audience (for attachments) and the Admins list; data-model diagram now shows Attachments and the Admin entity, plus the EIR project-reference column is annotated as multi-choice text instead of a lookup",
      "User Manual updated with a new Admin section (how the Admin link is gated, how to add/remove admins, how to reach the Project References editor) and an Attachments + Linked Task callout in the EIRs section",
    ],
  },
  {
    version: "0.16.2",
    date: "2026-05-20",
    changes: [
      "Admin add / remove failures now surface in the UI — modal stays open with a red error box, removal errors show under the table; no more silently swallowed mutations",
      "Admin table falls back to deriving a 'First Last' from the email when the Display Name field is empty, so missing names don't render as a dash",
      "Admin read/write now handles SharePoint provisioning where the column ended up as `Display_x0020_Name` instead of `DisplayName` (and other variants) — and prints a one-time browser-console diagnostic of the actual field names so we can iterate fast if the list was set up with yet another name",
    ],
  },
  {
    version: "0.16.1",
    date: "2026-05-20",
    changes: [
      "Task Reference moved out of the EIR sidebar into a 'Linked Task' card in the main column — same look and feel as the 'Child tasks' card on the task detail (title on the left, status badge on the right), with a small Edit/Add affordance for changing the reference; Power Apps URLs no longer leak into the sidebar at all",
      "Mention-style anchors in descriptions and comments no longer escape the styling rule — previously only `mailto:` anchors were caught, now any non-http link (anchor-only, missing href, javascript:, etc.) renders as plain bold text instead of loud red italic underline",
    ],
  },
  {
    version: "0.16.0",
    date: "2026-05-20",
    changes: [
      "New Admin → Admins page (/admin/admins) with a sortable table of who has admin access — admins can add or remove people directly from the UI, and anyone on the list immediately gets the Admin link in the header on their next reload",
      "Admin access is now driven by an editable SharePoint list (VITE_SP_ADMINS_LIST_ID) instead of a hardcoded array — a small bootstrap set (ray.white@…, demo.user@…) stays in the code so nobody can lock themselves out by accidentally clearing the list",
      "Toned down @-mention styling in descriptions and comments — names like 'Mark Balent' wrapped in mailto: anchors no longer render as loud red italic underlined links; they appear as plain bold text",
    ],
  },
  {
    version: "0.15.10",
    date: "2026-05-20",
    changes: [
      "EIRs promoted from the old Power Apps form had their Task Reference stored as a 200-character deep-link URL; the EIR detail page now recognises that URL, pulls the `ItemID=` query param out of it, and renders the linked task as a tidy clickable chip pointing at this app's task detail page — with a Clear button if you want to retype the reference by hand",
    ],
  },
  {
    version: "0.15.9",
    date: "2026-05-20",
    changes: [
      "EIR project references now render as chips instead of an awkwardly truncated comma string — list rows show up to 3 chips with '+N more' for any overflow (full list on hover), and the detail page shows each project on its own chip",
      "Fixed the Entra sign-in prompt that fired every time you opened a task or EIR detail page — root cause was the MSAL redirect URI being the current pathname (e.g. /task/123) which isn't registered with the app, so each silent-token refresh kicked into an interactive popup; the redirect URI is now pinned to the app's base URL",
      "Attachments section now does silent-only token acquisition for the SharePoint REST scope — if an admin hasn't granted the AllSites.Manage permission yet, the section shows a friendly notice instead of triggering an Entra popup that asks you to sign in again",
      "Removed the temporary EIR project-reference diagnostic console log",
    ],
  },
  {
    version: "0.15.8",
    date: "2026-05-20",
    changes: [
      "EIR Project Reference reader now extracts labels from ALL multi-select shapes — string arrays (Choice multi-select), ';#'-delimited strings, single strings, AND arrays of {LookupValue, ...} or {Label, TermGuid} objects (Lookup-multi and Managed-Metadata multi-select); previous version only pulled strings out of arrays and missed object shapes",
      "Added a one-time browser-console diagnostic that prints the exact type and value of ProjectReference on the first EIR — so the next disconnect (if any) is one round-trip away from being fixed",
    ],
  },
  {
    version: "0.15.7",
    date: "2026-05-20",
    changes: [
      "EIRs page now surfaces the underlying error message when the list fails to load (instead of silently showing 'No EIRs match the current filters') — so we can see exactly what Graph is rejecting",
    ],
  },
  {
    version: "0.15.6",
    date: "2026-05-20",
    changes: [
      "EIR Project Reference resolved at last — the column is a multi-select Choice field (text values), not a Lookup, so we now parse the array / `;#`-delimited string / single string Graph returns and display the chosen project name(s) joined by commas",
      "EIRs project filter now matches against the project's title text (not lookup ids), so filtering by project on the EIRs page and the dashboard scoping works again",
      "Removed the temporary yellow debug banner from the EIRs page",
    ],
  },
  {
    version: "0.15.5",
    date: "2026-05-20",
    changes: [
      "Fixed EIRs failing to load — the previous attempt to coax Graph into expanding the project lookup via $select was rejected by Graph (bare lookup column names aren't valid in $select), which 400'd the whole EIR list request; reverted to no-$select so the list loads again, and rely on the tolerant mapper from the prior release to read the bare ProjectReference value directly",
    ],
  },
  {
    version: "0.15.4",
    date: "2026-05-20",
    changes: [
      "EIR project reference reader now handles any shape SharePoint might return — plain integer, numeric string, free-text project name (like '2026-Cat Pyrometer, 133-6333'), expanded { LookupId, LookupValue } object, or managed-metadata { Label, WssId, TermGuid } — and displays whatever text/title it can extract, even when the lookup id is missing",
      "Added an inline yellow debug banner at the top of the EIRs page that auto-shows in real mode when the first EIR doesn't resolve a project — surfaces the raw field name + value + projects-list size right in the UI, so we can diagnose without DevTools",
    ],
  },
  {
    version: "0.15.3",
    date: "2026-05-20",
    changes: [
      "EIR descriptions and comments no longer render as unreadable black text on the dark theme — the rich-text editor in the original Power Apps form stamps inline color:black on every paragraph it produces, so we now strip inline style / color / bgcolor attributes during sanitise and let the theme own colour",
      "Switched EIR list fetch back to an explicit $select that asks for ProjectReferenceLookupId by name — Graph only materialises lookup ids when the suffixed column name is requested explicitly; without it, the bare ProjectReference field comes through but with no usable value",
      "Re-added a one-time browser-console diagnostic so we can verify the project lookup id is actually arriving this time",
    ],
  },
  {
    version: "0.15.2",
    date: "2026-05-20",
    changes: [
      "EIR Project Reference now actually resolves — SharePoint was returning the lookup under the bare 'ProjectReference' key (no LookupId suffix), so the previous reader and the scanner both missed it; reads now accept the bare key plus expanded { LookupId } shapes, and writes use the canonical 'ProjectReferenceLookupId' that matches the column",
      "Removed the temporary console diagnostic — we got what we needed",
    ],
  },
  {
    version: "0.15.1",
    date: "2026-05-20",
    changes: [
      "Added a one-time browser-console diagnostic that prints every field-name SharePoint returns for the first EIR — so we can see exactly what the project-reference column is called and stop guessing",
    ],
  },
  {
    version: "0.15.0",
    date: "2026-05-20",
    changes: [
      "Attachments are here: tasks and EIRs now have an Attachments card on the detail page where you can list, upload, download, and delete files attached to the SharePoint list item — needs the admin to grant the app SharePoint REST permission and set VITE_SP_SITE_URL; if it's not granted, the section shows a friendly notice instead of crashing",
      "Every loading screen now rotates through whimsical verbs (Wrangling, Coaxing, Reverse-engineering, Bamboozling…) so waiting feels less dead — same treatment for the task list, EIRs, test sheets, projects, admin, and every detail view",
      "EIR project reference now scans every field key for a project-shaped lookup id (any internal name with 'Project' and ending 'LookupId') — works regardless of how the SharePoint column was provisioned, and shows the lookup id as a fallback when the title hasn't joined yet",
    ],
  },
  {
    version: "0.14.5",
    date: "2026-05-20",
    changes: [
      "EIR Project Reference now resolves correctly — the field was being looked up under the wrong SharePoint internal name, so every EIR showed no project; reads now accept either name and writes use the canonical encoded-space form",
      "EIR Where Used moved to its own card above Part Details and now renders HTML content as formatted text instead of showing raw <p> tags — same treatment we gave Engineering Response",
    ],
  },
  {
    version: "0.14.4",
    date: "2026-05-20",
    changes: [
      "Dashboard's Mine / Company toggle is back, and it applies to whichever dataset you're looking at — flip to Company while focused on EIRs to see the team-wide EIR status breakdown, then flip back to Mine without losing your place",
    ],
  },
  {
    version: "0.14.3",
    date: "2026-05-20",
    changes: [
      "EIR list now labels the people column 'Assigned' instead of 'Engineers' so it matches what the task list calls the same thing",
      "EIR detail's Assigned picker is now a pill chooser — each assignee shows as a removable chip with an '+ Add person' expander, exactly like the task detail",
      "EIR detail's Watchers section moved to the bottom of the sidebar, mirroring the task detail layout so it's not in the way while triaging",
    ],
  },
  {
    version: "0.14.2",
    date: "2026-05-20",
    changes: [
      "Dashboard EIR card now counts EIRs assigned to you (not the team-wide open count) — and the Build Requests card is labelled to match the same 'assigned to you' framing",
      "Dashboard ECN card now shows a team-wide total rather than a personal slice",
      "Clicking the EIR card on the dashboard now pivots the status breakdown panel from Task statuses to EIR statuses — the breakdown follows whichever card you're focused on, with a ring around the active card",
      "Project filter at the top of the dashboard now scopes every card (Tasks, EIRs, ECNs, Build Requests)",
      "Removed the dated 'EIRs are mock' footer note — only ECNs and Build Requests are mock now",
    ],
  },
  {
    version: "0.14.1",
    date: "2026-05-20",
    changes: [
      "List and Kanban now dim themselves on the EIRs and Test Sheets pages — they're controls for the Tasks dataset only, so they shouldn't look as prominent when you're looking at a different list",
      "Every list (Tasks, Kanban columns, EIRs, Test Sheets) now sorts newest-first by creation date, so the freshly-added items are always at the top",
      "EIR Engineering Response now renders HTML correctly — previously, edits that came in from the original Power Apps form showed up as raw `<p>` tags; now they read as formatted text",
      "EIR detail sidebar tightened — each label now hugs its control properly, so dropdown choices no longer overlap the label above them",
      "EIR Task Reference is now a real hyperlink — when the reference matches a task in this app, an 'Open task' link appears that jumps straight to that task's detail page",
    ],
  },
  {
    version: "0.14.0",
    date: "2026-05-20",
    changes: [
      "Top nav reorganised — Dashboard / List / Kanban stay as direct links (they're all ways of looking at Tasks); EIRs and Test Sheets now live under a new 'Engineering Lists' dropdown so the nav doesn't get longer every time we add a SharePoint list",
      "EIR list rows now match the task list rows pixel-for-pixel — same three-column layout (identity on the left, project + people in the middle, last-comment preview on the right) plus comment-count and attachment indicators",
      "EIRs page has a header bar with the title and a short description, so it's obvious you're not looking at the task list",
    ],
  },
  {
    version: "0.13.0",
    date: "2026-05-20",
    changes: [
      "EIRs (Engineering Information Requests) are now a first-class part of the app — new 'EIRs' tab in the top nav with a list view (status pills + filter bar: Project, Assigned Engineer, Reporter, search), a detail page that mirrors the task detail layout (sidebar of editable fields, Part Details card, comments thread with @-mentions), and a 'New EIR' button that opens a create form",
      "Dashboard 'EIRs' card is no longer mock — it shows the real count of open EIRs (Status != Closed) and clicks through to the EIRs list scoped to your project filter",
      "Every EIR field is optimistic with toast + Undo, same as tasks — status, resolution, request type, requested priority, reporter, assigned engineers, watchers, project, task reference, requested completion date, LTB date, and all the part-detail fields (MFG, MFG P/N, Altronic Part Number, EAU, Current Stock, Current Price, Where Used, Buyer Code) plus the Engineering Response block",
      "User Manual has a new EIRs section with @-mention-friendly search keywords (ecr, temporary deviation, mfg eol, ltb, buyer code, where used, etc.) so questions like 'how do I create an EIR' or 'what is a request type' find the right place",
    ],
  },
  {
    version: "0.12.1",
    date: "2026-05-19",
    changes: [
      "User Manual now has a search box that understands natural questions — typing 'how do I mention someone' jumps to the Comments & @-mentions section. Each section has a list of keywords/synonyms so 'ping', 'tag', 'at-mention', and '@' all find the same content",
      "Matching sections are ranked best-first, the table-of-contents on the left re-orders to match, and a no-results state suggests alternative wordings",
    ],
  },
  {
    version: "0.12.0",
    date: "2026-05-19",
    changes: [
      "New User Manual page in the app — organised by task (Quick start, Dashboard, List, Kanban, Tasks, Comments, Test Sheets, Filters, Notifications, Undo, Mobile, Troubleshooting) with a sticky table of contents",
      "Link to the manual is the first item on the About page",
      "CLAUDE.md now spells out 'update the manual in the same commit' for any user-visible change, alongside the existing rule for the system diagrams",
    ],
  },
  {
    version: "0.11.4",
    date: "2026-05-19",
    changes: [
      "Mention email header simplified — solid black bar with just the 'Engineering Task System' wordmark; dropped the ALTRONIC line and the thin red accent stripe",
    ],
  },
  {
    version: "0.11.3",
    date: "2026-05-19",
    changes: [
      "Mention email theme switched to black + white with red accents — header is now black with a thin Cooper Red accent line; red is reserved for the task-callout edge and the CTA button. No image-based logo so every email client renders the same without blocked-images problems",
    ],
  },
  {
    version: "0.11.2",
    date: "2026-05-19",
    changes: [
      "@-mention emails redesigned: Cooper Red branded header with the ALTRONIC wordmark, the task title called out in its own block, the comment quoted in a card, and a proper red 'Open this task' button instead of a plain text link",
      "Body line now reads 'You were mentioned in a task by X' (was 'in a comment') so it scans cleanly at a glance",
      "Faint grey footer added: 'Do not reply to this email — it was automatically sent via the Engineering Task System'",
      "Table-based layout throughout so the email looks the same in Outlook, Gmail, Apple Mail, and mobile clients",
    ],
  },
  {
    version: "0.11.1",
    date: "2026-05-19",
    changes: [
      "Mentioning yourself now emails you — useful as a 'remind me later' that lands in your inbox. Previously self-mentions were silently filtered out",
    ],
  },
  {
    version: "0.11.0",
    date: "2026-05-19",
    changes: [
      "@-mentions in comments — start typing `@` and a picker pops up with everyone on the team (assignees + watchers across tasks + yourself). Arrow keys / Enter to pick; the chosen name becomes a styled chip in the comment",
      "Mentioning someone in a comment emails them automatically — subject 'You were mentioned in {task}', body greets them by name, quotes the comment, and includes a clickable link straight to the task. Image / file attachments on the comment ride along as email attachments",
      "Emails go out from a shared mailbox (configurable via the new VITE_SHARED_MAILBOX repo variable) using the signed-in user's Send-As permission — so recipients see a consistent 'from' address. Requires the new Mail.Send.Shared Graph scope (one-time admin consent). See CLAUDE.md for the setup steps",
      "Editing a comment only emails NEW mentions (people who weren't already pinged on the original post)",
      "Mock mode shows the email payload in the console so you can demo the flow without an Exchange mailbox configured",
    ],
  },
  {
    version: "0.10.0",
    date: "2026-05-19",
    changes: [
      "Every change you make now shows a small confirmation toast at the bottom-right of the screen — so you can see at a glance that something actually happened",
      "Most toasts include an Undo button — click it within ~7 seconds of an accidental change (status, priority, category, due date, parent task/project, related projects, assignees, watchers, watch/unwatch, comment edit, test sheet edit) and the previous value is restored both in the UI and on SharePoint",
      "Failures also surface as toasts — if a write was rejected the change rolls back automatically and a red toast tells you what happened",
      "Comment-add and task/test-sheet creation get confirmation toasts but no Undo button (SharePoint doesn't expose delete-a-comment, and recreating a deleted task would shift NumberedTitle counts)",
    ],
  },
  {
    version: "0.9.0",
    date: "2026-05-19",
    changes: [
      "Every SharePoint write is now optimistic — status changes, priority/category/due-date edits, parent task and parent project changes, related projects, Assigned, Watchers, watch/unwatch, edit a comment, delete a task, and test-sheet field edits all update the UI the moment you click. The Graph round-trip happens in the background; if it fails, the cache rolls back to the previous state",
      "Previously only Kanban drag and adding a comment were optimistic — everywhere else, the UI waited for the server to round-trip before reflecting your change. That made detail-page edits feel laggy when SharePoint was slow",
    ],
  },
  {
    version: "0.8.2",
    date: "2026-05-19",
    changes: [
      "Dashboard rearranged so 'All Open Tasks' sits directly next to the status breakdown — the two team-level views are read together. Top row is now My Tasks + EIRs + ECNs + Build Requests; second row is All Open Tasks alongside the breakdown panel",
    ],
  },
  {
    version: "0.8.1",
    date: "2026-05-19",
    changes: [
      "Dashboard task-status breakdown now defaults to YOUR tasks (Mine), with a Mine / Company toggle in the panel header so you can flip to the full team view when you want to see how the workload is distributed",
      "Clicking a status bar deep-links to the List view respecting the current toggle — Mine → ?assigned=me, Company → ?assigned= (Anyone)",
    ],
  },
  {
    version: "0.8.0",
    date: "2026-05-19",
    changes: [
      "New Engineering Dashboard as the landing page after sign-in — big-number cards for My Open Tasks, All Open Tasks, EIRs, ECNs, and Build Requests, plus a visual task-status breakdown panel",
      "Each dashboard card is filterable by Project Reference at the top of the page, and the task cards click through to the List view with the matching project + assignee + status filters pre-applied",
      "EIRs, ECNs, and Build Requests are mock counts for now — their SharePoint lists don't exist yet. The scaffolding is in place so wiring up real data later is a single-file swap (src/data/dashboardMockData.ts → a real hook)",
      "Header nav now has Dashboard + List as separate entries; bookmarked links to '/' show the dashboard, '/list' is the task list",
    ],
  },
  {
    version: "0.7.1",
    date: "2026-05-19",
    changes: [
      "About page diagrams simplified — system flow now collapses Views / Hooks / API into one vertical lane instead of one node per view, and the data model uses a left-to-right layout that doesn't fan as many arrows across the same lines",
    ],
  },
  {
    version: "0.7.0",
    date: "2026-05-19",
    changes: [
      "New 'About' page in the footer — a high-level system map and data-model diagram showing how the views, hooks, API layer, Microsoft Graph, and the three SharePoint lists connect to each other",
      "Diagrams are rendered with Mermaid (lazy-loaded so the main bundle stays trim) and live as plain text inside src/views/AboutView.tsx — edit them in place when you add a structural piece",
      "CLAUDE.md now spells out 'updating the About diagrams' as part of the recipe for adding a view, hook, API module, or SharePoint list so the chart stays in sync with reality",
    ],
  },
  {
    version: "0.6.12",
    date: "2026-05-19",
    changes: [
      "NumberedTitle is back on new tasks — format T{n}-{projectRef}-{title} where n is the count of existing tasks under the chosen project + 1. Earlier we'd disabled the write thinking the column was read-only; it isn't, it was the people-field shape that was 400'ing. The list view, Kanban cards, detail page, and print view all already prefer NumberedTitle.",
      "Kanban cards now show NumberedTitle instead of the plain title (the only surface that was still showing the bare title).",
      "Internal: extracted multiPersonField/multiLookupField helpers in src/lib/graphFields.ts so every future form that writes a multi-person/multi-lookup field gets the @odata.type annotation for free — no more hand-built payloads and the same 400 trap waiting elsewhere.",
    ],
  },
  {
    version: "0.6.11",
    date: "2026-05-19",
    changes: [
      "Internal: removed the temporary createTask payload log — v0.6.9's @odata.type fix is confirmed working",
    ],
  },
  {
    version: "0.6.10",
    date: "2026-05-19",
    changes: [
      "Loading screen now rotates through whimsical verbs (Cogitating, Wrangling, Reticulating…) instead of a dry 'Loading tasks…', and explains that the first load is the slow one — subsequent loads come from cache",
      "Project Reference dropdowns now sort 0000, 0001, 0002, … 0010 (natural-numeric order) across the filter bar, the new-task form, and the test-sheet form",
      "Parent Task and Task Reference dropdowns sort the same way — T2 before T10, not the lexical T10 before T2",
    ],
  },
  {
    version: "0.6.9",
    date: "2026-05-19",
    changes: [
      "Fix (attempt 3): multi-value Assigned and Watchers writes now include the '@odata.type: Collection(Edm.Int32)' annotation alongside the integer array — the documented Graph v1.0 format. The v0.6.7 plain-array shape still got rejected; this third try is the format Microsoft actually documents",
    ],
  },
  {
    version: "0.6.8",
    date: "2026-05-19",
    changes: [
      "Internal: re-added the temporary createTask payload log — v0.6.7's fix didn't fully resolve the Graph 400, need another look at the body shape",
    ],
  },
  {
    version: "0.6.7",
    date: "2026-05-18",
    changes: [
      "Fix: creating or editing a task with people in Assigned or Watchers no longer 400s — the multi-person field write was using the old SharePoint REST shape ({ results: [123] }) which Microsoft Graph v1.0 rejects; switched to the plain array shape ([123]) it actually wants",
      "Removed the temporary debug log added in v0.6.6 — root cause identified",
    ],
  },
  {
    version: "0.6.6",
    date: "2026-05-18",
    changes: [
      "Internal: temporary console.log on task creation so we can see exactly which fields are being sent to SharePoint — diagnosing a stubborn Graph 400 on create. Will be removed once we figure out which field shape is wrong.",
    ],
  },
  {
    version: "0.6.5",
    date: "2026-05-18",
    changes: [
      "Fix: creating a task in real mode no longer 400s on the NumberedTitle field — it turns out that column is read-only / server-calculated on the live SharePoint list. The 0.6.4 attempt to write it directly was reverted. New tasks will display whatever SharePoint computes (which may be empty until the list's formula populates) and the mapper falls back to the plain Title in the meantime",
    ],
  },
  {
    version: "0.6.4",
    date: "2026-05-18",
    changes: [
      "New tasks now get an auto-generated NumberedTitle like T12-0017-Endurance run (counting under the chosen project + the project's 4-char code prefix) — previously the column was left blank in real mode so new tasks displayed as just their plain title",
      "Parent Project is now required on create — the dropdown opens to 'Select a project…' and the Create button stays disabled until you pick one",
      "Assigned and Watchers on the new/edit task form now use a searchable dropdown — same pattern as the filter bar — instead of the pill chooser",
      "Creating a task while your SharePoint identity is still resolving no longer aborts — the unresolved person is silently skipped on the wire rather than failing the whole submit",
    ],
  },
  {
    version: "0.6.3",
    date: "2026-05-18",
    changes: [
      "Apply the same 'omit empty fields on create' fix to new test sheets so submitting one in real mode doesn't fail on SharePoint's strict 400",
    ],
  },
  {
    version: "0.6.2",
    date: "2026-05-18",
    changes: [
      "Fix: creating a new task in real mode no longer fails with a Graph 400 — the API used to send null values for fields the user didn't pick (priority, category, due date, parent project) which SharePoint rejects on create; we now omit those fields instead",
    ],
  },
  {
    version: "0.6.1",
    date: "2026-05-18",
    changes: [
      "Sending a comment now feels instant — the comment appears in the thread the moment you click Send, while SharePoint catches up in the background (previously you waited 2-4 seconds for three Graph calls to round-trip)",
      "If the server rejects the comment, it's removed from the thread and an inline error appears above the composer so you can retry",
      "Removed the 'someone else just commented, send anyway?' modal — the existing background poll and 'new comments' banner handle that case non-blockingly",
    ],
  },
  {
    version: "0.6.0",
    date: "2026-05-18",
    changes: [
      "New 'Test Sheets' tab in the top nav — see, search, create, and edit test sheets stored in the SharePoint Test Results list",
      "Each task now has a 'New Test Sheet' button on its detail page; click it to create a test sheet pre-linked to that task and its parent project",
      "Tasks that have test sheets show them as clickable pills on the task detail page",
      "Test sheets carry all 11 SharePoint columns: Title, Product, Serial Number, Purpose, Test Date, Project + Task references, Tester, Testing Steps, Results, Firmware Version",
    ],
  },
  {
    version: "0.5.2",
    date: "2026-05-18",
    changes: [
      "Filter dropdowns now have a search box at the top — type to narrow the options down instead of scrolling through every project or person",
      "Created By dropdown matches the same style as Project Reference and Assigned for consistency (was a native dropdown before)",
    ],
  },
  {
    version: "0.5.1",
    date: "2026-05-18",
    changes: [
      "Initial task load is meaningfully faster — we now only ask SharePoint for the ~15 columns the app actually uses, instead of all 200+ columns on the list",
      "Tasks and projects are fetched in parallel on first load instead of one after the other, saving another round-trip of latency",
      "Cached task list now stays 'fresh' for 2 minutes (was 30 seconds), so switching between List and Kanban or refocusing the tab doesn't trigger a refetch",
    ],
  },
  {
    version: "0.5.0",
    date: "2026-05-18",
    changes: [
      "Project Reference and Assigned filters now accept multiple selections — pick a set of projects or a set of people and the list/board shows tasks matching any of them",
      "Status pill counts at the top of the list view now reflect what the other filters select — they answer 'of the tasks matching my filters, how many are in each status' instead of always showing the global counts",
      "Each multi-select shows an ✕ when you have selections; click it to clear that filter in one step",
    ],
  },
  {
    version: "0.4.3",
    date: "2026-05-18",
    changes: [
      "Task detail page no longer scrolls sideways when a comment or description contains a very long URL or unbroken string — long content now wraps to the column width",
      "Code blocks and tables inside comments now scroll inside themselves rather than pushing the whole page wider",
    ],
  },
  {
    version: "0.4.2",
    date: "2026-05-18",
    changes: [
      "Task detail page now shows 'Created By' in the sidebar — the person who created the task, taken from SharePoint's built-in created-by record (no extra Graph calls)",
      "Printable task view also includes Created By for documentation/audit purposes",
    ],
  },
  {
    version: "0.4.1",
    date: "2026-05-18",
    changes: [
      "Kanban board's horizontal scrollbar now stays at the bottom of the screen — previously you had to scroll the whole page down past tall columns to reach it",
    ],
  },
  {
    version: "0.4.0",
    date: "2026-05-18",
    changes: [
      "Home page now filters to 'Assigned to me' by default — the first thing you see is your tasks, not everyone's; pick 'Anyone' in the dropdown to clear it",
      "Kanban board now has the same filter bar as the list view; filters apply to the cards in each column",
      "Filter state is shared between List and Kanban — switching views keeps your filters, and refreshing the page preserves them too",
      "Filters live in the URL so a link you share carries the same view the recipient sees",
    ],
  },
  {
    version: "0.3.5",
    date: "2026-05-15",
    changes: [
      "Fix a subtle bug where editing a comment would prepend a stray '0' record to the SharePoint Communication field (visible only in the raw stored data; the comment thread still rendered correctly, but the field grew slightly larger with each edit)",
      "Internal: backfill src/lib to 100% unit-test coverage (parser, sanitiser, mappers, graph helpers) as the first step toward the 100%-everywhere project standard",
    ],
  },
  {
    version: "0.3.4",
    date: "2026-05-15",
    changes: [
      "Edit your own comments in-place on the task detail page — a pencil icon next to your comment opens an inline editor with Save / Cancel; Esc cancels, Ctrl+Enter saves",
      "Edits preserve the original timestamp and author so the audit trail stays intact; only the body text changes",
      "Edit is limited to the comment's own author (matched by email); attachments on edited comments are preserved",
    ],
  },
  {
    version: "0.3.3",
    date: "2026-05-15",
    changes: [
      "Real-mode prep: request the narrower Sites.Selected Graph scope at sign-in instead of Sites.ReadWrite.All, matching the planned Entra app registration",
    ],
  },
  {
    version: "0.3.2",
    date: "2026-05-14",
    changes: [
      "Add the Altronic brandmark and wordmark to the top of the printable task view",
      "Add a confidential-information footer to the printable view ('Confidential — Altronic internal use only. Not to be shared externally.') plus a Confidential badge in the header",
    ],
  },
  {
    version: "0.3.1",
    date: "2026-05-14",
    changes: [
      "Fix Print button bouncing to the sign-in screen — the printable view now opens directly without re-asking for a demo bypass in the new tab",
    ],
  },
  {
    version: "0.3.0",
    date: "2026-05-14",
    changes: [
      "Add a Print button on the task detail page that opens a clean printable view in a new tab and auto-opens the browser's print dialog — use 'Save as PDF' there to export the task",
      "The printable view includes the title, full metadata block (priority, dates, assignees, watchers, projects, labels, parent task, etc.), description, child tasks, and the complete comment thread with author and timestamp",
      "Print layout uses light styling regardless of the app theme so PDFs look the same whether you're in light or dark mode",
    ],
  },
  {
    version: "0.2.6",
    date: "2026-05-14",
    changes: [
      "When someone else comments on a task you're viewing, a banner appears above the thread (e.g. 'New comment from Bob') with a 'Show new' button — the comments stay frozen until you choose to refresh, so you don't lose your place mid-reply",
      "Background poll runs every 20 seconds while a task detail page is open; pauses when the tab is hidden",
      "Pre-flight check on Send: if someone else commented in the last minute, you'll be asked to confirm before posting (mitigates the Communication-field lost-update race without realtime infrastructure)",
    ],
  },
  {
    version: "0.2.5",
    date: "2026-05-13",
    changes: [
      "Add 'New Task' button on the List and Kanban views that opens a full task-creation form",
      "Add an 'Edit' button on the task detail page that opens the same form pre-filled, so all fields can be edited in one place",
      "The form covers title, description, status, priority, category, due date, labels, parent project, parent task, related projects, assignees, watchers, and software revision",
      "Default new tasks to Priority = Medium (matches the Power App default)",
      "Cycle detection in the parent-task picker prevents a task from being made its own ancestor",
      "ESC closes the modal; click outside to dismiss; title input is focused on open",
      "Demo mode now persists tasks and projects to localStorage so changes survive a refresh — Reset Demo clears them",
      "Add Software Revision field to the task type and surface it on the detail sidebar when set",
    ],
  },
  {
    version: "0.2.4",
    date: "2026-05-13",
    changes: [
      "Resolve signed-in user's SharePoint lookupId on first sign-in (fixes Watch button and assignee writes failing silently in real mode)",
      "Sanitise all user-authored HTML through DOMPurify before rendering (comments, descriptions) — defence-in-depth against XSS",
      "Fail loud at startup if real-mode env vars are missing, rather than rendering a half-broken page",
      "Switch MSAL token cache from sessionStorage to localStorage so users stay signed in across browser restarts",
      "Show a retryable error screen if MSAL initialisation fails, instead of getting stuck on 'Initialising authentication…'",
      "When person-field writes would silently drop the current user, throw a clear error instead",
      "Use the cached task list to populate the detail view, avoiding a redundant query",
      "Internal: add newline separator between comment records for safer parsing",
      "Internal: bump package.json version (was stuck at 0.1.0)",
      "Internal: remove dead lint script that pointed to nothing",
    ],
  },
  {
    version: "0.2.3",
    date: "2026-05-13",
    changes: [
      "Update sign-in page copy: 'Sign in with your altronic-llc email'",
    ],
  },
  {
    version: "0.2.2",
    date: "2026-05-13",
    changes: [
      "Demo mode now shows the sign-in page on every fresh tab, with a 'Continue as Demo User' button to bypass",
      "The 'Reset demo' menu item now clears the bypass so the sign-in page reappears after a reload",
    ],
  },
  {
    version: "0.2.1",
    date: "2026-05-13",
    changes: [
      "Disable Kanban drag-and-drop on phones (tablets and desktop still drag normally)",
      "On phones, tap a card to open it; change status from the detail page's Status dropdown",
      "Add a small hint at the top of the Kanban view on phones explaining the change",
    ],
  },
  {
    version: "0.2.0",
    date: "2026-05-13",
    changes: [
      "Add picture and file attachments to comments, with drag-and-drop or click-to-attach",
      "Add parent project picker on the task detail page (dropdown of projects from SharePoint Project Overview list)",
      "Add multi-select 'Related Projects' field on each task; click a project chip to navigate to that project's overview",
      "Add a new project-overview page that lists every task linked to a given project (as parent or related)",
      "Add an Admin → Projects page where authorized users can create new project references",
      "Add parent / child task links: select a parent task on the detail page, see linked children listed below the description; clicking either navigates between them",
      "Cycle detection prevents a task from being its own ancestor",
      "Add Watch / Watching toggle that adds you to the SharePoint Watchers field (drives existing Power Automate watcher emails)",
      "Make Priority, Category, Labels, Due Date, and Assigned editable directly from the detail page sidebar",
      "Sign-in identity now drives the comment author and watch toggle (demo user in mock mode, MSAL account in real mode)",
      "Add a branded sign-in landing page shown when no user is authenticated (real mode only — demo mode bypasses sign-in automatically)",
      "Add a user menu in the header with initials avatar, full name, email, and Sign out",
      "Handle expired sessions gracefully: silent token refresh tries first, falls back to a sign-in popup, falls back to the sign-in page if all else fails",
      "Treat Microsoft Graph 401 responses as a session-expired event rather than a generic error",
    ],
  },
  {
    version: "0.1.4",
    date: "2026-05-13",
    changes: [
      "(Skipped — these changes shipped as part of v0.2.1)",
    ],
  },
  {
    version: "0.1.3",
    date: "2026-05-13",
    changes: [
      "Make the app fully responsive on mobile phones and tablets",
      "Header collapses to two rows on phones with a dedicated theme toggle",
      "Task list rows stack vertically on small screens; last-comment column hides on phones and tablets",
      "Kanban touch-drag now requires a 200ms long-press so normal scrolling still works",
      "Form inputs use 16px font on mobile to prevent iOS Safari auto-zoom",
      "Browser address bar matches app theme color (white on light, dark on dark)",
    ],
  },
  {
    version: "0.1.2",
    date: "2026-05-13",
    changes: [
      "Fix search placeholder text being hidden behind the magnifying-glass icon",
      "Add app footer with maintainer contact",
      "Add version history (this!)",
    ],
  },
  {
    version: "0.1.1",
    date: "2026-05-13",
    changes: [
      "Switch default theme to light (dark still available via toggle)",
      "Fix Kanban drag-and-drop — entire card is now draggable",
      "Replace generic logo with official Altronic brandmark and wordmark",
      "Logos auto-adapt to light/dark theme",
    ],
  },
  {
    version: "0.1.0",
    date: "2026-05-13",
    changes: [
      "Initial release with mock data",
      "List view with status filters, project/assigned/search/created-by filters",
      "Kanban view with six status columns",
      "Task detail view with description, metadata sidebar, and comments",
      "Plain-text comment composer that appends to SharePoint Communication field",
      "Light and dark themes with persistent toggle",
      "Deployed to GitHub Pages with auto-build on push",
    ],
  },
];

/** Current version — derived from the top entry. */
export const CURRENT_VERSION = CHANGELOG[0].version;
