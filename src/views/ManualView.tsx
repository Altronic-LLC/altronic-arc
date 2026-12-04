import { useMemo, useState } from "react";
import { ArrowLeft, BookOpen, Search, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { CURRENT_VERSION } from "@/data/changelog";
import { BuildRequestWorkflowDiagram } from "@/components/BuildRequestWorkflowDiagram";
import { EirWorkflowDiagram } from "@/components/EirWorkflowDiagram";
import { FaitWorkflowDiagram } from "@/components/FaitWorkflowDiagram";
import { PartsApprovalWorkflowDiagram } from "@/components/PartsApprovalWorkflowDiagram";
import { cn } from "@/lib/cn";

// =============================================================================
// User Manual — the in-app "how does this work" page.
//
// IMPORTANT: this is the source of truth for end-user documentation. Treat
// it the way you treat the About-page diagrams: any user-visible feature
// change should update the relevant section here in the SAME commit.
// CLAUDE.md's "User-visible changes" rule applies to this file.
//
// Each section is defined as data:
//   { id, title, keywords[], searchText, render: () => JSX }
//
// The keywords + searchText are what the in-page search ranks against. When
// you add or edit a section, update keywords with synonyms users would type
// ("ping", "tag", "at-mention" all → comments section), and update
// searchText with a concise summary of the body. Both are case-insensitive.
//
// Section ids are stable anchor targets — don't rename them or external
// links into the manual break.
// =============================================================================

interface ManualSection {
  id: string;
  title: string;
  group?: string;
  /** Synonyms / phrasings users might search for. Weighted highest in scoring. */
  keywords: string[];
  /** Plain-text summary used by the search scorer. */
  searchText: string;
  render: () => React.ReactNode;
}

const SECTIONS: ManualSection[] = [
  {
    id: "quick-start",
    title: "Quick start",
    keywords: [
      "sign in",
      "log in",
      "login",
      "first time",
      "getting started",
      "open the app",
      "where do i start",
      "date picker",
      "choose a year",
      "pick a date",
      "calendar",
    ],
    searchText:
      "Sign in with your altronic-llc.com account. The Dashboard opens after sign-in. A Refresh button in the header pulls the latest data from SharePoint at any time without reloading the page, so anything you have open — a form, a set of filters, a half-typed comment — is kept; its icon spins while data is coming in. Use the top nav to switch between Dashboard, the Departments dropdown, and Admin. The Departments dropdown mirrors the dashboard: Engineering (Engineering Tasks, EIRs, Test Sheets, Project Folders, Build Requests, Drawing File Logs, CSA Listings, Where Am I?, ECNs), Panels, Operations, Coils (Potting Sample Log), Quality Control (Digital QC Defect Log, Ignition QC Defect Log, QC Forms, Quality Fixture Log), Supply Chain (Gray Market Requests, FAITs, MRB, Suppliers/SRM Tool, Cold Call Log), and Customer Service / Sales (Open Orders Report, Visit Reports, Customers/CRM Tool). Every date in ARC is picked from a calendar: the month and year at the top of it are dropdowns, so you can jump straight to a year instead of clicking the arrow a month at a time, which matters most for older dates like a CSA listing's Date Certified. A record's existing year is always offered however old it is.",
    render: () => (
      <>
        <P>
          Sign in with your <code>@altronic-llc.com</code> Microsoft account when
          prompted. Once you're in, the <strong>Dashboard</strong> opens with a
          summary of your open work. The top nav has a{" "}
          <strong>Departments</strong> dropdown that mirrors the dashboard's
          sections — <strong>Engineering</strong> (Engineering Tasks, EIRs, Test
          Sheets, Project Folders, Build Requests, Drawing File Logs, CSA
          Listings, Where Am I?, ECNs), <strong>Panels</strong>,{" "}
          <strong>Operations</strong>, <strong>Coils</strong> (Potting Sample
          Log), <strong>Quality Control</strong> (Digital QC Defect Log,
          Ignition QC Defect Log, QC Forms, Quality Fixture Log), <strong>Supply Chain</strong> (Gray Market Requests,
          FAITs, MRB, and the Suppliers SRM tool), and{" "}
          <strong>Customer Service / Sales</strong> (Open Orders Report, Visit
          Reports, and the Customers CRM tool). Engineering Tasks use the{" "}
          <strong>List</strong> and{" "}
          <strong>Kanban</strong> views.
          Your tasks are filtered to you by default — pick "Anyone" in the
          Assigned filter to see the rest of the team's work.
        </P>
        <Tip>
          All views share the same data — a change you make in one shows up in
          the others within seconds.
        </Tip>
        <H3>Picking a date</H3>
        <P>
          Every date in ARC is chosen from a calendar rather than typed. Click
          the field and the calendar opens on the date already set, or on this
          month if it&apos;s empty.
        </P>
        <P>
          The <strong>month and year at the top are dropdowns</strong> — use
          them to jump straight to a year instead of clicking the arrow one
          month at a time. That matters most where dates run well into the
          past, like a <strong>Date Certified</strong> on a CSA listing. An
          existing record&apos;s year is always in the list however old it is,
          so you can always change it. The arrows beside them still nudge a
          month either way, and <strong>Today</strong> and{" "}
          <strong>Clear</strong> sit at the bottom.
        </P>
      </>
    ),
  },
  {
    id: "sharepoint-access",
    title: "When you don't have access to something",
    keywords: [
      "no access",
      "access denied",
      "permission",
      "permissions",
      "padlock",
      "locked",
      "greyed out",
      "empty list",
      "nothing showing",
      "can't see records",
      "sharepoint access",
      "ask an admin",
      "check again",
    ],
    searchText:
      "ARC reads its data from SharePoint lists, and access to those lists is granted per site by an administrator — it is not something ARC controls. If your account can't read a list, ARC says so rather than showing an empty screen. A notice appears in the footer, between the maintainer's name and the About button, naming the app or apps affected and the SharePoint site to ask about, with a Check again button to press once access has been granted. A message too long for the footer scrolls sideways; hover over it to pause it, or click it to read it in a popup. On a narrow screen it collapses to an alert icon that opens the same message in a popup. On the Dashboard, a card for an app you can't reach shows a padlock and can't be clicked. In the Departments menu, the same app shows a padlock instead of a link. Nothing is hidden — you can still see that the app exists, which is what you ask for access to. A padlock is different from a Soon label, which means the app hasn't been built yet. Ask an admin, or the IT service desk, for access to the named SharePoint site; once granted, press Check again or reload ARC. Reference lists behind a screen count too, so a screen can say it is unavailable when the main list is fine but a lookup list behind it is not.",
    render: () => (
      <>
        <P>
          ARC reads everything from SharePoint lists, and who can read which
          list is decided in SharePoint by an administrator — not in ARC. If
          your account can't read one, ARC tells you instead of showing an
          empty screen that looks like there's simply nothing there. It checks
          when it loads, so anything you can't reach is marked from the start
          rather than only once you've opened it.
        </P>
        <H3>What you'll see</H3>
        <P>
          A notice appears in the <strong>footer</strong>, between the
          maintainer's name and the About button, naming what's affected and
          the SharePoint site to ask about. A message too long for the footer
          scrolls sideways — hover over it to pause it, or click it to read it
          in a popup. On a narrow screen it shows as an alert icon — tap it for
          the full message. On the Dashboard, the card
          for that app shows a <strong>padlock</strong> and can't be clicked; in
          the <strong>Departments</strong> menu, the same app shows a padlock
          instead of a link. Inside a screen you've already opened, you'll get a
          notice in place of the list.
        </P>
        <P>
          Nothing is hidden. A locked app still shows its name, because that's
          what you need in order to ask for it. A padlock is not the same as a{" "}
          <strong>Soon</strong> label — Soon means the app hasn't been built
          yet.
        </P>
        <P>
          A padlocked app tells you which of two things happened.{" "}
          <strong>No access</strong> means SharePoint refused it and an admin
          can grant it. <strong>Unavailable</strong> means nothing was refused
          and the data still isn't there — a folder ARC can't find, or a list
          whose records are all hidden from your account. Open it and the screen
          says which; the second one is still usually a permission to ask for,
          just a different one.
        </P>
        <H3>Getting it fixed</H3>
        <P>
          Ask an admin or the IT service desk for access to the SharePoint site
          named in the message. Once it's granted, press{" "}
          <strong>Check again</strong> on the banner — no need to sign out.
        </P>
        <P>
          Some screens also read smaller lookup lists behind the scenes (part
          numbers, employees, remarks). If one of those is out of reach the
          screen will say so and stop you adding a new entry, even though the
          main list is fine — that's deliberate, so a half-saved entry can't be
          lost.
        </P>
      </>
    ),
  },
  {
    id: "dashboard",
    title: "The Dashboard",
    keywords: [
      "dashboard",
      "home page",
      "landing page",
      "cards",
      "counts",
      "active items",
      "engineering tasks card",
      "eirs card",
      "test sheets card",
      "build requests",
      "ecns",
      "operational tasks",
      "maintenance tasks",
      "maintenance card",
      "work orders card",
      "coming soon",
      "placeholder",
      "mine",
      "company",
      "my stats",
      "company stats",
      "per user",
      "departments",
      "engineering",
      "panels",
      "panel dashboard",
      "panel tasks",
      "project folders",
      "operations",
      "supply chain",
      "customer service",
      "sales",
      "sections",
      "project filter",
      "project picker",
      "choose a project",
      "all projects",
      "quick links",
      "dashboard buttons",
      "dashboard shortcuts",
      "quick link buttons",
    ],
    searchText:
      "The Dashboard is grouped into department sections — Engineering, Panels, Operations, Coils, Quality Control, Supply Chain, and Customer Service / Sales — each a divider heading with its cards beneath. A department can show a row of admin-managed Quick Links buttons above its cards, linking out to a SharePoint site or another tool outside ARC; the row only appears once an admin has added at least one for that department, at /admin/quick-links. Engineering has live cards: Engineering Tasks, EIRs, Test Sheets and more. Coils has the Potting Sample Log; Quality Control has the Digital QC Defect Log, Ignition QC Defect Log, QC Forms and the Quality Fixture Log; Supply Chain has Gray Market Requests, Suppliers (the SRM tool), the Cold Call Log, Cost Impact Notices, FAITs and MRB (which counts the live entries still waiting on a disposition); Customer Service / Sales has Open Orders Report, Visit Reports and Customers (the CRM tool). Most live cards show the count of active items (tasks not Complete, EIRs not Closed), a colour-coded status mini-bar, and click through to that type's page; a few — Open Orders Report, Visit Reports, Suppliers, the Cold Call Log, Cost Impact Notices and Customers — are description-only, since there's no count that reads as more useful than the tool itself. A Mine / Company switch flips every count and bar between your own items and the whole company's; Mine is the default. A project picker sits next to it and works the same way — pick a project and every card's count and mini-bar narrows to just that project, in place, combining with Mine/Company rather than navigating anywhere. Clicking a card afterward opens that type's full list pre-filtered to the picked project. The page shows its cards straight away; a card still waiting on its SharePoint list says Loading… and can't be opened until its count arrives, and during a refresh each card keeps its last count, stays clickable and shows Updating.",
    render: () => (
      <>
        <P>
          The home page after sign-in is organised into{" "}
          <strong>department sections</strong> — Engineering, Panels,
          Operations, Coils, Quality Control, Supply Chain, and Customer Service
          / Sales — each a divider heading across the page with that team's
          cards beneath it. A card is either live or a dimmed{" "}
          <strong>Coming soon</strong> placeholder, so the sections fill in as
          each team's tools come online.
        </P>
        <P>
          A department can also show a row of <strong>Quick Links</strong>{" "}
          buttons above its cards — shortcuts to a SharePoint site, a vendor
          portal, or anywhere else outside ARC that team opens often. Admins
          manage these at <strong>Admin → Quick Links</strong>; the row only
          appears once a department has at least one configured, and clicking
          a button opens it in a new tab.
        </P>
        <P>
          The cards appear as soon as the page opens. A card whose SharePoint
          list is still loading says <strong>Loading…</strong> instead of a
          number and can't be opened until its count arrives; cards that just
          describe a tool can be opened straight away. When the data refreshes
          (the Refresh button, or coming back after an edit), each card keeps
          its last count, stays clickable and shows a small{" "}
          <strong>Updating</strong> marker.
        </P>
        <P>
          Within a section you get one <strong>card per work type</strong>. Each
          live card shows the count of <strong>active items</strong> for that
          type, a colour-coded status mini-bar (each status a distinct colour),
          and clicks through to that type's page.
        </P>
        <P>
          A <strong>Mine / Company</strong> switch in the top right flips every
          count and bar between <strong>your own items</strong> and the{" "}
          <strong>whole company's</strong>. <strong>Mine</strong> is the default
          — "yours" means items assigned to you (an assignee on a task, an
          assigned engineer on an EIR, the tester on a test sheet).
        </P>
        <P>
          A <strong>project picker</strong> sits next to it and works the same
          way. Pick a project and every card's count and mini-bar narrows down
          to just <strong>tasks</strong>, <strong>EIRs</strong>, and{" "}
          <strong>test sheets</strong> tied to that project reference — in
          place, no navigation. It combines with Mine/Company (e.g. "my active
          tasks on Project X"). Clicking a card afterward opens that type's
          full list pre-filtered to the picked project.
        </P>
        <UL>
          <LI>
            <strong>Engineering Tasks</strong> — tasks that aren't Complete.
            Opens the Task List (filtered to you in Mine). The mini-bar splits
            the active tasks by status.
          </LI>
          <LI>
            <strong>EIRs</strong> — EIRs that aren't Closed. Opens the EIRs list
            (filtered to you in Mine), with a status mini-bar.
          </LI>
          <LI>
            <strong>Test Sheets</strong> — test records (yours in Mine). Opens
            the Test Sheets list.
          </LI>
        </UL>
        <P>
          Other departments have their own cards further down the page —{" "}
          <strong>Coils</strong> (Potting Sample Log),{" "}
          <strong>Quality Control</strong> (Digital QC Defect Log, Ignition QC
          Defect Log, QC Forms, Quality Fixture Log), <strong>Supply Chain</strong> (Gray Market Requests,
          Suppliers, Cost Impact Notices, FAITs, MRB) and{" "}
          <strong>Customer Service / Sales</strong> (Open Orders Report,
          Visit Reports, Customers) all open straight to their lists, and{" "}
          <strong>Panels</strong> and <strong>Operations</strong> link to
          their orders, tasks, the Teradyne Log and{" "}
          <strong>Maintenance</strong> — whose card counts open work orders,
          says how many are overdue, and opens the Maintenance Calendar. The{" "}
          <strong>Customers</strong> and <strong>Suppliers</strong> cards
          describe the CRM/SRM tool rather than showing a count — neither a
          customer nor a supplier is "assigned" the way a task or an EIR is,
          so there's no number that reads as more useful than the tool
          itself.
        </P>
        <P>
          Types whose SharePoint list isn't built yet — Coils'{" "}
          <strong>Coil Defect Log</strong>, and{" "}
          <strong>Customer Service / Sales</strong> (Customer Feedback,
          Pricing Requests) — appear as dimmed{" "}
          <strong>Coming soon</strong> placeholders. They'll light up with live
          counts as each department comes online.
        </P>
      </>
    ),
  },
  {
    id: "my-agenda",
    title: "My Agenda",
    keywords: [
      "agenda",
      "my agenda",
      "due date",
      "due soon",
      "overdue",
      "reminder",
      "reminders",
      "upcoming",
      "what's due",
      "requested completion",
      "badge",
      "watching",
    ],
    searchText:
      "My Agenda lists your Engineering tasks and EIRs that are overdue or coming due. Open it with the My Agenda button in the header; a red number on it counts your items overdue or due today. Items are grouped Overdue, Today, Tomorrow and each day after, and overdue items stay until they're done or re-dated. Tasks appear when you're assigned, they have a Due Date and aren't Complete. EIRs appear when you're an assigned engineer and they have a Requested Completion Date; Closed, EIR Not Accepted and Response Accepted EIRs are left out, and the LTB date isn't used. Look 7, 14, 30 or 90 days ahead, and include items you're watching; ARC remembers both. A list that can't load says so rather than showing nothing due.",
    render: () => (
      <>
        <P>
          <strong>My Agenda</strong> lists your Engineering tasks and EIRs
          that are overdue or coming due. Open it with the{" "}
          <strong>My Agenda</strong> button (calendar icon) in the header. A red
          number on the button is how many of your items are overdue or due
          today. The number doesn't appear until your tasks and EIRs have
          loaded, and it doesn't appear at all when nothing is due.
        </P>
        <P>
          Items are grouped as <strong>Overdue</strong> first, then{" "}
          <strong>Today</strong>, <strong>Tomorrow</strong> and each day after.
          An overdue item stays at the top until you complete it or change its
          date. Click a row to open the task or EIR.
        </P>
        <UL>
          <LI>
            <strong>Tasks</strong> appear when you're one of the Assigned
            people, the task has a Due Date, and it isn't Complete.
          </LI>
          <LI>
            <strong>EIRs</strong> appear when you're an assigned engineer and
            the EIR has a Requested Completion Date. EIRs that are Closed, EIR
            Not Accepted or Response Accepted are left out, because there's
            nothing left for the engineer to do on them. The LTB date isn't
            used.
          </LI>
        </UL>
        <P>
          Use the buttons at the top to look <strong>7, 14, 30 or 90 days</strong>{" "}
          ahead (14 is the default). Tick <strong>Include items I'm
          watching</strong> to add things you watch but aren't assigned to;
          those rows are marked <strong>Watching</strong>. The header number
          only counts items assigned to you. ARC remembers both choices in
          this browser, and the page address carries them, so you can share a
          link to the same view.
        </P>
        <P>
          If the task list or the EIR list can't load, the page says which one
          and offers a retry. It never shows that list as having nothing due.
        </P>
      </>
    ),
  },
  {
    id: "kept-open",
    title: "Keeping records open (tabs)",
    keywords: [
      "keep open",
      "kept open",
      "tabs",
      "tab",
      "open tabs",
      "pin",
      "pinned",
      "switch between",
      "working on",
      "reorder tabs",
    ],
    searchText:
      "Keep open adds a record to a row of tabs under the header, so you can switch between the tasks, EIRs and other records you're working on without opening extra browser tabs. Press Keep open at the top of a record's page; press Kept open to remove it. Click a tab to open that record; the tab for the page you're on is highlighted. Click the × to close a tab; the record itself is unchanged, and closing the tab for the page you're on keeps you on that page. Drag a tab to move it, or press Ctrl+Shift+Left or Right on a focused tab. Up to 10 can be open at once. On a phone the tabs are an Open menu. The tabs are kept in this browser only, survive a refresh, and are shared with other ARC tabs in the same browser, but not with other computers or other people. A tab's name follows the record's title when you visit it.",
    render: () => (
      <>
        <P>
          Press <strong>Keep open</strong> at the top of a task, EIR, build
          request or any other record's page to add it to a row of tabs under
          the header. Use them to switch between the records you're working on
          without opening extra browser tabs. Press{" "}
          <strong>Kept open</strong> to take the record back off.
        </P>
        <UL>
          <LI>
            Click a tab to open that record. The tab for the page you're on is
            highlighted.
          </LI>
          <LI>
            Click a tab's <strong>×</strong> to close it. This only removes the
            tab; the record itself doesn't change. Closing the tab for the page
            you're on keeps you on that page.
          </LI>
          <LI>
            Drag a tab to move it. With the keyboard, move to a tab and press{" "}
            <strong>Ctrl+Shift+←</strong> or <strong>Ctrl+Shift+→</strong>.
          </LI>
          <LI>
            Up to <strong>10</strong> records can be kept open at once. When you
            have 10, close one before adding another.
          </LI>
        </UL>
        <P>
          On a phone there's no room for tabs, so they're an{" "}
          <strong>Open</strong> menu under the header, in the same order.
        </P>
        <P>
          The tabs are saved in this browser only. They're still there after a
          refresh and in other ARC tabs in the same browser, but not on another
          computer, and nobody else sees them. If a record is renamed, its tab
          shows the new name the next time you open it. Visiting a page doesn't
          add a tab; only Keep open does.
        </P>
      </>
    ),
  },
  {
    id: "list-view",
    title: "Task List view",
    group: "Tasks",
    keywords: [
      "list",
      "all tasks",
      "task list",
      "show all tasks",
      "table view",
      "rows",
      "status pills",
      "search",
      "multiple keywords",
      "search syntax",
      "exact phrase",
      "quotes",
      "show all",
      "slow",
      "loading",
      "recently updated",
      "sort by",
      "engineering and operations",
      "operations tasks",
      "combined task list",
    ],
    searchText:
      "The List view shows every task with status pills at the top, a filter bar (Project, Category, Assigned, Search, Created By, Watching), and a New Task button. The Category filter shows only tasks filed under the categories you pick — Label Change or Drawing, say — rather than every task that mentions the word. The Watching filter shows only tasks that person watches — your own name is first in the list, so finding what you are tracking but are not assigned to is one pick. Search matches all fields on every list; multiple words are ANDed together, and double quotes match an exact phrase. Click a row to open the task detail. Filters live in the URL so views are shareable. Only the first 150 matches are rendered at once, with a show all link if there are more — filtering, sorting and the count always cover everything. Sort by orders the list by Created, Due date, Title, Status or Department. Switch from Engineering to Engineering + Operations at the top to see both departments' tasks in one list, each marked with its department and opening its own task page. While every task is loading, the List and Kanban show the 200 most recently updated tasks with a note, Kanban cards can't be dragged, and New Task waits so the new task is numbered correctly.",
    render: () => (
      <>
        <P>
          <code>/list</code> — every task in one scrollable list. The top of the
          page has:
        </P>
        <UL>
          <LI>
            <strong>Status pills</strong> — quick filters for Active, Backlog,
            In Progress, On Hold, Blocked, Complete. The counts update as you
            change the other filters below.
          </LI>
          <LI>
            <strong>Filter bar</strong> — Project Reference, Assigned, Created
            By (each multi-select with type-to-search), plus a free-text Search
            field.
          </LI>
          <LI>
            <strong>New Task</strong> button — opens the create form (see{" "}
            <a href="#tasks" className="text-accent underline-offset-2 hover:underline">
              Working with tasks
            </a>
            ).
          </LI>
          <LI>
            <strong>Sort by</strong> — above the rows: Created, Due date,
            Title, Status or Department. The arrow beside it flips the order.
          </LI>
        </UL>
        <H3>Seeing Operations tasks alongside</H3>
        <P>
          At the top of the list, switch from <strong>Engineering</strong> to{" "}
          <strong>Engineering + Operations</strong> to see both departments'
          tasks in one list. Each row is marked with its department, and
          clicking it opens that task's own page — edits happen there. The
          Operations task list has the same switch the other way round; see{" "}
          <a href="#operations-tasks" className="text-accent underline-offset-2 hover:underline">
            Operations Tasks
          </a>{" "}
          for how the combined status pills and the Department filter work.
          The combined view is a list only — the Kanban board still shows one
          department.
        </P>
        <H3>While the list is loading</H3>
        <P>
          Loading every task takes several seconds. While it does, the List and
          the Kanban board show the <strong>200 most recently updated tasks</strong>{" "}
          with a note saying the rest are loading, and fill in the moment they
          arrive. Until then the counts and filters cover only those tasks,
          Kanban cards can't be dragged, and the New Task form waits before
          creating — a new task's number is worked out from every task in its
          project.
        </P>
        <H3>How search works (all lists)</H3>
        <P>
          The Search box behaves the same on every list — Tasks, EIRs,
          Operations Tasks, Test Sheets:
        </P>
        <UL>
          <LI>
            It matches against <strong>every field</strong> on the item —
            title, description, status, people's names and emails, project
            names, part numbers, comment text and authors, due dates
            (as <code>2026-07-16</code>), everything.
          </LI>
          <LI>
            <strong>Multiple words narrow the results</strong>: each word must
            match somewhere, in any field, in any order.{" "}
            <code>coil bracket</code> finds items that mention both "coil" and
            "bracket" anywhere.
          </LI>
          <LI>
            <strong>Quotes search an exact phrase</strong>:{" "}
            <code>"purchase order"</code> only matches those two words
            side-by-side, in that order.
          </LI>
          <LI>
            Matching is case-insensitive, and results update a beat after you
            stop typing.
          </LI>
          <LI>
            On a big list, only the first 150 matches are shown at once — a{" "}
            <strong>Showing 150 — show all</strong> link appears above the
            rows if there are more. Filtering, sorting, and the "Showing N of
            M" count always cover every match; the cap only limits what's
            drawn on screen, which is what keeps typing in the search box
            responsive on a list with hundreds or thousands of rows. Narrow
            your search below 150 matches and it stops applying automatically.
          </LI>
        </UL>
        <P>
          Click any row to open the task's detail page. Filters live in the
          URL, so you can bookmark or share a filtered view as a link.
        </P>
      </>
    ),
  },
  {
    id: "kanban",
    title: "Kanban board",
    group: "Tasks",
    keywords: [
      "kanban",
      "board",
      "drag",
      "drop",
      "drag and drop",
      "columns",
      "status board",
      "move task",
      "change status",
    ],
    searchText:
      "The Kanban board groups tasks by status across six columns. Drag a card between columns to change status. Kanban is only available on tablets larger than an iPad mini and on desktop — on phones the Kanban option is hidden and links open the List view instead. ARC remembers whether you last picked List or Kanban, like the theme: pick Kanban once and the Dashboard card and the Departments menu open the board for you from then on, until you pick List again. The same goes for EIRs (List or Board) and Operations tasks. It is remembered per browser.",
    render: () => (
      <>
        <P>
          <code>/kanban</code> — every task as a card grouped by status. Six
          columns: Backlog → Selected for Development → In Progress → On Hold →
          Blocked → Complete.
        </P>
        <UL>
          <LI>
            <strong>Drag a card</strong> across columns to change its status —
            works on desktop and tablets. <strong>Kanban isn't available on
            phones</strong> (the board needs more width than a phone offers); on
            a phone the Kanban option is hidden and any Kanban link opens the{" "}
            <strong>List</strong> view instead.
          </LI>
          <LI>
            <strong>Click a card</strong> to open the task detail page.
          </LI>
          <LI>The same filter bar from the List view applies here too.</LI>
          <LI>
            <strong>ARC remembers your pick</strong>, like the theme. Press
            Kanban once and the Dashboard card and the Departments menu open
            the board for you from then on, until you press List again. EIRs
            (List or Board) and Operations tasks remember theirs the same way.
            It is remembered per browser, and a phone always opens the list.
          </LI>
        </UL>
      </>
    ),
  },
  {
    id: "tasks",
    title: "Working with tasks",
    group: "Tasks",
    keywords: [
      "create task",
      "new task",
      "make a task",
      "add a task",
      "edit task",
      "task fields",
      "status",
      "priority",
      "category",
      "assignee",
      "watchers",
      "due date",
      "labels",
      "parent project",
      "parent task",
      "related projects",
      "new child task",
      "child task",
      "create build request from task",
      "build request from task",
      "sub-task of a task",
      "numbered title",
      "complete a task",
      "mark complete",
      "can't complete task",
      "child tasks still open",
      "checklist",
      "check list",
      "checkbox in description",
      "task list in description",
      "turn into checklist",
      "sub-task",
      "subtask",
      "indent",
      "nested checklist",
      "to-do list",
    ],
    searchText:
      "Create tasks with the New Task button. Required: Title and Parent Project. NumberedTitle is auto-generated as T{n}-{projectRef}-{title}. Changing a task's Parent Project renumbers it: the task takes the next number in the new project, for example T3-0017-EMI sweep moved to 0042 becomes T7-0042-EMI sweep, and the Edit form shows the new number before you save. Editing the title keeps the number and changes only the text after it; the number is shown beside the title box and can't be typed over. An EIR whose Task Reference named the old title is updated to the new one, so its Linked Task card still finds the task, and Undo puts the old project and number back. Edit fields inline from the right sidebar of the detail page. Use Mark Complete or change Status to close out. A task with any child tasks not yet Complete can't be marked Complete itself — the Mark Complete button, the Status dropdown, the Edit form, and dragging a card to the Complete column on the Kanban all refuse it and say how many child tasks are still open, so finish or close those out first. The same goes for a task with a linked build request that isn't Complete yet: it can be closed once the build request is Complete, which means every part on it is done. The New Child Task button on a task's detail page opens the New Task form pre-filled and locked to that task's Parent Task and Parent Project, so a sub-task can't accidentally end up under the wrong parent or project; its Watchers start as the parent's and can be changed before creating; everything else on the form stays editable and submitting opens the new child task. The Description field can hold a custom checklist — click Turn into checklist while editing, or type - [ ] lines yourself, and check items off directly from the detail page. Checking a box instantly records your name and the time next to the item; unchecking asks Are you sure first and records who unchecked it. Indent a checklist line with Tab (or spaces) to make it a sub-task of the item above it; Shift+Tab outdents. One level of nesting; the parent shows a 1/2 count of its sub-tasks done and is never ticked automatically. Tab only indents on a checklist line — elsewhere it moves to the next field. The Description field also has a Rich text button for bold, italic, underline and lists. It warns before switching, because rich text turns off the checklist function — a rich description cannot use the - [ ] syntax. If the description ALREADY has checkboxes the button is disabled and says why, so you cannot lose a checklist you have been ticking; delete the checklist lines first if you really want rich text. Switching back to plain text restores checklists. The Create Build Request button raises a build request from the task: the form opens prefilled with the task's name and project, the Task Reference locked to that task, and the task's whole discussion copied into the new request's comments with each comment's original author and time kept. Afterwards the task page shows a Build Request chip with the request's number and status, and the build request page shows the task it came from. The button stays available so a task can raise a second request if the first was cancelled. Once linked, the task and the build request share one conversation: a comment on either appears on both, and a comment on a part within the build request appears on both marked as coming from that part, with a link that opens the part so a reply lands in the original thread. A copied comment keeps its original author and time. Each side emails its own watchers, so watching both still means one email per comment.",
    render: () => (
      <>
        <H3>Creating a task</H3>
        <P>
          Click <strong>New Task</strong> from the List, Kanban, or Dashboard.
          Fields:
        </P>
        <UL>
          <LI>
            <strong>Title</strong> (required) — short summary.
          </LI>
          <LI>
            <strong>Parent Project</strong> (required) — the project this task
            belongs to. The number prefix in the resulting{" "}
            <strong>NumberedTitle</strong> (e.g.{" "}
            <code>T15-0017-Endurance run</code>) is generated from this.
          </LI>
          <LI>
            <strong>Status, Priority, Category, Due Date, Labels</strong> —
            optional metadata.
          </LI>
          <LI>
            <strong>Assigned / Watchers</strong> — searchable dropdowns of
            team members. Multi-select; pick everyone who should be on this
            task. Tick <strong>Add myself as an assignee</strong> under
            Assigned to put yourself on it in one click; untick it to take
            yourself off.
          </LI>
          <LI>
            <strong>Description, Software Revision</strong> — free-text
            fields.
          </LI>
          <LI>
            <strong>Parent Task / Related Projects</strong> — for tasks that
            belong under a larger one or touch multiple projects. Both are{" "}
            <strong>searchable dropdowns</strong>: open one and start typing to
            narrow the list rather than scrolling it. Related Projects takes
            several — each pick lands as a chip you can remove with its ✕, and
            the task's own parent project isn't offered.
          </LI>
        </UL>
        <P>
          On submit, the app auto-generates the NumberedTitle as{" "}
          <code>T&#123;n&#125;-&#123;projectRef&#125;-&#123;title&#125;</code>{" "}
          where <em>n</em> is the count of existing tasks under that project +
          1, and the project ref is the four-character code prefix (e.g.{" "}
          <code>0017</code> for "0017-AMP-5000 Refresh").
        </P>
        <P>
          <strong>Changing the project renumbers the task.</strong> Pick a
          different Parent Project — in the sidebar or the Edit form — and the
          task takes the next number in that project:{" "}
          <code>T3-0017-EMI sweep</code> moved to 0042 becomes{" "}
          <code>T7-0042-EMI sweep</code>. The Edit form shows the new number
          before you save, and the toast after a sidebar change names it, with
          Undo. <strong>Editing the title keeps the number</strong> and
          changes only the text after it — the number sits beside the title
          box and can't be typed over. If the task was promoted from an EIR,
          that EIR's Task Reference is updated to the new title, so its Linked
          Task card still finds the task.
        </P>
        <H3>Editing a task</H3>
        <P>
          On the task detail page, the <strong>right sidebar</strong> lets you
          change status, priority, category, due date, labels, parent task,
          parent project, related projects, assignees, watchers, and software
          revision inline — no need to open a separate form. Every change is
          optimistic: the UI updates the moment you click, SharePoint catches
          up in the background.
        </P>
        <P>
          <strong>Related Projects</strong> in the sidebar is a{" "}
          <strong>searchable dropdown</strong> — open it, type to find the
          project, and tick it. Ticking a project that's already on the task
          takes it off again, so the same control both adds and removes. The
          projects currently on the task stay above it as chips you can click
          to open that project.
        </P>
        <P>
          <strong>Watchers</strong> in the sidebar works the same way as
          Assigned — a searchable picker with the current watchers shown as
          removable chips, so you can add or remove anyone directly instead
          of only being able to watch or unwatch yourself with the button at
          the top of the page.
        </P>
        <P>
          The <strong>Edit</strong> button at the top of the detail page opens
          the full task form for bulk edits of title + description in one go.
        </P>
        <P>
          <strong>New Child Task</strong>, next to Edit, opens the same New
          Task form already set to be a child of the task you're on — Parent
          Task and Parent Project are filled in and locked (shown as
          read-only, not a picker) so you can't accidentally pick a different
          parent or project by mistake. Everything else on the form — title,
          description, status, assignees, and the rest — is filled in as
          normal. Watchers start as the parent task's watchers, so whoever
          follows the parent follows the child too; add or remove anyone before
          pressing Create, and you're added yourself as with any new task.
          Submitting takes you straight to the new child task.
        </P>
        <P>
          <strong>Create Build Request</strong>, beside it, raises a build
          request from the task you&apos;re on. The form opens with the
          task&apos;s name and project already filled in, and the Task
          Reference locked to that task (read-only, not a picker). The
          task&apos;s <strong>whole discussion is copied across</strong> into
          the new request&apos;s comments — each comment keeps its original
          author and time, so the thread reads as the record of what was
          actually said, with a line at the top naming the task it came from.
          Everything else on the form is filled in as normal, and submitting
          takes you straight to the new build request.
        </P>
        <P>
          The two then <strong>link to each other</strong>: the task page
          shows a Build Request chip with the request&apos;s number and
          current status, and the build request page shows the task it was
          raised from. The button stays available afterwards — a task can
          legitimately need a second request if the first was cancelled, and
          every request raised from the task is listed.
        </P>
        <H3>Comments are shared between a task and its build request</H3>
        <P>
          Once the two are linked they share <strong>one conversation</strong>.
          A comment you post on the task appears on the build request, and a
          comment on the build request appears on the task — so nobody has to
          know which of the two a discussion started on.
        </P>
        <P>
          A comment on a <strong>part</strong> within a build request appears
          on both the task and the build request, marked{" "}
          <em>
            &quot;Posted on part &lt;number&gt; of build request
            &lt;number&gt;&quot;
          </em>{" "}
          so it is clear where it came from. Each copy carries a link —{" "}
          <strong>Open the part to reply</strong> — that takes you to that part
          with its card already expanded, so your reply lands in the thread the
          rest of that discussion is in rather than starting a second one.
        </P>
        <Tip>
          A copied comment keeps its <strong>original author and time</strong>,
          so the thread reads as a record of what was actually said. Reply from
          the link rather than typing on the copy — a reply on the copy is a new
          comment on that record, which is fine, but it won&apos;t sit under the
          original.
        </Tip>
        <P>
          Notifications follow the same rule as everywhere else: each side
          emails its own watchers. If you watch both the task and the build
          request you still get <strong>one</strong> email about a comment, not
          two.
        </P>
        <H3>Formatting a Description — the Rich text button</H3>
        <P>
          The Description field has a <strong>Rich text</strong> button for
          bold, italic, underline and lists. It asks before switching, because
          a rich description <strong>can&apos;t use checklists</strong> — the{" "}
          <code>- [ ]</code> syntax below only works in plain text.
        </P>
        <Tip>
          If the Description <strong>already has checkboxes</strong>, the Rich
          text button is <strong>disabled</strong> and says so. That&apos;s
          deliberate: each tick records who checked it and when, and formatting
          the description would remove all of it with no way back. Delete the
          checklist lines first if you genuinely want rich text on that
          description.
        </Tip>
        <P>
          On a description with no checkboxes you just get the warning, and
          switching back to plain text restores checklists. Whatever
          you&apos;ve typed carries across either way.
        </P>

        <H3>Custom checklists in the Description</H3>
        <P>
          Any Description can double as a checklist. While editing, click{" "}
          <strong>Turn into checklist</strong> next to the Description field —
          it converts each existing line into its own checkable item (an
          empty Description gets one blank item to start typing into). You
          can also type the syntax yourself:{" "}
          <code>- [ ] Buy the part</code> for an unchecked item,{" "}
          <code>- [x] Buy the part</code> for a checked one.
        </P>
        <P>
          Once saved, checklist items render as real checkboxes on the task
          detail page — click one to check it off right there, no need to
          open the edit form. Regular text lines can sit alongside checklist
          lines in the same Description; only the <code>- [ ]</code>/
          <code>- [x]</code> lines become checkboxes.
        </P>
        <P>
          Checking a box is instant — <strong>your name and the current
          time are recorded</strong> and shown in small print right next to
          the item (e.g. <em>✓ Ray White · 7/17/2026, 10:15 AM</em>).
          Unchecking asks <strong>"Are you sure?"</strong> first, since it
          undoes recorded work — if you confirm, your name and the time are
          recorded as unchecking it (shown as{" "}
          <em>✗ Ray White · 7/17/2026, 10:15 AM</em>), replacing the
          checked-by record. Either way, the item's{" "}
          <strong>watchers and assignees get an email</strong> naming the item
          and whether it was checked or unchecked (see{" "}
          <em>Notifications → Checklist toggles</em>). This works everywhere
          Description checklists exist: Engineering tasks, Operations tasks,
          EIR descriptions, panel order notes, and panel tasks.
        </P>
        <H3>If a notification can't be sent</H3>
        <P>
          Notification emails go out from a shared mailbox, and each person has to
          be granted permission to send from it. If you post a comment and see{" "}
          <strong>"you don't have access to send notification email"</strong>, then{" "}
          <strong>your comment saved normally</strong> — but the people you
          mentioned were <em>not</em> emailed, and the message names who missed out.
        </P>
        <P>
          Send the wording to whoever administers the notifications mailbox: you
          need <strong>both Send As and Full Access</strong> on it (Send As alone
          isn't enough). Until that's done, mentions still appear in the app but
          no email goes out, so tell anyone you needed to reach directly. This
          applies to change alerts too, not just comments.
        </P>
        <H3>Sub-tasks: indent a checklist line</H3>
        <P>
          <strong>Indent a checklist line to make it a sub-task</strong> of the
          item above it. Press <strong>Tab</strong> on the line while editing the
          Description — or type spaces, both work the same way.{" "}
          <strong>Shift+Tab</strong> takes the indent back off.
        </P>
        <P>So this:</P>
        <P>
          <code>- [ ] Fit the new sensor</code>
          <br />
          <code>&nbsp;&nbsp;&nbsp;&nbsp;- [ ] Order the bracket</code>
          <br />
          <code>&nbsp;&nbsp;&nbsp;&nbsp;- [x] Update the drawing</code>
          <br />
          <code>- [ ] Bench test</code>
        </P>
        <P>
          renders the two middle items indented under "Fit the new sensor", and
          that parent shows a small <strong>1/2</strong> count of how many of its
          sub-tasks are done.
        </P>
        <P>
          Three things worth knowing. There is <strong>one level</strong> of
          nesting — indenting twice still makes a sub-task of the same parent,
          not a sub-sub-task. A parent is{" "}
          <strong>never ticked automatically</strong> when its sub-tasks are all
          done, because that would put a name and time against a box nobody
          clicked — tick it yourself when the work is finished. And ticking a
          sub-task leaves the parent and the other sub-tasks exactly as they were.
        </P>
        <P>
          Tab only indents when the cursor is already on a checklist line.
          Anywhere else in the Description it moves to the next field, as usual.
        </P>
        <H3>Marking complete</H3>
        <P>
          Use the <strong>Mark Complete</strong> button on the task detail
          page, or change the Status to "Complete" via the dropdown, or drag
          the card to the Complete column on the Kanban.
        </P>
        <P>
          A task with any child tasks that aren't themselves marked Complete
          can't be completed yet — all three ways of completing it are
          refused with a message naming how many child tasks are still open.
          The Mark Complete button is greyed out in that case (hover it to
          see why), and the task's Child tasks card in the sidebar lists
          which ones are blocking it. Finish or close out the child tasks
          first, then come back and mark the parent complete.
        </P>
        <P>
          A task with a linked <strong>build request</strong> that isn&apos;t
          Complete can&apos;t be completed either — every way of completing
          it, the Edit form included, says which build request is holding
          it and what status it&apos;s at. A build request is only Complete
          once every part on it is Production Complete and it has been
          reviewed, so finish the build first.
        </P>
        <P>
          If the task was promoted from an EIR (it shows a{" "}
          <strong>From EIR</strong> link at the top), completing it from the
          detail page first asks for the <strong>final resolution</strong>.
          What you enter is written back to the source EIR's Engineering
          Response, and that EIR is marked Resolved &amp; Closed. See{" "}
          <em>EIRs → Linked Task &amp; promotion</em> for the full round-trip.
        </P>
      </>
    ),
  },
  {
    id: "pcb-checklist",
    title: "PCB checklist",
    group: "Tasks",
    keywords: [
      "pcb",
      "checklist",
      "schematic",
      "gerber",
      "bom",
      "smt",
      "build request",
      "ecn",
      "pre-release",
      "released",
      "category pcb",
      "board",
      "part number pulled",
      "altium",
      "cad output",
      "fiducials",
      "fiducial",
      "drc",
      "design rule check",
    ],
    searchText:
      "Tasks with category PCB show a Checklist card on the detail page with 19 items — 15 Yes/No checkboxes and 4 Choice radio groups. Items cover schematic + PCB part numbers, fiducials on both sides of the board, design rule checks, archive backup, SMT data output, BOM compare + send to CAD, 3D model export, revision documentation, build request, ordering, and gerber package. Checking a box writes to SharePoint instantly; a small done/total counter in the card header tracks progress. The card only renders for category=PCB tasks.",
    render: () => (
      <>
        <P>
          When a task is set to category <strong>PCB</strong>, a{" "}
          <strong>Checklist</strong> card appears on the detail page above
          the Attachments section. It mirrors the checklist from the
          original Power Apps form, plus two production items added since:
          19 items in all — 15 Yes/No items as checkboxes and 4
          multi-option items as radio groups, laid out in two columns.
        </P>
        <H3>What's on the list</H3>
        <P>
          The checklist covers everything from pulling new schematic / PCB
          part numbers, confirming fiducials are on the top and bottom of
          the board and that design rule checks are completed and
          resolved, placing backups on the archive server, comparing
          BOM with SAP, outputting BOM + 3D model + gerber files, sending
          to CAD, submitting the build request, and the ordering /
          pre-release vs released documentation flow. The radio groups
          (Schematic and PCB revision, Send Gerber Package, Order_Parts)
          let you pick the right path through SharePoint's allowed choice
          values for that column.
        </P>
        <H3>Tracking progress</H3>
        <P>
          A small <strong>done / total</strong> counter in the card header
          shows how many items are checked or chosen out of the total —
          useful for confirming you've completed everything before
          submitting a board build, and for skimming an existing PCB task
          to see if it's done.
        </P>
        <H3>Saving</H3>
        <P>
          Every checkbox flip and radio change writes to SharePoint
          immediately — optimistic, so the UI updates instantly. If the
          save fails on the network round-trip, the field flips back and
          a red toast shows the error. The standard undo lives in the
          toast for a few seconds in case you bumped a box by accident.
        </P>
        <Tip>
          If a checklist row shows a red "column missing on the
          SharePoint Task list" note, that specific SharePoint column was
          renamed or deleted — the rest of the checklist still works;
          flag the missing column to an admin so it can be restored.
        </Tip>
      </>
    ),
  },
  {
    id: "comments",
    title: "Comments & @-mentions",
    group: "Tasks",
    keywords: [
      "comment",
      "mention",
      "mentioning",
      "at mention",
      "at-mention",
      "rich text",
      "bold",
      "italic",
      "underline",
      "formatting",
      "format comment",
      "tag someone",
      "ping someone",
      "ping",
      "tag",
      "@",
      "@someone",
      "notify someone",
      "send email to teammate",
      "reply",
      "replies",
      "reply to comment",
      "threaded",
      "indent",
      "attachment",
      "attach file",
      "screenshot",
      "paste screenshot",
      "name screenshot",
      "rename attachment",
      "duplicate file name",
      "overwrite",
      "edit comment",
      "delete comment",
      "thread",
      "renotify",
      "notify everyone again",
      "resend notification",
    ],
    searchText:
      "Type @ in the comment composer to open the mention picker. Arrow keys then Enter or Tab to pick. You can type a first name and surname after the @ — the space no longer closes the picker — and matching works in any order or by email address. admin.first.last accounts are not listed. Comment boxes auto-grow as you type or paste. Mentioned people get an email with the task/EIR name, the comment quote, and a link. If anyone your comment will email is out of office, a line above the comment box says so before you send, with their automatic reply — mentions are checked as you pick them, watchers and assignees once you start writing. Their own automatic replies wouldn't reach you, because ARC's emails come from the shared mailbox. Attach files by drag-drop, click Attach, or paste with Ctrl+V. Pasting a screenshot opens a naming prompt before it attaches anywhere — Cancel discards it instead of attaching it — and the named file uploads to the task's SharePoint project folder like any other attachment; a name already taken there is saved as name (2).ext instead of overwriting it. You can edit your own comments inline (a comment is yours if its saved name or email matches you, so older imported comments count too). Check Notify everyone again when editing to re-email every watcher and mention. Ctrl+Enter sends. Every comment has a Reply button: the reply is posted indented directly under that comment instead of at the top of the thread, starts with a line naming who it answers, and emails that person even if they aren't watching. Replies are one level deep, so replying to a reply adds to the same thread. Comments have a Rich text button for bold, italic, underline and bulleted or numbered lists. It asks first, because rich text turns off the @-mention picker for that comment — typing @ no longer opens the name list, so you cannot add a new mention. Current watchers are still notified either way, and anyone you already picked before switching is still mentioned and still emailed. Whatever you have typed carries across, and you can switch back to plain text at any time. On ECNs, Customer Notes and Cost Impact Notices, which have no watchers, the warning says the submitter is still notified instead. A half-written comment is kept if you navigate away — look something up in another task and come back, and the draft is still there; it survives a refresh, a closed tab and a browser restart too. A restored draft says so, with Discard and Keep, is forgotten once you post or after a week, and does not keep attachments. The same applies to the title and description on new task and other create forms; editing an existing record does not use drafts. Drafts are per browser and per device. Pasting a web address into a comment or a description makes it a clickable link automatically — no formatting needed, and it works in plain text as well as rich text. This applies to comments and descriptions already saved, so older ones are clickable too. Only a full http:// or https:// address becomes a link, so part numbers and references like QMP-4.3 are left alone, and a full stop or bracket ending the sentence stays outside the link.",
    render: () => (
      <>
        <P>
          Every task has a comments thread. To post: scroll down the detail
          page and use the composer.
        </P>
        <H3>@-mentioning someone</H3>
        <P>
          Type <code>@</code> in the composer. A dropdown opens with everyone
          who's been an assignee or watcher across the team, plus every admin
          — so you can mention someone the very first time, before they've
          touched anything. Use the arrow keys to highlight, then{" "}
          <strong>Enter or Tab</strong> to pick (or click). The mention
          becomes a styled chip in your comment and the mentioned person
          receives an email notification when you send. Typing a name without
          picking it from the dropdown leaves it as plain text — it won't
          notify anyone or add them as a watcher. The comment box also grows
          automatically as you type or paste, so long comments stay fully
          visible. You can type a <strong>full name</strong> after the @ —
          "@Jerrod W" keeps the picker open and narrows it, which matters when
          two people share a first name. Editing an existing comment has the
          same @-mention picker,
          so you can add someone while making an edit, not just when first
          posting.
        </P>
        <P>
          Comments are listed <strong>newest first</strong>, in the order they
          were actually posted — every timestamp is recorded on one company
          clock and then shown in your local time, so a thread between people
          in different time zones still reads in order.
        </P>
        <H3>Replying to a comment</H3>
        <P>
          Every comment has a <strong>Reply</strong> button. It opens a reply
          box directly under that comment, and your reply is shown{" "}
          <strong>indented beneath it</strong> instead of at the top of the
          thread, so the conversation stays together. Replies read oldest
          first, top to bottom. A new reply also{" "}
          <strong>moves its whole conversation to the top</strong> of the
          comments, because the comments are ordered by each conversation's
          latest activity — so the newest thing said is always near the top,
          even when it answers an older comment. A reply starts with a short line saying who and
          what it answers ("↪ Replying to Matthew Traina: …"), which is also
          what you see in SharePoint and the old Power Apps form. Replies are
          one level deep: replying to a reply adds to the same thread, and its
          opening line names the person you answered. The reply box works like
          the main one — @-mentions, attachments, rich text, Ctrl+Enter, and a
          half-written reply is kept if you navigate away. Cancel closes it.
          The person you reply to is emailed "Name replied to your comment",
          even if they aren't watching, and isn't added as a watcher. Everyone
          who would hear about a new comment still does. If the comment a reply
          answered has been removed, the reply shows as an ordinary comment
          with its opening line intact.
        </P>
        <P>
          Anyone you @-mention also <strong>becomes a watcher</strong> on
          the item automatically (unless they already are) — tasks, EIRs,
          build requests, and individual build request parts alike. They
          appear in Watchers as soon as you press Post; if the comment fails
          to save, nobody is added, and if someone can't be added because they
          have no SharePoint account, ARC tells you. An @-mention only counts
          when you pick the person from the list that opens as you type{" "}
          <code>@</code> — a name typed or pasted in full stays plain text, and
          notifies nobody. A comment that fails to post goes back in the
          comment box, mentions and files included, so you can press Send
          again without retyping it; its files aren't uploaded twice.{" "}
          <strong>
            Watchers and whoever the item is assigned to are emailed on every new
            comment
          </strong>{" "}
          — not just when they're mentioned — so the whole thread stays in the
          loop. The email says why it reached you: mentioned, assigned to you, or
          watching. A comment that is only attached files, with no text, is
          emailed too, and reads as "Name added an attachment" with the file
          names listed. Everyone notified for the same reason gets the same
          email, with each person blind-copied — you won't see who else it
          went to, and it starts "Hello," rather than with your name. If it
          reaches only you, it still greets you by name. Moving around ARC
          while it sends is fine, but closing or reloading the tab straight
          after posting stops it, so your browser asks before it lets you leave
          with email still going out. You're
          never emailed for your own comment, unless you @-mention yourself. To stop
          watching, the mentioned user removes themselves from the
          Watchers field on the detail sidebar. (Heads-up: a fresh
          @-mention will re-add them, so if you keep mentioning a
          colleague who's already left the thread on purpose, expect
          them to keep removing themselves.)
        </P>
        <Tip>
          You <em>can</em> mention yourself — useful as a "remind me later"
          that lands in your inbox and pins the task to your watched
          list.
        </Tip>
        <P>
          <strong>If someone your comment will email is out of office</strong>,
          a line above the comment box says so before you send — the same
          check Outlook makes. It shows their automatic reply and, when
          it&apos;s scheduled, the date they&apos;re back, so you can mention
          someone else instead. People you @-mention are checked as you pick
          them; the item&apos;s watchers and assignees once you start writing,
          and the person you&apos;re replying to on a reply. You&apos;re never
          shown your own. Their automatic replies wouldn&apos;t reach you
          otherwise, because ARC&apos;s emails come from the shared mailbox.
          Each person is looked up at most every 15 minutes, and if ARC
          can&apos;t check, nothing is shown and your comment goes out as
          normal.
        </P>
        <H3>Attachments</H3>
        <P>
          Drag a file onto the composer, click <strong>Attach</strong>, or{" "}
          <strong>paste with Ctrl+V</strong>. Multiple files OK; previewed
          inline. Pasting is the quick way to get a screenshot in: take one
          with <strong>Win+Shift+S</strong> (or Print Screen) and paste it
          straight into the comment box — a{" "}
          <strong>Name this screenshot</strong> prompt appears before it's
          attached anywhere. Type a real name (or keep the suggested one)
          and click <strong>Attach</strong> or press Enter; click{" "}
          <strong>Cancel</strong> or press Escape and the screenshot is
          discarded instead of attached. A pasted image that already has a
          real filename — copied from File Explorer or off a web page, say —
          skips the prompt. The named file uploads to the task's SharePoint
          project folder exactly like every other attachment; it isn't
          embedded as a picture in the comment. If that name is already
          taken in the folder, the file is saved as{" "}
          <code>name (2).ext</code> instead of overwriting what's already
          there, so two people naming a screenshot the same thing never
          clobber each other. Copying cells out of Excel or text out of
          Word still pastes as text, not as a picture of it. You can also
          paste a screenshot directly into the{" "}
          <strong>Attachments</strong> card — click the card first so it has
          focus, then Ctrl+V; the same naming prompt and no-overwrite rule
          apply there. On a <strong>task</strong>{" "}
          comment, dropped files upload to the task's SharePoint project
          folder before the comment posts, and a clickable hyperlink to
          each file is inlined into the comment body — same routing
          described in the Attachments section below. On an{" "}
          <strong>EIR</strong> (and the other record types), a comment's files
          are saved as attachments on that record, so they're in its
          Attachments card too. Several files go up one after another, never
          all at once — SharePoint can mix up two arriving together.
        </P>
        <H3>Formatting a comment — the Rich text button</H3>
        <P>
          <strong>Rich text</strong> beside Attach gives you bold, italic,
          underline and bulleted or numbered lists. It asks before switching,
          because there is a trade-off.
        </P>
        <Tip>
          <strong>Rich text turns off the @-mention picker</strong> for that
          comment — typing <code>@</code> no longer opens the name list, so you
          can&apos;t add a <em>new</em> mention.{" "}
          <strong>Current watchers are still notified</strong>, as normal, and
          anyone you already picked before switching is still mentioned and
          still emailed.
        </Tip>
        <P>
          Whatever you&apos;ve already typed carries across, and you can switch
          back to plain text at any time — going back needs no confirmation.
          While rich text is on, the toolbar shows an{" "}
          <strong>@-mentions off</strong> reminder so it&apos;s clear why{" "}
          <code>@</code> isn&apos;t doing anything.
        </P>
        <P>
          On <strong>ECNs</strong>, <strong>Customer Notes</strong> and{" "}
          <strong>Cost Impact Notices</strong> — which have no watchers — the
          warning says the <strong>submitter</strong> is still notified
          instead, because that is who hears about a comment on those.
        </P>

        <P>
          <strong>Editing keeps your formatting.</strong> A comment with bold,
          italic, underline, lists or links reopens in rich text with
          everything intact; a plain comment reopens as plain text, so
          @-mentions still work when you edit one.
        </P>

        <H3>Your draft is kept if you navigate away</H3>
        <P>
          Start writing a comment, go and look something up in another task,
          and <strong>come back to find it still there</strong>. The draft is
          saved as you type — it also survives a page refresh, a closed tab
          and a browser restart.
        </P>
        <UL>
          <LI>
            A restored draft <strong>says so</strong>, with{" "}
            <strong>Discard</strong> and <strong>Keep</strong> — text in a box
            is never a surprise.
          </LI>
          <LI>
            It&apos;s forgotten once you post, and after a week if you never
            come back to it.
          </LI>
          <LI>
            <strong>Files aren&apos;t kept</strong> — anything you&apos;d
            attached needs adding again, and the notice tells you so.
          </LI>
          <LI>
            It&apos;s per browser and per device: a comment started on your
            laptop won&apos;t appear on your phone.
          </LI>
        </UL>
        <P>
          The same applies to the <strong>title and description</strong> on a
          new task and the other create forms. Editing an existing record
          doesn&apos;t use drafts — the form is filled from the record itself,
          and an old draft overwriting real text would be worse than losing
          it.
        </P>

        <H3>Links</H3>
        <P>
          <strong>Paste a web address and it becomes a clickable link</strong>
          — no formatting needed, in plain text as well as rich text, and it
          opens in a new tab. This applies everywhere ARC shows a comment or a
          description, including ones saved long before the feature existed.
        </P>
        <P>
          Only a full <code>http://</code> or <code>https://</code> address
          becomes a link. Part numbers and references like{" "}
          <code>QMP-4.3</code> or <code>ALT.III</code> are left alone, and a
          full stop or bracket that ends your sentence stays outside the link
          so the address still works.
        </P>

        <H3>Editing your own comments</H3>
        <P>
          A pencil icon appears next to comments you authored — in every area
          (Engineering, EIRs, Operations, Build Requests, Panels). A comment
          counts as yours if its saved <strong>name or email</strong> matches
          your account, so older comments carried over from the previous system
          are editable too. Click the pencil to
          edit in place. Editing won't re-spam mentions that were already
          there — only newly added mentions get an email. If you'd rather
          make sure everyone sees the update, check{" "}
          <strong>Notify everyone again</strong> before saving — it re-emails
          every watcher, assignee and mentioned person (marked as an update, not
          a brand-new comment), regardless of who was already notified.
        </P>
        <H3>Sending and confirmation</H3>
        <P>
          Press{" "}
          <kbd className="rounded-sm border border-border bg-bg px-1 py-0.5 text-[10px]">
            Ctrl
          </kbd>
          +
          <kbd className="rounded-sm border border-border bg-bg px-1 py-0.5 text-[10px]">
            Enter
          </kbd>{" "}
          to send, or click <strong>Send</strong>. Comments appear in the
          thread immediately; the network round-trip to SharePoint happens in
          the background.
        </P>
      </>
    ),
  },
  {
    id: "attachments",
    title: "Task attachments",
    group: "Tasks",
    keywords: [
      "attachment",
      "attachments",
      "upload",
      "file",
      "files",
      "drawing",
      "datasheet",
      "pdf",
      "image",
      "project folder",
      "documents library",
      "miscellaneous",
      "view all",
      "where do files go",
      "sharepoint folder",
      "where used",
      "duplicate file name",
      "overwrite",
      "rename attachment",
      "from library",
      "link a file",
      "linked files",
      "unlink",
      "subfolder",
      "copy",
      "duplicate copy",
    ],
    searchText:
      "A file already in the project folder library is LINKED to a task with From library, not uploaded again: pick it in the library window, which opens at the task's project folder and goes into any subfolder or up to Project Folders. Linked files show under 'Linked from the library' with the folder each is in; Unlink takes one off the task and leaves the file in SharePoint. A file not in SharePoint yet can be uploaded into the folder it belongs in from the same window, then linked. Comments have From library too. Task attachments are stored in two places at once: the task itself in SharePoint (as list-item attachments) and the project folder under General/Project Folders. Files specific to a task show under 'On this task'; shared project files show under 'From <folder name>'. Task-specific attachments take priority and appear first. Deletes are scoped — removing from one place doesn't touch the other. Comment attachments use the project-folder path only, since they end up as hyperlinks inside the comment body. Uploading a file whose name is already used in the project folder doesn't overwrite it — it's saved as name (2).ext instead.",
    render: () => (
      <>
        <P>
          Task attachments land in <strong>two places</strong> at once when
          you upload a file:
        </P>
        <ul className="ml-6 list-disc text-sm leading-relaxed text-fg-muted">
          <li>
            <strong>On the task itself</strong> as a SharePoint list-item
            attachment — visible inline on the task in the native SharePoint
            UI and in anything that reads list-item attachments downstream.
          </li>
          <li>
            <strong>In the project folder</strong> under{" "}
            <code>Documents / General / Project Folders / &lt;Project&gt;</code>{" "}
            — visible across every task in the same project, useful for
            engineering artefacts that belong to the project rather than to
            one task.
          </li>
        </ul>
        <H3>A file that's already in the library — From library</H3>
        <P>
          If the file is already in SharePoint — saved into a project subfolder
          such as <code>CAT 3600 Controls 381-MT / CAT 3600 Misc / CAT
          Actuators</code> — don't drag it onto the card: that uploads a
          second copy to the top of the project folder. Click{" "}
          <strong>From library</strong> instead. A window opens at the task's
          project folder; go into any subfolder (or up to{" "}
          <strong>Project Folders</strong> for another project's files), tick
          the files and click <strong>Link</strong>. Nothing is copied: the
          task points at the file where it is.
        </P>
        <P>
          A file that isn't in SharePoint yet can go where it belongs from the
          same window: open the right folder, click{" "}
          <strong>Upload here</strong>, and the file is uploaded into that
          folder and ticked, ready to link.
        </P>
        <P>
          Linked files are listed under <strong>Linked from the library</strong>,
          with the folder each one is in and who linked it. A file renamed or
          moved in SharePoint stays linked and shows its new name and folder;
          one that was deleted (or moved out of the library) says so.{" "}
          <strong>Unlink</strong> (the broken-link icon) takes a file off the
          task and leaves it in SharePoint — it never deletes anything.
        </P>
        <H3>What you see on the task</H3>
        <P>
          The Attachments card on a task shows up to three sub-lists:
        </P>
        <ul className="ml-6 list-disc text-sm leading-relaxed text-fg-muted">
          <li>
            <strong>On this task</strong> — task-specific list-item
            attachments. Listed first because they take priority (they were
            attached to this task explicitly, not shared across a project).
          </li>
          <li>
            <strong>Linked from the library</strong> — files linked with From
            library, each with the folder it sits in.
          </li>
          <li>
            <strong>From &lt;folder name&gt;</strong> — the 5 most-recently
            modified files in the matching project folder. A{" "}
            <strong>View all in SharePoint →</strong> link at the bottom
            opens the full folder so you can browse the rest, including
            older files.
          </li>
        </ul>
        <H3>Uploading a file</H3>
        <P>
          Open the task and <strong>drag the files onto the Attachments
          card</strong> — the card highlights while you're over it, and
          several at once is fine. You can also{" "}
          <strong>paste a screenshot</strong> into the card with Ctrl+V, or
          click <strong>Add file</strong> and pick them. However they arrive,
          they upload to both storages in the same step. If your tenant isn't fully wired up for the list-item path
          (the SharePoint admin hasn't granted the SP REST scope), the
          project-folder copy still goes through and the file shows up
          there — uploads never silently fail.
        </P>
        <P>
          Project-folder routing: the app picks the folder tagged with your
          task's <strong>Project Reference</strong>. If no folder matches,
          the file lands in the shared <code>Miscellaneous</code> folder
          with the project code prepended onto the filename (e.g.{" "}
          <code>349-MT-ACI_drawing.pdf</code>) so it stays findable by
          search.
        </P>
        <H3>Removing a file</H3>
        <P>
          The trash icon next to each filename deletes <em>only that
          copy</em>. Removing a file from "On this task" doesn't touch the
          project folder; removing from the project folder doesn't touch
          the task. Each list has its own scoped delete confirmation so
          there's no surprise.
        </P>
        <H3>Comment attachments</H3>
        <P>
          Files dropped into a task comment use the project-folder path
          only — they end up as clickable hyperlinks inlined into the
          comment body (`📎 filename.pdf`). No list-item attachment is
          created for comment files, because the hyperlink in the comment
          is already the durable reference.
        </P>
        <P>
          A task comment has <strong>From library</strong> too, beside Attach.
          Pick a file that's already in SharePoint and the comment links to it
          where it is — no upload. Once the comment is posted, the file is also
          added to the task's Linked from the library list.
        </P>
        <H3>Limits</H3>
        <P>
          Files up to <strong>250 MB</strong> upload. Anything over about 4 MB
          is sent in chunks, so a big drawing or a short video goes up the same
          way a small file does — it just takes longer, and the Uploading…
          state stays put until it finishes. Past 250 MB, put the file into the
          project folder in SharePoint directly and paste the link into a
          comment; it'll show up in the file list on the next refresh.
        </P>
        <P>
          On a task, the upload is finished as soon as the file is in the
          project folder — the extra copy on the task itself carries on in the
          background, so a large file no longer holds up the upload or your
          comment. Everywhere else (EIRs, ECNs, FAITs and the other lists) a file
          is attached to the item itself, which SharePoint takes in one piece,
          so a very large file on a slow or VPN connection can be cut off. When
          that happens ARC says so and names the file; try again, ideally on a
          faster connection.
        </P>
        <P>
          Uploading a file whose name is already sitting in that project
          folder doesn't overwrite it — the new file is saved as{" "}
          <code>name (2).ext</code> (then <code>(3)</code>, and so on)
          instead, so nothing gets silently replaced. A pasted screenshot
          works the same way: it gets a naming prompt before it attaches
          anywhere, and the name it's given is checked against the folder
          the same as any other upload — see the Attachments section under
          Comments for the prompt itself.
        </P>
        <Tip>
          EIRs still use a list-item-only model for now (attached to the
          EIR itself, no project folder mirroring). The migration to the
          same dual-routing model is on the backlog.
        </Tip>
      </>
    ),
  },
  {
    id: "operations-tasks",
    title: "Operations Tasks",
    group: "Operations",
    keywords: [
      "operations",
      "operational tasks",
      "operations task list",
      "operations projects",
      "altronic equipment",
      "equipment picker",
      "task type",
      "location field",
      "shop floor",
      "operations kanban",
      "operations list view",
      "pmo",
      "engineering and operations",
      "combined task list",
      "all tasks",
      "scope",
      "sort by",
    ],
    searchText:
      "Operations Tasks is the second department wired into ARC after Engineering, backed by the Operations Task List and Operations Projects lists on the Altronic_PMO SharePoint site. Changing a task's Project Ref renumbers it to the next Task {code}-{n} under the new project's code. Same flow as Engineering tasks — List and Kanban views, a detail page, comments with @-mentions, watchers, attachments, and the Description checklist — with a few real differences: Assigned is a single person (not multiple), Status is Backlog/WIP/On Hold/Complete/Canceled, Priority is Low/Med/High, there's a Task Type field instead of Category, plus a Location field (shop-floor area) and an Equipment picker that Engineering tasks don't have. Reach it from the Dashboard's Operational Tasks card or the Departments dropdown's Operations group. Switch the list from Operations to Operations + Engineering to see both departments' tasks in one list, each marked with its department and opening its own task page; the status pills group both into Not started / In progress / On hold / Complete / Canceled, Department replaces the Project filter, and Sort by orders the list by Created, Due date, Title, Status or Department.",
    render: () => (
      <>
        <P>
          <strong>Operations Tasks</strong> is the second department wired
          into ARC after Engineering — the same List/Kanban/Detail flow,
          backed by a different SharePoint site (Altronic_PMO) and its own
          Operations Task List. Reach it from the <strong>Operational
          Tasks</strong> card on the Dashboard, or the{" "}
          <strong>Departments</strong> dropdown's Operations group.
        </P>
        <H3>How it's different from Engineering tasks</H3>
        <UL>
          <LI>
            <strong>Assigned is a single person</strong>, not a list — pick
            one person from the dropdown instead of adding several.
          </LI>
          <LI>
            <strong>The task number follows the project.</strong> Numbers read{" "}
            <code>Task 0035-4</code>. Changing a task's Project Ref gives it
            the next number under the new project's code, and the Edit form
            shows the new number before you save. A project with the same
            four-digit code keeps the number it has.
          </LI>
          <LI>
            <strong>Status</strong> is Backlog / WIP / On Hold / Complete /
            Canceled (five values, two of which — Complete and Canceled —
            count as "done" for the Active count and the status pills).
          </LI>
          <LI>
            <strong>Priority</strong> is Low / Med / High (note "Med", not
            "Medium").
          </LI>
          <LI>
            <strong>Task Type</strong> takes the place of Category (Fixtures,
            Programming, Plant Relayout, Quality Data Review, and so on).
          </LI>
          <LI>
            <strong>Location</strong> (shop-floor area, e.g. Machine Shop,
            Conformal Coating, Repair) and an <strong>Equipment</strong>{" "}
            picker (sourced from the Altronic Equipment List) are new fields
            Engineering tasks don't have.
          </LI>
          <LI>
            No parent/child task hierarchy and no related projects — Operations
            tasks are flat, each tied to at most one Project Ref.
          </LI>
        </UL>
        <H3>What works exactly the same</H3>
        <P>
          Comments (with @-mentions, watchers, and the "Notify everyone
          again" checkbox on edits), the Description field's custom
          checklist support, and file attachments on the task itself all
          work identically to Engineering tasks. The one attachments
          difference: Operations tasks only support list-item attachments
          (no project-folder mirroring) — same as EIRs today.
        </P>
        <H3>Seeing Engineering tasks alongside</H3>
        <P>
          At the top of the Operations task list, switch from{" "}
          <strong>Operations</strong> to{" "}
          <strong>Operations + Engineering</strong> to see both departments'
          tasks in one list. Each row is marked with its department, and
          clicking it opens that task's own page — edits happen there, just as
          they would from the department's own list. The switch is in the
          page address, so a link to the combined list opens it that way. The
          Engineering task list has the same switch the other way round
          (Engineering + Operations).
        </P>
        <UL>
          <LI>
            The status pills group both departments' statuses into{" "}
            <strong>Not started</strong>, <strong>In progress</strong>,{" "}
            <strong>On hold</strong>, <strong>Complete</strong> and{" "}
            <strong>Canceled</strong> (Engineering's Blocked counts as On hold).
            Each row still shows its own real status.
          </LI>
          <LI>
            The two departments use different project lists, so the Project
            filter is replaced by a <strong>Department</strong> filter here,
            and there is no Category filter, since the two lists' categories
            differ. Assigned, Search, Created By and Watching work across both.
          </LI>
          <LI>
            <strong>Sort by</strong> orders the list by Created, Due date,
            Title, Status or Department; the arrow beside it flips the
            direction. It works on the Operations-only list too.
          </LI>
          <LI>
            The combined view is a list only for now — the Kanban boards still
            show one department each.
          </LI>
          <LI>
            If you don't have access to the other department's task list, the
            combined view says so and still shows your own department's tasks.
          </LI>
        </UL>
        <H3>Operations Projects</H3>
        <P>
          Operations tasks reference their own project list — Operations
          Projects — separate from the Engineering Project Log. Admins
          manage it at <code>/admin/operations-projects</code>; see the{" "}
          <em>Admin section → Operations Projects admin</em> topic for
          details.
        </P>
      </>
    ),
  },
  {
    id: "maintenance",
    title: "Maintenance work orders",
    group: "Operations",
    keywords: [
      "maintenance",
      "cmms",
      "work order",
      "work orders",
      "wo number",
      "repair",
      "breakdown",
      "corrective",
      "machine broken",
      "fix a machine",
      "awaiting parts",
      "waiting on parts",
      "maintenance board",
      "maintenance list",
      "maintenance kanban",
      "who can complete",
      "mark complete",
      "close a work order",
      "downtime",
      "labor hours",
      "labour hours",
      "failure cause",
      "parts used",
      "resolution",
      "tech notes",
      "due status",
      "on-track",
      "late",
      "task type",
      "request",
      "regular maintenance",
      "maintenance roles",
      "maintenance role",
      "maintenance departments",
      "maintenance locations",
      "add a department",
      "add a location",
      "rename a department",
      "retire a department",
      "reference lists",
      "tech role",
      "maintenance admin",
      "maintenance permissions",
      "why can't i complete",
      "why is complete disabled",
      "who can log a pm",
      "who can edit a schedule",
    ],
    searchText:
      "Maintenance is the CMMS under Operations, backed by the Altronic Maintenance Tasks list on the Altronic_PMO SharePoint site. A work order is one job on one machine. The WO number is generated by ARC as WO-YYYY-#### and is read-only. Status is Backlog, Up Next, Started, Awaiting Parts, On Hold, Complete or Canceled - Awaiting Parts is its own board column so work blocked on supply is visible instead of being lumped in with On Hold. Priority is Low, Med, High or Emergency. Category is Corrective / Repair, Preventive, Inspection, Calibration, Cleaning, Oil Change, Safety or Improvement. Task Type is derived, not picked: Regular Maintenance when the work order came off a PM schedule, Request when somebody raised it directly. Due Status (On-Track / Late) is displayed but never edited in ARC - a Power Automate flow maintains that column. Marking a work order Complete needs the Tech or Admin maintenance role - any tech can close out any work order, whoever it is assigned to, and Completed By records who actually did it. If nobody is assigned, whoever completes it is assigned in the same action so the record shows who did the job. The button is disabled with the reason on it rather than failing after the fact, and the same applies to dragging a card onto the board's Complete column. Raising a work order, editing an open one, commenting and attaching files are open to everyone signed in. Maintenance roles are managed by an ARC admin at Admin - Maintenance Roles: Tech can complete work orders and log PMs, Admin can also create, edit and retire PM schedules and manage the asset register. Admin outranks Tech, ARC admins always count as maintenance admins, and until the roles list is configured nothing is gated at all. The list opens on the open queue and is deliberately not filtered to you - a maintenance backlog is a shared queue. Filters (equipment, assigned, category, department, search) live in the URL so a filtered view is shareable and survives the switch between list and board. The write-up fields - Failure Cause, Resolution, Parts Used, Tech Notes, labour hours and downtime hours - are edited behind one Edit button on the card. Comments, @-mentions, watchers and attachments work exactly as they do on a task. Department and Location are picked from lists a maintenance admin maintains at Maintenance - Departments & Locations: adding a value makes it available everywhere immediately, renaming one carries every record already pointing at it, and there is no delete - a value is retired, which takes it out of the pickers while every record already using it keeps showing it.",
    render: () => (
      <>
        <P>
          <strong>Maintenance</strong> is ARC's CMMS — the maintenance module
          under <strong>Operations</strong>, backed by its own SharePoint lists
          on the same Altronic_PMO site as Operations tasks. The{" "}
          <strong>Departments</strong> dropdown's Operations group has four
          entries for it, because they answer four different questions:{" "}
          <strong>Maintenance Calendar</strong> (what is due),{" "}
          <strong>Work Orders</strong> (what needs doing),{" "}
          <strong>Maintenance Schedules</strong> (the recurring rules) and{" "}
          <strong>Maintenance Dashboard</strong> (the numbers). The Dashboard's{" "}
          <strong>Maintenance</strong> card counts open work orders and opens
          the calendar.
        </P>
        <P>
          A <strong>work order</strong> is one job on one machine. Raise one
          with <strong>New work order</strong> on the list or the board. ARC
          generates the <strong>WO number</strong> — <code>WO-YYYY-####</code> —
          and it can't be edited.
        </P>
        <H3>The fields</H3>
        <UL>
          <LI>
            <strong>Status</strong> — Backlog / Up Next / Started /{" "}
            <strong>Awaiting Parts</strong> / On Hold / Complete / Canceled.
            Awaiting Parts has its own board column on purpose: work blocked on
            supply is a different problem from work somebody paused, and lumping
            the two into On Hold hides it.
          </LI>
          <LI>
            <strong>Priority</strong> — Low / Med / High / Emergency.
          </LI>
          <LI>
            <strong>Category</strong> — Corrective / Repair, Preventive,
            Inspection, Calibration, Cleaning, Oil Change, Safety, Improvement.
          </LI>
          <LI>
            <strong>Task Type</strong> is <em>derived, not picked</em> —{" "}
            <strong>Regular Maintenance</strong> when the work order came off a
            maintenance schedule, <strong>Request</strong> when somebody raised
            it directly.
          </LI>
          <LI>
            <strong>Due Status</strong> (On-Track / Late) is{" "}
            <strong>shown but never edited in ARC</strong>. A Power Automate
            flow outside ARC maintains that column; there's no picker for it
            anywhere, and ARC strips it from every save.
          </LI>
          <LI>
            <strong>Equipment</strong> — the machine the job is on. Clicking it
            opens that machine's asset page.
          </LI>
        </UL>
        <H3>Who can mark a work order Complete</H3>
        <P>
          Anyone holding the <strong>Tech</strong> or <strong>Admin</strong>{" "}
          maintenance role (see <em>Maintenance roles</em> below). Any tech can
          close out <strong>any</strong> work order, whoever it happens to be
          assigned to — picking somebody else's job up off the backlog is
          ordinary, and the record still says who did it, because your name is
          written to <strong>Completed By</strong>. For anyone without the role
          the Complete button is disabled with the reason on it and Complete is
          dropped from the status picker, rather than letting you try and fail
          — and the same applies to dragging a card onto the board's Complete
          column.
        </P>
        <P>
          If a work order is <strong>unassigned</strong>, completing it{" "}
          <strong>assigns it to you</strong> in the same action, so the record
          has an owner in every report that reads it. The page tells you that
          before you press it.
        </P>
        <P>
          Everything else on a work order — raising one, editing an open one,
          commenting, @-mentioning, watching and attaching files — is open to{" "}
          <strong>everyone signed in</strong>. Only closing one out is gated.
        </P>
        <H3>Maintenance roles</H3>
        <P>
          The CMMS has <strong>two</strong> roles, managed by an ARC admin at{" "}
          <strong>Admin → Maintenance Roles</strong>:
        </P>
        <UL>
          <LI>
            <strong>Tech</strong> — can mark a work order Complete, and can log
            a PM (Start / Complete / Skip) against a schedule.
          </LI>
          <LI>
            <strong>Admin</strong> — everything a Tech can do, plus creating,
            editing and retiring PM schedules, and managing the asset register,
            departments and locations. Admin outranks Tech, so an Admin needs
            no Tech tag as well, and an <em>ARC</em> admin always counts as a
            maintenance Admin.
          </LI>
        </UL>
        <P>
          Roles are matched on your <strong>email address</strong>, never on
          your name. If you have been given a role and it doesn't seem to
          apply, the address on the list is the first thing to check — the
          admin screen flags a row whose value isn't an address, because such a
          row grants nothing and reports no error anywhere.
        </P>
        <P>
          Until the Maintenance Roles list is set up,{" "}
          <strong>nothing is gated</strong>: everyone signed in can do
          everything they can today. Roles take effect only once an admin
          configures the list, and it should be populated first so nobody loses
          what they already had.
        </P>
        <H3>Departments and locations</H3>
        <P>
          Every asset, work order and PM schedule carries a{" "}
          <strong>Department</strong> and a <strong>Location</strong>, and both
          are picked from a list a maintenance admin maintains at{" "}
          <strong>Maintenance → Departments & Locations</strong>, inside the
          maintenance module itself rather than under the app-wide Admin menu
          — gated by the same Maintenance Roles admin tag as the asset
          register. Adding a department or a location there makes it
          available everywhere in the CMMS immediately — no ticket, no
          waiting.
        </P>
        <P>
          <strong>Renaming one is safe.</strong> Every record already pointing
          at it follows the new name automatically, so fixing a typo is a
          one-line change rather than an edit to every row that held the old
          spelling.
        </P>
        <P>
          There is <strong>no delete</strong>. A value that is no longer used is{" "}
          <strong>retired</strong>: it disappears from the pickers, while every
          record already pointing at it keeps showing it. If you open a record
          whose department was retired, it still shows — marked{" "}
          <em>(retired)</em> in the picker — so nothing is silently blanked and
          you can leave it as it is or pick something current.
        </P>
        <P>
          The Locations list came across from the old system with its
          duplicates intact ("Q.C." beside "QC", "HARNESS DEPARMENT" beside
          "HARNESS DEPARTMENT"). The admin screen{" "}
          <strong>points them out but never merges them</strong> — which of a
          pair survives, and what happens to the records pointing at the other,
          is a decision for whoever knows the shop.
        </P>
        <P>
          A work order's Department and Location are <strong>its own</strong>,
          not an echo of the asset's: picking a machine fills them in as a
          convenience, and it never overwrites a value you set yourself. A job
          against something the register has never heard of — a light, a door,
          a leaking pipe — carries them on its own.
        </P>
        <H3>List and board</H3>
        <P>
          The list opens on the <strong>open queue</strong> (Complete and
          Canceled are history), and it's deliberately{" "}
          <strong>not filtered to you</strong> the way the Engineering task list
          is — a maintenance backlog is a shared queue, and the question people
          open it to ask is "what needs doing", not "what's mine". The status
          pills narrow it further, and the counts always describe what's on
          screen.
        </P>
        <P>
          Filter by <strong>Equipment</strong>, <strong>Assigned</strong>{" "}
          (Unassigned is the first option — on a shop floor the jobs nobody has
          picked up are what people are looking for), <strong>Category</strong>,{" "}
          <strong>Department</strong> and free-text <strong>search</strong>. The
          filters live in the URL, so a filtered view is shareable, survives a
          refresh, and carries across when you switch between the list and the
          board.
        </P>
        <P>
          The <strong>board</strong> is one column per status — drag a card
          between columns to move it. Like every Kanban in ARC it needs more
          width than a phone has, so on a phone the board link opens the list
          instead.
        </P>
        <H3>Writing the job up</H3>
        <P>
          <strong>Failure Cause</strong>, <strong>Resolution</strong>,{" "}
          <strong>Parts Used</strong>, <strong>Tech Notes</strong>,{" "}
          <strong>Labor Hours</strong> and <strong>Downtime Hours</strong> sit on
          the work order's write-up card behind one <strong>Edit</strong>{" "}
          button, and only the fields you change are saved. Downtime hours are
          what the Maintenance Dashboard's downtime-by-asset chart is built
          from, so they're worth filling in.
        </P>
        <P>
          Comments with @-mentions, watchers, the Watch / Watching toggle and
          attachments all work exactly as they do on a task — see{" "}
          <em>Comments and @-mentions</em> and <em>Notifications</em>.
        </P>
      </>
    ),
  },
  {
    id: "maintenance-calendar",
    title: "Maintenance Calendar",
    group: "Operations",
    keywords: [
      "maintenance calendar",
      "what is due",
      "due this month",
      "pm calendar",
      "scheduled job",
      "projected",
      "dashed",
      "dashed outline",
      "solid chip",
      "start a pm",
      "complete a pm",
      "skip a pm",
      "skip reason",
      "log a completion",
      "overdue",
      "overdue strip",
      "past due maintenance",
      "agenda",
      "maintenance on my phone",
    ],
    searchText:
      "The Maintenance Calendar is a month grid of everything due. A solid chip is a real work order - click it to open it. A dashed outline is a projected occurrence a maintenance schedule implies: it appears automatically, but it is not a record yet, there is nothing to open, and nothing has been logged. Clicking one offers Start, Complete or Skip, and that action is what creates the work order and rolls the schedule forward. Skipping requires a reason, and the reason is written into the new work order's Resolution; a skip moves the next due date but does NOT record a completion, so a Floating schedule's clock is not restarted by work that was not done. The new work order is dated to the occurrence, not to today, which is what makes the dashed outline give way to the solid chip. It is assigned to whoever logged the action, and the schedule's own assignee stays on it as a watcher. An overdue occurrence never disappears and never rolls forward on its own: it keeps its place on the day it was actually due, and an overdue strip above the grid shows on every month so paging to another month does not lose it. Filters for type, assignee and equipment live in the URL. On a phone the grid is replaced by an agenda list grouped Today, Tomorrow and then by date.",
    render: () => (
      <>
        <P>
          The <strong>Maintenance Calendar</strong> answers "what's due, and
          when" — a month grid carrying both kinds of thing that can be due. The
          difference between them is the one thing this screen exists to get
          across:
        </P>
        <UL>
          <LI>
            A <strong>solid chip is a real work order</strong>. It's a row on the
            work-order list with a status, an assignee and a history. Clicking it
            opens it.
          </LI>
          <LI>
            A <strong>dashed outline is a projected occurrence</strong> — a date
            one of your maintenance schedules says something is due. It appears
            on the calendar <em>automatically</em>, but{" "}
            <strong>it isn't a record yet</strong>: nothing has been logged and
            there's nothing to open.
          </LI>
        </UL>
        <H3>Turning a scheduled job into a record</H3>
        <P>
          Clicking a dashed occurrence offers <strong>Start</strong>,{" "}
          <strong>Complete</strong> or <strong>Skip</strong>. Any of the three{" "}
          <strong>creates the work order</strong>, and the two that close it out
          also <strong>roll the schedule forward</strong> to its next due date.
          Until you do one of them, the schedule keeps projecting and nothing has
          been recorded.
        </P>
        <UL>
          <LI>
            <strong>Skip requires a reason</strong>, and the reason is kept on
            the work order as its Resolution. A skipped PM that says nothing is
            indistinguishable from one nobody got to, and the sentence explaining
            it is the whole point of recording the skip.
          </LI>
          <LI>
            <strong>A skip doesn't record a completion.</strong> It moves the
            next due date and leaves Last Completed alone — writing a completion
            date for work that was explicitly not done would restart a Floating
            schedule's clock and lie in every report that reads it.
          </LI>
          <LI>
            <strong>The work order is dated to the occurrence, not to
            today.</strong> That's what makes the dashed outline give way to the
            solid chip instead of the two sitting side by side on the same day.
          </LI>
          <LI>
            <strong>It's assigned to whoever logged the action</strong>, and the
            schedule's own assignee stays on it as a watcher — which matches the
            completion rule, since only the assignee or an admin can close a work
            order out.
          </LI>
        </UL>
        <H3>Overdue work never disappears</H3>
        <P>
          A scheduled job that goes past due{" "}
          <strong>doesn't roll forward on its own</strong> and is never re-dated
          to today. It keeps its place on the day it was actually due, and it
          stays in the overdue count, until somebody closes it out. So that
          paging to another month can't hide it, a permanent{" "}
          <strong>overdue strip</strong> above the grid lists it on every month
          you look at.
        </P>
        <H3>Filters, and the calendar on a phone</H3>
        <P>
          Narrow the month by <strong>type</strong> (work orders, scheduled
          occurrences, or both), <strong>assignee</strong> and{" "}
          <strong>equipment</strong>. The filters live in the URL, so the view
          you're looking at is shareable and carries across to the schedules
          screen and back.
        </P>
        <P>
          On a <strong>phone</strong> seven columns are unreadable, so the grid
          is replaced by an <strong>agenda list</strong> of what's coming up,
          grouped <strong>Today</strong>, <strong>Tomorrow</strong> and then by
          date. It's the same filtered set drawn differently — solid and dashed
          still mean the same two things, and Start / Complete / Skip still work.
        </P>
      </>
    ),
  },
  {
    id: "maintenance-schedules",
    title: "Maintenance Schedules (PM library)",
    group: "Operations",
    keywords: [
      "maintenance schedules",
      "pm library",
      "preventive maintenance",
      "recurring",
      "repeat",
      "frequency",
      "every 90 days",
      "annual",
      "quarterly",
      "fixed",
      "floating",
      "schedule basis",
      "hourmeter",
      "hour meter",
      "run hours",
      "running hours",
      "machine hours",
      "every 500 hours",
      "meter based pm",
      "reading",
      "stale reading",
      "next due date",
      "grace days",
      "lead time",
      "retire a schedule",
      "deactivate",
      "active",
      "loto",
      "requires shutdown",
    ],
    searchText:
      "Maintenance Schedules is the PM library - the recurring rules that produce what the Maintenance Calendar projects. A schedule carries instructions, the machine, a category and priority, a frequency (an interval plus Days, Weeks, Months, Years or Hours), a first due date or a first due reading, an assignee and watchers, an estimated time, grace days, lead time days, and the Requires Shutdown and LOTO Required flags. Schedule Basis is the setting that decides where the next occurrence comes from: Fixed takes the next due date from the DUE date, so an annual certification stays on its date even when it is done three weeks late; Floating takes it from the COMPLETION date, so a 90-day filter change restarts from when it was actually done; Hourmeter has no date at all - it is due at a run-hours READING off the asset's hourmeter. An Hourmeter schedule is due when the asset's Current Machine Hours reaches Next Due Hours, which is the reading of the last completion plus the interval. The PM library shows it as Due at 5,200 hrs, now 5,043 hrs, 157 to go, and it only appears on the calendar on the day the reading actually passes the target - there is no estimated date, because guessing one from average usage would invent a figure nobody measured. If the asset has no hourmeter reading, or no asset is linked at all, the library says CAN'T TELL rather than showing it as not due: a schedule in that state can never come due. If the asset's row has not been edited in long enough for a whole interval to have gone by, the library warns that the reading may be stale. Grace days and lead time days are in DAYS and do not apply to an Hourmeter schedule - it is due the moment the reading reaches the target - so both boxes are disabled with the reason on them. Logging a completion on an Hourmeter schedule asks for the hourmeter reading off the machine, and the next target is worked out from the reading it was actually done at. Skipping one cannot move its target. Grace days say how late a job can be before it counts as overdue; lead time days say how far ahead of the due date it starts appearing. Month arithmetic is calendar-correct - 31 January plus a month is 28 February, not 2 March. An overdue schedule sorts to the top, says how late it is, and never rolls forward by itself. There is no delete: a schedule is retired by turning Active off, which stops it projecting anything while every work order it ever produced still points at something real. You can also log a completion from here for a job done off a paper round rather than from the calendar. Creating, editing and retiring a schedule needs the Admin maintenance role; logging an occurrence needs Tech or Admin; reading the library is open to everyone. Where you cannot, the control is disabled with the reason on it, and on the calendar the day-cell plus button that seeds a new schedule is not offered at all. The email sent when a schedule's owner changes opens the PM library showing just that schedule, with a Show all schedules link back to the full list.",
    render: () => (
      <>
        <P>
          <strong>Maintenance Schedules</strong> is the PM library. The calendar
          answers "what's due"; this answers{" "}
          <strong>"what rules produce it"</strong> — it's where a recurring job
          is created, corrected, retired, and logged when somebody does it off a
          paper round rather than off the calendar.
        </P>
        <P>
          The email sent when a schedule's owner changes opens the library
          showing <strong>just that schedule</strong>, with a{" "}
          <strong>Show all schedules</strong> link back to the full list.
        </P>
        <H3>Setting one up</H3>
        <P>
          A schedule carries its <strong>instructions</strong>, the{" "}
          <strong>machine</strong>, a category and priority, a{" "}
          <strong>frequency</strong> (an interval plus Days / Weeks / Months /
          Years / <strong>Hours</strong>), a <strong>first due date</strong> — or,
          on a run-hours schedule, a first due <strong>reading</strong> — an
          assignee and watchers, an estimated time, and the{" "}
          <strong>Requires Shutdown</strong> and <strong>LOTO Required</strong>{" "}
          flags for planning.
        </P>
        <H3>Fixed, Floating or Hourmeter — where the next occurrence comes from</H3>
        <P>
          Every schedule is one of the three, and it's the setting that most
          changes what you see on the calendar:
        </P>
        <UL>
          <LI>
            <strong>Fixed</strong> — the next due date comes from the{" "}
            <strong>due</strong> date. An annual certification due every 1 March
            is due next on 1 March whether it was done on the day or three weeks
            late.
          </LI>
          <LI>
            <strong>Floating</strong> — the next due date comes from the{" "}
            <strong>completion</strong> date. A 90-day filter change is due 90
            days after it was <em>actually</em> done, not 90 days after it was
            supposed to happen.
          </LI>
          <LI>
            <strong>Hourmeter</strong> — there is <strong>no date at all</strong>.
            The job is due at a <strong>reading</strong>: an oil change every 500
            run hours, last done at 4,700 hours, is next due at 5,200. It becomes
            due when the machine's <strong>Current Machine Hours</strong> reaches
            that figure. Picking this basis sets the unit to Hours and swaps the
            First due date for a first due <em>reading</em>.
          </LI>
        </UL>
        <H3>Run-hours (Hourmeter) schedules</H3>
        <P>
          A run-hours schedule is <strong>not on the calendar until it is
          actually due</strong>. There is no honest date to put it on — how long
          500 hours takes depends on how hard the machine runs — and ARC
          deliberately does <em>not</em> estimate one from average usage, because
          that would put a figure on the calendar nobody measured. On the day the
          reading passes the target it appears as a chip on today, and it stays
          there, like any overdue job, until it is logged.
        </P>
        <P>
          The <strong>PM library is where you watch one coming</strong>. Instead
          of a date, its Next due column reads{" "}
          <strong>"Due at 5,200 hrs · now 5,043 hrs · 157 to go"</strong>, with
          the date the asset's row was last edited underneath it.
        </P>
        <P>
          <strong>A reading that is missing or out of date is the thing that
          breaks a run-hours PM</strong>, so ARC says so out loud rather than
          showing it as fine:
        </P>
        <UL>
          <LI>
            <strong>"Can't tell"</strong> — the asset has no hourmeter reading at
            all, or the schedule has no asset linked. Either way it{" "}
            <em>can never come due</em>. This is shown in red on the row, and
            counted on the maintenance dashboard beside the number that are due.
            Note a reading of <strong>0</strong> is a real reading off a new
            machine, and is treated as one — it is a blank reading that is the
            problem, not a zero.
          </LI>
          <LI>
            <strong>"Reading may be stale"</strong> — the asset's row hasn't been
            edited in long enough that a whole interval could have gone by
            without anybody noticing, so "not due" isn't worth much. It's a rough
            check rather than a fact: SharePoint doesn't record when an
            individual column was last changed, so the closest signal is when the
            asset row was last edited at all.
          </LI>
        </UL>
        <P>
          Keep <strong>Current Machine Hours</strong> up to date on the asset —
          it's editable straight from the asset register and the asset page.
          That one number is what makes every run-hours PM on that machine work.
        </P>
        <P>
          <strong>Grace days and lead time days are in days, so they don't apply
          here</strong> — a run-hours job is due the moment the reading reaches
          the target. Both boxes are disabled on the form with the reason on
          them, rather than being quietly reused as hours: three grace days is
          not three grace hours.
        </P>
        <P>
          <strong>Logging a completion asks for the reading off the machine.</strong>{" "}
          It's filled in from the asset for you and you can correct it. The next
          target is worked out from the reading it was <em>actually</em> done at —
          a job due at 5,000 and done at 5,340 is next due at 5,840, so being late
          once doesn't make it late for ever. <strong>Skipping</strong> a
          run-hours job can't move its target (that would mean inventing a
          reading), so it stays due until the work is done or the schedule is
          retired.
        </P>
        <P>
          Month arithmetic is calendar-correct, so a monthly job anchored on the
          31st lands on 28 (or 29) February rather than drifting into March.
        </P>
        <UL>
          <LI>
            <strong>Grace days</strong> — how late a job can run before it counts
            as overdue.
          </LI>
          <LI>
            <strong>Lead time days</strong> — how far <em>ahead</em> of its due
            date an occurrence starts showing on the calendar, so there's time to
            plan it.
          </LI>
        </UL>
        <H3>Overdue, and retiring a schedule</H3>
        <P>
          An <strong>overdue schedule sorts to the top</strong> and says how late
          it is. It doesn't roll forward on its own and nothing here hides it — a
          schedule that quietly re-dated itself every time it was missed is a
          schedule nobody ever does.
        </P>
        <P>
          There is <strong>no delete</strong>. A schedule you no longer want is{" "}
          <strong>retired</strong> by turning <strong>Active</strong> off: it
          stops projecting anything at all, while every work order it ever
          produced still points at something real. Search, and the Active /
          Retired / All filter, cover the rest.
        </P>
        <H3>Who can change a schedule</H3>
        <P>
          <strong>Creating, editing and retiring</strong> a schedule needs the{" "}
          <strong>Admin</strong> maintenance role — a schedule decides what the
          whole shop is told is due, so it's a narrower right than doing the
          work. <strong>Logging</strong> an occurrence (Start / Complete /
          Skip) needs <strong>Tech</strong> or <strong>Admin</strong>. Reading
          the library, and every filter on it, is open to everyone signed in.
        </P>
        <P>
          Where you can't, the control is <em>disabled with the reason on it</em>{" "}
          rather than failing after you've filled a form in — and on the
          calendar the day-cell "+" that seeds a new schedule simply isn't
          offered.
        </P>
      </>
    ),
  },
  {
    id: "maintenance-assets",
    title: "Assets and equipment",
    group: "Operations",
    keywords: [
      "asset",
      "assets",
      "equipment",
      "equipment list",
      "asset register",
      "machine",
      "machine history",
      "nameplate",
      "serial number",
      "manufacturer",
      "model number",
      "criticality",
      "asset status",
      "machine down",
      "in service",
      "standby",
      "retired asset",
      "responsible tech",
      "parent asset",
      "manuals",
      "wiring diagram",
      "department",
      "location",
      "asset register",
      "asset tag",
      "machine hours",
      "hourmeter",
      "meter reading",
      "needs attention",
      "retire an asset",
    ],
    searchText:
      "The Altronic Equipment List is the plant's asset register - 378+ machines - and it is what every work order and maintenance schedule is hung off. Open a machine's page by clicking its name anywhere it appears. The page shows the nameplate (type, department, location, criticality, asset tag, machine hours, serial number, manufacturer, model, parent machine, install date, warranty expiry), the work currently open on it, everything ever done to it, the maintenance schedules that drive it, and its manuals, wiring diagrams and nameplate photos as attachments. Asset Status (In Service, Down, Standby, Retired) and Responsible Tech are edited on the asset page itself and save immediately when picked. Everything else is edited on the asset register at Maintenance - Assets, which lists all machines with search and filters, a Needs attention view showing what each row is missing, an Add asset button, and an inline editor for Current Machine Hours. Managing assets - adding a new one included - is limited to maintenance admins; anyone signed in can search and read the register. ARC still cannot delete an asset - a machine that has left the plant is set to Retired, because work orders and schedules point at the row. Department and Location are two different columns - Department is the one every maintenance report groups by - and both are picked from the lists a maintenance admin maintains at Maintenance - Departments & Locations. Current Machine Hours is the hourmeter reading a meter-based PM counts against, so an asset with no reading recorded is one whose meter PM can never come due; blank and zero are different answers.",
    render: () => (
      <>
        <P>
          The <strong>Altronic Equipment List</strong> is the plant's asset
          register — 378 machines — and it's what every work order and
          maintenance schedule hangs off. Click a machine's name anywhere it
          appears (a work order, a filter, the dashboard) to open its page.
        </P>
        <P>An asset page gives you the whole picture of one machine:</P>
        <UL>
          <LI>
            <strong>Nameplate</strong> — equipment type, department, location,
            criticality, serial number, manufacturer, model number, parent
            machine, install date and warranty expiry.
          </LI>
          <LI>
            <strong>Open work orders</strong> on it right now.
          </LI>
          <LI>
            <strong>Full history</strong> — everything ever done to it.
          </LI>
          <LI>
            <strong>Its maintenance schedules</strong>, and when each is next
            due.
          </LI>
          <LI>
            <strong>Manuals</strong> — the machine's manuals, wiring diagrams and
            nameplate photos, attached to the asset rather than to whichever work
            order last needed them.
          </LI>
        </UL>
        <H3>What you can change on the asset page</H3>
        <P>
          <strong>Asset Status</strong> (In Service / Down / Standby / Retired){" "}
          <strong>and Responsible Tech.</strong> Both save the moment you pick
          them. They're the edits a technician makes with the machine in front of
          them — marking it down, and moving who owns it.
        </P>
        <P>
          Everything else on the nameplate is edited on the{" "}
          <strong>asset register</strong> (below), which the page links to.
        </P>

        <H3>The asset register</H3>
        <P>
          <strong>Maintenance → Assets</strong> lists all 378 machines in one
          table you can search and filter — by name, asset tag, serial number,
          model, department, location, criticality, status or type. Anyone signed
          in can search and read it. <strong>Editing is limited to maintenance
          admins</strong>, because every work order and PM schedule points at
          these rows; if you don't have the level the controls are greyed out and
          the screen says what to ask for.
        </P>
        <P>
          The <strong>Edit</strong> button on a row opens the whole nameplate:
          name, asset tag, machine hours, status, criticality, department,
          location, responsible tech, manufacturer, model, serial number, install
          date, warranty expiry and description. Only the fields you actually
          changed are saved.
        </P>
        <P>
          <strong>Add asset</strong> at the top of the register adds a new row —
          limited to maintenance admins, same as every other write here. There's
          still no delete: an asset row exists because the plant bought a
          machine, and deleting one would orphan every work order and schedule
          pointing at it — so a machine that has left the plant gets{" "}
          <strong>Asset Status = Retired</strong> instead.
        </P>

        <H3>Needs attention — finding what's missing</H3>
        <P>
          Much of the register was imported and is only half filled in. The strip
          above the table counts what's missing across the whole register, and
          every count is a filter: press <strong>No department (190)</strong> and
          the table shows exactly those rows. <strong>Needs attention</strong>{" "}
          shows every incomplete row at once, and{" "}
          <strong>Most gaps first</strong> in the sort box floats them to the top.
          Each incomplete row also carries amber badges naming what it's missing.
        </P>
        <P>
          Retired assets are never counted — a machine that has left the plant
          doesn't need its meter read or its tag chased.
        </P>

        <H3>Machine hours</H3>
        <P>
          <strong>Current Machine Hours</strong> is the hourmeter reading. Click
          the figure in the table to type a new one — you don't need to open the
          edit form, because keeping it current matters more than anything else
          on the row: <strong>a meter-based PM counts against this number, so an
          asset whose reading never moves is one whose PM never comes due.</strong>
        </P>
        <P>
          Blank and zero are different answers. Blank means nobody has ever read
          the meter, and shows as <strong>Never recorded</strong>; zero is a real
          reading off a machine that has just been installed. The{" "}
          <strong>Updated</strong> column beside it is the date the asset row was
          last edited in any field — SharePoint doesn't record when an individual
          column changed, so it's the closest thing to "is this reading stale".
        </P>
        <Tip>
          <strong>Department</strong> and <strong>Location</strong> are two
          different columns. Location is where the machine physically sits;{" "}
          <strong>Department</strong> is the one every maintenance report groups
          by, so it's the one worth keeping filled in.
        </Tip>
      </>
    ),
  },
  {
    id: "maintenance-dashboard",
    title: "Maintenance Dashboard",
    group: "Operations",
    keywords: [
      "maintenance dashboard",
      "maintenance metrics",
      "maintenance kpi",
      "pm compliance",
      "planned vs unplanned",
      "planned work",
      "workload",
      "workload by technician",
      "backlog trend",
      "downtime by asset",
      "assets down",
      "open by status",
      "open by priority",
      "by department",
      "no department set",
      "reporting period",
    ],
    searchText:
      "The Maintenance Dashboard is the overview for the CMMS. Four headline figures - overdue work orders, PM compliance, planned work and assets down - sit above charts for open work orders by status and by priority, workload by technician, assets by department, open work by department, downtime by asset (top ten), backlog trend, and the assets currently down broken out by criticality. A reporting-period switch covers 30 days, 90 days and 12 months. PM compliance is the share of preventive occurrences due in the period that were completed inside their schedule's grace window; an occurrence still inside its grace window is not counted as a miss, a canceled one is not counted at all, and the figure reads as no PMs due rather than a confident 0 percent when nothing has a decided outcome. Every chart groups by Department, never by Location - and because Department is set on only 194 of the 378 assets, each department chart carries an explicit No department set bucket with its own count rather than quietly leaving half the plant out.",
    render: () => (
      <>
        <P>
          The <strong>Maintenance Dashboard</strong> is the overview for the
          whole module. Four headline figures —{" "}
          <strong>overdue work orders</strong>, <strong>PM compliance</strong>,{" "}
          <strong>planned work</strong> and <strong>assets down</strong> — sit
          above the charts:
        </P>
        <UL>
          <LI>
            <strong>Open work orders by status</strong> and{" "}
            <strong>by priority</strong>.
          </LI>
          <LI>
            <strong>Workload by technician</strong> — who's carrying what.
          </LI>
          <LI>
            <strong>Assets by department</strong> and{" "}
            <strong>open work by department</strong>.
          </LI>
          <LI>
            <strong>Downtime by asset</strong> — the worst ten, built from the
            Downtime Hours entered on work orders.
          </LI>
          <LI>
            <strong>Backlog trend</strong>, and{" "}
            <strong>assets currently down</strong> broken out by criticality, so
            a critical machine isn't buried among standard ones.
          </LI>
        </UL>
        <P>
          A <strong>reporting period</strong> switch covers{" "}
          <strong>30 days</strong>, <strong>90 days</strong> and{" "}
          <strong>12 months</strong>, and every figure on the page is measured at
          one instant, so the charts always agree with each other.
        </P>
        <H3>How PM compliance is counted</H3>
        <P>
          Of the preventive occurrences <strong>due in the period</strong>, the
          share completed <strong>inside their schedule's grace window</strong>.
          A job still inside its grace window isn't counted as a miss — its
          outcome isn't known yet — and a canceled occurrence isn't counted at
          all. When nothing in the period has a decided outcome the page says so
          rather than printing a confident 0% or 100%.
        </P>
        <H3>Everything groups by Department, and says what it left out</H3>
        <P>
          Every chart on this page groups by <strong>Department</strong>, never
          by Location. Department is set on only <strong>194 of the 378</strong>{" "}
          assets, so each department chart carries an explicit{" "}
          <strong>"No department set"</strong> bucket with its own count. A chart
          that quietly covered half the plant while looking complete would be
          worse than showing nothing at all — if that bucket is large, the fix is
          to fill Department in on those assets in SharePoint.
        </P>
      </>
    ),
  },
  {
    id: "teradyne-log",
    title: "Teradyne Log",
    group: "Operations",
    keywords: [
      "teradyne",
      "teradyne log",
      "board test",
      "test log",
      "pcb test",
      "spea",
      "test station",
      "defective parts",
      "boards tested",
      "failures per board",
      "clock number",
      "employee clock",
      "sap number",
      "altronic part number",
      "old sap number",
      "part number",
      "operator notes",
      "remark",
      "manage lists",
      "year",
      "prior year",
      "previous year",
      "last year",
      "december entry",
      "recall year",
      "current year",
      "legacy data",
      "old entries",
      "history",
      "slow",
      "16000 rows",
      "indexed column",
      "admin only",
      "can't edit entry",
      "no edit button",
      "who can delete",
      "teradyne employees",
      "teradyne products",
      "teradyne remarks",
      "reference list",
      "lookup list",
    ],
    searchText:
      "The log shows the current year. Admins also get a Year picker going five years back, so an entry made in late December can still be corrected in January; a banner marks when you're viewing a past year and offers a way back. Non-admins always see the current year. Older history was imported into the SharePoint list for reporting and is normally read there, not in ARC. The table shows the newest 200 matching entries with a Show all button underneath, so searching stays quick; filters and totals always cover the whole chosen year. The log can take a few seconds to open on a big list; the entries shown are always the year you picked. Teradyne Log records board test failures off the Teradyne / Spea stations — the product tested, which parts were defective, a canned remark, board counts, the SAP number and the Altronic part number, and up to two employees with their clock numbers. The Altronic part number is the field previously labelled 'Old SAP Number'; it has its own column in the table. It's a table, not a detail page: rows are added and edited in a modal, and there are no comments or attachments. Anyone signed in can add an entry and correct one; only admins can delete. In the Employee box you can type either a name or a clock number to find someone. Name and clock number fill each other in: pick a person and their number appears, pick a number and their name appears; clearing one clears the other. Both boxes choose from the Employees list — the clock number is never typed, so it can't disagree with the employee record. Operator notes show inline under Defective Parts. The entry's name is built automatically as 'Product - Defective Parts' when you save — there's no name field to fill in and nothing shown in the form. Clock numbers are maintained on the Employees list, not per entry. Remarks carry a remark number you enter when adding one and can edit afterwards. Filter by Product, Remark, Employee, or free-text search; all filters live in the URL so a filtered view is shareable. The three lookup lists (Employees, Products, Remarks) are edited from the Manage lists menu on the Teradyne Log toolbar — any signed-in user can add or rename rows, no admin needed. A row already used by a log entry can't be deleted; rename it instead so past entries keep reading correctly.",
    render: () => (
      <>
        <P>
          <strong>Teradyne Log</strong> is where board test failures off the
          Teradyne / Spea stations get recorded. Reach it from the{" "}
          <strong>Teradyne Log</strong> card on the Dashboard, or the{" "}
          <strong>Departments</strong> dropdown's Operations group.
        </P>
        <P>
          It's deliberately a <strong>table</strong>, not a detail page — this
          list gets appended to and scanned far more than it gets discussed, so
          there are no comments and no attachments. Adding or editing a row
          opens a form; everything else happens in the table.
        </P>
        <H3>Adding an entry</H3>
        <P>
          Click <strong>New entry</strong>. Enter Date defaults to today.{" "}
          <strong>Product</strong> is the only required field, because it's half
          of the entry's name.
        </P>
        <UL>
          <LI>
            <strong>The entry's name is built for you</strong> —{" "}
            <em>Product - Defective Parts</em>, assembled when you save. There's
            no name box to fill in and nothing to check, and it can never drift
            from the two fields it's made of.
          </LI>
          <LI>
            <strong>Name and clock number fill each other in</strong> — pick a
            person in the Employee box and their clock number appears; pick a
            clock number and their name appears. Use whichever you know. Clearing
            one clears the other, because they're the same person.
          </LI>
          <LI>
            <strong>Both boxes choose from the Employees list</strong> — neither
            is free text, so an entry can't end up with a clock number that
            disagrees with the employee record. A clock number belongs to the
            employee, so you change it once under{" "}
            <em>Manage lists → Employees</em> rather than per entry. Someone with
            no clock number on their row simply won't appear in the clock list;
            fill it in there and they will.
          </LI>
          <LI>
            <strong>Find yourself by name or by clock number</strong> — type
            either into the Employee box and it'll match. Each person reads as
            "Name · #Clock · Work centre". The clock box lists the numbers on
            their own, since the name appears beside it as soon as you pick one.
          </LI>
          <LI>
            <strong>Two employee slots</strong> — Employee 1 and Employee 2 are
            separate fields, so a two-person test records both.
          </LI>
          <LI>
            Leaving a number field blank clears it rather than writing a zero.
          </LI>
        </UL>
        <H3>Finding entries</H3>
        <P>
          The log shows the <strong>current year</strong>. Years of older history
          were imported into the SharePoint list for reporting, and they're read
          there rather than here — so ARC stays focused on this year's work.
        </P>
        <P>
          <strong>Admins get a Year picker</strong> (up to five years back), for
          the case where something logged in late December needs correcting in
          January and would otherwise be out of reach. While a past year is
          selected the page says so and offers a one-click way back to the
          current year. New entries are always logged against today's date, no
          matter which year you're viewing.
        </P>
        <P>
          Filter by <strong>Product</strong>, <strong>Remark</strong>, or{" "}
          <strong>Employee</strong> (each accepts several values), and search
          across everything — including SAP and Altronic part numbers, and
          operator notes. Adding
          more words narrows the results. Every filter lives in the URL, so you
          can send someone a link to exactly what you're looking at. The line
          above the table totals the defective and tested boards for whatever
          is currently showing.
        </P>
        <P>
          Operator notes appear under the Defective Parts column, trimmed to one
          line — hover to read a long one in full.
        </P>
        <P>
          Even one year can run long, so the table shows the{" "}
          <strong>newest 200</strong> matching entries and offers{" "}
          <strong>Show all</strong> underneath — that keeps searching and
          filtering quick. Filters and the board totals always cover every entry
          in the chosen year, not just the rows on screen, so a count never lies
          to you.
        </P>

        <H3>Editing and deleting</H3>
        <P>
          <strong>Anyone can add an entry and correct one</strong> — hover a row
          for the pencil. Only <strong>admins can delete</strong>: an edit leaves a
          corrected record where a delete leaves nothing, so if a row needs
          removing rather than fixing, ask an admin. Deleting asks first and can't
          be undone from the app.
        </P>
        <H3>Manage lists — Employees, Products, Remarks</H3>
        <P>
          The Product, Employee and Remark dropdowns are fed by three
          SharePoint lists, and you maintain them yourself from{" "}
          <strong>Manage lists</strong> on the Teradyne Log toolbar. No admin
          rights needed — the people running the tester are the ones who know
          when a new product or remark is required.
        </P>
        <UL>
          <LI>
            <strong>Employees</strong> — first name, last name, clock number,
            work center. The displayed name is built from the first and last
            name, so renaming someone updates them everywhere the log shows
            them.
          </LI>
          <LI>
            <strong>Products</strong> — the product name (keep it as it appears
            on the tester, since it's half of every entry's name) and which
            station it's tested on.
          </LI>
          <LI>
            <strong>Remarks</strong> — the canned failure descriptions, each with
            its <strong>remark number</strong>. Enter the number alongside the
            description when adding one, and correct it later with the pencil.
            The number shows as a badge at the front of each row; the smaller
            grey <code>#n</code> on the right is SharePoint's own item id, not
            the remark number. A remark with no number shows a dashed
            placeholder. Add one and it's immediately available on the log.
          </LI>
        </UL>
        <P>
          Each row shows how many log entries use it. A row that's{" "}
          <strong>in use can't be deleted</strong> — edit it instead, so past
          entries keep reading correctly. Only unused rows offer the bin.
        </P>
      </>
    ),
  },
  {
    id: "harness-production-log",
    title: "Harness Production Log",
    group: "Harness",
    keywords: [
      "harness",
      "harness production",
      "harness log",
      "harness production report",
      "access database",
      "wire harness",
      "work order",
      "wo number",
      "part number",
      "harness part numbers",
      "add part number",
      "request a part number",
      "part number request",
      "retire part number",
      "rework",
      "rework qty",
      "built by",
      "clock number",
      "visual check",
      "all years",
      "imported",
      "data quality",
    ],
    searchText:
      "The Harness Production Log replaces the Access database that ran on the production PC. Each row is one harness build: production date, work order, part number, quantity, rework quantity, who built it (clock number or initials), who did the visual check, and comments. Reach it from the Harness Production Log card on the Dashboard or the Departments menu under Harness. Click New entry; the date defaults to today, and Production Date, Part Number and Qty are required. The part number is picked from a dropdown, never typed, so the same part is always spelled the same way. If a part number is missing, an ARC admin adds it on the Part numbers screen; anyone else presses Request a part number, under the Part Number box or on the Part numbers screen, which says whether the number is new, retired or already listed and emails the people chosen for part number requests on Who's notified. Built By and Visual Check suggest the clock numbers and initials used in the last 12 months, most-used first, whichever year you are viewing, but accept anything; a new one typed today is suggested from then on. Rework can't be more than the quantity. The log opens on the current year; the Year picker goes back to 2018 and has All years, for anyone. Filter by part number and by builder, or search work order, part, comments and import notes; filters live in the URL. Columns sort and filter from their headers. The totals line adds up the quantity built and reworked for everything matching. The table shows 200 rows with Show all. On a phone the log is cards. Anyone signed in can add and correct entries; only ARC admins can delete one. Rows imported from Access may show a small yellow i next to the part number: hover it, or open the row, to see what was tidied on import, such as a part number's spelling or a date that couldn't be read. The Harness Part Numbers screen lists every part number with how many entries use it. Anyone can see it; ARC admins can add, rename or retire a part number. There's no delete: retiring takes a part out of the New entry dropdown while every entry already using it keeps it, and it can be restored. Renaming changes what every entry using that part shows, so use it to fix a typo, not to turn it into a different part.",
    render: () => (
      <>
        <P>
          <strong>Harness Production Log</strong> replaces the Access database
          that ran on the production PC. Each row is one harness build. Reach it
          from the <strong>Harness Production Log</strong> card on the Dashboard,
          or the <strong>Departments</strong> menu's Harness group.
        </P>
        <H3>Adding an entry</H3>
        <P>
          Click <strong>New entry</strong>. The date defaults to today.{" "}
          <strong>Production Date</strong>, <strong>Part Number</strong> and{" "}
          <strong>Qty</strong> are required.
        </P>
        <UL>
          <LI>
            <strong>The part number is picked, never typed</strong>, so the same
            part is always spelled the same way. If it isn't in the list, an ARC
            admin adds it on the <strong>Part numbers</strong> screen.
          </LI>
          <LI>
            Anyone else presses <strong>Request a part number</strong> under the
            Part Number box (or on the Part numbers screen). Type the number: it
            says whether it's new, retired (the request asks for it to be
            restored) or already on the list. Sending emails the people chosen
            for part number requests on <strong>Who's notified</strong>, and
            says who it went to.
          </LI>
          <LI>
            <strong>Built By</strong> and <strong>Visual Check</strong> take a
            clock number or initials. They suggest the values used in the last
            12 months, most-used first, whichever year you're viewing, but
            accept anything, including two people ("342/208"). A new one you
            type is suggested to everyone from then on.
          </LI>
          <LI>Rework can't be more than the quantity built.</LI>
        </UL>
        <H3>Finding entries</H3>
        <P>
          The log opens on the <strong>current year</strong>. The{" "}
          <strong>Year</strong> picker goes back to 2018 and has{" "}
          <strong>All years</strong>, for everyone. Filter by part number and by
          builder, or search work orders, part numbers, comments and import
          notes. Every filter lives in the URL, so a link shows exactly what
          you're looking at. Click a column heading to sort it or filter it by
          value. The line above the table totals the quantity built and
          reworked for everything matching, not just the 200 rows shown before{" "}
          <strong>Show all</strong>. On a phone the log is a list of cards; tap
          one to edit it.
        </P>
        <H3>Entries from the old database</H3>
        <P>
          Rows brought over from Access were tidied on the way in. Where
          something was changed, such as a part number's spelling, a Waukesha
          number swapped for ours, or a date that couldn't be read, a small
          yellow <strong>i</strong> sits next to the part number. Hover it, or
          open the row, to see what was changed and what was originally typed.
        </P>
        <H3>Editing and deleting</H3>
        <P>
          <strong>Anyone can add an entry and correct one</strong>: hover a row
          for the pencil. Only <strong>ARC admins can delete</strong>, because an
          edit leaves a corrected record and a delete leaves nothing.
        </P>
        <H3>Harness Part Numbers</H3>
        <P>
          The <strong>Part numbers</strong> button opens the list behind the
          dropdown, with how many entries use each part. Anyone can see it;{" "}
          <strong>ARC admins</strong> can add, rename or retire a part number.
        </P>
        <UL>
          <LI>
            <strong>There's no delete.</strong> <strong>Retire</strong> takes a
            part out of the New entry dropdown, and every entry already using it
            keeps it. Tick <em>Show retired</em> to see retired parts and restore
            one.
          </LI>
          <LI>
            <strong>Renaming</strong> changes what every entry using that part
            shows. Use it to fix a typo, not to turn one part into another.
          </LI>
          <LI>A part number can only be on the list once.</LI>
        </UL>
      </>
    ),
  },
  {
    id: "crimp-height-checks",
    title: "Crimp Height Checks",
    group: "Harness",
    keywords: [
      "crimp",
      "crimp height",
      "crimp check",
      "crimp verification",
      "terminal crimp verification chart",
      "mfgfrm 002",
      "micrometer",
      "bluetooth",
      "terminal",
      "applicator",
      "wire gauge",
      "crimp spec",
      "crimp specs",
      "out of spec",
      "tolerance",
      "mecal",
      "who's notified",
      "alert recipients",
    ],
    searchText:
      "Crimp Height Checks replace the paper Terminal Crimp Verification Chart (MFGFRM 002) in the harness crimping area. Take three measurements at the start of a run, every 100 terminations and at the end of the run, and record each set as one check. Reach it from the Crimp Height Checks card on the Dashboard or the Departments menu under Harness. Click New check, pick the machine (the crimp press you're on, remembered for next time on that computer), then the terminal (each spec is a terminal, wire gauge and applicator; only that press's specs are offered, plus any with no machine set yet), pick Start, In process or End, enter your clock number and the three readings in inches. Press the orange button on the micrometer's U-WAVE Bluetooth adaptor and it types the reading and presses Enter, which moves to the next box; readings show to 5 decimals when the micrometer gives them. Each reading shows In spec, Low or High as it is entered, against the spec's crimp height plus or minus its tolerance; the limits themselves count as in spec. A reading that looks like millimetres is refused, and the form says so instead of calling the check out of spec: switch the micrometer to inches. Enter the work order the run is for, which is required, and the harness or assembly if you have it; both are searchable. A check saved before work orders were added can still be corrected without one. If any single reading is out of spec, saving emails the people chosen for out-of-spec checks and tells you how many were emailed; if nobody is set up, it asks you to tell your supervisor. The Who's notified button, shown to ARC admins on both Harness logs and listed on the Admin page, shows who each Harness email goes to, out-of-spec checks, failed pull tests and part number requests; ARC admins add people from the staff directory or remove them, with no wait for a new version. A spec with no crimp height yet can't judge a check. Every check keeps the spec figures it was measured against, so changing a spec later never changes an old result. The log opens on the current year; filter by terminal, show out-of-spec checks only, or search; filters live in the URL. Columns sort and filter from their headers. On a phone the log is cards. Anyone signed in can record and correct a check; only ARC admins can delete one. The Specs screen lists every spec with the presses it runs on and how many checks used it; a spec can run on several presses, picked from the crimp machines in the asset list; anyone can see it, and ARC admins add, edit, retire or delete specs. A spec that has been used can't be deleted: retire it instead.",
    render: () => (
      <>
        <P>
          <strong>Crimp Height Checks</strong> replace the paper{" "}
          <em>Terminal Crimp Verification Chart</em> (MFGFRM 002) in the harness
          crimping area. As on the paper, take three measurements at the{" "}
          <strong>start</strong> of a run, <strong>every 100 terminations</strong>,
          and at the <strong>end</strong> of the run. Each set of three is one
          check. Reach it from the <strong>Crimp Height Checks</strong> card on the
          Dashboard, or the Departments menu under Harness.
        </P>
        <H3>Recording a check</H3>
        <UL>
          <LI>
            Click <strong>New check</strong> and pick the{" "}
            <strong>machine</strong>: the crimp press you're working on. ARC
            remembers it for the next check on that computer.
          </LI>
          <LI>
            Pick the <strong>terminal</strong>. Each choice is a terminal, wire
            gauge and applicator, with its crimp height and tolerance shown
            beside it. Only the specs for that press are offered, followed by
            any spec that hasn't had a machine set yet (marked{" "}
            <em>no machine set</em>).
          </LI>
          <LI>
            Pick <strong>Start</strong>, <strong>In process</strong> or{" "}
            <strong>End</strong>, and enter your <strong>clock number</strong>.
          </LI>
          <LI>
            Enter the <strong>three readings in inches</strong>. Close the
            micrometer on the crimp and press the <strong>orange button</strong>{" "}
            on its U-WAVE Bluetooth adaptor: the reading is typed in and Enter
            moves to the next box. Readings show to 5 decimals (0.03875) when the
            micrometer gives them.
          </LI>
          <LI>
            Each reading shows <strong>In spec</strong>, <strong>Low</strong> or{" "}
            <strong>High</strong> as it goes in. The limits themselves count as in
            spec: .038 is in spec against .040 ± .002.
          </LI>
          <LI>
            A reading that <strong>looks like millimetres</strong> is refused.
            Switch the micrometer to inches and measure again.
          </LI>
          <LI>
            Enter the <strong>work order</strong> the run is for (required) and
            the <strong>harness or assembly</strong> if you have it. You can
            search the log by either. A check saved before work orders were added
            can still be corrected without one.
          </LI>
        </UL>
        <H3>Out of spec</H3>
        <P>
          If <strong>any single reading</strong> is outside the spec, saving the
          check <strong>emails the people chosen for out-of-spec checks</strong>,
          and a message tells you how many people were emailed. If nobody has
          been set up to receive these yet, the message asks you to tell your
          supervisor. Correcting a check that was already out of spec doesn't
          email them again.
        </P>
        <H3>Who's notified</H3>
        <P>
          The <strong>Who's notified</strong> button, shown to{" "}
          <strong>ARC admins</strong> on both Harness logs (and listed on the
          Admin page), shows who each Harness email goes to: out-of-spec crimp
          checks, failed pull tests, and part number requests. ARC admins add people from the staff
          directory and remove them. A change applies to the very next email.
        </P>
        <P>
          A spec with <strong>no crimp height</strong> yet can't judge a check.
          The check is still recorded and shows as <em>Not judged</em>.
        </P>
        <H3>The log</H3>
        <P>
          The log opens on the current year. Filter by terminal, show out-of-spec
          checks only, or search; filters live in the URL. Columns sort and filter
          from their headers, and on a phone the log is cards.{" "}
          <strong>Anyone can record and correct a check</strong>; only{" "}
          <strong>ARC admins can delete</strong> one.
        </P>
        <H3>Crimp specs</H3>
        <P>
          The <strong>Specs</strong> button lists every spec with the presses it
          runs on and how many checks used it. Anyone can see it;{" "}
          <strong>ARC admins</strong> add, edit, retire or delete specs.
        </P>
        <UL>
          <LI>
            There's one spec per terminal, applicator and wire gauge, because one
            applicator can crimp several gauges, each to its own height.
          </LI>
          <LI>
            A spec lists the <strong>machines</strong> it runs on, picked from
            the crimp machines in the asset list (presses in a Harness location,
            and the Schleuniger crimp center).
            One spec can name several presses. A spec with no machine is offered
            on every press until one is set.
          </LI>
          <LI>
            <strong>Every check keeps the figures it was measured against</strong>,
            so changing a spec never changes an old result.
          </LI>
          <LI>
            A spec that has been used <strong>can't be deleted</strong>.{" "}
            <strong>Retire</strong> it instead: it leaves the New check list, and
            the checks already taken keep it.
          </LI>
        </UL>
      </>
    ),
  },
  {
    id: "pull-tests",
    title: "Pull Tests",
    group: "Harness",
    keywords: [
      "pull test",
      "pull tests",
      "pull force",
      "wire pull",
      "mark-10",
      "mark 10",
      "wt-205",
      "tester",
      "usb",
      "serial",
      "machined pin",
      "drivecom",
      "terminal",
      "wire gauge",
      "minimum",
      "ipc/whma-a-620",
      "ipc",
      "pull test spec",
      "failed",
      "how it failed",
      "failure mode",
      "wire broke",
      "who's notified",
    ],
    searchText:
      "Pull Tests log the pulls taken on the Mark-10 WT3-200 wire crimp pull tester, for the machined pins crimp height can't judge and for stamped terminals too. Reach it from the Pull Tests card on the Dashboard or the Departments menu under Harness. Click New test, pick the spec (a terminal and wire gauge with its minimum pull force, from the manufacturer or an industry standard such as IPC/WHMA-A-620), pick Start, In process or End, enter your clock number, and take the pulls the spec asks for at that point in the run: three unless the spec says otherwise, up to five. An industry-standard spec can cover any terminal on its gauge; then type the terminal you pulled. A standard can give several minimums for one gauge, such as machined contacts, crimp splices, or stamped and formed terminals; the spec's name says which, so pick the one for what you crimped. To read the tester straight into ARC, use Chrome or Edge on the computer the tester is plugged into by USB, with Mark-10's USB driver installed. Press Connect tester and pick the tester's port the first time; after that ARC reconnects by itself whenever the form opens. On the tester, use Peak mode, turn on Break Detection, and under Auto Settings tick Enabled, RS232/USB Output and Auto Zero, so it sends the peak each time a crimp lets go and zeroes itself for the next pull. A pull that never reaches 10 lbF doesn't count as a break, so nothing is sent: press DATA on the tester or Read now in ARC, then ZERO. Set the tester's Data Format to Numeric + Units. After each reading the cursor moves to the next empty pull box, then to How it failed. The baud rate in ARC must match the tester's. Each reading fills the next empty pull box and is marked from tester; an extra pull adds a box, up to five. The unit comes from the tester; a reading in a different unit from the pulls already taken is refused. You can always type pulls instead, and ARC records whether they were read by the tester, typed, or mixed. Each pull shows Holds or Below minimum; a pull exactly at the minimum passes, and readings in another unit are converted to the spec's unit first. Say how it failed, such as the wire broke or it pulled out of the crimp: pick an answer already used, most used first, or type a new one. Enter the work order the run is for, which is required. If any single pull is below the minimum, saving emails the people chosen for failed pull tests and tells you how many were emailed; if nobody is set up, it asks you to tell your supervisor. ARC admins choose who is emailed on Who's notified. Every test keeps the minimum and the number of pulls it was judged by, so changing a spec later never changes an old result. The log opens on the current year; filter by terminal, show failed tests only, or search; columns sort and filter from their headers; on a phone the log is cards. Anyone signed in can record and correct a test; only ARC admins can delete one. The Specs screen lists every spec with how many pulls a test needs at Start, In process and End (1 to 5 each; blank means three) and how many tests used it; ARC admins add, edit, duplicate, retire or delete specs (Duplicate, or Start from an existing spec when adding, fills the form from that spec so you only change the terminal, gauge or reference and anything else that differs), and a spec that has been used can't be deleted: retire it instead.",
    render: () => (
      <>
        <P>
          <strong>Pull Tests</strong> log the pulls taken on the{" "}
          <strong>Mark-10 WT3-200</strong> wire crimp pull tester: for the
          machined pins that crimp height can't judge, and for stamped terminals
          too. Reach it from the <strong>Pull Tests</strong> card on the
          Dashboard, or the Departments menu under Harness.
        </P>
        <H3>Recording a test</H3>
        <UL>
          <LI>
            Click <strong>New test</strong> and pick the <strong>spec</strong>: a
            terminal and wire gauge with its <strong>minimum pull force</strong>,
            from the manufacturer or an industry standard such as
            IPC/WHMA-A-620.
          </LI>
          <LI>
            An industry-standard spec can cover <strong>any terminal</strong> on
            its gauge. Then type the terminal you pulled. A standard can give
            several minimums for one gauge (IPC/WHMA-A-620 has machined
            contacts by plating, crimp splices, and stamped and formed
            terminals); the spec's name says which it is, so pick the one for
            what you crimped.
          </LI>
          <LI>
            Pick <strong>Start</strong>, <strong>In process</strong> or{" "}
            <strong>End</strong>, enter your <strong>clock number</strong>, and
            take the <strong>pulls the spec asks for</strong> at that point in
            the run: three unless the spec says otherwise, and the form shows
            how many once you pick Start, In process or End. Add more, up to
            five, with <em>Add a pull</em>.
          </LI>
          <LI>
            Each pull shows <strong>Holds</strong> or{" "}
            <strong>Below minimum</strong>. A pull <strong>exactly at</strong>{" "}
            the minimum passes. A reading in another unit is converted to the
            spec's unit before it's judged.
          </LI>
          <LI>
            Say <strong>how it failed</strong>: the wire broke, it pulled out of
            the crimp, the terminal broke. Open the box to pick an answer
            already used, most used first, or type a new one; a new answer is
            offered the next time.
          </LI>
          <LI>
            Enter the <strong>work order</strong> the run is for (required) and
            the harness or assembly if you have it.
          </LI>
        </UL>
        <H3>Reading the tester into ARC</H3>
        <P>
          ARC can read the pulls straight off the tester, so nobody copies a
          number by hand. It needs <strong>Chrome or Edge</strong> on the
          computer the tester is plugged into by USB, with Mark-10's USB driver
          installed. On a phone or iPad, or in another browser, type the pulls
          instead.
        </P>
        <UL>
          <LI>
            Press <strong>Connect tester</strong> and pick the tester's port the
            first time. After that ARC <strong>reconnects by itself</strong>{" "}
            whenever the form opens.
          </LI>
          <LI>
            On the tester, use <strong>Peak</strong> mode, turn on{" "}
            <strong>Break Detection</strong>, and under{" "}
            <strong>Auto Settings</strong> tick <strong>Enabled</strong>,{" "}
            <strong>RS232/USB Output</strong> and <strong>Auto Zero</strong>.
            The tester then sends the <strong>peak</strong> each time a crimp lets
            go and zeroes itself for the next pull. The reading lands in the next
            empty pull box, marked <em>from tester</em>, and the cursor moves on
            to the next empty box (then to <em>How it failed</em>), unless you're
            typing in another field.
          </LI>
          <LI>
            A pull that never reaches <strong>10 lbF</strong> doesn't count as a
            break (5% of the tester's 200 lbF is the lowest threshold it allows),
            so nothing is sent by itself. Press <strong>DATA</strong> on the
            tester, or <strong>Read now</strong> in ARC, then{" "}
            <strong>ZERO</strong>. Set the tester's Data Format to{" "}
            <strong>Numeric + Units</strong> so ARC gets the unit too.
          </LI>
          <LI>
            The <strong>baud rate</strong> in ARC must match the tester's{" "}
            (Serial/USB Settings on the tester). ARC remembers it on that
            computer.
          </LI>
          <LI>
            The <strong>unit</strong> comes from the tester. A reading in a
            different unit from the pulls already taken is refused, so switch
            the tester back or clear the pulls.
          </LI>
          <LI>
            Only one program can use the tester at a time. If Mark-10's own
            software or another ARC tab has it open, close that first.
          </LI>
          <LI>
            You can always type a pull, or correct one. ARC records whether a
            test's pulls were read by the tester, typed, or mixed.
          </LI>
        </UL>
        <H3>A failed test</H3>
        <P>
          If <strong>any single pull</strong> is below the minimum, saving the
          test <strong>emails the people chosen for failed pull tests</strong>,
          and a message tells you how many were emailed. If nobody is set up
          yet, it asks you to tell your supervisor. ARC admins choose who is
          emailed on <strong>Who's notified</strong>. Correcting a test that had
          already failed doesn't email them again.
        </P>
        <H3>The log and the specs</H3>
        <P>
          The log opens on the current year. Filter by terminal, show failed
          tests only, or search; columns sort and filter from their headers, and
          on a phone the log is cards. <strong>Anyone can record and correct a
          test</strong>; only <strong>ARC admins can delete</strong> one.
        </P>
        <P>
          The <strong>Specs</strong> button lists every spec with how many
          pulls a test needs at Start, In process and End, and how many tests
          used it. <strong>ARC admins</strong> add, edit, retire or delete
          specs, and set the <strong>pulls per test</strong> for each point
          (1 to 5; blank means three). <strong>Duplicate</strong> (or{" "}
          <em>Start from an existing spec</em> when adding) fills the form from
          another spec, so you only change the terminal, gauge or reference and
          anything else that differs.{" "}
          <strong>Every test keeps the minimum and the pull count it was judged by</strong>, so
          changing a spec never changes an old result, and a spec that has been
          used can't be deleted: <strong>retire</strong> it instead.
        </P>
      </>
    ),
  },
  {
    id: "shop-floor-management",
    title: "Shop Floor Management",
    group: "Operations",
    keywords: [
      "shop floor",
      "work center",
      "workcenter",
      "schedule",
      "sap",
      "queue",
      "next up",
      "running",
      "late",
      "missing parts",
      "waiting",
      "operation",
      "production order",
      "old orders",
      "kiosk",
      "board",
      "badge",
      "start",
      "finish",
      "release",
      "left running",
      "settings",
      "pilot",
      "area",
      "areas",
      "supervisor",
      "hot",
      "priority",
      "order priority",
      "order type",
      "zp01",
      "repair order",
      "prototype order",
      "build request",
      "build requests",
      "manufacturing engineer",
    ],
    searchText:
      "Shop Floor Management shows every work center's open operations from SAP. Reach it from the Shop Floor Management card on the Dashboard or the Departments menu under Operations. It's in a pilot with ARC admins and area supervisors for now; everyone else sees it as coming soon until it goes live, while the kiosk boards work for everyone. The top tiles add up the whole plant: Running, In queue, Late, At risk, Behind, Started in SAP, Missing parts and Waiting. Running means somebody started the job at a work center board. Late means a queued job's order is past its due date, split into 1 to 3 days and 4 or more days late. At risk means a queued job isn't late yet, but its order has more standard work left — this step and every later step, wherever it's done — than its work center has working time before the order's due date: working days come from SAP's factory calendar, hours from the work center's shifts a day and the plant's shift times. The jobs queued ahead of it at its work center, and the ones running there, count too: they clear as many at a time as the work center runs at once, and a job can't start until one of them is done. A job with no standard time, or no due date, is never marked At risk. Hover the At risk chip to see the work needed and the time left. Behind means the job is past its scheduled start but its order isn't due yet. Started in SAP means SAP shows the work as partly confirmed but nobody is on it at a board; scanning in at the board makes it Running. Missing parts means the order has SAP's missing parts status and can't be started. Waiting means an earlier milestone step on the same order isn't confirmed yet. Operations on old orders, scheduled over 90 days ago and never closed, are left out of the counts. The table lists each work center with its counts and its next-up job, the lowest in SAP's queue order, with a red late chip if it's already late. Work centers with nothing open are hidden until you tick the box. Columns sort and filter from their headers. Pick a work center to see its queue: the next-up job at the top, red when late, then every operation in board order, running first, then the queue in SAP's order, then waiting, missing parts and unscheduled. Tick the box to show old orders. All times are plant time. The top right says when SAP's schedule was last loaded; SAP's copy refreshes every 30 minutes, and the line turns amber if the last load is over an hour old. Reading the schedule needs access to SAP data in Fabric; if your account doesn't have it, the screen says so. Each work center has a full-screen kiosk board for a screen on the floor: press Open kiosk board on the work center's page, and use that address as the kiosk browser's start page (it ends in kiosk?wc= and the work center number). Opened with no work center, it lists them to pick from. The board shows the work center's counts, the next-up job (red when it's late, with how many days), the queue behind it with each job's status, and what's running. Two running jobs always show; when more are running, tap the + more button to see them all and tap one to select it. Tap a job to select it, then scan your badge: the board shows your name. Press Start: the job moves to Running with your name and how long it's been going, on every screen within seconds. If somebody started it a moment before you, the board says who. You can have one job running at a time; starting another closes your first one, which goes back to the queue. To finish, tap your running job, scan your badge and press Finish; only the person who started a job can finish it. A finished job leaves the board until SAP confirms it. A job Started in SAP can be scanned in like any other. The board picks up SAP's new schedule by itself every half hour. The badge and the selection clear after a minute untouched, so the next person never acts under your badge. The work center's name sits on its own line under the number. Jobs left running: each work center has a limit, 16 hours unless an ARC admin set another. A running job open past it turns amber on the board, showing how long it's been open and the limit. Where the work center allows it, the boards then close the job and put it back in the queue, which frees the operator's badge; where it doesn't, for work centers with jobs that run longer, the job stays amber until it's finished or released. ARC admins manage this from Settings & open jobs on the Shop Floor Management page: turn the automatic close on or off and set the limit for every work center or one at a time, and see every open job with how long it's been open, with a Release button that puts it back in the queue. Changes reach the boards within five minutes. The same settings say how many shifts a day each work center runs, 1, 2 or 3, for every work center and for each one that differs; it decides how much working time a work center has for At risk. They also say how many jobs each work center runs at once: 1 for a machine, the number of technicians for a bench area like Digital QC. One job is always one person, so this doesn't make a job faster; it sets how quickly the queue in front of a job clears. Shift times are plant-wide (shift 1, 2 and 3, a start and an end each), set with Change shift times; time two shifts overlap counts once. Std time left on a work center's page is the labor time SAP's routing gives for what's left of a job, and Order work left adds the order's later steps wherever they're done; a job whose routing has no labor time says No std time. Areas: an ARC admin groups work centers into areas and names each area's supervisors, on Settings & open jobs; a work center can be in more than one area. A supervisor's Shop Floor Management page opens on their own area, or on My areas if they look after several. The Showing picker at the top switches to another area, to All work centers, or to the work centers in no area, and the choice is in the page's address, so you can bookmark it. The tiles and the work center list then cover just that selection. With an area picked, Late, at risk and behind lists every late, at-risk or behind job across its work centers, most overdue first; tap one to open its work center. All work centers adds a row of totals for each area (a work center in two areas counts in both) and an Area column. Supervisors also see Open jobs, the jobs running in their areas, and can release one left running there; ARC admins can release any. During the pilot, supervisors open the page by its address. Order priority: planners set a priority on an order in SAP. A HOT order (priority 1) goes to the top of SAP's queue and carries a violet HOT badge everywhere it shows: on the kiosk's Next up and rows (including a hot job that's waiting or missing parts) and on the supervisor screens, which also have a Hot tile, a Hot column and a Hot jobs only box. An M order (planners' missing parts) is hidden on the kiosks, unless somebody is already on it, so it is never Next up and doesn't count in the kiosk's tiles; supervisors still see it, marked M · parts, counted in the Hidden on kiosk tile. Order type: the kiosks show production orders (SAP order type ZP01) only; a prototype (ZPD1), a repair (ZPR2) or any other order type is hidden on the kiosks unless somebody is already on it, so it is never Next up, on the kiosk or on the supervisor screens, and the kiosk's tiles leave it out. Supervisors still see it, with a chip naming its order type, counted in the Hidden on kiosk tile with the M orders. The Build requests page shows every order's type. A B order is a build request and carries a Build request chip; other codes show as Priority and the code. Build requests: a page listing every build-request order in SAP, each with all its steps, including done steps and orders not yet released, grouped Not released, In work and Completed. Each order shows its state (Release blocked when SAP refused the release), how many steps are done, the step it's at now, and Missing parts or Old where they apply. An open step of a released order shows where it is on the floor now: queued and its place in SAP's queue, running and who, or waiting on an earlier step. Steps SAP closed when a later milestone was confirmed say backflushed. Search, sort, expand and collapse, and show material consumption steps if you need them. Only ARC admins and the supervisors of an area ticked Build requests can open it; an ARC admin ticks Build requests on the area in Settings & open jobs and makes the Manufacturing Engineer its supervisor. Such an area needs no work centers. Open it from Build requests on the Shop Floor Management page, or by its address. Queue and Orders: a work center's page, and Shop Floor Management with an area picked, switch between Queue (one row per step here) and Orders. Orders lists every order with a step open there, in queue order; tap one to open its whole route: the steps already done (from SAP's confirmations, so they show the step number and work center but not the description), the step it's at, what's left and which work center it's waiting on, with the steps there marked Here. Steps SAP closed with no confirmation aren't listed. Your choice is remembered in this browser. All work centers has no Orders view. The kiosk shows each job's operation description under its order and op number in the queue, on its own line above the material on Next up, and first on the running cards.",
    render: () => (
      <>
        <P>
          <strong>Shop Floor Management</strong> shows every work center's open
          operations from SAP. Reach it from the <strong>Shop Floor Management</strong>{" "}
          card on the Dashboard or the Departments menu under{" "}
          <strong>Operations</strong>. It's in a pilot with ARC admins and area
          supervisors for now: everyone else sees it as coming soon until it goes
          live. The kiosk boards work for everyone.
        </P>
        <H3>The plant at a glance</H3>
        <UL>
          <LI>
            <strong>Running</strong>: somebody started the job at a work center board.
          </LI>
          <LI>
            <strong>Late</strong> (red): a queued job whose <strong>order</strong> is past
            its due date, split into 1 to 3 days and 4 or more days.
          </LI>
          <LI>
            <strong>At risk</strong> (red outline): the job isn't late yet, but its
            order has more standard work left — this step and every later step,
            wherever it's done — than its work center has working time before the
            order is due. Working days come from SAP's factory calendar. Hours come from
            the work center's own shifts a day if an admin has set them, else its shift
            in SAP with breaks taken off, else the default — with time two shifts
            overlap counted once. The jobs queued ahead of it at its work center, and
            the ones running there, count too — cleared as many at a time as the work
            center runs at once. Hover the chip for the work needed, the work ahead and
            the time left.
            A job with no standard time or no due date is never marked At risk.
          </LI>
          <LI>
            <strong>Behind</strong> (amber): the job is past its scheduled start, but
            its order isn't due yet. A job that is both at risk and behind shows At risk.
          </LI>
          <LI>
            <strong>Started in SAP</strong>: SAP shows the work as partly confirmed, but
            nobody is on it at a board. Scanning in at the board makes it Running. Once
            ARC has looked up its last confirmation it reads{" "}
            <strong>Active in SAP</strong> — confirmed today or on the two working days
            before (some work centers confirm a day or two late) — and is listed after
            the queue, or <strong>Idle in SAP</strong>, with how many days since, and is
            listed last. Hover the status on a work center's page for when it was last
            confirmed.
          </LI>
          <LI>
            <strong>Missing parts</strong>: the order has SAP's missing parts status
            and can't be started.
          </LI>
          <LI>
            <strong>Waiting</strong>: an earlier milestone step on the same order
            isn't confirmed yet.
          </LI>
          <LI>
            Operations on <strong>old orders</strong> (scheduled over 90 days ago and
            never closed) are left out of the counts.
          </LI>
        </UL>
        <P>
          The table lists each work center with its counts and its{" "}
          <strong>next-up</strong> job, the lowest in SAP's queue order, with a red
          chip if it's already late. Work centers with nothing open are hidden until
          you tick the box. Columns sort and filter from their headers.
        </P>
        <H3>One work center</H3>
        <P>
          Pick a work center to see its queue: the next-up job at the top (red when
          late), then every operation in board order: running, the queue in SAP's
          order, waiting, missing parts and unscheduled. Tick the box to show old
          orders.
        </P>
        <P>
          <strong>Std time left</strong> is the labor time SAP's routing gives for
          what's left of the job (quantity left times minutes per piece, without
          setup). <strong>Order work left</strong> adds the order's later steps,
          wherever they're done, since all of them have to be finished by the
          order's due date; it doesn't count time waiting in other queues. A job
          whose routing has no labor time says <strong>No std time</strong>: how
          long it takes is unknown, not nothing. The kiosk's Next up shows the
          job's own time.
        </P>
        <H3>How current it is</H3>
        <P>
          All times are plant time. The top right says when SAP's schedule was last
          loaded. SAP's copy refreshes every 30 minutes, and the line turns amber if
          the last load is over an hour old. Reading the schedule needs access to SAP
          data in Fabric; if your account doesn't have it, the screen says so.
        </P>
        <H3>The kiosk board</H3>
        <UL>
          <LI>
            Each work center has a full-screen board for a screen on the floor. Press{" "}
            <strong>Open kiosk board</strong> on the work center's page and use that
            address as the kiosk browser's start page. Opened with no work center, it
            lists them to pick from.
          </LI>
          <LI>
            It shows the counts, the <strong>next-up</strong> job (red when its order is
            late, with how many days), the queue behind it with Late, At risk and Behind marked,
            the jobs Started in SAP, and what's running. The list below Next up holds
            every job: <strong>swipe up</strong> to get past very late ones to the jobs
            behind them. It says how many more are below, <strong>Back to top</strong>{" "}
            returns to the start, and it goes back to the top by itself after a minute
            untouched. Two running
            jobs always show; when more are running, tap <strong>+ more running</strong>{" "}
            to see them all, and tap one to select it.
          </LI>
          <LI>
            Tap a job, scan your badge (the board shows your name) and press{" "}
            <strong>Start</strong>. The job moves to Running with your name and how
            long it's been going, on every screen within seconds. If somebody started it
            a moment before you, the board says who.
          </LI>
          <LI>
            You can have <strong>one job</strong> running at a time: starting another
            closes your first one, which goes back to the queue.
          </LI>
          <LI>
            To finish, tap your running job, scan your badge and press{" "}
            <strong>Finish</strong>. Only the person who started a job can finish it. A
            finished job leaves the board until SAP confirms it. A job{" "}
            <strong>Started in SAP</strong> can be scanned in like any other.
          </LI>
          <LI>
            The board picks up SAP's new schedule by itself every half hour; nobody
            needs to refresh it.
          </LI>
          <LI>
            The badge and the selection clear after a minute untouched, so the next
            person never acts under your badge.
          </LI>
          <LI>
            <strong>Performance</strong> (bottom right, beside Schedule) shows what SAP's
            confirmations say the work center turned out: good pieces, first-pass yield
            (good ÷ good + scrap) and earned hours (good pieces × their standard time),
            today and since Monday, and earned hours for each of the last working days.
            Today counts what's confirmed in SAP so far, and work confirmed late shows on
            the day it's posted. Where the jobs have no standard time in SAP, earned hours
            say they can't be counted. It also lists the late and at-risk jobs in this
            work center's queue. Figures are for the work center only, never for a
            person.
          </LI>
          <LI>
            Efficiency, utilization, job performance, on-time operations and who's
            clocked in need time on the job from badge scans, which the boards don't
            record yet; Performance says so rather than guess. After a minute untouched
            the board goes back to Schedule.
          </LI>
        </UL>
        <H3>Jobs left running</H3>
        <UL>
          <LI>
            Each work center has a limit: 16 hours unless an ARC admin set another. A
            running job open past it turns <strong>amber</strong> on the board, showing
            how long it's been open and the limit.
          </LI>
          <LI>
            Where the work center allows it, the boards then close the job and put it
            back in the queue, which frees the operator's badge. Where it doesn't (for
            work centers whose jobs run longer), the job stays amber until it's
            finished or released.
          </LI>
          <LI>
            ARC admins manage this from <strong>Settings &amp; open jobs</strong> on the
            Shop Floor Management page: turn the automatic close on or off and set the
            limit for every work center or one at a time, and see every open job with
            how long it's been open. <strong>Release</strong> puts a job back in the
            queue and frees the operator's badge. Changes reach the boards within five
            minutes.
          </LI>
          <LI>
            The same settings say how many <strong>shifts a day</strong> each work
            center runs: 1, 2 or 3, at the plant's shift times. With SAP's factory
            calendar it gives the working time left before an order is due, which the
            boards use to flag jobs at risk. A work center that isn't set here uses its
            shift in SAP (with its breaks taken off), and the default only where SAP has
            none; set one here only where SAP's hours are wrong.
          </LI>
          <LI>
            <strong>Shift hours from SAP</strong> on the settings page lists every work
            center's shift, breaks and people from its capacity in SAP, and which hours
            At risk uses for it. SAP's number of people is also used as{" "}
            <strong>jobs at once</strong> where that isn't set here. A shift in SAP giving
            under an hour's work a day isn't used. SAP's hours are changed in SAP.
          </LI>
          <LI>
            <strong>Shift times</strong> are plant-wide: shift 1, 2 and 3, each a start
            and an end time. A work center running 2 shifts works shifts 1 and 2, and
            time two shifts overlap counts once. A shift that ends before it starts
            runs past midnight. <strong>Change shift times</strong> on the settings
            page sets them.
          </LI>
        </UL>
        <H3>Areas and supervisors</H3>
        <UL>
          <LI>
            An ARC admin groups work centers into <strong>areas</strong> and names each
            area's supervisors, under Areas on <strong>Settings &amp; open jobs</strong>.
            A work center can be in more than one area.
          </LI>
          <LI>
            A supervisor's Shop Floor Management page opens on their own area, or on{" "}
            <strong>My areas</strong> if they look after several. The{" "}
            <strong>Showing</strong> picker at the top switches to another area, to{" "}
            <strong>All work centers</strong>, or to the work centers in no area. The
            choice is in the page's address, so you can bookmark it. The tiles and the
            work center list cover just that selection.
          </LI>
          <LI>
            With an area picked, <strong>Late and behind</strong> lists every late or
            behind job across its work centers, most overdue first. Tap one to open its
            work center.
          </LI>
          <LI>
            <strong>All work centers</strong> adds a row of totals for each area (a work
            center in two areas counts in both) and an Area column. Pick an area to
            narrow to it.
          </LI>
          <LI>
            Supervisors also see <strong>Open jobs</strong>: the jobs running in their
            areas, and a <strong>Release</strong> button for one left running there. ARC
            admins can release any job. During the pilot, supervisors open Shop Floor
            Management by its address.
          </LI>
        </UL>
        <H3>Order priority</H3>
        <UL>
          <LI>
            Planners set a priority on an order in SAP. A <strong>HOT</strong> order
            (priority 1) goes to the top of SAP's queue and carries a violet HOT badge
            wherever it shows: the kiosk's Next up and job rows (including a hot job
            that's waiting or missing parts) and the supervisor screens.
          </LI>
          <LI>
            The supervisor screens add a <strong>Hot</strong> tile, a Hot column per
            work center and a <strong>Hot jobs only</strong> box, on the plant-wide page
            and on each work center's page.
          </LI>
          <LI>
            An <strong>M</strong> order (planners' missing parts) is hidden on the
            kiosks, unless somebody is already on it, so it is never Next up and the
            kiosk's tiles leave it out. Supervisors still see it, marked{" "}
            <strong>M · parts</strong>, counted in the{" "}
            <strong>Hidden on kiosk</strong> tile.
          </LI>
          <LI>
            <strong>Order type:</strong> the kiosks show production orders (SAP
            order type ZP01) only. A prototype (ZPD1), a repair (ZPR2) or any other
            order type is hidden on
            the kiosks unless somebody is already on it, so it is never Next up —
            on the kiosk or on the supervisor screens — and the kiosk's tiles leave
            it out. Supervisors still see it, with a chip naming its order type
            (for example <strong>ZPR2 · Repair · not on kiosk</strong>), counted in
            the Hidden on kiosk tile with the M orders. The Build requests page
            shows every order's type.
          </LI>
          <LI>
            A <strong>B</strong> order is a build request and carries a{" "}
            <strong>Build request</strong> chip. Any other code shows as Priority and
            the code.
          </LI>
        </UL>
        <H3>Queue and Orders</H3>
        <UL>
          <LI>
            A work center's page, and Shop Floor Management with an area picked, switch
            between <strong>Queue</strong> (one row per step there) and{" "}
            <strong>Orders</strong>. Your choice is remembered in this browser. All work
            centers has no Orders view.
          </LI>
          <LI>
            Orders lists every order with a step open there, in queue order. Tap one to
            open its whole route: the steps already done, the step it's at, what's left,
            and which work center it's waiting on. The steps there are marked{" "}
            <strong>Here</strong>.
          </LI>
          <LI>
            Done steps come from SAP's confirmations, so they show the step number and
            work center but not its description. A step SAP closed with no confirmation
            isn't listed.
          </LI>
          <LI>
            The kiosk shows each job's operation description under its order and op
            number in the queue, on its own line above the material on Next up, and first
            on the running cards.
          </LI>
        </UL>
        <H3>Build requests</H3>
        <UL>
          <LI>
            <strong>Build requests</strong> lists every build-request order in SAP with
            all its steps, done steps and orders not yet released included, grouped{" "}
            <strong>Not released</strong>, <strong>In work</strong> and{" "}
            <strong>Completed</strong>.
          </LI>
          <LI>
            Each order shows its state (<strong>Release blocked</strong> when SAP refused
            the release), how many steps are done, the step it's at now, and Missing
            parts or Old where they apply. Tap an order to open or close its steps.
          </LI>
          <LI>
            An open step of a released order shows where it is on the floor now: queued
            with its place in SAP's queue, running and who's on it, or waiting on an
            earlier step. A step SAP closed when a later milestone was confirmed says{" "}
            <strong>backflushed</strong>.
          </LI>
          <LI>
            Only ARC admins and the supervisors of an area ticked{" "}
            <strong>Build requests</strong> can open it. An ARC admin ticks it on the
            area in Settings &amp; open jobs and makes the Manufacturing Engineer the
            area's supervisor; such an area needs no work centers. Open it from{" "}
            <strong>Build requests</strong> on the Shop Floor Management page, or by its
            address.
          </LI>
        </UL>
      </>
    ),
  },
  {
    id: "conformal-coating-checks",
    title: "Conformal Coating Checks",
    group: "Operations",
    keywords: [
      "conformal coating",
      "coating",
      "coating thickness",
      "coating check",
      "thickness",
      "micrometer",
      "mils",
      "millimetres",
      "mm",
      "inches",
      "uncoated",
      "coated",
      "shift",
      "machine",
      "operator",
      "coating spec",
      "coating specs",
      "coated sides",
      "out of spec",
      "who's notified",
      "alert recipients",
    ],
    searchText:
      "Conformal Coating Checks log the coating thickness measured at the start of each shift. Reach it from the Conformal Coating Checks card on the Dashboard or the Departments menu under Operations. Click New check, pick the spec (if there is only one it is picked for you), enter the machine, the operator (your name is filled in), and the date and time it was measured (now, unless you change it). The Machine list shows the machines already used on checks; type to search the whole equipment list for one that hasn't been used yet, and once it's saved it joins the list. Operator works the same way with the staff directory. Choose whether you measured in Millimetres, the default, or Inches; ARC remembers your choice on that computer. Measure an uncoated board three times and a coated board three times. ARC averages each board, subtracts the uncoated average from the coated one, and divides by two when the spec says both sides are coated. A spec is entered in millimetres or inches, and the thickness is judged against its minimum and maximum in that unit, whichever unit the readings were taken in; the limits count as in spec. The thickness is shown in the spec's unit first, then the other unit and mils for reference. A reading that looks like the other unit is refused, so pick the right unit and save again. Enter moves to the next box, so a micrometer that types each reading and presses Enter works. If the coating is out of spec, saving emails the people chosen for out-of-spec coating checks and tells you how many were emailed; if nobody is set up, it asks you to tell your supervisor. The Who's notified button, shown to ARC admins and listed on the Admin page, shows who is emailed; ARC admins add people from the staff directory or remove them, with no wait for a new version. Every check keeps the spec figures it was judged by, so changing a spec later never changes an old result. The log opens on the current year; filter by machine, show out-of-spec checks only, or search; filters live in the URL. Columns sort and filter from their headers. On a phone the log and the Specs screen are cards. Anyone signed in can record and correct a check; only ARC admins can delete one. The Specs screen lists every spec, its limits in mm and in inches with mils for reference, the unit it was entered in, whether one side or both are coated, and how many checks used it; anyone can see it, and ARC admins add, edit, retire or delete specs, entering the limits in mm or inches; inch limits are three decimal places, like 0.001. A spec that has been used can't be deleted: retire it instead.",
    render: () => (
      <>
        <P>
          <strong>Conformal Coating Checks</strong> log the coating thickness
          measured at the start of each shift. Reach it from the{" "}
          <strong>Conformal Coating Checks</strong> card on the Dashboard or the
          Departments menu under <strong>Operations</strong>.
        </P>
        <H3>Recording a check</H3>
        <UL>
          <LI>
            Click <strong>New check</strong> and pick the <strong>spec</strong>. If
            there is only one, it's picked for you.
          </LI>
          <LI>
            Enter the <strong>machine</strong> and the <strong>operator</strong> (your
            name is filled in), and check the <strong>date and time</strong>. They
            start at now. The Machine list shows the machines already used on
            checks. To use one that hasn't been, <strong>type</strong> to search the
            whole equipment list; once it's saved it joins the list. Operator works
            the same way, with the staff directory.
          </LI>
          <LI>
            Choose <strong>Millimetres</strong> (the default) or{" "}
            <strong>Inches</strong>. ARC remembers your choice on that computer.
          </LI>
          <LI>
            Measure an <strong>uncoated board three times</strong> and a{" "}
            <strong>coated board three times</strong>. Enter moves to the next box,
            so a micrometer that types each reading and presses Enter works.
          </LI>
        </UL>
        <H3>How the thickness is worked out</H3>
        <P>
          ARC averages each board and subtracts the uncoated average from the
          coated one. When the spec says <strong>both sides</strong> are coated, it
          halves the difference, because a micrometer across the board picks up
          both coats. A spec is entered in <strong>millimetres or inches</strong>,
          and the thickness is judged against its minimum and maximum{" "}
          <strong>in that unit</strong>, whichever unit you measured in. The
          limits themselves count as in spec. The thickness is shown in the
          spec's unit first, then the other unit and{" "}
          <strong>mils for reference</strong>.
        </P>
        <P>
          A reading that looks like the other unit is refused: pick the right unit
          and save again. If the coated board measures thinner than the uncoated
          one, the form says so, so you can check the readings went in the right
          boxes.
        </P>
        <H3>When it's out of spec</H3>
        <P>
          Saving an out-of-spec check emails the people chosen for out-of-spec
          coating checks and tells you how many were emailed. If nobody is set up,
          it asks you to tell your supervisor. The <strong>Who's notified</strong>{" "}
          button, shown to ARC admins and listed on the Admin page, shows who is
          emailed. ARC admins add people from the staff directory or remove them,
          with no wait for a new version.
        </P>
        <H3>The log</H3>
        <P>
          The log opens on the current year. Filter by machine, show out-of-spec
          checks only, or search; filters live in the URL. Columns sort and filter
          from their headers, and on a phone the log is cards.{" "}
          <strong>Anyone can record and correct a check</strong>; only{" "}
          <strong>ARC admins can delete</strong> one.
        </P>
        <H3>Coating specs</H3>
        <P>
          The <strong>Specs</strong> button lists every spec: its limits in mm and
          in inches (with mils for reference), the unit it was entered in, whether
          one side or both sides are coated, and how many checks used it. Anyone
          can see it, and on a phone it's a card per spec. <strong>ARC admins</strong>{" "}
          add, edit, retire or delete specs,
          entering the limits in mm or inches. Inch limits are three decimal
          places, like 0.001.
        </P>
        <UL>
          <LI>
            <strong>Every check keeps the figures it was judged by</strong>, so
            changing a spec never changes an old result.
          </LI>
          <LI>
            A spec that has been used <strong>can't be deleted</strong>.{" "}
            <strong>Retire</strong> it instead: it leaves the New check list, and the
            checks already taken keep it.
          </LI>
        </UL>
      </>
    ),
  },
  {
    id: "mcns",
    title: "MCNs (Manufacturing Change Notices)",
    group: "Operations",
    keywords: [
      "mcn",
      "mcns",
      "manufacturing change notice",
      "mfgfrm-021",
      "mwi-762",
      "process change",
      "equipment change",
      "approve",
      "approver",
      "reject",
      "reopen",
      "implemented",
      "distribution",
      "distribution groups",
      "manufacturing team",
      "mcn settings",
    ],
    searchText:
      "MCNs record changes to how product is made — a process, a material, a piece of equipment — replacing the MFGFRM-021 Word form and the old log list. Reach them from the MCNs card in the Operations part of the Dashboard or the Departments menu. Each MCN is one record: every box on MFGFRM-021 is a field, and supporting data is attached to it. ARC assigns the number, MCNyy###, the next one for the year. The register opens on open MCNs (Draft, Submitted, Approved); Implemented, Rejected and All are one click away. Search covers the number, process, departments, equipment, references and people. Columns sort and filter. Only the Manufacturing Team can raise an MCN with New MCN; it is saved as a Draft. Process is needed to save. Priority (Level 1 immediate, Level 2 by next build, Level 3 at convenience), the assigned engineer and the description are needed before it can be submitted. Departments are picked from the plant's department list; process and equipment are typed, as many lines as needed. Tick the distribution boxes. Supporting files can be attached on the New MCN form; they upload as soon as it is saved. On the MCN, each card has one Edit button. Submit for approval emails the approvers. The approver opens Approve and send: the people in the ticked distribution groups are listed, and the approver can remove anyone or add anyone from the staff directory, then approves and sends in one step; the record keeps who it was sent to and when. Reject needs a reason, and emails the originator and the assigned engineer. Once submitted the content is locked; once approved only the implementation details (date implemented, date codes or serial numbers affected) can change. To change anything else an approver reopens it to Draft, with a reason, and it goes through approval again; the reopen is recorded in the discussion. Mark implemented records the date and emails the people the approval went to. Everyone signed in can read MCNs, open attachments and comment; comments email watchers and anyone mentioned. MCNs are never deleted: a withdrawn change is rejected. MCN Settings, for MCN admins and ARC admins, lists the Manufacturing Team with who is a team member, an approver or an MCN admin, and the people in each of the eight distribution groups. While MCNs are being piloted only the team, the approvers and admins see them; everyone else sees MCNs — Coming soon.",
    render: () => (
      <>
        <P>
          <strong>MCNs</strong> record changes to how product is made — a process, a
          material, a piece of equipment. They replace the MFGFRM-021 Word form and the old
          log list (MWI-762). Reach them from the <strong>MCNs</strong> card in the
          Operations part of the Dashboard, or the <strong>Departments</strong> menu.
        </P>
        <P>
          Each MCN is one record: every box on MFGFRM-021 is a field, and supporting data is
          attached to it. ARC assigns the number — <strong>MCNyy###</strong>, the next one
          for the year.
        </P>
        <H3>The register</H3>
        <UL>
          <LI>It opens on open MCNs — Draft, Submitted and Approved. Implemented, Rejected and All are one click away.</LI>
          <LI>Search covers the number, process, departments, equipment, the Requires… and Incorporate references, and people.</LI>
          <LI>Every column sorts and filters from its header. On a phone the register is cards.</LI>
          <LI>An approver sees <strong>Waiting for your approval</strong> with a count.</LI>
        </UL>
        <H3>Raising one</H3>
        <P>
          Only the Manufacturing Team sees <strong>New MCN</strong>. It is saved as a{" "}
          <strong>Draft</strong>, and only Process is needed to save it. Before it can be
          submitted it also needs a priority (Level 1 immediate, Level 2 by next build,
          Level 3 at convenience), an assigned engineer and a description.
        </P>
        <UL>
          <LI>Departments are picked from the plant's department list; process and equipment are typed, with as many lines as you need.</LI>
          <LI>Tick the distribution boxes — they decide who the approver sends it to.</LI>
          <LI>Add supporting files — a test report, photos — in the Attachments box on the form. They upload as soon as the MCN is saved; one that won't upload is named in a message so you can add it again from the MCN's Attachments card.</LI>
          <LI>A half-written MCN survives navigating away (its files don't — add them again).</LI>
        </UL>
        <H3>Approval and after</H3>
        <UL>
          <LI><strong>Submit for approval</strong> emails the approvers. From then on the content is locked.</LI>
          <LI><strong>Approve and send</strong> lists the people in the ticked distribution groups. The approver can remove anyone and add anyone from the staff directory, then approves and sends in one step. The MCN keeps who it went to, and when.</LI>
          <LI><strong>Reject</strong> needs a reason, and emails the originator and the assigned engineer. A rejected MCN stays on record.</LI>
          <LI>After approval only the <strong>Implementation</strong> card can change. To change anything else, an approver <strong>reopens it to Draft</strong> with a reason; it then goes through approval again, and the reopen is recorded in the discussion.</LI>
          <LI><strong>Mark implemented</strong> records the date and the date codes or serial numbers affected, and emails the people the approval went to.</LI>
        </UL>
        <Tip>
          Everyone signed in can read MCNs, open their attachments and comment. Comments
          email the watchers and anyone you @-mention. MCNs are never deleted — a withdrawn
          change is rejected.
        </Tip>
        <H3>MCN Settings</H3>
        <P>
          MCN admins and ARC admins see a <strong>Settings</strong> tab. It lists the
          Manufacturing Team — who is a team member (raises and edits), an approver
          (approves, rejects, reopens) and an MCN admin — and the people in each of the eight
          distribution groups. A change applies to the next approval, not to MCNs already
          sent.
        </P>
        <P>
          While MCNs are being piloted, only the team, the approvers and admins can see them;
          everyone else sees <strong>MCNs — Coming soon</strong>.
        </P>
      </>
    ),
  },
  {
    id: "plant-map",
    title: "Plant Map",
    group: "Operations",
    keywords: [
      "plant map",
      "plant layout",
      "floor plan",
      "layout",
      "walls drawing",
      "svg",
      "machine layout",
      "overlap",
      "keep-out",
      "aisle",
      "plant map roles",
    ],
    searchText:
      "The Plant Map shows the plant's layouts drawn to scale over each building's walls drawing, with every machine, bench and rack where it stands. Reach it from the Plant Map card in the Operations part of the Dashboard or the Departments menu. Each layout version is a row on the Layouts list: Draft, Published or Superseded. Columns sort and filter. Open one to see it drawn; scroll to zoom, drag the floor to pan, turn labels on or off, and click an item on the plan or in the list below it to see its symbol, size, rotation and where it stands. Editors choose Edit layout on a draft; on a published layout Edit starts a new draft version or opens the existing one. Each building has a tab on the Layouts list. In the editor draw aisles and no-go areas with the Aisle and No-go tools (A, N), label, move, resize and turn them; anything standing in one is flagged by name. Drag symbols from the palette onto the plan, drag items to move them (snapping to the grid, or lining up with a nearby item or area's edge or centre with a dotted guide line; Alt to place freely), drag the round handle to turn and a corner to resize, set exact values, lock, duplicate, remove and link an item to its equipment-register asset. Arrows nudge, R turns 90°, Ctrl+D duplicates, Delete removes, Ctrl+Z undoes, Ctrl+S saves. Save draft saves; leaving with unsaved changes asks first. The placement check lists anything that overlaps another item, sits on a wall, column, aisle, dock, door swing, electrical clearance or other keep-out area, and outlines it in red (an item outside the building, such as an extinguisher or an exit, is fine); a symbol that isn't a rectangle, such as an L-shaped bench, is checked by its real outline. A draft can have problems; a Plant Map admin publishes it with Publish once there are none, and the version it replaces becomes Superseded. Publishing also saves a drawing of the whole plan and a table of every item and area for Power BI, listed under Files for Power BI on the layout's page. Some layouts have layers, such as Safety (extinguishers, fire exits, medical, severe-weather shelters): tick a layer, or one of its groups, under Layers to show it; a layer can start hidden, hidden items are still checked for problems, and picking a hidden item from a list shows its layer. In the editor an item's Layer and Group are set in the panel on the right, and a new copy of a symbol joins the layer its other copies are on. New layer under Layers makes a layer; each layer can be renamed, given groups, set to start hidden, and removed once nothing is on it. A Plant Map admin can delete a draft or superseded version (never the published one); its walls drawing is deleted too only when no other layout uses it, and both go to the SharePoint recycle bin. Editors start a new layout with New layout: a name, an area, and the building. An existing building reuses its walls drawing and can start with its aisles and no-go areas; a new building needs its walls drawing as an SVG in inches, which is reviewed before it's saved: confirm the building's size, see what ARC can and can't check, and choose which of its keep-outs become editable aisles and no-go areas. A drawing ARC can't use is refused with the reason. Floor markings and zones never count as overlapping. The Symbols tab shows the symbol library; a Plant Map admin adds a symbol from an SVG, a DXF saved from CAD (its size is read from it) or a picture ARC traces to an outline, with its name, category, real footprint, and whether it is solid, can be turned and can be resized. Replace on a symbol saves a new version; layouts keep the version they were drawn with until Update symbols (or Use v2 on one item) in a draft moves them to the latest. Retire takes a symbol off the palette (layouts that use it keep it); Restore brings it back. Only the people on the Plant Map Roles list see the Plant Map at all — viewers look, editors also build layouts, and Plant Map admins also publish, manage symbols and the list; ARC admins manage the list from the Admin page.",
    render: () => (
      <>
        <P>
          The <strong>Plant Map</strong> shows the plant's layouts drawn to scale over each
          building's walls drawing, with every machine, bench and rack where it stands. Reach
          it from the <strong>Plant Map</strong> card in the Operations part of the Dashboard,
          or the <strong>Departments</strong> menu.
        </P>
        <H3>Layouts</H3>
        <UL>
          <LI>Each version of a layout is its own row: <strong>Draft</strong>, <strong>Published</strong> or <strong>Superseded</strong>. Every column sorts and filters from its header.</LI>
          <LI>A tab across the top for each building narrows the list to that building's layouts.</LI>
          <LI>Open one to see it drawn. Scroll the mouse wheel (or use the + button) to zoom where the pointer is, and click and drag the floor to pan; names appear as items get big enough on screen. Turn them off with <strong>Show labels</strong>, and click an item — on the plan or in the list below it — to see its symbol, size, rotation and where it stands.</LI>
        </UL>
        <H3>Layers</H3>
        <P>
          Some layouts carry <strong>layers</strong> — sets of items shown and hidden together,
          such as <strong>Safety</strong>: fire extinguishers, fire exits, medical (first aid,
          AEDs, eye wash) and severe-weather shelters. Tick a layer under <strong>Layers</strong>{" "}
          beside the plan to show it, or tick and untick its groups one at a time; the number
          beside each is how many items it holds. A layer can start hidden, as Safety does. What
          you show and hide is yours alone and isn't saved. Everything else on the plan is the
          base plan and is always shown.
        </P>
        <UL>
          <LI>Hidden items are still checked: a problem on a hidden layer is still listed, and picking it shows its layer.</LI>
          <LI>The list of items has a <strong>Layer</strong> column, and picking a hidden item from it shows that layer.</LI>
          <LI>In the editor, the panel on the right sets an item's <strong>Layer</strong> and <strong>Group</strong> (<strong>Base plan</strong> for none). A symbol whose other copies are all on one layer and group goes there when you add it — a new extinguisher joins the others. Hidden items can't be picked or moved on the plan, and nothing lines up with them.</LI>
          <LI>In the editor, <strong>New layer</strong> under <strong>Layers</strong> makes a layer. Beside each layer and group: the pencil renames it, + adds a group, and the bin removes it — only once nothing is on it, so move its items off first. <strong>Starts hidden</strong> decides how it opens for everyone. All of it is saved with the draft, and Ctrl+Z undoes it.</LI>
        </UL>
        <H3>The placement check</H3>
        <P>
          Every layout is checked against its walls drawing. Anything that overlaps another
          item, sits on a wall, a column or a keep-out area (an aisle, a dock, a door swing,
          electrical clearance, an exit route) is outlined in red and listed beside the
          plan. Floor markings and zones never count as overlapping. An item may sit outside
          the building, such as a fire extinguisher or an emergency exit on an outside wall;
          it is still checked against walls and other items there. A symbol that isn't a rectangle, such as an L-shaped bench, is checked
          by its real outline, so something tucked into its corner doesn't count as an
          overlap. A draft can have problems; it can't be published until they're fixed.
        </P>
        <H3>Publishing</H3>
        <P>
          A Plant Map admin publishes a draft with <strong>Publish</strong> on its page. The button
          stays greyed out, saying why, until the placement check finds nothing wrong — and the
          check runs again as it publishes. Publishing asks first: the draft becomes the{" "}
          <strong>Published</strong> layout, and the version that was published before becomes{" "}
          <strong>Superseded</strong>. A published layout can't be changed; <strong>Edit as a new
          draft</strong> starts the next version. Nobody is emailed.
        </P>
        <H3>Files for Power BI</H3>
        <P>
          Publishing also saves two files in the Plant Layout Files library, under{" "}
          <strong>published</strong>: a drawing of the whole plan (an SVG with the walls, the aisles
          and no-go areas, and every item with its symbol), and a table of every item and area (a
          CSV with its position and size in inches, its layer, its symbol and the equipment-register
          asset it's linked to). Each item has the same id in both, so a report can colour the
          drawing from the table. There are two copies of each: one for the version, kept as it
          was, and a <strong>current</strong> one that every publish of that layout replaces —
          point a Power BI report at the current files. They're listed under{" "}
          <strong>Files for Power BI</strong> on the layout's page, to open in SharePoint or
          download. If they couldn't be saved when the layout was published, or the layout was
          published before they existed, a Plant Map admin presses{" "}
          <strong>Save files for Power BI</strong> there.
        </P>
        <H3>Deleting a layout</H3>
        <P>
          A Plant Map admin can delete a <strong>Draft</strong> or <strong>Superseded</strong> version
          with <strong>Delete</strong> on its page; the published version can't be deleted. Several
          layouts often share one walls drawing — every version of a layout, and every layout in the
          same building — so the drawing is deleted too only when no other layout uses it, and the
          confirmation says which. Both go to the SharePoint recycle bin, where they can be restored
          for 93 days.
        </P>
        <H3>Editing a layout</H3>
        <P>
          Editors see <strong>Edit layout</strong> on a draft. On a published layout the
          button starts a new draft version (or opens the draft that already exists) — a
          published layout itself is never changed.
        </P>
        <UL>
          <LI>Drag a symbol from the palette on the left onto the plan. A preview follows the pointer and turns red where the item won't fit. Clicking a symbol drops one in the middle of the view.</LI>
          <LI>Drag an item to move it; it snaps to the grid chosen under <strong>Snap</strong> (hold Alt to place it freely). When its edge or centre comes close to another item's or area's, across or down, it snaps into line and a dotted guide shows what it lined up with — handy for rows of desks and machines. Symbols dragged in from the palette line up the same way. Drag the round handle to turn it in 15° steps (Shift for single degrees). Drag a corner to resize it, where the symbol allows.</LI>
          <LI>The panel on the right sets the label, the exact position, size and rotation, and links the item to its asset in the equipment register. <strong>Lock</strong> stops an item being moved by accident.</LI>
          <LI>Keys: arrows nudge (Shift for one inch), R turns 90°, Ctrl+D duplicates, Delete removes, Ctrl+Z and Ctrl+Shift+Z undo and redo, Ctrl+S saves. Scroll to zoom where the pointer is; click and drag empty floor (or drag with the middle button) to pan.</LI>
          <LI><strong>Aisle</strong> and <strong>No-go</strong> in the toolbar (or A and N) draw an area: drag a rectangle on the plan. Give it a label, and move, resize or turn it like equipment. Machines and benches can't stand in one — anything that does is flagged by the area's name; floor zones can. The walls drawing's own keep-outs can't be changed here.</LI>
          <LI>The placement check updates as you drag. Nothing is saved until <strong>Save draft</strong>; leaving with unsaved changes asks first.</LI>
        </UL>
        <H3>Starting a layout</H3>
        <P>
          Editors see <strong>New layout</strong>: pick the building — or type a new name, which
          starts a new building with its own tab — and give it a name and an area. A building
          that already has layouts uses the walls drawing it already has, so there is nothing
          to upload, and the new layout starts with that building's aisles and no-go areas
          (untick the box to leave them out). Choose <strong>Upload a different drawing</strong>{" "}
          if the building has changed. A new building needs its walls drawing — an SVG exported
          from CAD, in inches, with a viewBox of the building's size. A drawing ARC can't use is
          refused with the reason. A drawing it can use is shown for review before anything is
          saved: the walls and columns ARC will check against are highlighted, anything it can't
          check is listed, and you tick to confirm the building's size (every symbol is drawn to
          scale against it). Its keep-out areas are listed too — ticked ones come off the drawing
          and start as aisles and no-go areas on the layout, which you can label, move and resize
          later; unticked ones stay part of the drawing. Door swings stay by default. The new layout starts with no equipment on it.
        </P>
        <Tip>
          The check can only see walls, columns and keep-outs drawn as rectangles in groups
          named walls, columns and keepout. A drawing without them still shows; the check
          then only finds items overlapping each other or the layout's own areas.
        </Tip>
        <H3>Symbols</H3>
        <P>
          The <strong>Symbols</strong> tab shows the library a layout is built from — every machine,
          bench, rack and desk, by category, at its real size. Search it by name or category.
        </P>
        <UL>
          <LI>
            A Plant Map admin adds one with <strong>Add symbol</strong>: pick the drawing, give it a
            name, a category and its real width and depth in inches, and say whether it is solid or a
            floor marking, can be turned and can be resized. The preview shows the symbol exactly as it
            will be saved.
          </LI>
          <LI>
            The drawing can be an SVG; a DXF saved from CAD — its real size is read from it, and text,
            dimensions and hatching are left out; or a picture (PNG or JPG) of the machine seen from
            above, which ARC traces to an outline — move the threshold until it looks right. A DWG has
            to be saved as a DXF first, and a PDF exported as SVG or DXF, or saved as a picture.
          </LI>
          <LI>
            The drawing is fitted into the footprint, keeping its proportions or stretched, and a small
            notch marks the front (the bottom edge), so you can see which way it faces once turned.
          </LI>
          <LI>
            A solid symbol that isn't a rectangle — an L-shaped bench, a machine with an open bay — can
            have an <strong>outline</strong>: under <strong>Placement check</strong> choose{" "}
            <strong>Only an outline I draw</strong> and click its corners in order around the solid
            part on the preview (or type them as x,y pairs in inches). Then something standing in the
            gap isn't counted as overlapping it. A new drawing or a new size clears the outline.
          </LI>
          <LI>
            A <strong>label</strong> symbol, such as an area-label pill, has each item's own label
            written inside it, sized to fit and turned the right way up — tick <strong>A label</strong>{" "}
            on the form. Change an item's label in the editor to change what it says.
          </LI>
          <LI>
            A Plant Map admin changes a symbol with <strong>Replace</strong> on its card. This saves a
            new version (v2, v3 …): change its name, category or settings, or pick a new drawing — the
            footprint can only change with a new drawing. The library and the palette show only the
            latest version.
          </LI>
          <LI>
            Layouts keep the version they were drawn with, so a published layout never changes when a
            symbol is replaced. In a draft, the editor says how many items use an older version:
            <strong> Update symbols</strong> moves them all to the latest, or <strong>Use v2</strong> in
            the panel on the right moves one. Each keeps where it stands; one still at the old size takes
            the new size, and one you resized keeps its size. It's an ordinary change — undo it, or save
            the draft and publish it.
          </LI>
          <LI>
            <strong>Retire</strong> on a symbol's card takes it off the palette, after a confirmation
            that says which layouts use it. Those layouts keep it, drawn as it is, and the editor says
            so when one of its items is picked. Nothing is deleted: tick <strong>Show retired</strong>{" "}
            and press <strong>Restore</strong> to bring it back.
          </LI>
        </UL>
        <H3>Roles</H3>
        <P>
          Only the people on the Plant Map Roles list see the Plant Map at all — anyone else
          has no card on the Dashboard and no menu entry. <strong>Viewers</strong> look;{" "}
          <strong>editors</strong> also start layouts and edit drafts; <strong>Plant Map
          admins</strong> also publish layouts, manage the symbol library and choose who is on
          the list, from the <strong>Roles</strong> tab. ARC admins manage the list too, from the
          Admin page, without being on it themselves.
        </P>
      </>
    ),
  },
  {
    id: "reports",
    title: "Reports",
    group: "Reports",
    keywords: [
      "reports",
      "dashboard chart",
      "kpi",
      "teradyne fpy",
      "digital qc fpy",
      "ignition qc fpy",
      "fpy",
      "first pass yield",
      "yield",
      "boards tested",
      "boards failed",
      "units tested",
      "units failed",
      "board test chart",
      "power bi",
      "trend",
      "stacked bar",
      "kiosk",
      "kiosk view",
      "cycle dashboards",
      "monitor",
      "fullscreen",
      "updated time",
      "last refreshed",
      "auto refresh",
      "passed count",
      "defect breakdown",
      "donut chart",
      "defect categories",
      "trend arrow",
      "vs last month",
      "month over month",
      "failure rate",
    ],
    searchText:
      "Reports is a small area of fixed dashboards — a handful of numbers people want live inside ARC, available for testing (it isn't in the top nav yet). Unlike Power BI, which still covers deeper or more flexible reporting, each one here is a fixed chart, not something you build yourself. Six reports today — a trend chart and a Defect Breakdown donut for each of Teradyne, Digital QC and Ignition QC. Each trend chart is a stacked bar per month (units passed at the bottom, with its own count labelled inside the blue segment, units failed capped on top, the total height is Units Tested) with a First Pass Yield percentage line over it, for the trailing three calendar months, always ending at the current month. Each Defect Breakdown is a donut chart for the latest month only: the center shows that month's total units tested, and the ring is segmented by defect category, with a legend naming each category's count and share. Teradyne Board Test & FPY and Teradyne Defect Breakdown read the Teradyne Log, grouping defects by their canned remark. Digital QC and Ignition QC's reports read the Digital QC and Ignition QC Defect Logs, grouping defects by their 14 fixed named categories. A month with nothing tested yet shows no FPY line rather than a misleading 0%; a month with nothing failed shows a plain empty donut state instead of an empty ring. Every report leads with this month's figure so far and a green or red arrow comparing it with last month in percentage points: FPY on the trend charts, failure rate on the Defect Breakdowns, where falling is green. It compares rates, not counts, and waits until 50 units are tested this month (or a quarter of last month's total if fewer). Each report refreshes itself automatically every couple of minutes and shows an Updated time in the lower-right corner. The kiosk view is a chrome-less, larger, fullscreen-friendly page that cycles through all six reports on its own — a trend chart, then that source's Defect Breakdown, for each of Teradyne, Digital QC and Ignition QC — one minute each, fading between them, with the kiosk's donut shown much larger and its legend smaller than on the ordinary report page. Meant for a spare monitor, and available for testing.",
    render: () => (
      <>
        <P>
          <strong>Reports</strong> holds a small set of fixed KPI dashboards.
          It's available for testing and isn't in the top nav yet. Power BI
          still covers deeper,
          build-it-yourself reporting off these same SharePoint lists; Reports
          is for the handful of numbers worth having live inside ARC itself.
        </P>
        <P>
          Six reports today — a <strong>trend chart</strong> and a{" "}
          <strong>Defect Breakdown</strong> donut for each of Teradyne,
          Digital QC and Ignition QC. Every report shows an{" "}
          <strong>"Updated"</strong> time in the lower-right corner, since
          each refreshes itself automatically every couple of minutes without
          needing a click.
        </P>
        <P>
          Each trend chart is a stacked bar per month —{" "}
          <strong>units passed</strong> at the bottom,{" "}
          <strong>units failed</strong> capped on top, so the bar's full
          height is Units Tested — with a{" "}
          <strong>First Pass Yield (FPY%)</strong> line over it, always
          showing the trailing three calendar months, ending at the current
          month. Above each bar, <strong>Total:</strong> gives the units
          tested that month, with <strong>Failed:</strong> (in red) directly
          below it. A month with nothing tested yet shows no point on the FPY
          line for that month, rather than a misleading 0%.
        </P>
        <P>
          Each Defect Breakdown is a <strong>donut chart</strong> for the
          latest month only — the center shows that month's total units
          tested, and the ring is segmented by defect category, with a
          legend beside it naming each category's count and share of what
          failed. A month with nothing failed shows a plain "No defects
          logged" message instead of an empty ring.
        </P>
        <H3>The trend vs last month</H3>
        <P>
          Every report leads with <strong>this month's figure so far</strong>{" "}
          and an arrow showing how it compares with last month, in
          percentage points. The trend charts show FPY. The Defect
          Breakdowns show the <strong>failure rate</strong>, the share of
          units that failed. A <strong>green</strong> arrow means better and
          a <strong>red</strong> one means worse, so a falling failure rate
          is green.
        </P>
        <P>
          It compares rates, not counts. This month isn't over, so it has
          always tested fewer units than last month, and that isn't a drop.
          Early in the month the arrow waits until 50 units are tested, or
          a quarter of last month's total if that's fewer. Until then it
          says how many have been tested so far. If nothing was tested last
          month, it says there's nothing to compare with.
        </P>
        <H3>Teradyne Board Test & FPY / Teradyne Defect Breakdown</H3>
        <P>
          Off the same Teradyne Log data the Teradyne Log screen already
          uses — there's nothing new to fill in. The Defect Breakdown groups
          that month's failures by their canned remark.
        </P>
        <H3>Digital QC Board Test & FPY / Digital QC Defect Breakdown</H3>
        <P>
          Off the same Digital QC Defect Log data the Digital QC screen
          already uses, merged across every product family. The Defect
          Breakdown groups that month's failures by the log's 14 fixed
          defect categories.
        </P>
        <H3>Ignition QC Board Test & FPY / Ignition QC Defect Breakdown</H3>
        <P>
          Off the same Ignition QC Defect Log data the Ignition QC screen
          already uses, merged across every product family. The Defect
          Breakdown groups that month's failures by the log's 14 fixed
          defect categories.
        </P>
        <H3>Kiosk view</H3>
        <P>
          The kiosk view is a chrome-less page (no header, no nav, no Back button) that cycles
          through all six reports on its own, one minute each, with a fade
          between them — a trend chart, then that source's Defect Breakdown,
          for each of Teradyne, Digital QC and Ignition QC in turn. Every
          chart is shown larger than on its normal page, each trend chart
          shows the passed count inside its blue segment, and each Defect
          Breakdown's donut fills most of the screen with a large,
          easy-to-read legend beside it. A small Fullscreen button in the corner puts the browser
          itself into fullscreen. It's meant for a monitor or kiosk display
          and is available for testing.
        </P>
      </>
    ),
  },
  {
    id: "panel-orders",
    title: "Panel Orders",
    group: "Panels",
    keywords: [
      "panel",
      "panels",
      "panel order",
      "panel orders",
      "panel dashboard",
      "panel production",
      "sales order",
      "panel project reference",
      "panel user roles",
      "order notes",
      "panel team",
    ],
    searchText:
      "Panel Orders, Panel Tasks, Panel Engineering Capacity and the Panel Project Dashboard are in live testing with the panel Super Users; until they open, everyone else sees them as Coming soon. Panel Orders is the Panels department's first ARC feature, backed by the Panel Order Headers, Panel Project Reference, and Panel User Roles lists on the ALTRONICPANELTEAM SharePoint site. Each order tracks a panel sales order: title, status (Submitted, In Engineering, In Production, Testing, Shipped, On Hold), a project reference picked from the admin-managed Panel Project Reference list, sales order and purchase order numbers, customer, customer reference, customer contact email, an assigned engineer, watchers, attachments, comments with @-mentions, and Order Notes that support checklists. Reach it from the Dashboard's Panel Orders card or the Departments dropdown's Panels group. Create orders with the New Panel Order button; new orders start as Submitted and you're auto-added as a watcher. An order's page opens read-only: the Edit button on each section — the title, Order, Customer and Order Notes — opens its fields, and Save changes saves them; Cancel leaves the order as it was. Watch, watchers, comments, attachments and ticking an Order Notes checklist still work straight away. The Project Reference on an order is a link to that project's Panel Project Dashboard. Create standard tasks, ticked by default, also creates the order's standard tasks — Drawing Creation, BOM Creation, SOO Creation and Programming — on its project with their usual hours, assigned to the order's engineer or to nobody if none is picked; they wait in the Panel Engineering Capacity backlog to be scheduled, and the engineer gets one email listing them. The standard tasks run in order: the first starts as New and the rest wait as Awaiting Pre-Req, and when one is Completed (or Canceled) the next becomes Ready and the people assigned to it get an email. Putting the order On Hold puts its open tasks On Hold - Internal, and taking it off hold puts each back where it was. Orders and their tasks have a SAP # field, separate from the Sales Order; the tasks start with the order's. An order also has a Drawing Number, the panel's drawing (for example 5900-FLX36-V2-007), which the search covers. Orders moved from the old Panel Job Dashboard carry the drawing number they had there, and are linked to the Panel Project Reference whose DWG NO matches it when exactly one does. Changing the order's engineer later doesn't move the tasks. An order's page lists its tasks, and Create standard tasks there adds any it's missing. A panel Manager, Admin or Super User, or an ARC admin, changes the standard tasks on the Standard tasks screen. The Open pill counts everything not Shipped. The list opens on active orders; finished orders moved from the old Panel Job Dashboard list are Archived, and the Active / Archived / All switch shows them. An archived order's page says it was moved and shows the date it was created on the old list. Admins manage the project reference list at /admin/panel-projects and the Panel User Roles list at /admin/panel-roles; roles don't lock any fields yet.",
    render: () => (
      <>
        <P>
          <strong>Live testing:</strong> Panel Orders, Panel Tasks, Panel
          Engineering Capacity and the Panel Project Dashboard are being tested
          by the panel Super Users. Until they open, everyone else sees them as{" "}
          <strong>Coming soon</strong> on the Dashboard and in the Departments
          menu.
        </P>
        <P>
          <strong>Panel Orders</strong> is the Panels department's first ARC
          feature — the panel production team's view of panel sales orders,
          backed by its own SharePoint site (ALTRONICPANELTEAM). Reach it
          from the <strong>Panel Orders</strong> card on the Dashboard, or
          the <strong>Departments</strong> dropdown's Panels group.
        </P>
        <H3>The order list</H3>
        <P>
          Status pills sit above the list — <strong>Open</strong> counts
          everything not yet Shipped, and one pill per status (Submitted, In
          Engineering, In Production, Testing, Shipped, On Hold) narrows to
          that status. The filter bar adds Project Reference, Engineer
          Assigned, and the multi-keyword Search (same syntax as everywhere
          else). All filters live in the URL, so a filtered view can be
          shared. The Dashboard card's click-through carries your{" "}
          <em>mine</em> scope as a visible, dismissible chip — "your" panel
          orders are the ones where you're the assigned engineer or a
          watcher.
        </P>
        <P>
          The list opens on <strong>Active</strong> orders. Finished orders
          moved over from the old <em>Panel Job Dashboard</em> list are{" "}
          <strong>Archived</strong> and stay out of the way until you pick{" "}
          <strong>Archived</strong> or <strong>All</strong> above the status
          pills. An archived order's page says it came from the old list and
          shows the date it was created there. Moved orders keep the{" "}
          <strong>Drawing Number</strong> they had on the old list, and are
          linked to their <strong>Project Reference</strong> when the drawing
          number names exactly one panel project; the rest are left without a
          project for you to set. Archived orders don't count
          on the Dashboard card, aren't offered when linking a BOM to an
          order, and don't offer to create standard tasks. The list shows
          the first 150 orders; <strong>Show all</strong> brings in the rest.
        </P>
        <H3>Creating an order</H3>
        <P>
          Click <strong>New Panel Order</strong>. Title is required;
          everything else — project reference (picked from the admin-managed
          list), sales order, purchase order, customer, customer reference,
          contact email, engineer, and order notes — is optional and can be
          edited later from the detail page. New orders start as{" "}
          <strong>Submitted</strong> and you're auto-added as a watcher.
        </P>
        <H3>Standard tasks</H3>
        <P>
          <strong>Create standard tasks</strong>, ticked by default on the New
          Panel Order form, also creates the order's tasks — what Wrike's New
          Production Order form and blueprint did: <strong>Drawing
          Creation</strong>, <strong>BOM Creation</strong>,{" "}
          <strong>SOO Creation</strong> and <strong>Programming</strong>, each
          with its usual hours, on the order's project and linked to the
          order. If you pick an <strong>Engineer Assigned</strong>, every task
          is assigned to them, and they get one email listing them all; leave
          it blank and the tasks are unassigned. Either way they have no dates
          yet, so they wait in the Panel Engineering Capacity backlog to be
          dragged onto a day. Any task can be reassigned on its own later, and
          changing the order's engineer afterwards doesn't move them. Each
          task also starts with the order's <strong>SAP #</strong>.
        </P>
        <P>
          The tasks run <strong>in order</strong>, as in Wrike: Drawing
          Creation starts as <strong>New</strong> and the others wait as{" "}
          <strong>Awaiting Pre-Req</strong>. When a task is set to{" "}
          <strong>Completed</strong> (or <strong>Canceled</strong>), the next
          one becomes <strong>Ready</strong> and the people assigned to it get
          an email saying it's ready to start. It keeps whoever it was assigned
          to. A waiting task's page says which tasks it's waiting for. A task
          somebody has already started isn't changed.
        </P>
        <P>
          Setting the order to <strong>On Hold</strong> puts each of its open
          tasks <strong>On Hold - Internal</strong>, and the task's page says
          what it will go back to. Setting the order to any other status takes
          them off hold, each back to the status it had. Completed and Canceled
          tasks aren't touched, and a task you moved yourself while the order
          was on hold keeps what you gave it.
        </P>
        <P>
          The order's page has a <strong>Tasks</strong> card listing them.
          For an order made before this, or one whose tasks didn't all save,{" "}
          <strong>Create standard tasks</strong> there adds only the ones it's
          missing. A panel Manager, Admin or Super User, or an ARC admin,
          changes the list itself — the tasks' names, types, hours and order —
          on the <strong>Standard tasks</strong> screen, from the button on
          Panel Orders. A change applies to new orders; tasks already created
          keep what they were given.
        </P>
        <H3>The detail page</H3>
        <P>
          An order's page opens <strong>read-only</strong>, so reading an
          order can't change it by accident. Each section has its own{" "}
          <strong>Edit</strong> button: the title, <strong>Order</strong>{" "}
          (Status, Project Reference, Engineer Assigned, Sales Order, SAP #,
          Drawing Number, Purchase Order), <strong>Customer</strong> (Customer, Customer
          Reference, Customer Contact Email) and <strong>Order Notes</strong>.
          Edit opens that section's fields; <strong>Save changes</strong>{" "}
          saves only what you changed, and <strong>Cancel</strong> leaves the
          order as it was.
        </P>
        <P>
          The <strong>Project Reference</strong> — in the sidebar and on the
          chip above the title — is a link to that project's{" "}
          <strong>Panel Project Dashboard</strong>, with every order, task
          and comment on the project.
        </P>
        <P>
          <strong>Order Notes</strong> support the same <code>- [ ]</code>{" "}
          checklists as a task Description — ticking a box works without
          pressing Edit, records who and when, unchecking asks "Are you
          sure?", and toggles email the watchers and engineer. Watch,
          Watchers, comments (with @-mentions and auto-watch) and file
          attachments work straight away, exactly like tasks and EIRs. Status
          changes and engineer changes send the same email alerts other
          departments get.
        </P>
        <H3>Admin lists</H3>
        <P>
          Two admin-only pages back this feature (both restricted to ARC
          admins): <strong>Panel Projects</strong>{" "}
          (<code>/admin/panel-projects</code>) manages the project reference
          numbers orders pick from — each row holds the reference number,
          project type, description, DWG NO, customer, and department.{" "}
          <strong>Panel User Roles</strong> (<code>/admin/panel-roles</code>)
          tags panel team members with a role (Super User, Manager, Tech,
          Engineer, Admin, Viewer) — one row per user per role. Roles don't
          lock any panel order fields yet; they're recorded now so
          field-level permissions can be switched on later.
        </P>
      </>
    ),
  },
  {
    id: "panel-project-dashboard",
    title: "Panel Project Dashboard",
    group: "Panels",
    keywords: [
      "panel project dashboard",
      "panel project",
      "project dashboard",
      "project reference",
      "panel project reference",
      "panel overview",
    ],
    searchText:
      "The Panel Project Dashboard is the level above Panel Orders and Panel Tasks: everything on one Panel Project Reference in one place. Reach it from the Dashboard's Panel Project Dashboard card, the Departments menu's Panels group, or the Project Reference link on any Panel Order. The first screen lists every project with its customer, type, how many orders it has, how many orders and tasks are still open, and when anything on it last changed; it opens on the most recent activity, sorts and filters by column, searches, and can show only projects with open orders or tasks. The list also counts each project's customers, and on a phone it's cards with a Sort by picker. Open a project to see its details, its orders, its tasks, the BOMs on its orders (for the panel team), and every comment posted on any of its orders or tasks, newest first, each saying where it was posted. A task counts when its project is this one or it was raised for one of the project's orders. A project whose orders are for several customers shows a pill per customer with its order count; clicking one narrows the page to that customer's orders, the tasks raised for them, their BOMs and their comments, and the choice is kept in the link. Tasks tied to no order are hidden while a customer is picked, and the page says how many. The dashboard is read-only: every order, task, BOM and comment links to its own page, where it's changed, and Open in Panel Orders and Open in Panel Tasks open those lists filtered to the project.",
    render: () => (
      <>
        <P>
          The <strong>Panel Project Dashboard</strong> is the level above
          Panel Orders and Panel Tasks: everything on one{" "}
          <strong>Panel Project Reference</strong> in one place. Reach it from
          its card on the Dashboard, the <strong>Departments</strong>{" "}
          menu's Panels group, or the <strong>Project Reference</strong> link
          on any Panel Order.
        </P>
        <H3>The project list</H3>
        <P>
          One row per project: its customer and type, how many orders it
          has, how many orders and tasks are still open, and when anything
          on it last changed. It opens on the most recent activity; click a
          column heading to sort or filter, search across the project
          number, description, customer and DWG number, and tick{" "}
          <strong>Only projects with open orders or tasks</strong> to hide
          finished ones.
        </P>
        <H3>One project</H3>
        <P>
          A project's page shows its details, then its{" "}
          <strong>Orders</strong>, its <strong>Tasks</strong>, the{" "}
          <strong>BOMs</strong> on its orders (for the panel team, like the
          BOM Builder), and the <strong>Discussion</strong> — every comment
          on any of its orders or tasks, newest first, each saying which
          order or task it was posted on. A task belongs to the project when
          its Project Reference is this project, or when it was raised for
          one of the project's orders.
        </P>
        <P>
          A repeat panel is often built for several customers. When a
          project's orders are for more than one, a{" "}
          <strong>Customers</strong> row shows a pill per customer with its
          number of orders. Click one to narrow the whole page — orders, the
          tasks raised for them, BOMs and discussion — to that customer;
          click it again, or <strong>All customers</strong>, to see
          everything. The choice is in the link, so it can be shared. Tasks
          tied to no order have no customer, so they're hidden while a
          customer is picked, and the Tasks card says how many.
        </P>
        <P>
          On a phone the lists are cards, with a <strong>Sort by</strong>{" "}
          picker in place of the column headings.
        </P>
        <P>
          The dashboard is <strong>read-only</strong>. Every order, task, BOM
          and comment links to its own page, and that's where it's changed or
          replied to. <strong>Open in Panel Orders</strong> and{" "}
          <strong>Open in Panel Tasks</strong> open those lists filtered to
          the project.
        </P>
      </>
    ),
  },
  {
    id: "panel-tasks",
    title: "Panel Tasks",
    group: "Panels",
    keywords: [
      "panel task",
      "panel tasks",
      "drawings",
      "soo",
      "sequence of operations",
      "quote",
      "administrative",
      "panel to-do",
      "panel work",
    ],
    searchText:
      "Panel Tasks is the panel team's task list on the ALTRONICPANELTEAM SharePoint site — drawings, SOOs, quotes, and administrative work. Each task has a title, a status from the panel team's Panel Workflow (New, Pending Scheduling, Ready, In Progress, Revision Needed, Awaiting Pre-Req, Possible Support, Completed, On Hold - Approval, On Hold - Internal, Canceled — grouped Active, On Hold, Completed, Canceled), a Task Type (Drawings, SOO, Quote, Administrative), a single Assigned person, a project reference picked from the same Panel Project Reference list panel orders use, a Description that supports checklists, watchers, attachments, and comments with @-mentions. Reach it from the Dashboard's Panel Tasks card or the Departments dropdown's Panels group. Create with New Panel Task; new tasks start New and you're auto-added as a watcher. The Open pill counts everything not Completed or Canceled; the other pills count each group. Status changes, assignee changes, comments, and checklist toggles send email like the other departments. A task also has a SAP # field. A Panel Order's standard tasks run in order: a task waiting its turn is Awaiting Pre-Req, its page names what it waits for, and it becomes Ready when those are done.",
    render: () => (
      <>
        <P>
          <strong>Panel Tasks</strong> is the panel team's task list — drawings,
          sequences of operations (SOOs), quotes, and administrative work.
          Reach it from the <strong>Panel Tasks</strong> card on the
          Dashboard, or the <strong>Departments</strong> dropdown's Panels
          group.
        </P>
        <H3>The task list</H3>
        <P>
          Status pills sit above the list — <strong>Open</strong> counts
          everything not yet Completed or Canceled, then one pill per status
          group: <strong>Active</strong> (New, Pending Scheduling, Ready, In
          Progress, Revision Needed, Awaiting Pre-Req, Possible Support),{" "}
          <strong>On Hold</strong> (On Hold - Approval, On Hold - Internal),{" "}
          <strong>Completed</strong> and <strong>Canceled</strong>. These are
          the panel team's Panel Workflow from Wrike, grouped the way Wrike
          groups them. The filter bar adds Project
          Reference, Assigned, and the multi-keyword Search; all filters live
          in the URL so a filtered view is shareable. The Dashboard card's
          click-through carries your <em>mine</em> scope as a dismissible chip
          — "your" tasks are the ones you're assigned to or watching.
        </P>
        <H3>Creating &amp; working a task</H3>
        <P>
          Click <strong>New Panel Task</strong>. Only the title is required;
          Task Type, Assigned, project reference, and description are
          optional and editable later. A task can have{" "}
          <strong>more than one person assigned</strong>; Panel Engineering
          Capacity splits its hours evenly between them. The types are
          Drawings, BOM, SOO, Programming, Quote and Administrative.{" "}
          <strong>Work Type</strong> (Production Order, Non-Production,
          Improvement / Internal) and <strong>Priority</strong> (High, Medium,
          Low) are the panel team's Wrike fields: pick them as pills on the
          form or in the task page's sidebar, see them as chips on the list,
          and filter the list by either. A Panel Order's standard tasks are
          Production Order. New tasks start as{" "}
          <strong>New</strong> and you're auto-added as a watcher. On the
          detail page everything edits in place — the title inline, the
          sidebar's Status / Task Type / Project Reference / Assigned fields
          directly, and the <strong>Description</strong> as a card that
          supports <code>- [ ]</code> checklists (checked boxes record who and
          when; unchecking asks first; toggles email watchers + the assignee).
          Comments, watchers, and attachments behave exactly like every other
          department. Panel tasks share the <em>Panel Project Reference</em>{" "}
          list with panel orders, and admins manage it at{" "}
          <code>/admin/panel-projects</code>.
        </P>
        <H3>Scheduling a task</H3>
        <P>
          A task also has a <strong>Start date</strong>, a{" "}
          <strong>Due date</strong> and <strong>Estimated hours</strong>, on
          the New Panel Task form and in the task page's sidebar. With an
          assignee, both dates and the hours, the task appears on{" "}
          <strong>Panel Engineering Capacity</strong>; the sidebar says whether it's
          there and, if not, what's missing.
        </P>
      </>
    ),
  },
  {
    id: "panel-capacity",
    title: "Panel Engineering Capacity & Panel Time Off",
    group: "Panels",
    keywords: [
      "capacity",
      "workload",
      "overloaded",
      "wrike",
      "time off",
      "vacation",
      "pto",
      "where am i",
      "estimated hours",
      "backlog",
      "company holiday",
      "holiday",
      "amber",
      "engineer",
    ],
    searchText:
      "Panel Engineering Capacity shows each panel engineer's task hours day by day or week by week against 8 hours a day less time off. Everyone with the Engineer role on Panel User Roles gets a row, and so does anyone an ARC admin sets On capacity for there; a task assigned only to people without a row waits in the backlog until it's dragged onto one. A task's estimated hours are spread evenly over the working days, Monday to Friday, between its start and due dates, and split evenly between its assignees. Blue is up to 85% of capacity, amber over 85%, red over 100%; a week is red if any day in it is. A panel Super User or an ARC admin can change where amber starts. A company holiday takes the day off everyone. Click a person to see their task bars, click a day to see the tasks behind it. Hover a bar for its hours a day and total. In Days view, plan by dragging: move a bar, drag an end to change a date, drag a bar onto another person, or drag a backlog task onto a person and a day. Nothing saves until Save changes, which is when the assignment emails go out; Discard throws the plan away. Tasks with no assignee, dates or hours wait in the backlog with the reason. Complete tasks don't count. Panel Time Off records who is out, the first and last day, and hours off each day; a whole day off moves the person's task hours to the days around it, a part day lowers that day's capacity. A panel Super User or an ARC admin can mark an entry as a company holiday, with no person; it applies to everyone. Both are for people on Panel User Roles and ARC admins; Viewers can look but not change time off.",
    render: () => (
      <>
        <P>
          <strong>Panel Engineering Capacity</strong> answers "who on the panel team
          is overloaded, and when". Each row is an engineer, each column a day
          (or, with <strong>Weeks</strong>, a week), and each cell is the
          hours their tasks need that day against 8 hours, less any time off.
          Reach it from the Dashboard card or the Departments menu's Panels
          group; <strong>Today</strong> and the arrows move through the
          weeks.
        </P>
        <H3>How the hours are worked out</H3>
        <P>
          A task's estimated hours are spread evenly over the working days
          (Monday to Friday) from its start date to its due date. With more
          than one person assigned, the hours are split evenly between them,
          as Wrike does — a 20-hour task for two people is 10 hours each, each
          share spread over that person's own days. A cell is{" "}
          <strong>blue</strong> up to 85% of the day's capacity,{" "}
          <strong>amber</strong> over 85%, and <strong>red</strong> over 100%,
          marked with a "!". In week view a week is red if any day in it is,
          because a full week can still hide one overloaded day. Completed and
          Canceled tasks don't count.
        </P>
        <P>
          Only people with the <strong>Engineer</strong> role on Panel User
          Roles get a row. A task whose assignees include an engineer shows on
          that engineer's row, at their share; a task assigned only to people
          who aren't engineers waits in the backlog, saying so, until it's
          dragged onto one. An ARC admin can give someone without the
          Engineer role a row too, by setting <strong>On capacity</strong> to
          Yes on their row in Admin → Panel User Roles.
        </P>
        <P>
          Where amber starts is shown above the grid. A panel{" "}
          <strong>Super User</strong> or an ARC admin can press{" "}
          <strong>Change</strong> beside it and set a whole percentage from 50
          to 100; it changes for everyone.
        </P>
        <H3>Seeing what's behind a number</H3>
        <P>
          Click a person's name to see their tasks as bars across the days
          they span, or <strong>Expand all</strong> for everyone. Click a cell
          to list the tasks behind its hours. Tasks with no assignee, no dates
          or no estimated hours can't be placed, so they wait in the{" "}
          <strong>Backlog</strong> under the grid, each with what's missing.
        </P>
        <H3>Planning on the grid</H3>
        <P>
          Hover a task bar to see its hours a day, its total and its dates.
          In <strong>Days</strong> view you can plan by dragging:
        </P>
        <ul className="mb-3 ml-5 list-disc space-y-1 text-sm text-fg">
          <li>Drag a bar to move the task; drag its left or right end to change the start or due date.</li>
          <li>
            Drag a bar onto another person's row to hand that person's part of the task over —
            the other assignees stay on it.
          </li>
          <li>
            Drag a <strong>Backlog</strong> task onto a person and a day to assign it to
            them and schedule it — grab it anywhere on its row except the title, which opens the task. A
            task with no dates starts that day and runs as many days as its hours
            need at 8 a day; one with dates keeps its length.
          </li>
        </ul>
        <P>
          <strong>Nothing is saved while you plan.</strong> The cells
          recalculate as you go and changed tasks are outlined; a bar at the
          top counts the unsaved changes. Press{" "}
          <strong>Save changes</strong> to save them all, which is when the
          assignment emails go out (one per newly assigned task, with its
          due date), or <strong>Discard</strong> to throw the plan away.
          If you leave the page before saving, the plan is kept in this
          browser and comes back next time, marked "kept from your last
          visit" (for up to a week; anything since finished or saved
          elsewhere drops out). Escape cancels a drag. The total hours never change, so a longer task has
          fewer hours a day. Dragging works with a mouse; on a phone or
          tablet, change the task on its own page. Viewers can't drag.
        </P>
        <H3>Panel Time Off</H3>
        <P>
          <strong>Panel Time Off</strong> is the panel team's own "Where am
          I?". Add who is out, the first and last day, and the hours off each
          day (blank means the whole day). A whole day off moves that
          person's task hours onto the days around it and shows as "Off"; a
          part day only lowers that day's capacity. On a computer it's a month
          calendar, like Where Am I?: each time off shows on every day it
          covers, with the hours for a part day. Click a day's date to see
          everyone off that day in a panel beside the calendar, or the{" "}
          <strong>+</strong> on a day (or the empty part of it) to add time off
          starting that day; click an entry to change or remove it.{" "}
          <strong>List</strong> shows the same entries as a table, opening on
          what's current or coming up; tick <strong>Show past</strong> for the
          rest. A phone shows the list.
        </P>
        <P>
          A panel <strong>Super User</strong> or an ARC admin also sees{" "}
          <strong>Company holiday</strong> on the form. Ticking it drops the
          person: the entry is everyone's, shows first on its days as
          "Company holiday", and takes the day off every engineer on the
          capacity grid. Anyone else sees a company holiday but can't change
          it.
        </P>
        <H3>Who can use them</H3>
        <P>
          Both are for people on <strong>Panel User Roles</strong> and for ARC
          admins, who add people there (Admin → Panel User Roles). Anyone with
          a role can look; a Viewer can't add or change time off. Changing
          where amber starts and entering company holidays is for a panel
          Super User or an ARC admin.
        </P>
      </>
    ),
  },
  {
    id: "panel-bom-builder",
    title: "Panel SAP BOM Builder",
    group: "Panels",
    keywords: [
      "bom",
      "bill of materials",
      "sap bom",
      "bom builder",
      "kit",
      "kits",
      "parts list",
      "panel parts database",
      "cluster",
      "item number",
      "copy for sap",
      "cogs",
      "cost",
      "do not quote",
      "dnq",
    ],
    searchText:
      "The Panel SAP BOM Builder picks parts and kits from the panel parts list and turns them into SAP-ready BOM lines — Item, L, Qty and SAP # — to copy into SAP. Reach it from the Dashboard card or the Departments menu's Panels group; it's for people on Panel User Roles and ARC admins. It starts as a limited preview: until it opens to the panel team, only panel Super Users can use it and everyone else sees Coming soon. Parts are grouped by cluster and category; search covers SAP #, MFG #, description and category, and the Preferred only, Standard only and Hide Do-Not-Quote chips narrow the list. Click a Qty if used figure to use it. Picking a kit adds every component at its per-kit quantity; picking one of its parts as well adds extras on top. Quantities of the same SAP # are added together onto one line. Item numbers band by cluster: cluster 0 runs 10, 20, 30, and cluster 1 starts at 1000, cluster 2 at 2000, stepping by 10. A kit component with no SAP # is listed in red to enter in SAP by hand, as is an SAP # that isn't on the parts list. Copy for SAP copies the lines; SAP takes about 28 rows per paste, so a longer BOM is copied in numbered blocks, each ticked once copied. CSV downloads the BOM named after the Panel System #. Cost is SAP's current cost, read from SAP for you; if your account can't read SAP costs, cost is hidden. Save BOM keeps a BOM with its Panel System #, notes and, optionally, its Panel Order — which can be added later; saved BOMs are listed under Saved BOMs and on the Panel Order's page. Changes you haven't saved are kept in this browser and come back with a notice. A panel Super User or an ARC admin keeps the parts and kits up to date on Parts & kits; a part or kit that's no longer used is retired rather than deleted.",
    render: () => (
      <>
        <P>
          The <strong>Panel SAP BOM Builder</strong> builds the SAP bill of
          materials for a control panel. Pick parts and kits from the panel
          parts list, set the quantities, and copy SAP-ready lines —{" "}
          <strong>Item, L, Qty, SAP #</strong> — straight into SAP. Reach it
          from the Dashboard card or the Departments menu's Panels group. It's
          for the panel team: anyone on Panel User Roles, and ARC admins.
        </P>
        <Tip>
          <strong>It starts as a limited preview.</strong> Until it opens to
          the panel team, only panel <strong>Super Users</strong> can use it;
          everyone else sees it as <strong>Coming soon</strong> on the
          Dashboard and in the Departments menu.
        </Tip>
        <H3>Picking parts and kits</H3>
        <P>
          The left column lists the ten clusters; the middle column shows
          their parts and kits by category. Search covers SAP #, MFG #,
          description and category, and the <strong>Preferred only</strong>,{" "}
          <strong>Standard only</strong> and <strong>Hide Do-Not-Quote</strong>{" "}
          chips narrow the list (Do Not Quote parts are hidden until you ask,
          unless one is already on the BOM). Use − and + or type a quantity;
          click a <strong>Qty if used</strong> figure to use it.
        </P>
        <P>
          Picking a <strong>kit</strong> adds every component at its per-kit
          quantity. Picking one of its parts as well adds extras on top — the
          two are added together onto one line.
        </P>
        <H3>The SAP BOM</H3>
        <P>
          The right column is the BOM as SAP will take it: one line per SAP #,
          in parts-list order. Item numbers band by cluster — cluster 0 runs
          10, 20, 30…, cluster 1 starts at 1000, cluster 2 at 2000, and so on,
          stepping by 10. Anything that can't be pasted is listed in red to{" "}
          <strong>enter in SAP by hand</strong>: a kit component with no SAP #,
          or an SAP # that isn't on the parts list.
        </P>
        <P>
          <strong>Copy for SAP</strong> copies the lines. SAP takes about 28
          rows per paste, so a longer BOM is copied in numbered blocks — paste
          each in order; each is ticked once copied, and the ticks clear if the
          BOM changes. <strong>CSV</strong> downloads the BOM, named after the
          Panel System #.
        </P>
        <Tip>
          <strong>Cost is SAP's current cost</strong>, read from SAP for you —
          an estimate, not a quote price. If your account can't read SAP
          costs, the cost columns are hidden and the screen says so.
        </Tip>
        <H3>Saving a BOM</H3>
        <P>
          Enter the <strong>Panel System #</strong> and press{" "}
          <strong>Save BOM</strong>. You can pick its{" "}
          <strong>Panel Order</strong> now or later; a saved BOM is listed
          under <strong>Saved BOMs</strong> and on its Panel Order's page,
          where <strong>New BOM</strong> starts one already pointed at the
          order and <strong>Link a saved BOM</strong> attaches one saved
          without an order. Open a saved BOM to change it, copy it into SAP
          again, or <strong>Save as new</strong> for a copy. If the parts or
          kits have changed since a BOM was saved, it says so. Changes you
          haven't saved are kept in this browser and come back with a notice.
          Viewers can build and copy a BOM but not save one.
        </P>
        <H3>Keeping the parts and kits up to date</H3>
        <P>
          <strong>Parts &amp; kits</strong> lists everything the builder
          offers. A panel <strong>Super User</strong> or an ARC admin adds and
          changes parts and kits there; a part or kit that's no longer used is
          set to <strong>Active: No</strong> rather than deleted, so it leaves
          the picker but stays on any BOM that uses it.
        </P>
      </>
    ),
  },
  {
    id: "qc-time-tracking",
    title: "QC Time Tracking",
    group: "Panels",
    keywords: [
      "qc time",
      "qc time tracking",
      "hours",
      "performed by",
      "effort type",
      "panel qc",
      "sap number",
      "serial number",
    ],
    searchText:
      "QC Time Tracking is a simple log on the ALTRONICPANELTEAM SharePoint site of hours QC spent on each panel project — who did the work, when, and how long. Fields: Project, Week, Date into QC, Date Started, SAP#, Serial#, Performed By (one or more people), Hours (free text — some entries aren't a plain number), Effort Type (Repeat Panel, Support, New Panel, Project Work), and Notes. Reach it from the Departments dropdown's Panels group. Any signed-in user can add an entry with New Entry, or click a row to edit it in the same form. There is no delete, no comments, no watchers, and no admin gate on this list — correcting a mistake is an edit. Every column sorts — click the arrows beside its name — and clicking a column name opens a checkbox list to filter by its values, the same as the Panel QC Issue Tracker. Sorting by Hours is how you spot panels that took longer than expected; entries whose Hours are not a number (a note like \"see notes\") group at the end rather than counting as zero. A panel can be marked On Hold with a reason (bad Altronic component, missing parts, customer-caused delay, waiting on engineering, recurring issue, other): those rows are tinted amber and carry a chip naming the reason, and an \"on hold\" button beside the count shows just them. Admins can delete an entry, which is there for a duplicate — two techs logging the same panel — and everything else should be corrected with an edit.",
    render: () => (
      <>
        <P>
          <strong>QC Time Tracking</strong> is a plain log of hours QC spent
          on a panel project — who did the work, when, and how long. Reach it
          from the <strong>Departments</strong> dropdown's Panels group.
        </P>
        <H3>Logging and editing an entry</H3>
        <P>
          Click <strong>New Entry</strong> to log one, or click any row to
          edit it in the same form. Only <strong>Project</strong> is
          required — the rest (Week, Date into QC, Date Started, SAP#,
          Serial#, Performed By, Hours, Effort Type, Notes) can be filled in
          as much or as little as you know at the time. <strong>Hours</strong>{" "}
          is a plain text field rather than a number, since not every entry
          is a clean figure. <strong>Performed By</strong> takes one or more
          people — pick everyone who worked on it.
        </P>
        <H3>Sorting and filtering</H3>
        <P>
          Every column sorts — click the arrows beside its name; the first
          click sorts A→Z or smallest-first, clicking again reverses it.
          Clicking the column <em>name</em> instead opens a checkbox list of
          that column's values, so you can narrow to one project, one tech or
          one effort type. The same chrome as the{" "}
          <strong>Panel QC Issue Tracker</strong>.
        </P>
        <Tip>
          <strong>Sort by Hours to spot the long jobs.</strong> Because Hours
          is a text field, some entries hold a note rather than a figure
          ("see notes"). Those <strong>group at the end</strong> instead of
          counting as zero — they aren't quick jobs, and they shouldn't hide
          among them either.
        </Tip>

        <H3>Panels on hold</H3>
        <P>
          A panel that's stalled — a bad Altronic component, missing parts, a
          customer-caused delay, waiting on engineering, a recurring issue —
          can be marked <strong>On Hold</strong> on its entry, with the reason
          picked from that list. Those rows are{" "}
          <strong>tinted amber and carry a chip naming the reason</strong>, so
          the flag survives a black-and-white print and doesn't rely on
          colour alone.
        </P>
        <P>
          An <strong>on hold</strong> button beside the entry count shows just
          those panels — the queue of what needs revisiting. It only appears
          when something actually is on hold. Taking a panel off hold clears
          the reason, so a stale one can't be counted later.
        </P>

        <H3>Who can change what</H3>
        <P>
          Any signed-in user can add or edit an entry. <strong>Only admins
          can delete one</strong>, and that's there for a{" "}
          <strong>duplicate</strong> — two techs logging the same panel.
          Anything else should be corrected with an edit: an edit leaves a
          corrected record, a delete leaves nothing. There are no comments and
          no watchers on this list.
        </P>
      </>
    ),
  },
  {
    id: "panel-qc-issue-tracker",
    title: "Panel QC Issue Tracker",
    group: "Panels",
    keywords: ["panel qc", "issue tracker", "defect", "production", "repair", "status", "watchers", "attachments", "comments"],
    searchText: "Panel QC Issue Tracker records panel and board defects from production through resolution. Fields are split into a Panel Department section and a Repair Department section. Defect categories come from a shared list and can be added while recording an issue. Issues have a Status, watchers, a comment thread with @-mentions, and file attachments.",
    render: () => (
      <>
        <P>
          <strong>Panel QC Issue Tracker</strong> is the Panels department's
          production defect log. It uses the
          <em>PANEL COMPONENT FAILURES</em> list on the ALTRONICPANELTEAM
          SharePoint site.
        </P>
        <P>
          The New Issue form only shows the <strong>Panel Department</strong>{" "}
          fields — Panel Serial Number, Panel Part Number, Date, Defect
          Category, Sub Component Part Number, Sub Component Serial Number,
          Part Description, Watchers, Failure Reported and Panels Resolution.
          Choose a defect category from the searchable picker; anyone signed
          in can add a new category to <em>PANEL COMPONENT DEFECTS</em>{" "}
          directly from the form and use it immediately. TAG Number is
          assigned automatically, and every new issue starts at{" "}
          <strong>Created</strong> status. Click New Issue to open the entry
          view, or click a row to open its edit view.
        </P>
        <P>
          The <strong>Repair Department</strong> section — Repair Technician,
          Repair Defect Category, Repair Issue Found, Repair Resolution —
          only appears once an issue exists, since it's filled in by the
          repair team after the panel department has raised the issue. The
          edit view's header shows the issue's current Status next to its TAG
          Number, and a Status picker sits beside Save Changes so it can be
          moved along its workflow (Created → Repair Received → Repair
          In-Process → Repair Hold/Repair Completed → Panels Completed) as
          part of the same save.
        </P>
        <P>
          Once an issue exists, its edit view also shows{" "}
          <strong>Watchers</strong>, a <strong>Communication</strong> comment
          thread, and an <strong>Attachments</strong> card — the same pattern
          used across ARC. On the New Issue form, files can be picked ahead of
          saving; they upload automatically once the issue is created. Click{" "}
          <strong>Watch</strong> to follow an issue, or @-mention someone in a
          comment to notify them by email and add them as a watcher
          automatically. The issue list's search box also matches the comment
          thread and watcher names, and shows a comment count and a paperclip
          icon for issues with attachments.
        </P>
      </>
    ),
  },
  {
    id: "digital-qc",
    title: "Digital QC Defect Log",
    group: "Quality Control",
    keywords: [
      "qc",
      "quality control",
      "digital qc",
      "defect log",
      "defects",
      "product family",
      "pyrometer",
      "serial number",
      "endsn",
      "startsn",
      "work order",
      "operator",
      "qty tested",
      "qty rejected",
      "solder",
      "ncm",
      "to rp",
      "tachometer",
      "annunciator",
      "exacta",
      "enbase",
    ],
    searchText:
      "Digital QC Defect Log at /digital-qc, under Departments > Quality Control. 18 product families, each backed by its own SharePoint list: A.F.M., A.F.C., Annunciators, DE Display, DE Terminal, DriveCOM, EnBase, EPC-10X/50, EX-200, Exacta, Digital Misc., Moris 1,2, P.M.M., Power Supply, Pressure Gauges, Pyrometer, Saves, Tachometer. Pick a family to open its table; Change product family goes back to the buttons. Add entry opens the form; the pencil on a row edits it. Date Tested defaults to now, every count field defaults to 0, and a blank Work Order saves as N/A. The filter box searches every field at once and any column header sorts, click again to reverse. Comments show as a hoverable icon in the table and as a large multi-line box at the bottom of the form. On Pyrometer, three tiles show the highest EndSN used this calendar month for old material 378-1443, 357-4880 and 343-4631. Any signed-in user can add and edit entries; entries cannot be deleted from ARC.",
    render: () => (
      <>
        <P>
          <strong>Departments → Quality Control → Digital QC Defect Log</strong>{" "}
          (<code>/digital-qc</code>) is the digital product test log — one row
          per work order tested, with the reject counts broken out by defect
          type.
        </P>
        <H3>Pick a product family first</H3>
        <P>
          The page opens on a grid of <strong>18 product family</strong> buttons
          — A.F.M., A.F.C., Annunciators, DE Display, DE Terminal, DriveCOM,
          EnBase, EPC-10X/50, EX-200, Exacta, Digital Misc., Moris 1,2, P.M.M.,
          Power Supply, Pressure Gauges, Pyrometer, Saves and Tachometer. Each
          family is its own log, so pick one to open its table.{" "}
          <strong>Change product family</strong> at the top left brings the
          buttons back.
        </P>
        <H3>Adding and editing entries</H3>
        <UL>
          <LI>
            <strong>Add entry</strong> (top right) opens the form. The{" "}
            <strong>pencil</strong> at the end of a row opens the same form on
            that entry.
          </LI>
          <LI>
            <strong>Date Tested</strong> starts at the current date and time,
            every count field starts at <strong>0</strong>, and a blank{" "}
            <strong>Work Order</strong> saves as <code>N/A</code> — so a clean
            run only needs the fields that actually changed.
          </LI>
          <LI>
            <strong>Comments</strong> is the large box at the bottom of the
            form. In the table it's a small icon — hover it to read the comment
            without opening the entry.
          </LI>
          <LI>
            Saving writes straight to that family's SharePoint list. Any
            signed-in user can add and edit; there is no delete in ARC — a wrong
            entry gets corrected, or removed by an admin in SharePoint.
          </LI>
        </UL>
        <H3>Finding an entry</H3>
        <P>
          The <strong>filter box</strong> searches every field at once — work
          order, operator, part numbers, serial numbers, comments — and{" "}
          <strong>Clear filters</strong> resets it. Click any{" "}
          <strong>column header</strong> to sort by it; click the same header
          again to reverse the order.
        </P>
        <H3>Pyrometer serial tracking</H3>
        <P>
          The <strong>Pyrometer</strong> family shows three tiles above the
          table for old material <code>378-1443</code>, <code>357-4880</code>{" "}
          and <code>343-4631</code>. Each shows the{" "}
          <strong>highest EndSN recorded this calendar month</strong> for that
          material, so the next unit's starting serial is on screen rather than
          scrolled for. The tiles reset when the month rolls over.
        </P>
      </>
    ),
  },
  {
    id: "ignition-qc",
    title: "Ignition QC Defect Log",
    group: "Quality Control",
    keywords: [
      "ignition qc",
      "ignition",
      "qc",
      "quality control",
      "defect log",
      "defects",
      "product family",
      "cpu95",
      "cpu2k",
      "cpu-xl",
      "altronic iii",
      "altronic v",
      "alternator",
      "regulator",
      "distributor",
      "cd200",
      "work order",
    ],
    searchText:
      "Ignition QC Defect Log at /ignition-qc, under Departments > Quality Control. 37 ignition product families, each backed by its own SharePoint list — 24V Alternator, 24V Regulator, Alt 1 Module and Unit, Altronic III and V boards and units, CCD/WCD, CD200, CIM, the CPU II / CPU2K / CPU95 / CPU-XL families, DISN/CEC/IPMD, GOV/AGV and more. Works exactly like Digital QC: pick a family, Add entry or the pencil to edit, Date Tested defaults to now, counts default to 0, blank Work Order saves as N/A, all-fields filter box, sortable column headers, and Comments as a hoverable icon plus a large box in the form. There are no StartSN/EndSN columns and no Pyrometer tiles — those are Digital QC only. Any signed-in user can add and edit; entries cannot be deleted from ARC.",
    render: () => (
      <>
        <P>
          <strong>
            Departments → Quality Control → Ignition QC Defect Log
          </strong>{" "}
          (<code>/ignition-qc</code>) is the ignition-side counterpart to
          Digital QC, covering <strong>37 product families</strong> — the 24V
          Alternator and Regulator, the Altronic I / III / V boards and units,
          CCD/WCD, CD200, CIM, the CPU II, CPU2K, CPU95/TEM and CPU-XL families,
          DISN/CEC/IPMD, GOV/AGV and the rest.
        </P>
        <P>
          Everything works the same way as <strong>Digital QC</strong>: pick a
          family to open its table, <strong>Change product family</strong> to go
          back, <strong>Add entry</strong> or the row <strong>pencil</strong> to
          record or correct one, Date Tested pre-filled with now, counts
          starting at <strong>0</strong>, a blank Work Order saved as{" "}
          <code>N/A</code>, an all-fields filter box, sortable column headers,
          and Comments as a hoverable icon in the table with a large box at the
          bottom of the form.
        </P>
        <Tip>
          Ignition entries have <strong>no StartSN / EndSN columns</strong> and
          no Pyrometer tiles — serial tracking is a Digital QC feature. Every
          other column, including the defect-type counts, matches.
        </Tip>
      </>
    ),
  },
  {
    id: "qc-forms",
    title: "QC Forms",
    group: "Quality Control",
    keywords: [
      "qc forms",
      "qcfrm",
      "qcfrm-012",
      "cpu-95",
      "cpu95",
      "ignition module",
      "test sheet",
      "controlled form",
      "altmode",
      "firing angle",
      "at spec",
      "n/a",
      "oven",
      "95c",
      "evs",
      "export",
      "pdf",
      "blank form",
      "print",
      "get-1",
      "ge transportation",
      "ecu",
      "log sheet",
      "work order",
      "series x",
      "qcfrm-035",
      "controller",
    ],
    searchText:
      "QC Forms at /qc-forms, under Departments > Quality Control. A search-and-button landing page, one button per digitized controlled QC/test form — the first is QCFRM-012, the CPU-95 Ignition Module Electrical Test and Inspection sheet, at /qc-forms/cpu-95. New Test Sheet or a row opens the form. The form shows only the checks and fields that apply to the unit's Altronic Part Number, entered at the top: its firing-angle cylinder rows (8, 16, 18 or 20), and its own checks — CPU-95C (791955-16), EVS (791963-16A, 791963-16E), 791956-16, and the higher peak volts of the 791952-18 and 791962-18. Each check is answered Yes, No or N/A; blank means not answered yet. Firing angles: answer All firing actuals at spec — Yes leaves the actuals blank; otherwise type an actual only for a cylinder that was off. Record the oven ON and OFF date and time, SAP Number and Memory No. in the form. The Post Test Inspection points are on every unit. Only Serial / Unit Number is required; everything else fills in over the course of the test. Any signed-in user can create or edit a test sheet; there is no delete — a mistake is corrected with an edit, the same as FAIT and Visit Reports. Export the paper form as a PDF: Blank form on the list downloads an empty QCFRM-012 REV 2 sheet plus the Post Test Inspection page — pick the unit beside it (8/16/18/20 cylinder, 791952/62-18, 791956-16, CPU-95C, EVS) for only that unit's lines, the rest printed N/A, or leave it empty for every variant; Export on an open test sheet downloads it filled in (the saved sheet, only the fields its part number uses). A check prints a tick for Yes and the words for No or N/A; an at-spec firing column prints as a line; the oven ON/OFF prints on the first ON/OFF line; CPU-95C and EVS checks the sheet has no line for, and any flagged defects, are listed above Comments; long comments continue on a last page. GET-1, the GE Transportation Log Sheet (Quality Control Inspection), at /qc-forms/get-1: one log sheet per GE ECU — serial number, part number (ECU), fifteen Yes/No/N/A checks, ship firmware revision, a work order for each of twelve boards (681 105-3, not the printed 105-2), QC inspector, date and notes. Deviation, Flange, Tested and SFI go in Notes; search covers notes and board work orders. Complete once inspector and date are in. QCFRM-035, the Series X Controller GE Transportation Log Sheet, at /qc-forms/series-x: one log sheet per Series X controller (17FM850A1, 17FM850A2) — the same fifteen checks as GET-1, ship firmware revision, a work order for each of eleven boards (681 105-3, not the printed 105-2; there is no VD board), QC inspector, date and notes. Turbo CC test, Tested and SFI go in Notes.",
    render: () => (
      <>
        <P>
          <strong>Departments → Quality Control → QC Forms</strong> (
          <code>/qc-forms</code>) is a search box over a grid of buttons, one
          per digitized controlled QC/test form. Pick one to open its own
          list and form.
        </P>
        <P>
          The first form is <strong>QCFRM-012</strong>, the CPU-95 Ignition
          Module Electrical Test and Inspection sheet, at{" "}
          <code>/qc-forms/cpu-95</code>. <strong>New Test Sheet</strong> or
          clicking a row opens the form.
        </P>
        <Tip>
          Every CPU-95 unit is tested on this one sheet. Enter the unit's{" "}
          <strong>Altronic Part Number</strong> at the top of the form and it
          shows only what applies: the right number of firing-angle rows (8,
          16, 18 or 20 cylinders) and the unit's own checks — the CPU-95C
          (791955-16), the EVS (791963-16A and 791963-16E), the four
          "On 791956-16" checks, and the 140/160/180 V peak volts of the
          791952-18 and 791962-18. Only{" "}
          <strong>Serial / Unit Number</strong> is required to save; the rest
          fills in as the test proceeds.
        </Tip>
        <UL>
          <LI>
            <strong>Checks</strong> are answered <strong>Yes</strong>,{" "}
            <strong>No</strong> or <strong>N/A</strong> (doesn't apply to this
            unit). A check left blank has not been answered yet.
          </LI>
          <LI>
            <strong>Firing angles.</strong> On a new sheet, entering the
            Altronic Part Number fills in its standard TEST spec for every
            cylinder; change any cylinder that is a special case, and a typed
            spec is kept even if the part number is corrected. A part number
            with no standard (a customer sheet, say) leaves the specs for you
            to type. An existing sheet with blank specs has a{" "}
            <strong>Fill standard specs</strong> link that fills just the
            blanks. If every cylinder fired at spec, answer <strong>All firing actuals at
            spec</strong> Yes and the actual boxes go away. Otherwise type an
            actual only for a cylinder that was off — a blank actual is at
            spec.
          </LI>
          <LI>
            <strong>Oven Burn-in</strong> takes the date and time the unit went
            in and came out. A re-run in the oven is written on the printed
            sheet by hand.
          </LI>
          <LI>
            The <strong>Post Test Inspection</strong> points are on every
            unit.
          </LI>
        </UL>
        <P>
          Any signed-in user can create or edit a test sheet. There is no
          delete — each row is a signed, dated test record, the same
          "correct with an edit" rule as FAIT and Visit Reports.
        </P>
        <P>
          <strong>Exporting the paper form.</strong> Both exports download a
          PDF of the paper sheet (FORM QCFRM-012 REV 2, the combined
          16/18/20-cylinder sheet), followed by the Post Test Inspection page,
          which is used for every unit:
        </P>
        <UL>
          <LI>
            <strong>Blank form</strong>, on the list, gives an empty sheet to
            fill in by hand. Pick the unit in the box beside it — 8, 16, 18 or
            20 cylinder, the 791952/62-18, the 791956-16, the CPU-95C or the
            EVS — for a sheet with only that unit's firing rows and its own
            checks, its standard firing specs printed in, and the lines it
            doesn't use printed N/A. Leave the box empty
            for one sheet with every variant's lines.
          </LI>
          <LI>
            <strong>Export</strong>, at the bottom of an open test sheet, gives
            that sheet filled in, with only the fields that apply to its part
            number. It exports the <em>saved</em> sheet, so save first to
            include changes you've just made.
          </LI>
        </UL>
        <Tip>
          ARC keeps one firing-angle spec and one actual per cylinder, the
          TEST figures, so the SHIP columns stay blank; all actuals at spec
          prints as a line down the actual column. A check prints a tick for
          Yes and the words for No or N/A. The oven ON and OFF go on the first
          ON/OFF line; the second is left for a re-run, by hand. The CPU-95C
          and EVS checks this sheet has no line for, and any defects flagged,
          are listed above Comments. Comments too long for the sheet carry on
          to a page at the end.
        </Tip>
        <P>
          <strong>GET-1</strong>, the GE Transportation Log Sheet (Quality
          Control Inspection), is at <code>/qc-forms/get-1</code> — one{" "}
          <strong>log sheet</strong> per GE ECU. Scan or type the{" "}
          <strong>Serial Number</strong> and <strong>Part Number (ECU)</strong>,
          answer the fifteen inspection checks Yes, No or N/A, type the ship
          firmware revision if you have it, then a work order for each of the
          twelve boards, the QC inspector, the date and any notes.
        </P>
        <UL>
          <LI>
            The 681 105 board is recorded as <strong>681 105-3</strong>, the
            board actually fitted — the paper still prints 105-2.
          </LI>
          <LI>
            Write Deviation, Flange, Tested or SFI in <strong>Notes</strong>;
            the search box covers notes and every board work order.
          </LI>
          <LI>
            A sheet is <strong>Complete</strong> once the QC inspector and date
            are filled in. <strong>Blank form</strong> and{" "}
            <strong>Export</strong> print the GET-1 Rev 3 page; N/A and No are
            written beside a check's box.
          </LI>
        </UL>
        <P>
          <strong>QCFRM-035</strong>, the Series X Controller GE Transportation
          Log Sheet, is at <code>/qc-forms/series-x</code> — one{" "}
          <strong>log sheet</strong> per Series X controller (17FM850A1,
          17FM850A2). It works the same way as GET-1: the same fifteen checks,
          the ship firmware revision, then a work order for each of its eleven
          boards, the QC inspector, the date and any notes.
        </P>
        <UL>
          <LI>
            The 681 105 board is recorded as <strong>681 105-3</strong>, as
            operators now write it — the paper still prints 105-2. The paper's
            &ldquo;No populated VD board.&rdquo; line has nothing to fill in.
          </LI>
          <LI>
            Leave a board's work order blank if it isn't fitted; write Turbo CC
            test, Tested or SFI in <strong>Notes</strong>.
          </LI>
          <LI>
            <strong>Blank form</strong> and <strong>Export</strong> print the
            QCFRM-035 Rev 0 page.
          </LI>
        </UL>
      </>
    ),
  },
  {
    id: "quality-fixture-log",
    title: "Quality Fixture Log",
    group: "Quality Control",
    keywords: [
      "quality fixture log",
      "fixture",
      "qf",
      "qflog",
      "custom equipment",
      "calibration not required",
      "tester",
      "gauge",
      "retire",
      "fixture roles",
    ],
    searchText:
      "Quality Fixture Log at /quality/fixtures, under Departments > Quality Control: the custom QC equipment log (calibration not required), one row per fixture, tester or gauge, numbered QF1, QF2 and so on. Everyone signed in can read and search it — search covers the number, description, comment, location and products / part numbers. It opens on Active fixtures; the Retired and All pills show the rest. Click a fixture to open its page, with its location, the products or part numbers it tests, a comment, and its attachments (photos, drawings), which anyone can open. Fixture Log editors add fixtures (the next free number is filled in; type over it to use another — a number already on the log is refused), edit them, add and remove attachments, and retire a fixture taken out of service. A retired fixture stays on the log and its number is never reused; Put back in service undoes it. There is no delete. Who can edit is the Quality Fixture Roles list, under Roles, managed by a Fixture Log admin or an ARC admin.",
    render: () => (
      <>
        <P>
          <strong>Departments → Quality Control → Quality Fixture Log</strong> (
          <code>/quality/fixtures</code>) is Quality Control's custom equipment log — the QF fixtures, testers and
          gauges that need no calibration. Everyone signed in can read and search it.
        </P>
        <UL>
          <LI>
            The list opens on <strong>Active</strong> fixtures in number order. The <strong>Retired</strong> and{" "}
            <strong>All</strong> pills show the others. Search covers the number, description, comment, location and
            products / part numbers; every column sorts, and Location and Status can be filtered.
          </LI>
          <LI>
            Click a fixture to open its page: where it's kept, what it tests, a comment, and its{" "}
            <strong>attachments</strong> (photos, drawings), which anyone can open.
          </LI>
          <LI>
            A <strong>Fixture Log editor</strong> can <strong>Add fixture</strong> — the next free number is filled in,
            and you can type over it; a number already on the log, retired ones included, is refused — and can edit a
            fixture, add or remove its attachments, and <strong>Retire</strong> one taken out of service.
          </LI>
          <LI>
            A retired fixture stays on the log and its number is never used again. <strong>Put back in service</strong>{" "}
            undoes it. There is no delete.
          </LI>
        </UL>
        <Tip>
          Who can edit is the <strong>Quality Fixture Roles</strong> list, under <strong>Roles</strong> on the log
          (also linked from the Admin page). A Fixture Log admin or an ARC admin adds people as an editor or an admin;
          an admin can also manage the list. Until somebody is on it, nobody can change the log.
        </Tip>
      </>
    ),
  },
  {
    id: "coil-defect-log",
    title: "Coil Defect Log (Coils)",
    group: "Coils",
    keywords: ["coils", "coil", "defect", "other fault", "qccoils"],
    searchText: "Coil Defect Log at /coils/defect-log, under Departments > Coils. Add or edit a coil part number, date, failed count, named defect counts and Other faults. Failed must equal every named defect count total. When Other is greater than zero, the Other faults table must total the Other count. CoilPN supplies part numbers and CoilOtherFaultList supplies Other defect types.",
    render: () => (
      <>
        <P>
          <strong>Departments → Coils → Coil Defect Log</strong> (<code>/coils/defect-log</code>) records coil failures and their defect breakdown.
        </P>
        <UL>
          <LI><strong>Add entry</strong> and the row pencil open the entry form. Pick a Coil Part Number, select the Date, and enter each named defect count.</LI>
          <LI><strong>Failed</strong> must equal the total of every named defect count before the entry can save.</LI>
          <LI>Enter <strong>Other</strong> to reveal the Other faults table. Pick each defect, enter its Count and Comments, and make those counts add up to Other.</LI>
          <LI><strong>Show all defects</strong> expands the desktop list, while phones show one compact card per record.</LI>
        </UL>
      </>
    ),
  },
  {
    id: "potting-sample-log",
    title: "Potting Sample Log (Coils)",
    group: "Coils",
    keywords: [
      "coils",
      "coil",
      "potting",
      "potting sample",
      "psr",
      "sample log",
      "spec limit",
      "lower limit",
      "upper limit",
      "out of limit",
      "weight",
      "volume",
      "notification list",
      "psr notification",
    ],
    searchText:
      "Potting Sample Log at /coils/potting-sample-log, under Departments > Coils. Click Add entry to open the entry form (a modal on desktop, a full screen on a phone) and record a potting sample's date, volume and weight. The date/time defaults to the current moment each time you open the form and the volume to 125, so a normal sample is just the weight plus Save entry; Cancel backs out without saving anything. The current Lower and Upper Spec Limits show above the table, and any saved sample outside them is flagged in red in the table as Below lower limit or Above upper limit. Saving an out-of-limit sample automatically emails everyone on the Coil PSR Notification List with the entry's date, volume and weight and both spec limits. The email uses the standard ARC layout with no button, and everyone on the list is in To, so Reply all reaches the whole list to discuss it. If the email can't be sent, ARC says so on screen; the sample is saved either way. Manage lists opens the two reference lists: Spec Limits at /coils/potting-limits and the PSR Notification List at /coils/psr-notifications, where you add or remove people by name and email. Both are editable by any signed-in user, the same as the Teradyne reference lists.",
    render: () => (
      <>
        <P>
          <strong>Departments → Coils → Potting Sample Log</strong> (
          <code>/coils/potting-sample-log</code>) records the weight of a
          potting sample and raises the alarm when one falls outside spec.
        </P>
        <H3>Logging a sample</H3>
        <UL>
          <LI>
            <strong>Add entry</strong> opens the entry form — a modal on
            desktop, a full screen on a phone. <strong>Date</strong> is
            pre-filled with the current date and time (refreshed each time you
            open the form) and <strong>Volume</strong> with{" "}
            <strong>125</strong>, so a routine sample is just the{" "}
            <strong>Weight</strong> and <strong>Save entry</strong>.{" "}
            <strong>Cancel</strong> backs out without saving anything.
          </LI>
          <LI>
            The current <strong>spec limits</strong> show in a strip above the
            table, so you can see what you're measuring against before you add
            one.
          </LI>
          <LI>
            The entry appears in the table below immediately. A weight outside
            the limits is shown in red with a{" "}
            <strong>Below lower limit</strong> or{" "}
            <strong>Above upper limit</strong> flag beside it.
          </LI>
        </UL>
        <H3>Out-of-limit alerts</H3>
        <P>
          Saving a sample outside the limits{" "}
          <strong>automatically emails</strong> everyone on the{" "}
          <strong>Coil PSR Notification List</strong>. The email gives the
          entry's date, volume and weight alongside both spec limits, so the
          reader can see how far out it landed without opening ARC. Nothing is
          sent for a sample inside the limits.
        </P>
        <P>
          It uses the standard ARC email layout, with no button because
          everything is in the email. <strong>Everyone on the list is in To</strong>,
          so <strong>Reply all</strong> reaches the whole list to discuss the
          sample. If the email can't be sent, ARC says so on screen; the sample
          is saved either way.
        </P>
        <H3>Manage lists</H3>
        <P>
          The <strong>Manage lists</strong> menu in the page header opens the
          two reference lists behind the log:
        </P>
        <UL>
          <LI>
            <strong>Spec Limits</strong> (<code>/coils/potting-limits</code>) —
            the Lower and Upper Spec Limit used for the flags and the alert
            email. Changing them affects every row on the log, since the flag is
            worked out from the current limits each time the page loads.
          </LI>
          <LI>
            <strong>PSR Notification List</strong> (
            <code>/coils/psr-notifications</code>) — who gets the out-of-limit
            email. <strong>Add person</strong> takes a name and an email
            address; the bin icon removes someone.
          </LI>
        </UL>
        <Tip>
          Both reference lists are editable by{" "}
          <strong>any signed-in user</strong>, the same arrangement as the
          Teradyne reference lists — no admin needed to add a name or nudge a
          limit.
        </Tip>
      </>
    ),
  },
  {
    id: "open-orders-report",
    title: "Open Orders Report Tool",
    group: "Customer Service / Sales",
    keywords: [
      "open orders",
      "open order report",
      "oor",
      "backlog",
      "past due",
      "aging",
      "customer workbook",
      "weekly report",
      "sap extract",
      "repairs",
      "zs1",
      "excel",
      "dashboard",
      "sales",
      "combine",
      "combined report",
      "two accounts",
      "download all",
      "zip",
      "mm/dd/yyyy",
      "date format",
    ],
    searchText:
      "Open Orders Report Tool at /sales/open-orders, under Departments > Customer Service / Sales. The screen opens on the files: the latest master dashboard, then this week's customer workbooks already expanded, with older weeks collapsed beneath. Download any of them straight from ARC, or press Download all above a week's file list to get every customer workbook for that week as one zip. Building the reports is behind a Build this week's reports button below the lists, because most people come here to download rather than to generate. A once-a-week job: export the open orders report out of SAP, upload the xlsx here, and ARC builds a branded master dashboard plus one workbook per customer on the managed report list. Files are written to SharePoint under General/Order Management/OPEN ORDERS on the ALTRONICSALESTEAM site — master dashboards at the top, customer workbooks in a folder per week called Week of YYYY-MM-DD (the Monday), and the raw extract filed in RAW UPLOADS. Download anything from the screen. Every workbook is a single sheet. The master carries every open line in whatever columns and order that week's raw SAP export used — a column SAP adds, drops, or renames week to week shows up (or drops out) the same way — so it can be read against the export side by side. Every date column in both the master/raw table and a customer workbook reads mm/dd/yyyy. Each customer workbook is the same single sheet of their own lines, with one difference: their standard orders are in one table and their repair orders in a separate table below it. Both are styled to the Altronic brand, with the official wordmark on the sheet: black and white, rows banded light grey and white like a table, and a past-due ship date shown in bold. Each customer workbook has a Summary tab and an Open Orders tab carrying their standard orders in one table and their repair orders in a separate table below it. Aging is measured on the Ship Date (our promise) against the run date, in buckets Past due, 0-30, 31-60, 61-90, 90+ and No promise date. Repair orders are identified by the order type or a repair order number, never by the description — a priced REPAIR KIT part is a normal parts order. Money is totalled per currency; no exchange rate is applied. The customer list is managed at /sales/open-orders/customers, where the customer name is the name the file is named after, Active takes somebody off the weekly run without deleting the row, and Import from an extract reads the accounts out of a raw export. Include customer material number is a per-customer flag that adds a Customer Material Number column — the customer's own part number — to that customer's workbook only; it is off by default and the master always carries the column. Where the extract holds two same-named columns, Customer Material Number and Customer material number, ARC combines them into one, preferring the capitalised one and falling back to the other where it is blank; blank in both is blank. If somebody is added after the week has already been built, Build report on their row produces just their workbook from the extract already filed in RAW UPLOADS, into the same week folder and against the same run date as the rest of that week's files, so there is no need to re-run everything. Combine… next to Build report on an active account lets you pick a second account and download one workbook covering both, each on its own tab — a direct download that is never filed in SharePoint and never merges the two accounts' figures. Any signed-in user can run the weekly job, edit the customer list and download the reports, but only an admin can add or remove a customer from the report list. The past-due figure on the reports counts standard orders only and says how many repair lines it excluded. Optional role gating exists (Admin > Open Orders Roles) but is switched off unless a roles list is configured. Re-running a week REPLACES that week's files.",
    render: () => (
      <>
        <P>
          <strong>Departments → Customer Service / Sales → Open Orders Report</strong>{" "}
          (<code>/sales/open-orders</code>) turns the raw SAP open-orders export
          into the reports the team actually sends out: one branded master
          dashboard, and one workbook per customer on the report list.
        </P>
        <P>
          <strong>The screen opens on the files.</strong> The latest master
          dashboard is at the top, this week's customer workbooks are listed
          below it already expanded, and older weeks are collapsed underneath.
          Everything has a <strong>Download</strong> button that saves the file
          straight to your computer. Building a new set is behind the{" "}
          <strong>Build this week's reports</strong> button below the lists —
          most people come here to take a file off the shelf, not to run the
          job.
        </P>
        <P>
          Need all of a week's customer workbooks at once — to file them, or
          send the whole batch on? Expand that week and press{" "}
          <strong>Download all</strong> above the file list to get every
          workbook in that folder as a single zip. Individual{" "}
          <strong>Download</strong> buttons stay on each file too, for the
          common case of sending one customer their own workbook.
        </P>
        <P>
          <strong>It is a once-a-week job, done by a person.</strong> ARC has no
          scheduler — nothing happens until somebody exports the report from SAP
          and uploads it here. The screen says so, and the run date you choose is
          what every aging figure is measured against, so re-running Monday's
          extract on Wednesday still produces Monday's numbers.
        </P>
        <H3>Running it</H3>
        <P>
          Press <strong>Build this week's reports</strong> to open the tool.
          Pick the <strong>run date</strong>, choose the <strong>xlsx</strong> you
          exported, and ARC reads it and shows you what it found — line count,
          how many customers are in the file, how many workbooks it will build,
          and the past-due value — before anything is written. Anything odd is
          listed too: a column ARC doesn't read, lines with no price, more than
          one currency, rows with no ship date.
        </P>
        <P>
          Press <strong>Build</strong>, confirm, and the files go to SharePoint
          under{" "}
          <code>General/Order Management/OPEN ORDERS</code> — the master at the
          top, the customer workbooks in{" "}
          <strong>Week of &lt;Monday&gt;</strong>, and a copy of the extract in{" "}
          <strong>RAW UPLOADS</strong>. Running the same week again{" "}
          <strong>replaces</strong> that week's files rather than piling up a
          second copy, because two workbooks for one customer and one week is
          worse than one that was refreshed.
        </P>
        <P>
          When the run finishes the tool closes itself and the lists refresh, so
          what you're left looking at is the week you just built.
        </P>
        <H3>What's in the reports</H3>
        <P>
          The <strong>master workbook</strong> is one consolidated sheet: every
          open line, in <strong>whatever columns and order that week's raw SAP
          export used</strong>, so you can read the two side by side — a
          column SAP adds, drops, or renames week to week shows up (or drops
          out) here the same way. It's filterable, the header row is frozen,
          and the columns that are worth totalling are totalled at the bottom.
        </P>
        <P>
          Each <strong>customer workbook</strong> is the same single sheet, of
          their lines only, with one difference: their standard orders are in
          one table and their{" "}
          <strong>repair orders in a separate table below it</strong>, each with
          its own totals. Their headline figures — open lines, open value, how
          much is past due — sit on one line under the title. Every column from
          the extract is included, comments as well.
        </P>
        <P>
          Both carry the <strong>Altronic wordmark</strong> and are styled to
          the brand: black and white, rows banded light grey and white like a
          table, and a <strong>past-due ship date shown in bold</strong> rather
          than by colouring the row.
        </P>
        <P>
          <strong>Aging runs on the Ship Date</strong> — our promise — against
          the run date: Past due, 0–30, 31–60, 61–90, 90+, and a bucket of its
          own for anything with no ship date at all. Past-due rows are tinted
          and their date shown in red. Repair orders are usually unpriced in the
          extract, so they add nothing to open value and the sheets say so
          rather than showing a table of zeros. Where an extract carries more
          than one currency, values are totalled per currency — no exchange rate
          is applied.
        </P>
        <H3>The customer list</H3>
        <P>
          <strong>Customer list</strong> (<code>/sales/open-orders/customers</code>)
          is who gets their own workbook. The{" "}
          <strong>customer name here is what the file is named after</strong> —
          SAP truncates its own at 30 characters, so this is the spelling
          customers see. Set a customer to{" "}
          <strong>not active</strong> to take them off the weekly run without
          losing the row, and use{" "}
          <strong>Import from an extract</strong> to pull the accounts out of a
          raw export rather than typing them in.
        </P>
        <P>
          <strong>Include customer material number</strong> adds a{" "}
          <strong>Customer Material Number</strong> column — the customer's own
          part number for our material — to <em>that</em> customer's workbook.
          It is off unless you turn it on, and it only affects the file that
          customer receives: the master always carries the column. Where the
          SAP extract holds the part number in two columns of the same name,
          ARC combines them into one, preferring{" "}
          <code>Customer Material Number</code> and falling back to{" "}
          <code>Customer material number</code> where the first is empty. A
          line with nothing in either is simply blank. If a week's export has
          neither column, the upload warns you and the column is missing from
          those customers' files that week.
        </P>
        <P>
          Added somebody <strong>after</strong> the week was built?{" "}
          <strong>Build report</strong> on their row makes just their workbook,
          from the extract already filed in RAW UPLOADS, into the same week
          folder and against the same run date as everyone else's — so it sits
          alongside the rest of that week rather than being dated today.
        </P>
        <P>
          One recipient holding <strong>two sold-to numbers</strong> for what's
          really one customer? Press <strong>Combine…</strong> next to an
          active account's Build report button, pick the second account, and
          Download combined report builds one workbook with each account on
          its own tab — from the same extract already in SharePoint. This is a{" "}
          <strong>direct download only</strong>: nothing is filed in
          SharePoint, it doesn't touch either account's Active history, and
          the two accounts' figures stay on separate tabs rather than being
          added together.
        </P>
        <P>
          <strong>Only an admin can add or remove a customer</strong> from the
          report list — that decides who receives an external report each week.
          Everyone else can still edit anyone already on it, including setting
          them to <strong>not active</strong>, which takes them off the weekly
          run without removing the row.
        </P>
        <P>
          The <strong>past-due figure</strong> on the reports counts standard
          orders only, and says how many repair lines it left out. Repairs are
          unpriced and on their own workflow, so counting them made the headline
          read far worse than the parts backlog actually is — the late repair
          lines are still there in the table.
        </P>
        <P>
          <strong>Any signed-in user</strong> can run the weekly job, change the
          customer list and download the reports — the same as Visit Reports.
          Optional role gating exists behind{" "}
          <strong>Admin → Open Orders Roles</strong> and can be switched on later
          if the weekly run needs restricting to named people.
        </P>
      </>
    ),
  },
  {
    id: "sales-documentation",
    title: "Sales Documentation",
    group: "Customer Service / Sales",
    keywords: [
      "sales documentation",
      "altronic documentation",
      "main channel",
      "documents",
      "folder",
      "upload",
      "brand guidelines",
    ],
    searchText:
      "Sales Documentation at /sales/documentation, under Departments > Customer Service / Sales: Altronic's documentation folder, Main Channel in the Documents library of the ALTRONICSALESTEAM/AltronicDocumentation SharePoint site, with its whole folder tree. Open folders, create subfolders with New folder, upload files (drag and drop, several at once), edit Word, Excel and PowerPoint files in the browser with Edit in Office, download, rename and delete files and folders. Deleted items go to the site's recycle bin for 93 days. Your SharePoint permissions on the folder decide what you can change.",
    render: () => (
      <>
        <P>
          <strong>Sales Documentation</strong>, under Customer Service / Sales
          in the Departments menu and on the Sales Dashboard, is Altronic's
          documentation folder (Main Channel in the Altronic Documentation
          site's Documents library) inside ARC. Every folder and file in it is
          there, as it is in SharePoint.
        </P>
        <P>
          It works exactly like Supply Chain Files and the SCN Documents
          library: click a folder to go into it, <strong>New folder</strong>{" "}
          makes a subfolder, <strong>Upload files</strong> adds files (or drop
          them on the list), <strong>Edit in Office</strong> opens Word, Excel
          and PowerPoint files in the browser and saves straight back,{" "}
          <strong>Download</strong> saves a copy, and every file and folder has
          Rename and Delete. A deleted item goes to the Altronic Documentation
          site's recycle bin and can be restored for 93 days. What you can
          change is decided by your SharePoint permissions on that folder.
        </P>
      </>
    ),
  },
  {
    id: "application-photos",
    title: "Application Photos",
    group: "Customer Service / Sales",
    keywords: ["application photos", "photos", "pictures", "camera", "take photo", "ipad", "phone", "upload", "folder"],
    searchText:
      "Application Photos at /sales/application-photos, under Departments > Customer Service / Sales: the Sales team's photo storehouse, General/A-Application Photos in the Documents library of the ALTRONICSALESTEAM SharePoint site, with its whole folder tree. Open folders, create subfolders with New folder, upload photos or any file (drag and drop, several at once), download, rename and delete files and folders. On a phone or iPad, Take photo opens the camera and saves the picture straight into the folder you are in, named by the date and time it was taken; Upload files there also lets you pick from the photo library. It opens as a photo gallery: folders as tiles, then a picture of every photo. Click a photo to preview it larger before opening it — Previous and Next (or the arrow keys) step through the folder's files, Open shows the full image in SharePoint, and Download, Rename and Delete are on the preview too. Escape closes it. List switches to the table. Deleted items go to the site's recycle bin for 93 days. Your SharePoint permissions on the folder decide what you can change.",
    render: () => (
      <>
        <P>
          <strong>Application Photos</strong>, under Customer Service / Sales
          in the Departments menu and on the Sales Dashboard, is the Sales
          team's photo storehouse — the A-Application Photos folder in the
          ALTRONICSALESTEAM Documents library (Documents › General), with
          every folder and picture in it.
        </P>
        <P>
          It opens as a <strong>photo gallery</strong>: folders as tiles
          first, then a picture of every photo in the folder. Click a photo
          to <strong>preview</strong> it larger before opening it.{" "}
          <strong>Previous</strong> and <strong>Next</strong> (or the ← →
          keys) step through the folder&apos;s files, <strong>Open</strong>{" "}
          shows the full image in SharePoint, and Download, Rename and Delete
          are on the preview too. Escape closes it. A file that isn&apos;t a
          picture shows a file icon and still opens. <strong>List</strong>{" "}
          switches to the table, and the choice stays as you open folders.
        </P>
        <P>
          Otherwise it works like Sales Documentation: click a folder to go into it,{" "}
          <strong>New folder</strong> makes a subfolder,{" "}
          <strong>Upload files</strong> adds photos (or drop them on the list),{" "}
          <strong>Open</strong> shows a photo in SharePoint,{" "}
          <strong>Download</strong> saves a copy, and every photo and folder
          has Rename and Delete. A deleted item goes to the ALTRONICSALESTEAM
          site's recycle bin and can be restored for 93 days.
        </P>
        <P>
          <strong>On a phone or iPad</strong>, <strong>Take photo</strong>{" "}
          opens the camera. The picture is saved straight into the folder you
          have open, named by the date and time it was taken — for example
          "Photo 2026-10-19 14-52-03.jpg" — so it can be found later. Upload
          files there also lets you choose from the photo library. What you
          can change is decided by your SharePoint permissions on the folder.
        </P>
      </>
    ),
  },
  {
    id: "visit-reports",
    title: "Visit Reports",
    group: "Customer Service / Sales",
    keywords: [
      "visit report",
      "visit reports",
      "calendar",
      "month view",
      "visit calendar",
      "schedule",
      "customer visit",
      "site visit",
      "sales call",
      "rm",
      "rm name",
      "regional manager",
      "customer status",
      "action items",
      "trip report",
      "call report",
      "sales",
      "customer service",
    ],
    searchText:
      "Visit Reports at /sales/visit-reports, under Departments > Customer Service / Sales, backed by the Visit Reports list on the ALTRONICSALESTEAM SharePoint site. A regional manager's record of a customer visit: Customer Name, RM Name, Reason For Visit (Home Office, General Visit, Site Visit, Sales Call, Training), Visit Date, Customer Status (Satisfied, Needs Attention, Issue, Quote Request, Potential New Customer, N/A), Visit Summary, Action Items, Product(s), City and State. Six of those are required: Customer Name, RM Name, Reason, Visit Date, Customer Status and Visit Summary. File one with New Visit Report; everything edits in place on the detail page, or use Edit for a bulk rewrite. Attachments — photos, quotes — can be added once the report is saved, by dragging them onto the Attachments card. The list filters by RM Name, Year, Reason and Customer Status, with an all-fields search, and the filters live in the URL so a filtered view can be shared. There is also a month Calendar view (List / Calendar buttons under the top nav) showing each visit on its day: click a day to file a visit for that date, click a visit to open it, arrows and Today move between months, and the filters carry across. The calendar is desktop and large-tablet only — on a phone the button is hidden and the URL opens the list. Reports cannot be deleted from ARC. Any signed-in user can file and edit.",
    render: () => (
      <>
        <P>
          <strong>Departments → Customer Service / Sales → Visit Reports</strong>{" "}
          (<code>/sales/visit-reports</code>) is the regional managers' record
          of customer visits — who they saw, why, what happened, and what needs
          doing next. It reads and writes the same SharePoint list the team has
          been using, so a report filed here shows up in SharePoint and vice
          versa.
        </P>
        <H3>Filing a report</H3>
        <P>
          <strong>New Visit Report</strong> opens the form. Six fields are
          required, because the list requires them:
        </P>
        <UL>
          <LI>
            <strong>Customer Name</strong> — who you visited.
          </LI>
          <LI>
            <strong>RM Name</strong> — the regional manager. The picker lists
            the current managers plus anyone already on an existing report, so
            an older report keeps the person who actually filed it.
          </LI>
          <LI>
            <strong>Reason For Visit</strong> — Home Office, General Visit,
            Site Visit, Sales Call or Training.
          </LI>
          <LI>
            <strong>Visit Date</strong> — pre-filled with today; pick the day
            of the visit from the calendar.
          </LI>
          <LI>
            <strong>Customer Status</strong> — Satisfied, Needs Attention,
            Issue, Quote Request, Potential New Customer or N/A. This is the
            colour-coded chip on the list, so it's the field that makes a
            customer needing attention findable.
          </LI>
          <LI>
            <strong>Visit Summary</strong> — what happened.
          </LI>
        </UL>
        <P>
          <strong>Action Items</strong>, <strong>Product(s)</strong>,{" "}
          <strong>City</strong> and <strong>State</strong> are optional. Saving
          opens the new report so you can attach anything to it.
        </P>
        <H3>Editing and attachments</H3>
        <P>
          On the detail page everything edits in place — the sidebar's RM,
          date, reason, status, product and location save the moment you change
          them, and Visit Summary and Action Items have their own Edit / Save.
          The <strong>Edit</strong> button at the top opens the full form when
          you'd rather change several things at once.
        </P>
        <P>
          <strong>Attachments</strong> — site photos, a quote, a signed
          document — go on the card at the bottom: drag files onto it, paste a
          screenshot, or use Add file.
        </P>
        <Tip>
          There is no Delete. A visit report is a record of something that
          happened, so correcting one is an edit; removing one has to be done
          in SharePoint deliberately.
        </Tip>
        <H3>The calendar</H3>
        <P>
          A <strong>Calendar</strong> button sits next to <strong>List</strong>{" "}
          under the top nav. It lays the month out as a grid with each visit on
          its day, which is the quick way to see what the team did in a month —
          and where the gaps are.
        </P>
        <UL>
          <LI>
            <strong>Click any day to file a visit for it</strong> — the form
            opens with that date already set.
          </LI>
          <LI>
            <strong>Click a visit</strong> to open the report.
          </LI>
          <LI>
            The arrows move a month at a time and <strong>Today</strong> jumps
            back; the coloured dot on each visit is its Customer Status.
          </LI>
          <LI>
            The filters work exactly as they do on the list, and they travel
            with you when you switch between the two views.
          </LI>
        </UL>
        <Tip>
          The calendar is a <strong>desktop and large-tablet</strong> view. Seven
          columns of visits can't be read on a phone, so the button is hidden
          there and a calendar link opens the list instead.
        </Tip>
        <H3>Finding a report</H3>
        <P>
          The filter bar narrows by <strong>RM Name</strong>,{" "}
          <strong>Year</strong>, <strong>Reason</strong> and{" "}
          <strong>Customer Status</strong>, and the search box matches{" "}
          <em>every</em> field — customer, summary, action items, product, city
          — so searching a product code finds every visit that mentioned it.
          The filters live in the URL, so a filtered view can be bookmarked or
          pasted to someone else.
        </P>
        <P>
          The table shows the newest 150 visits with a{" "}
          <strong>show all</strong> link underneath; filters and the count
          always run over every report, not just the ones on screen.
        </P>
      </>
    ),
  },
  {
    id: "crm",
    title: "CRM Tool",
    group: "Customer Service / Sales",
    keywords: [
      "crm",
      "customer notes",
      "customers",
      "customer contacts",
      "contacts",
      "special pricing",
      "pricing",
      "capacity",
      "csr",
      "kam",
      "customer group",
      "customer type",
      "general notes",
      "compliance notes",
      "sap customer number",
    ],
    searchText:
      "The CRM Tool at /sales/customers, under Departments > Customer Service / Sales, backed by four lists on the salesOrderEntry SharePoint site: Customer Notes, Customer Contacts, Special Pricing and Capacity. Customer Notes is the anchor — open a customer to see their contacts, special pricing and capacity commitments; the other three lists have no screens of their own. A customer carries a name, SAP Customer Number, Old Customer Number, Group (a single choice — Arrow, CAT, CES, Cummins, Jenbacher, Other, Palmero, Perkins, Rolls-Royce, Wartsila, Waukesha), Customer Type (a multi-choice — OEM, AM, IC, Packager, GTI, Panels), a CSR (can be several people) and a KAM (one person), plus General Notes and Compliance Notes. The customer list searches by name and SAP number and filters by Group. Comments on a customer reach only whoever you @-mention — there are no watchers on this list, and no submitter either, so a comment with no mention notifies nobody. Any signed-in user can add, edit or remove a customer, a contact, a pricing entry or a capacity entry.",
    render: () => (
      <>
        <P>
          <strong>Departments → Customer Service / Sales → Customers</strong>{" "}
          (<code>/sales/customers</code>) is the CRM tool — one place to look
          up a customer and see everything Sales tracks about them: contacts,
          special pricing and capacity commitments, all in one page. The{" "}
          <strong>Customers</strong> card on the Dashboard opens here too —
          it describes the tool rather than showing a count, since a
          customer isn't "assigned" the way a task is.
        </P>
        <H3>Customer Notes — the anchor</H3>
        <P>
          The customer list searches by <strong>name or SAP number</strong>{" "}
          and filters by <strong>Group</strong>. Opening a customer shows:
        </P>
        <UL>
          <LI>
            <strong>General Notes</strong> and <strong>Compliance Notes</strong>{" "}
            — each has its own Edit button.
          </LI>
          <LI>
            <strong>Group</strong> (a single choice) and{" "}
            <strong>Customer Type</strong> (pick several) in the sidebar —
            both save the moment you change them.
          </LI>
          <LI>
            <strong>CSR</strong> (can be more than one person) and{" "}
            <strong>KAM</strong> (one person) — also save immediately, the
            same as a task's Assigned field.
          </LI>
        </UL>
        <H3>Contacts, Special Pricing and Capacity</H3>
        <P>
          Three sections further down the page, each scoped to the customer
          you're looking at, each with its own <strong>Add</strong> button:
        </P>
        <UL>
          <LI>
            <strong>Contacts</strong> — a person at the customer: name, email,
            phone, job title and notes.
          </LI>
          <LI>
            <strong>Special Pricing</strong> — a pricing note or agreement,
            with an AI Part Number.
          </LI>
          <LI>
            <strong>Capacity</strong> — a per-part weekly production capacity
            commitment, with the customer's own part number alongside it.
          </LI>
        </UL>
        <P>
          Clicking any row in these three sections reopens the same form for
          editing, with a <strong>Remove</strong> button on it.
        </P>
        <Tip>
          Unlike most comment threads in ARC, a comment on a customer reaches{" "}
          <strong>only the people you @-mention</strong> — there's no Watchers
          column on this list, and no "submitter" the way an EIR or an ECN
          has one. There is no Watch button here either: a comment that
          mentions nobody notifies nobody, so mention the people who need to
          see it, every time.
        </Tip>
      </>
    ),
  },
  {
    id: "sales-pricing",
    title: "Pricing",
    group: "Customer Service / Sales",
    keywords: [
      "pricing",
      "price",
      "price request",
      "pricing request",
      "list price",
      "customer price",
      "distributor discount",
      "gross margin",
      "base gm",
      "target gm",
      "cost",
      "mpg",
      "material price group",
      "comparables",
      "family",
      "added to sap",
      "awaiting sap",
      "new product pricing",
      "new product",
      "worksheet",
      "sub-assembly",
      "bom",
      "csv",
      "quantity breaks",
      "customer quote",
      "sales quote",
      "quotation",
      "price confirmation",
      "pricing roles",
      "requester",
      "pricing manager",
      "pricing admin",
    ],
    searchText:
      "Pricing at /sales/pricing, under Departments > Customer Service / Sales, backed by six lists on the ALTRONICSALESTEAM SharePoint site. Press Tour on the Pricing bar for a guided walk through requesting a price and what happens on the pricing side, with every email. Access comes from the Pricing Roles list: requester, manager or admin, each including the one before, or New Products only, which opens New Product Pricing and nothing else; with no role you have no access. A requester raises a pricing request with New request: the Altronic part number, the SAP part number if known, a description, notes and the customer picked from SAP (optional — leave it blank for a generic request). ARC looks the part up in SAP: if it is there the request is Submitted and the pricing managers are emailed; if not it is Awaiting SAP and the pricing admins are emailed to set it up, and an admin presses Added to SAP to move it on. The first time a manager opens a Submitted request it moves to In Review. The manager sees cost, the distributor discount (SAP's for the material price group, else 34%), and comparables for the same MPG and the same six-digit family (a manager can type the MPG when SAP has none), and types a target GM or a list price; a list worked out from a GM is rounded to the whole dollar, and answers Leave as Contact Factory? Yes or No, which is saved with the price for the requester to see. The customer's discount comes from their customer group — on the part, else on its material price group, else 34% — and comes off the list, beside the distributor discount that sets the list. A requester can enter either part number and ARC looks the part up as they type and fills in the other. The customer is found by sold-to number or by name as you type, and the customer group fills in with it. Pricing it sets Priced and emails the requester and watchers; the requester sees the final price only, never cost or margin. A manager can reopen a priced request; earlier prices are kept in the price history. Requests are cancelled, never deleted. Any role can download a customer PDF of a priced request. New Product Pricing prices a product not yet in SAP from its sub-assemblies and standalone parts, each with an Altronic and an SAP part number: choose sub-assemblies or parts to start with, add components from a CSV (Part Number and/or SAP Part Number, Description, Current Cost, Qty), one at a time or several pasted at once, each looked up in SAP as you type to bring in its description and cost, add parts the same way, one or several at once, attach files to each, comment and watch the worksheet, pull SAP's current cost into any line's base cost, adjust any cost, set overhead, a target GM or list price and up to three quantity breaks. The page is a draft until you Save (the current revision) or Save as new revision (with a note); earlier revisions are read-only. Collapse any sub-assembly, part or own selling price, or all at once, and export the worksheet to Excel. Sell a sub-assembly or part separately to give it its own price and quantity breaks, and keep an SAP comparison of existing parts with their list, cost and base GM as a reference. A Calculator on the Pricing bar gives a quick customer price from COGS (typed, or SAP's current cost and description for an SAP part number, by plant) and a GM or a manual price, with prices at round GMs in 5s from 10 below to 20 above, and copies the results; nothing is saved. Customer Quotes are numbered SQ-YYYY-####-R#, built from worksheets, SAP parts, priced requests and free lines, an SAP part line starting from the customer's group discount, each line showing its SAP part number and an optional customer part number, with the header and lines editable while Draft, with a PDF that never shows cost or margin and New revision for changes after it is sent. Managers and admins only for Customer Quotes; New Product Pricing also for the New Products role. Parts, list prices, customers, discounts and comparables come from SAP; anything SAP doesn't hold is typed.",
    render: () => (
      <>
        <P>
          <strong>Departments → Customer Service / Sales → Pricing</strong>{" "}
          (<code>/sales/pricing</code>) is where Sales asks for a price on a
          part and a pricing manager sets it. It also prices new products that
          aren't in SAP yet and builds customer quotes. The tabs across the top
          are <strong>Requests</strong>, <strong>New Products</strong>,{" "}
          <strong>Customer Quotes</strong> and <strong>Roles</strong> — you
          see only the ones your role can use.
        </P>
        <Tip>
          New to Pricing? Press <strong>Tour</strong> on the Pricing bar: it
          walks you through requesting a price on demo screens, shows what
          the pricing managers do with it, and shows every email that goes
          out along the way.
        </Tip>
        <H3>Who can do what</H3>
        <P>
          Access comes from the <strong>Pricing Roles</strong> list.
          Requester, Manager and Admin each include the one before, and{" "}
          <strong>with no role you have no access</strong>.
        </P>
        <UL>
          <LI>
            <strong>Requester</strong> — raise requests, see every request and
            its final price, comment, watch, attach files and download the
            customer PDF.
          </LI>
          <LI>
            <strong>Manager</strong> — also sees cost, margin, comparables and
            the price history; sets and changes prices; works New Product
            Pricing and Customer Quotes.
          </LI>
          <LI>
            <strong>Admin</strong> — also confirms a part was{" "}
            <strong>Added to SAP</strong> and manages the Roles tab.
          </LI>
          <LI>
            <strong>New Products only</strong> — sees and works New Product
            Pricing worksheets, and nothing else in Pricing: no requests,
            customer quotes or calculator. The Pricing card opens straight on
            New Products.
          </LI>
        </UL>
        <P>
          Cost and margin aren't just hidden on screen: they live on SharePoint
          lists a requester has no permission to open. An ARC admin can manage
          the Roles tab but gets no pricing access from that alone.
        </P>
        <H3>Raising a request</H3>
        <P>
          Press <strong>New request</strong> and enter the{" "}
          <strong>Altronic part number</strong> or the{" "}
          <strong>SAP part number</strong> — whichever you know; ARC looks the
          part up as you type and fills in the other one — plus a description,
          notes and the <strong>customer</strong>. Find the customer by typing
          in <strong>Sold-to #</strong> or <strong>Customer name</strong> and
          picking from the list; the other box and the{" "}
          <strong>Customer group</strong> fill in. The customer is{" "}
          <strong>optional</strong> — leave it blank for a generic request. ARC checks the part in SAP
          again when you submit:
        </P>
        <UL>
          <LI>
            <strong>Found</strong> — the request is <strong>Submitted</strong>,
            SAP's part number and description are filled in, and the pricing
            managers are emailed. You get a receipt.
          </LI>
          <LI>
            <strong>Not in SAP</strong> — the request is{" "}
            <strong>Awaiting SAP</strong> and the pricing admins are emailed to
            set the part up. When they have, an admin presses{" "}
            <strong>Added to SAP</strong> and it moves on to Submitted.
          </LI>
        </UL>
        <P>
          The list opens on the open requests — Awaiting SAP, Submitted and In
          Review — with Priced, Cancelled and All a pill away. The first time a
          manager opens a Submitted request it moves to{" "}
          <strong>In Review</strong>, so you can see somebody has picked it up.
          You can withdraw your own request until it's priced; a request is{" "}
          <strong>cancelled with a reason, never deleted</strong>.
        </P>
        <H3>Setting a price (managers)</H3>
        <P>
          A manager sees the pricing panel on the request: the{" "}
          <strong>cost</strong>, the <strong>distributor discount</strong>{" "}
          (SAP's for the part's material price group, or the standard 34% when
          SAP has none), and two comparison panels — other parts in the{" "}
          <strong>same MPG</strong> and in the <strong>same family</strong>{" "}
          (the first six digits of the Altronic number), each with its average
          base GM. Every figure starts from SAP and can be changed; the price
          history records whether each came from SAP or was typed. When SAP
          has no material price group for the part, type one in the{" "}
          <strong>Material price group</strong> box to compare against that
          group and use its discount; it is saved on the request.
        </P>
        <UL>
          <LI>
            Type a <strong>target GM</strong> and ARC works out the list price,{" "}
            <strong>rounded to the whole dollar</strong>, and shows the margin
            you actually get after rounding. Or type a{" "}
            <strong>list price</strong> and it's used as typed.
          </LI>
          <LI>
            <strong>Base GM</strong> is the margin at the distributor price
            (list less the distributor discount), the same way every
            comparable is measured.
          </LI>
          <LI>
            The <strong>customer discount</strong> comes off the list price to
            give the <strong>customer price</strong>, and is SAP's for the
            customer's group: their discount on this part if SAP has one,
            otherwise on its material price group, otherwise the standard 34%
            (34% too when there's no customer). It sits beside the distributor
            discount, which sets the list price — so the list is the same for
            every customer. Both can be typed over, and the result shows the{" "}
            <strong>customer GM</strong> beside the base GM.
          </LI>
          <LI>
            Answer <strong>Leave as Contact Factory?</strong> Yes or No before
            you set the price — it's required. The answer is saved on the
            request with the price, so the requester sees it, and it's in
            their email.
          </LI>
        </UL>
        <P>
          Pricing it sets the request to <strong>Priced</strong> and emails the
          requester and the watchers. The requester sees the final list,
          discount and customer price — never the cost or margin. A manager
          can <strong>Reopen to re-price</strong> a priced request to change the price;
          every earlier pricing stays in the price history. Once priced,
          anyone can download a <strong>Customer PDF</strong> confirming the
          price.
        </P>
        <Tip>
          SAP data isn't connected to ARC yet. Until it is, you type the cost
          and the customer yourself and there are no comparables — nothing is
          blocked, and the price history records the figures as typed.
        </Tip>
        <H3>New Product Pricing (managers)</H3>
        <P>
          <strong>New Products</strong> prices a product that isn't in SAP yet.
          Start a worksheet with <strong>New worksheet</strong>. A new
          worksheet asks what goes into the product: choose{" "}
          <strong>Add a sub-assembly</strong> or <strong>Add parts</strong>{" "}
          (it can have both). Sub-assemblies and parts each get their own
          section once they have something in them. Each one has an{" "}
          <strong>Altronic part number</strong> and an{" "}
          <strong>SAP part number</strong>, and so does each component.
        </P>
        <UL>
          <LI>
            Add a sub-assembly's components with <strong>Upload CSV</strong>{" "}
            (columns <strong>Part Number</strong> and/or{" "}
            <strong>SAP Part Number</strong>, <strong>Description</strong>,{" "}
            <strong>Current Cost</strong> and <strong>Qty</strong>), with{" "}
            <strong>Add component</strong>, or with <strong>Add several</strong>{" "}
            (paste a column of SAP or Altronic part numbers), or any mix. A file missing a
            column is refused and says which; a bad row is reported and the
            rest import. ARC records when and by whom. Every component can be
            edited or removed.
          </LI>
          <LI>
            <strong>Add part</strong> adds a single part that isn't a
            sub-assembly — looked up in SAP, or typed with its own cost.{" "}
            <strong>Add several parts</strong> takes a pasted list and adds
            each number as a part of its own.
          </LI>
          <LI>
            Type either part number on a new component or part and ARC looks
            it up in SAP as you type — an SAP number as soon as all ten digits
            are in — and fills in the other number, the description and SAP's
            cost as the base cost. A description you typed yourself is kept.
            Pasted numbers are looked up the same way; one SAP doesn't have is
            still added, for you to fill in its description and cost, and one
            already there is skipped. A number SAP couldn't be checked for just
            then stays in the box — press <strong>Add</strong> to try it
            again.
          </LI>
          <LI>
            Press the arrow beside a sub-assembly or part to{" "}
            <strong>collapse</strong> it to one line showing its numbers and
            extended cost; press it again to open it.
          </LI>
          <LI>
            Each line shows its <strong>base cost</strong> (from the CSV, from
            SAP, or typed) beside an <strong>adjusted cost</strong> you can
            type. The adjusted cost is used when set; clear it to go back.
            Totals show both. The <strong>↻</strong> button on a component or
            part pulls SAP's current cost into its base cost and marks it
            SAP; an adjusted cost still overrides it.
          </LI>
          <LI>
            <strong>Uploading again replaces the CSV lines</strong> but keeps
            your adjustments for any part still on the sheet and every
            component you added by hand, and tells you what changed.
          </LI>
          <LI>
            Each saved sub-assembly or part has its own{" "}
            <strong>Files</strong> section; a new revision carries the files
            across.
          </LI>
          <LI>
            The worksheet has its own <strong>comments</strong> (with
            @-mentions) and <strong>watchers</strong>.
          </LI>
        </UL>
        <P>
          Each sub-assembly and part has an optional{" "}
          <strong>Overhead %</strong>, added to its own cost. Then set a target GM,
          a list price, or a{" "}
          <strong>customer price</strong> — the distributor price, from which
          ARC works the list price back — and up to three <strong>quantity breaks</strong> — each a % off list,
          rounded to the dollar, showing the margin at that quantity.
        </P>
        <P>
          <strong>The page is a draft until you save.</strong>{" "}
          <strong>Save</strong> overwrites the current revision;{" "}
          <strong>Save as new revision</strong> asks what changed and keeps the
          current revision exactly as it was. Earlier revisions open
          read-only from the history. ARC asks before you leave with unsaved
          changes. The <strong>Excel</strong> button downloads the worksheet.
          Press the arrow beside a sub-assembly, a part or a row's own selling
          price to fold it to one line; <strong>Collapse all</strong> and{" "}
          <strong>Expand all</strong> fold or open every sub-assembly and part
          at once.
        </P>
        <P>
          <strong>Price calculator.</strong> The <strong>Calculator</strong>{" "}
          button on the Pricing bar (every pricing role) works out a quick
          customer price. Type an SAP part number and, as soon as all 10
          digits are in, it brings in the part's current cost and description
          from SAP — each new number
          replaces the description — and, when the part is stocked at more
          than one plant, pick the plant whose cost you want. Or type the
          cost (COGS) yourself. Then the GM
          you want or a price you have in mind. It shows the customer price,
          its GM and profit — a price worked out from a GM is rounded up to
          the cent, so it never earns less than the GM you asked for — and
          the price at round GMs — 25%, 30%, 35% and so
          on — from 10 points below to 20 above, with your own price in place.{" "}
          <strong>Copy results</strong> puts it all on your clipboard, ready
          to paste into an email or a spreadsheet. Nothing is saved.
        </P>
        <P>
          Colour tells you what a figure is across Pricing:{" "}
          <strong>green</strong> is a selling price (list, customer price,
          margin, breaks and a quote's total), <strong>blue</strong> is
          reference from SAP or comparable parts, and plain boxes are cost.
        </P>
        <P>
          <strong>Sell a sub-assembly or part separately.</strong> Press{" "}
          <strong>Sell … separately</strong> on a row to give it its own price —
          a target GM, a list price or a customer price — and up to three
          quantity breaks. It is priced on one of that row at its own cost and
          overhead, at the worksheet's distributor discount unless you type a
          different one for the row. The product price below is unaffected, so
          one worksheet can price the whole product, a few parts on their own,
          or both. It is saved with the revision, and Customer Quotes can add
          that row as its own line.
        </P>
        <P>
          <strong>SAP comparison</strong> keeps a list of existing SAP parts on
          the worksheet as a reference: type or paste their SAP part numbers
          (a column copied from Excel works) and each shows its list price,
          distributor discount and price, cost and base GM, read from SAP every
          time the page opens. Adding or removing a part is saved straight away.
        </P>
        <H3>Customer Quotes (managers)</H3>
        <P>
          <strong>Customer Quotes</strong> are numbered{" "}
          <code>SQ-2026-0001-R1</code>. Press <strong>New quote</strong> and pick the customer, then add lines from
          a <strong>New Product worksheet</strong>, an existing{" "}
          <strong>SAP part</strong>, a <strong>priced request</strong>, or a{" "}
          <strong>free line</strong> for freight, tooling or NRE. Each line
          shows the discount it is priced at, and you can change it: an SAP
          part starts from the customer's group discount (on the part, else
          its material price group, else 34%); a New Product line starts from
          the worksheet's distributor discount. A line shows its <strong>SAP part number</strong>{" "}
          when it has one, and takes an optional{" "}
          <strong>customer part number</strong>; both print on the PDF.
        </P>
        <UL>
          <LI>
            While the quote is a Draft, the <strong>Edit</strong> button on the
            Customer card changes the customer, contact and validity.
          </LI>
          <LI>
            A worksheet line stays on the revision it was priced from. When the
            worksheet moves on, the line says so and offers{" "}
            <strong>Update to R#</strong>.
          </LI>
          <LI>
            Lines can be changed only while the quote is a{" "}
            <strong>Draft</strong>. Once it's Sent, Won, Lost or Expired, use{" "}
            <strong>New revision</strong>, which copies it to the next R number
            and leaves the sent one as it was.
          </LI>
          <LI>
            The <strong>PDF</strong> shows customer prices, quantities and
            quantity breaks only — never cost, margin, list price or discount.
          </LI>
          <LI>Quotes have comments with @-mentions, watchers and attachments.</LI>
        </UL>
      </>
    ),
  },
  {
    id: "faits",
    title: "FAITs",
    group: "Supply Chain",
    keywords: [
      "fait", "faits", "first article", "first article inspection",
      "inspection", "supplier", "sqe", "sign off", "quality",
      "cmm", "dimensional check", "first pass", "fait alerts",
      "fait notifications", "intake alert", "assign engineer",
      "assigned engineer", "kam", "kam sign off", "hide kam",
      "fait closed alert", "fait status", "change fait status",
      "fait initiator", "fait sidebar", "fait dates",
      "fait sign off", "sign-off chain", "sqe sign off", "eng sign off",
      "kam sign off", "sqe reviewers", "sqe failed", "this is with sqe",
      "this is with eng", "this is with kam", "auto advance status",
      "workflow", "process", "diagram", "flowchart", "notify initiator",
      "oem impact",
    ],
    searchText:
      "FAITs at /supply-chain/faits, under Supply Chain in the Departments menu, backed by the FAIT list on the Altronic Engineering SharePoint site. A First Article Inspection Test tracks a new or changed part from a supplier through inspection and three sign-offs: SQE, Engineering and KAM. A workflow diagram shows the whole process: the initiator raises the FAIT (Open); Supply Chain receives the part and assigns the engineer and KAM, then sends it to SQE; SQE signs off (This is with ENG), or fails it back to the initiator; the engineer signs off (This is with KAM, only when OEM Impact is Yes and a KAM is assigned); the KAM signs off; and ticking Notify Initiator closes the FAIT once every sign-off it owes is Approved. With OEM Impact set to No, no KAM sign-off is owed and the KAM fields are hidden. The list opens on Open FAITs with pills for Open / Closed / All, filters for project, supplier and the stage it is sitting at, and an all-fields search. FAITs are identified by SAP Part Number rather than title. New FAIT asks for the part, supplier, project and what is being requested; inspection results and sign-offs are filled in on the FAIT itself, in five cards - Part, Request, Inspection, Results, Sign-off - each with one Edit button. Yes/No questions are answered by picking Yes or No. The sidebar steers the FAIT in two groups: Workflow (Status picker, sign-off chips, Project picker) and People (initiator, Assigned Engineer, KAM, watchers). Every sidebar control saves the moment it changes - no Save button, no modal. Status moves a FAIT along its workflow: Open, FAIT Part Received, with SQE, with Engineering, with the KAM, Pending EIR Review & Response, Closed. The Assigned Engineer and KAM are pickers - pick a person and they are saved immediately and added as a watcher; clearing one back to Not set does not remove them as a watcher. Initiator is filled in for you with whoever raised the FAIT and is not a picker. Failed First Pass Date and Waived Date are picked from a calendar. A change that cannot be saved says so and the old value comes back; a change that saved but could not be re-read says so and is left where you put it. A FAIT that does not need a KAM sign-off can simply have no KAM assigned - the KAM sign-off chip and fields hide themselves until a KAM is picked. FAITs carry comments with @-mentions, watchers and attachments. Whoever raises one watches it. Raising a FAIT emails Jerrod Waldron, Alexandra Russell and Katie Fleming with the part details; the raiser is left off their own alert. Changing a FAIT's Status emails its watchers and its initiator, engineer and KAM. Closing a FAIT emails everyone watching it plus that same intake list, de-duplicated so nobody gets two. The three sign-offs run as a chain: assigning an engineer or a KAM emails them a heads-up that says no action is required yet; moving a FAIT to This is with SQE emails the configured SQE reviewers (default Jerrod Waldron) asking for the SQE sign-off; approving the SQE sign-off emails the assigned engineer and moves the Status to This is with ENG; approving the Eng sign-off emails the KAM and moves the Status to This is with KAM, but only when a KAM sign-off is needed - with no KAM the chain finishes at the engineer and the FAIT is ready to close. An SQE sign-off set to Failed sends the FAIT back to whoever raised it and does not advance the status. The status moves itself as the sign-offs land; a Status you pick yourself in the same edit wins, re-saving a recorded sign-off asks nobody twice, and editing the sign-offs on a closed FAIT never reopens it. FAITs cannot be deleted from ARC.",
    render: () => (
      <>
        <P>
          <strong>Departments → Supply Chain → FAITs</strong>{" "}
          (<code>/supply-chain/faits</code>) tracks a{" "}
          <strong>First Article Inspection Test</strong> — a new or changed part
          arriving from a supplier, inspected and then signed off by SQE,
          Engineering and the KAM.
        </P>
        <UL>
          <LI>
            The list opens on <strong>Open</strong> FAITs. Filter by project,
            supplier, or the stage it's sitting at, and search across every
            field. The filters live in the address bar, so a filtered view can
            be shared.
          </LI>
          <LI>
            FAITs are identified by <strong>SAP Part Number</strong>, not a
            title — that's how the list has always been kept.
          </LI>
          <LI>
            <strong>New FAIT</strong> asks only for the part, the supplier, the
            project and what's being requested.
          </LI>
        </UL>
        <H3>The workflow at a glance</H3>
        <P>
          A FAIT moves through these steps. Each says who takes it, the status
          it lands in, and who is emailed; the side boxes show where a step can
          go instead. The sections below explain each one in detail.
        </P>
        <FaitWorkflowDiagram />
        <H3>Working one through</H3>
        <P>
          The FAIT itself is five cards — <strong>Part</strong>,{" "}
          <strong>Request</strong>, <strong>Inspection</strong>,{" "}
          <strong>Results</strong>, <strong>Sign-off</strong> — each with one{" "}
          <strong>Edit</strong> button. Press it, change what you need, and
          Save changes; only the fields you touched are written, so quality,
          engineering and the KAM can each fill in their own part without
          overwriting each other.
        </P>
        <P>
          The sidebar is where a FAIT is <em>steered</em>, in two groups.{" "}
          <strong>Workflow</strong> holds the <strong>Status</strong> picker,
          the three sign-off chips and the <strong>Project</strong> picker;{" "}
          <strong>People</strong> holds the initiator, the{" "}
          <strong>Assigned Engineer</strong>, the <strong>KAM</strong> and the
          watchers. Every control there saves the moment you change it — there
          is no Save button and no modal.
        </P>
        <P>
          <strong>Status</strong> moves a FAIT along its own workflow: Open,
          FAIT Part Received, with SQE, with Engineering, with the KAM,
          Pending EIR Review &amp; Response (waiting on an EIR to be answered),
          Closed. Pick the new one and it's written straight away, and everyone
          watching plus the initiator, engineer and KAM are emailed that it
          changed.
        </P>
        <P>
          <strong>Assigned Engineer</strong> and <strong>KAM</strong> are
          pickers in the same sidebar — pick a person and it saves immediately
          and adds them as a watcher, so they hear about comments and status
          changes without anyone having to remember to add them. Clearing one
          back to <strong>Not set</strong> doesn't remove them as a watcher.
        </P>
        <P>
          <strong>Initiator</strong> is filled in for you: it's whoever raised
          the FAIT, and it isn't a picker. Comments, watchers and attachments
          work as they do everywhere else in ARC, and whoever raises a FAIT
          watches it.
        </P>
        <P>
          <strong>Failed First Pass Date</strong> and{" "}
          <strong>Waived Date</strong> are picked from a calendar on the{" "}
          <strong>Results</strong> card, like every other date in ARC.
        </P>
        <Tip>
          If a change can't be saved, ARC says so and puts the old value back.
          The one case that reads differently is a change that <em>did</em>{" "}
          save but couldn't be re-read afterwards — that message says the
          change was saved and asks you to refresh, and the value is left where
          you put it.
        </Tip>
        <Tip>
          A FAIT that doesn't need a KAM sign-off doesn't need anything special
          done to it — just leave <strong>KAM</strong> set to Not set. The KAM
          sign-off chip in the sidebar and the KAM fields on the{" "}
          <strong>Sign-off</strong> card hide themselves whenever there's no
          KAM assigned and no KAM sign-off already recorded. Assigning a KAM
          later brings those fields straight back.
        </Tip>
        <P>
          <strong>Raising a FAIT emails Jerrod Waldron, Alexandra Russell and
          Katie Fleming</strong> — the intake list who pick a new one up —
          with the SAP Part Number, description, supplier and drawing number;
          the person who raised it is left off their own alert, and being on
          that list is not the same as watching the FAIT. Changing a FAIT's{" "}
          <strong>Status</strong> emails its watchers and the people it's
          assigned to (initiator, engineer, KAM) that it changed, and{" "}
          <strong>closing a FAIT also emails that same intake list</strong> —
          the people who were told a new one needed picking up also hear when
          it's finished.
        </P>
        <H3>The sign-off chain</H3>
        <P>
          The three sign-offs run in order — <strong>SQE</strong>, then{" "}
          <strong>Engineering</strong>, then the <strong>KAM</strong> — and
          each one tells the next person it's their turn, so nobody has to
          watch for it.
        </P>
        <UL>
          <LI>
            <strong>Assigning an engineer or a KAM emails them a
            heads-up</strong> that they're on the FAIT, saying plainly that{" "}
            <em>no action is required yet</em>. They're asked for something
            only when the sign-offs reach their stage.
          </LI>
          <LI>
            Moving a FAIT to <strong>This is with SQE</strong> emails the SQE
            reviewers (default Jerrod Waldron) asking for the SQE sign-off.
          </LI>
          <LI>
            Setting <strong>SQE Sign Off</strong> to Approved emails the{" "}
            <strong>assigned engineer</strong> to review it, and moves the
            Status to <strong>This is with ENG</strong> for you.
          </LI>
          <LI>
            Setting <strong>Eng Sign Off</strong> to Approved emails the{" "}
            <strong>KAM</strong> and moves the Status to{" "}
            <strong>This is with KAM</strong> — but only when a KAM sign-off
            is actually needed. With no KAM on the FAIT the chain finishes at
            the engineer and it's ready to close.
          </LI>
          <LI>
            Setting <strong>SQE Sign Off</strong> to <strong>Failed</strong>{" "}
            sends the FAIT back: the Status doesn't advance, the engineer
            isn't asked for anything, and whoever raised it is emailed. Put
            the reason in <strong>SQE Approval Notes</strong>.
          </LI>
          <LI>
            A KAM sign-off is owed only when <strong>OEM Impact</strong> is Yes
            and a KAM is assigned. With OEM Impact set to No, the KAM fields are
            hidden and the chain always finishes at the engineer.
          </LI>
          <LI>
            Ticking <strong>Notify Initiator</strong> on the Sign-off card
            closes the FAIT and tells the initiator — but it won't save until
            every sign-off the FAIT owes is Approved. The last sign-off can be
            in the same save: an engineer can approve and tick Notify
            Initiator together.
          </LI>
          <LI>
            <strong>Closing</strong> a FAIT emails everyone watching it, plus
            the intake list who were told it needed picking up. Nobody on both
            lists gets two emails.
          </LI>
        </UL>
        <Tip>
          The status moves itself as the sign-offs land, so you don't have to
          set it by hand — and re-saving a sign-off that's already recorded
          asks nobody twice. If you do pick a Status yourself in the same
          edit, yours wins. Editing the sign-offs on a closed FAIT never
          reopens it.
        </Tip>
        <Tip>
          FAITs can't be deleted from ARC — a FAIT records an inspection that
          happened. Close it instead.
        </Tip>
      </>
    ),
  },
  {
    id: "gray-market-requests",
    title: "Gray Market Requests",
    group: "Supply Chain",
    keywords: [
      "gray market",
      "grey market",
      "gray market request",
      "gmr",
      "broker",
      "outside distribution",
      "counterfeit",
      "inspection flag",
      "supply chain",
      "vendor",
      "po",
      "purchase order",
      "qty purchased",
      "insp lot",
      "in circuit",
      "final assembly",
      "sign-off",
    ],
    searchText:
      "Gray Market Requests at /supply-chain/gray-market-requests, under Supply Chain in the Departments menu, backed by the Gray Market Request list on the Altronic_PMO SharePoint site. A gray market request tracks a part bought outside normal distribution from the request through purchasing, engineering test, inspection and production sign-off. The list opens on Open requests with pills for Open / Complete / All, filters for Requestor and Testing Required, and an all-fields search. New Request asks only for the Title (the SAP P/N), request date, the part manufacturer (required) and the purchasing details; the Log No. is generated as GMR_YYYY-###. Testing Required is on the form but optional — that call is made later in the workflow, so it can be left Not set; Engineering answers it on the request's Engineering card, where it is the first field and changes through that card's Edit button. Everything else is filled in on the request itself, in five cards — Request, Purchasing, Engineering, Inspection, Production — each card with one Edit button in its header that opens a box holding that stage's fields; Save changes writes only the fields you touched. Requests carry comments with @-mentions, watchers, and attachments. Changing Testing Required or any Engineering or Production field emails Alexandra Russell and the request's watchers with what changed. Whoever raises a request watches it. Raising a request emails Katie Fleming, Alexandra Russell and Glenn Terry — the intake list who pick a new request up — with the assembly number, part manufacturer, vendor and PO details; the person who raised it is left off their own alert, and being on that list is not the same as watching the request. Requests cannot be deleted from ARC.",
    render: () => (
      <>
        <P>
          <strong>Departments → Supply Chain → Gray Market Requests</strong>{" "}
          (<code>/supply-chain/gray-market-requests</code>) tracks a part bought{" "}
          <em>outside normal distribution</em> — from the request, through
          purchasing, engineering test, inspection, and production sign-off.
        </P>
        <P>
          Engineering has its part in the same record — the testing and
          sign-off fields on each request — but the feature itself lives under
          Supply Chain.
        </P>
        <H3>Raising a request</H3>
        <P>
          <strong>New Request</strong> asks only for what's known at the start:
          the <strong>Title</strong> (the SAP P/N), the{" "}
          <strong>request date</strong>, and the purchasing details — vendor,
          quantity, PO number, part numbers. <strong>Part Manufacturer</strong>{" "}
          is required — the request won&apos;t save without it. The{" "}
          <strong>Log No.</strong> (<code>GMR_2026-004</code>) is assigned on
          save; you never type it.
        </P>
        <P>
          <strong>Testing Required</strong> is on the form but optional — that
          call is made later in the workflow, so leave it on{" "}
          <strong>Not set</strong>. Engineering answers it on the request&apos;s{" "}
          <strong>Engineering</strong> card once it&apos;s decided.
        </P>
        <P>
          You're recorded as the requestor and start watching it, so you hear
          about every comment and change from then on.
        </P>
        <P>
          Raising a request also emails <strong>Katie Fleming</strong>,{" "}
          <strong>Alexandra Russell</strong> and <strong>Glenn Terry</strong> —
          the people who pick a new request up — with the SAP P/N,
          part manufacturer, vendor and PO details you filled in. You aren't emailed about your own
          request. Being on that list isn't the same as watching: they press{" "}
          <strong>Watch</strong> on a request to follow its comments and
          changes.
        </P>
        <H3>Working a request</H3>
        <P>
          The request page is the workflow, one card per stage —{" "}
          <strong>Request</strong>, <strong>Purchasing</strong>,{" "}
          <strong>Engineering</strong>, <strong>Inspection</strong>,{" "}
          <strong>Production</strong>. Each card has one{" "}
          <strong>Edit</strong> button in its header: press it and a box opens
          with that stage's fields, change what you need, then{" "}
          <strong>Save changes</strong>. Only the fields you actually touched
          are written, so four teams can fill in their parts without waiting
          for each other or overwriting each other's columns.
        </P>
        <P>
          Changing <strong>Testing Required</strong>, or any field on the{" "}
          <strong>Engineering</strong> or <strong>Production</strong> card,
          emails <strong>Alexandra Russell</strong> and everyone watching the
          request. The email lists each field that changed, old value to new.
          Re-saving a card without changing anything sends nothing, and you
          aren't emailed about your own change. Edits to the Request,
          Purchasing and Inspection cards don't send this email.
        </P>
        <UL>
          <LI>
            <strong>Request Status</strong> and the two dates live in the
            sidebar, along with the watchers. <strong>Testing Required</strong>{" "}
            is the first field on the <strong>Engineering</strong> card, and
            changes through that card&apos;s Edit button.
          </LI>
          <LI>
            <strong>Comments</strong> work exactly as they do on a task or an
            EIR: @-mention someone and they're emailed and added as a watcher.
          </LI>
          <LI>
            <strong>Attachments</strong> — supplier paperwork, photos of the
            part, test results — drag onto the card, paste a screenshot, or use
            Add file.
          </LI>
        </UL>
        <Tip>
          There is no Delete. A request records a part that was actually
          bought, so correcting one is an edit; removing one has to be done
          deliberately in SharePoint.
        </Tip>
        <H3>Finding a request</H3>
        <P>
          The list opens on <strong>Open</strong> — the pills switch to{" "}
          <strong>Complete</strong> or <strong>All</strong>, and each carries
          its count. Filter by <strong>Requestor</strong> or{" "}
          <strong>Testing Required</strong>, and the search box matches every
          field, so a part number, a PO or a vendor all find the request.
        </P>
      </>
    ),
  },
  {
    id: "mrb",
    title: "MRB",
    group: "Supply Chain",
    keywords: [
      "mrb",
      "material review board",
      "nonconforming",
      "non-conforming",
      "nonconformance",
      "reject",
      "rejected material",
      "disposition",
      "scrap",
      "rework",
      "rma",
      "use as is",
      "where caused",
      "vendor",
      "supply chain",
      "scrap cost",
      "quarantine",
    ],
    searchText:
      "MRB — the Material Review Board register — at /supply-chain/mrb, under Supply Chain in the Departments menu, backed by the MRB Data list on the Altronic_PMO SharePoint site. An MRB entry records nonconforming material: the part, how much of it, why it was rejected, where the problem was caused, and what the board decided to do with it. The list opens on Needs disposition — live entries where the disposition is blank or still To be Determined — with tabs for Decided, Archive and All, each carrying its count. Archive holds several thousand rows of history imported from the old Excel workbooks; they are kept so they stay searchable but they are not live entries and nothing there is waiting on a decision. The list leads with the SAP Number and the Altronic Part Number side by side — the field SharePoint calls Old Part Number — so an entry can be found by either. Filter by Vendor, Where Caused, Year or Panel department, and the search box matches every field including the Reason text and the comments. The header line shows the total cost of whatever is on screen. Columns sort and filter like the other registers. On a phone the list is a set of tappable cards rather than a wide table, and the Search and filters panel starts collapsed so the entries fill the screen — it opens on a tap, and opens by itself with a count whenever a filter is already narrowing the list. New Entry asks for the SAP Number, MRB date and Reason; Where Caused and Disposition are optional, and leaving Disposition blank is what puts the entry in the Needs disposition queue. Panel department is a Yes/No that starts at No — set it to Yes when the entry came from the panel department, so those entries can be sorted and filtered in the register and print as their own Panels table in the meeting export. The export can also be Needs disposition only, leaving the Decided section out. Price Per Issue fills itself in as Price Per Unit times Quantity and can be typed over if the invoice disagrees. An entry's detail page reads, with one Edit button per card — Part, Nonconformance, Cost — and Save changes writes only the fields you touched. Archive rows show an extra read-only card with the columns that came from the source workbook, and that card only appears on archive rows. Entries carry attachments, a Discussion thread with @-mentions, and watchers: mentioning someone emails them and starts them watching, and watchers are emailed about later comments. A screenshot pasted into a comment is saved as an attachment. The thread is called Discussion rather than Comments because this list already has a Comments field inside the Nonconformance card, which is a plain notes box on the record that notifies nobody. There is no assignee on this list, so comments reach watchers and anyone mentioned. MRB entries cannot be deleted from ARC.",
    render: () => (
      <>
        <P>
          <strong>Departments → Supply Chain → MRB</strong>{" "}
          (<code>/supply-chain/mrb</code>) is the{" "}
          <strong>Material Review Board</strong> register: nonconforming
          material, why it was rejected, and what was decided to do with it.
        </P>

        <H3>The list opens on what needs deciding</H3>
        <P>
          The default tab is <strong>Needs disposition</strong> — live entries
          where the Disposition is blank, or still <em>To be Determined</em>.
          Those are the ones sitting in a bin waiting on the board.{" "}
          <strong>Decided</strong> holds the rest of the live register,{" "}
          <strong>Archive</strong> holds the imported history, and{" "}
          <strong>All</strong> shows everything. Each tab carries its count.
        </P>
        <Tip>
          <strong>Archive is history, not work.</strong> Several thousand rows
          were imported from the old Excel workbooks when this list was set up.
          They are kept so they stay searchable — nothing in Archive is waiting
          on a decision, and a blank disposition there just means the
          spreadsheet never recorded one. An archive entry is labelled as one
          wherever it appears, including when you reach it from a search or a
          shared link.
        </Tip>

        <H3>Adding an entry</H3>
        <P>
          <strong>New Entry</strong> needs the <strong>SAP Number</strong>, the{" "}
          <strong>MRB Date</strong> and a <strong>Reason</strong> — what was
          wrong with the material. Everything else is optional.{" "}
          <strong>Price Per Issue</strong> fills itself in as Price Per Unit ×
          Quantity as you type; type over it if the invoice says something
          different, and it stops following.
        </P>
        <P>
          <strong>Vendor Name</strong> suggests the names on the Suppliers
          list as you type. Picking one spells the vendor the way the
          supplier&rsquo;s page looks for it, so the entry shows in that
          supplier&rsquo;s <strong>MRB</strong> card. You can still type a
          vendor that isn&rsquo;t on the list. An entry whose vendor matches a
          supplier links to it beside the Vendor Name on the entry&rsquo;s
          page.
        </P>
        <P>
          <strong>Panel department</strong> is a Yes / No that starts at{" "}
          <strong>No</strong>. Set it to Yes when the entry came from the panel
          department, so the panel team&rsquo;s entries can be sorted and
          filtered — in the register&rsquo;s <strong>Panel</strong> column, the{" "}
          <strong>Panel department</strong> filter, and the meeting export. It
          can be changed later on the <strong>Nonconformance</strong> card.
        </P>
        <Tip>
          Leave <strong>Disposition</strong> blank until the board actually
          decides. That is what puts the entry in the{" "}
          <strong>Needs disposition</strong> queue — picking something on the
          way in puts a decision on the record that nobody made.
        </Tip>

        <H3>Recording the decision</H3>
        <P>
          Open an entry and each card — <strong>Part</strong>,{" "}
          <strong>Nonconformance</strong>, <strong>Cost</strong> — has one{" "}
          <strong>Edit</strong> button in its header. Set the Disposition to{" "}
          <strong>Use as is</strong>, <strong>Rework</strong>,{" "}
          <strong>RMA</strong> or <strong>Scrap</strong> and the entry leaves
          the queue. <strong>Save changes</strong> writes only the fields you
          touched.
        </P>
        <P>
          Anyone signed in can add an entry and record a disposition — there
          are no roles on this register.
        </P>

        <H3>Finding things, and the cost</H3>
        <P>
          The list leads with the <strong>SAP Number</strong> and the{" "}
          <strong>Altronic Part Number</strong> side by side, so an entry can
          be found by either. Filter by <strong>Vendor</strong>,{" "}
          <strong>Where Caused</strong>, <strong>Year</strong> or{" "}
          <strong>Panel department</strong>; the search
          box matches every field, so a part number, a failure mode or a
          vendor all find the entry. The line above
          the table totals the cost of everything currently shown, so narrowing
          to one vendor or one year answers &ldquo;what did this cost
          us?&rdquo; directly. Columns sort and filter like the other
          registers. The table fits the screen without scrolling sideways:
          long descriptions and vendor names are shortened (hover one for the
          full text), and on a narrower screen the Altronic Part Number and
          Where Caused columns are hidden — they are still on the entry
          itself and in the export.
        </P>
        <P>
          <strong>On a phone</strong> the list is a set of tappable cards
          rather than a wide table, and <strong>Search and filters</strong>{" "}
          starts collapsed so the entries fill the screen. Tap it to open it —
          and if a filter is already narrowing the list it opens by itself,
          with a count, so you can always see why you are looking at what you
          are looking at.
        </P>

        <Tip>
          On an older entry you may see a warning that Price Per Unit ×
          Quantity doesn&rsquo;t match the stored Price Per Issue. Both figures
          are shown exactly as they are stored — ARC never recalculates an
          existing record. Some imported rows carry partial credits or
          rounding that never followed that rule.
        </Tip>

        <H3>Exporting for the MRB meeting</H3>
        <P>
          Press <strong>Export</strong> at the top of the register before the
          meeting. Pick the <strong>MRB dates</strong> to cover — Last 7 days,
          Last 30 days, This month, This year, or your own From and To — and a
          format: <strong>PDF</strong> to print, or <strong>Excel</strong> to
          sort and filter. The dialog shows how many entries and how much cost
          will go in before you press Export.
        </P>
        <P>
          The export has two sections: <strong>Needs disposition</strong>{" "}
          first, then the entries in those dates that were already{" "}
          <strong>Decided</strong>. Each is oldest first, with a cost total.
          On the PDF the undecided rows leave the Disposition blank, so the
          board&rsquo;s decision can be written in by hand.
          Each section is split into a <strong>Main plant</strong> table and a{" "}
          <strong>Panels</strong> table, using each entry&rsquo;s Panel
          department; in the Excel workbook that is a{" "}
          <strong>Plant</strong> column you can filter on. Pick{" "}
          <strong>Needs disposition only</strong> under What to export to leave
          the Decided section and the Disposition column out and print just
          the backlog.
        </P>
        <P>
          The PDF is laid out to fit on as few pages as it can: dates print as
          mm/dd/yy, the Altronic Part Number column is headed{" "}
          <strong>Old Material</strong>, every column except Reason stays on
          one line, and each row is only as tall as its Reason needs.
        </P>
        <Tip>
          By default every entry still needing a disposition is included,
          even one older than the dates you picked — an undecided entry from
          last quarter is exactly what the meeting should look at. Untick{" "}
          <strong>Include every entry still needing a disposition</strong> to
          keep strictly to the dates. Archive entries are never exported, and
          the export ignores the tab and filters on screen.
        </Tip>

        <H3>Discussion and watchers</H3>
        <P>
          Each entry has a <strong>Discussion</strong> thread at the bottom
          with <strong>@-mentions</strong>, and a <strong>Watchers</strong>{" "}
          list above it. Mentioning someone emails them and adds them as a
          watcher; watchers are emailed about every later comment. You can
          paste or drag a screenshot straight into a comment and it is saved
          as an attachment on the entry.
        </P>
        <Tip>
          The thread is called <strong>Discussion</strong> here, not Comments
          as it is elsewhere in ARC, because this list already has a field
          called Comments. That one — inside the{" "}
          <strong>Nonconformance</strong> card — is a plain notes box on the
          record, and nobody is emailed when you change it. If you want to
          reach someone, use the Discussion thread.
        </Tip>
        <Tip>
          There is no Delete. An MRB entry records material that was rejected
          and what was decided, so correcting one is an edit; removing one has
          to be done deliberately in SharePoint.
        </Tip>
      </>
    ),
  },
  {
    id: "srm",
    title: "SRM Tool",
    group: "Supply Chain",
    keywords: [
      "srm",
      "suppliers",
      "supplier",
      "supplier list",
      "supplier contacts",
      "supplier contact list",
      "supplier issue",
      "supplier issue tracker",
      "supplier issue tracking",
      "core competency",
      "category",
      "sub-category",
      "supplier category",
      "assigned buyer",
      "point of contact",
      "business partner number",
      "bp number",
      "supplier score",
      "supplier performance",
      "supplier logo",
      "logo",
      "company logo",
      "supplier onboarding",
      "medius",
      "sap onboarding",
    ],
    searchText:
      "The SRM Tool at /supply-chain/suppliers, under Departments > Supply Chain, backed by three lists on the Altronic_PMO SharePoint site: Suppliers List, Supplier Contact List and Supplier Issue Tracker. Suppliers List is the anchor — open a supplier to see their contacts and open issues; the other two lists have no screens of their own. A Supplier Onboarding link next to New Supplier opens Medius, Cooper's supplier-onboarding tool for SAP, in a new tab — a plain link today, with no automatic sync back into this list yet. A supplier carries a Company Name, Business Partner Number, Address, Website, Status (Active, Phase Out, Archive, Indirect), a Category (one per supplier, what it mainly supplies), Sub-Categories (the other things it supplies — several allowed; the Sub-Category list is the same whatever the Category, since one Sub-Category belongs under many), an Assigned Buyer, a Point of Contact, Watchers, Notes, Supplier Score, a Primary Supply Focus, a Panels Only Yes/No flag, four performance figures (Supplier Performance Rate, Quality Performance, Logistical Performance and All Deliveries) you can edit from the Edit scores button on the sidebar, and a Logo image when one is on file — Change and Remove links on the detail page let anyone add, swap or remove a supplier's logo (an image under 5MB) without going to SharePoint. The supplier list searches by company name and BP number and filters by Status, Category and Sub-Category; each row shows the supplier's logo when it has one. A supplier's website shows under its name on its page, as a link; with none on file, Add website opens Details. Suppliers are named company first, then BP number (Pulp Packaging – 103124), and listed alphabetically by company. The header's Edit button edits the company name, BP number, address and website; the sidebar's Edit edits Primary Supply Focus, Panels Only, Supplier Score and Supplier Identifier. What does Class mean? under the performance figures explains SAP's A / B / C. A Documents card keeps the supplier's NDA, W-9, Liability Certification, Quality Certifications and Miscellaneous files in the Supplier Documents library in SharePoint. A contact has a Contact Category (Quality, Accounting, Customer Service, Sales, Operations, Shipping, Project Manager, Quoting, Purchasing, General Manager, Administration, General Inbox), shown on its row. Turning on Primary point of contact on a contact's card, or answering Yes when adding one, makes it the supplier's Point of Contact; it is marked Primary contact and listed first. Category, Sub-Category and Contact Category offer whatever choices the lists have in SharePoint. Contacts and Issues each expand into a card on the supplier's page with their own fields, comments, watchers and attachments — the same expandable-card pattern Build Request parts use. Supplier Contacts have no delete on Suppliers or Issues — a supplier is the anchor other records point at, and an issue is closed by resolving it, not removing it; contacts can be removed, though removing needs more SharePoint permission than editing, so if you're refused, set the contact's Status to Not Active instead. Adding a contact asks which supplier it belongs to — prefilled to the supplier whose page you opened it from, changeable before you save, and required, since a contact with no supplier appears on no screen. Any signed-in user can add, edit, comment on and watch a supplier, a contact or an issue.",
    render: () => (
      <>
        <P>
          <strong>Departments → Supply Chain → Suppliers</strong>{" "}
          (<code>/supply-chain/suppliers</code>) is the SRM tool — one place
          to look up a supplier and see everyone and everything tied to them:
          contacts and open issues, all in one page.
        </P>
        <P>
          <strong>Supplier Onboarding</strong>, next to New Supplier, opens{" "}
          <strong>Medius</strong> — Cooper's supplier-onboarding tool for
          SAP — in a new tab. It's a plain link; signing a new supplier up in
          Medius doesn't (yet) create anything here automatically.
        </P>
        <H3>Suppliers List — the anchor</H3>
        <P>
          The supplier list searches by <strong>company name or BP
          number</strong> and filters by <strong>Status</strong>,{" "}
          <strong>Category</strong> and <strong>Sub-Category</strong>. Suppliers are named company
          first, then BP number — <strong>Pulp Packaging – 103124</strong>{" "}
          — and listed alphabetically by company. A row shows the supplier's{" "}
          <strong>logo</strong> when one is on file, and the detail page
          shows it again, larger, next to the name — with{" "}
          <strong>Change</strong> and <strong>Remove</strong> links beneath
          it there, so a logo can be added or swapped without going to
          SharePoint. Pick an image under 5MB; the old one is replaced, not
          kept alongside it. Opening a supplier shows:
        </P>
        <UL>
          <LI>
            The supplier's <strong>website</strong>, under its name — click
            it to open the site in a new tab. With no website on file there
            is an <strong>Add website</strong> link, which opens the
            header's Edit.
          </LI>
          <LI>
            The header's <strong>Edit</strong> button — company name, BP
            number, address and website. The address shows under the name.
          </LI>
          <LI>
            <strong>Notes</strong> — its own Edit button.
          </LI>
          <LI>
            <strong>Status</strong>, <strong>Category</strong> and{" "}
            <strong>Sub-Category</strong> in the sidebar — save the moment
            you change them. A supplier has one <strong>Category</strong>
            (what it mainly supplies) and any number of{" "}
            <strong>Sub-Categories</strong> (the other things it supplies).
            The Sub-Category list is the same whatever the Category, because
            one Sub-Category belongs under many. Both offer whatever choices
            the list has in SharePoint, so a new one Supply Chain adds there
            shows up straight away. Sub-Category is the field that used to be
            called Core Competency.
          </LI>
          <LI>
            <strong>Assigned Buyer</strong>, <strong>Point of Contact</strong>{" "}
            and <strong>Watchers</strong> — also save immediately. Whoever
            you make the Assigned Buyer is added to Watchers too; removing the
            buyer leaves them watching until they press Unwatch.
          </LI>
          <LI>
            You can also set the Point of Contact from a contact: open its
            card and turn on <strong>Primary point of contact</strong>, or
            answer Yes to it when you add the contact. It replaces whoever
            was the Point of Contact before, and turning it off clears it.
            The primary contact is marked <strong>Primary contact</strong>{" "}
            and listed first.
          </LI>
          <LI>
            <strong>Primary Supply Focus</strong>, a{" "}
            <strong>Panels Only</strong> Yes/No flag,{" "}
            <strong>Supplier Score</strong> and{" "}
            <strong>Supplier Identifier</strong> — shown in the sidebar and
            changed with the sidebar's <strong>Edit</strong> button. Panels
            Only can also be set when you first add the supplier.
          </LI>
          <LI>
            Four <strong>performance</strong> figures — Supplier Performance
            Rate, Quality Performance, Logistical Performance and All
            Deliveries. They come from <strong>SAP</strong>, matched on the
            supplier's BP number, with SAP's <strong>A / B / C</strong>{" "}
            class and the year they cover ("From SAP · 2026"). SAP's figures
            can't be edited in ARC. <strong>What does Class mean?</strong>{" "}
            under them opens the key: A is a supplier score of 85% or
            higher, B 70% to 84%, C below 70%.
          </LI>
          <LI>
            When SAP has no figures for a supplier, the scores entered in
            ARC show instead, with an <strong>Edit scores</strong> button
            beneath them. The same happens if SAP can't be read, and the
            panel says why. A figure nobody has recorded reads{" "}
            <strong>Not recorded</strong> rather than 0.
          </LI>
        </UL>
        <P>
          The supplier list shows the same: a <strong>Performance</strong>{" "}
          column and a <strong>Class</strong> column, both sortable. A score
          marked <strong>*</strong> was entered in ARC because SAP has no
          figures for that supplier. Reading SAP needs access to it in
          Fabric; without it, ARC's own scores show and the list says why.
        </P>
        <H3>Contacts and Issues</H3>
        <P>
          Two sections further down the page, each scoped to the supplier
          you're looking at:
        </P>
        <UL>
          <LI>
            <strong>Contacts</strong> — a person at the supplier: name,
            email, phone, <strong>category</strong> (Quality, Accounting,
            Customer Service, Sales, Operations, Shipping, Project Manager,
            Quoting, Purchasing, General Manager, Administration or General
            Inbox — shown on the contact's row), status and notes.
            Adding one asks which{" "}
            <strong>supplier</strong> it belongs to; it comes prefilled to
            the supplier you're looking at, and you can change it before
            saving. It's required — a contact with no supplier shows up
            nowhere.
          </LI>
          <LI>
            <strong>Issues</strong> — a quality or delivery problem, with a
            description, status, severity and a resolution.
          </LI>
        </UL>
        <P>
          Press <strong>Add</strong> to create either, then click any row to
          expand it into its own card — every field edits in place, and each
          card has its own <strong>Watchers</strong>, its own{" "}
          <strong>Attachments</strong>, and its own comment thread, exactly
          like a part on a Build Request. A contact card has a{" "}
          <strong>Remove</strong> button; an issue card doesn't — an issue is
          closed by resolving it, not deleting it.
        </P>
        <Tip>
          <strong>Status</strong> and <strong>Severity</strong> on an issue
          currently only offer placeholder options ("Choice 1", "Choice 2",
          "Choice 3") — Supply Chain hasn't set real values in SharePoint
          yet. The picker will show whatever the list offers once that's
          done.
        </Tip>
        <P>
          Comments on a supplier, a contact or an issue work exactly like a
          task or an EIR: @-mention someone and they're emailed and added as
          a watcher, and every watcher hears about every new comment.
        </P>
        <H3>Documents</H3>
        <P>
          The <strong>Documents</strong> card keeps the supplier's{" "}
          <strong>NDA</strong>, <strong>W-9</strong>,{" "}
          <strong>Liability Certification</strong>,{" "}
          <strong>Quality Certifications</strong> and{" "}
          <strong>Miscellaneous</strong> files. Press <strong>Add</strong>{" "}
          beside one, or drop files on it. Click a file to download it; the
          buttons beside it rename it, move it to another type, or remove it
          (it goes to the SharePoint recycle bin for 93 days).
        </P>
        <P>
          The files are in the <strong>Supplier Documents</strong> library
          in SharePoint: a folder for each supplier ("103832 - Arrow
          Electronics") with a folder for each type inside it. ARC makes the
          folders the first time a file is added, and{" "}
          <strong>Open in SharePoint</strong> opens the supplier's folder.
          SharePoint keeps every version of a file. Who can open the library
          is set in SharePoint; without access, the card says so.
        </P>
        <P>
          <strong>W-9s</strong> hold tax ids, so they're kept apart: in a
          locked <strong>W-9</strong> folder at the top of the library that
          only Supply Chain and Accounting can open, with a folder for each
          supplier inside it. Everyone else sees the W-9 type marked
          restricted, with nothing in it to open or add. Moving a file out of
          W-9 asks first, because it can then be opened by everyone in PMO.
        </P>
        <P>
          <strong>Other attachments</strong>, below it, holds files attached
          to the supplier before the library existed, and files attached to
          comments.
        </P>
        <H3>Quality notifications from SAP</H3>
        <P>
          Below Issues, <strong>Quality notifications</strong> lists the
          vendor complaints raised against the supplier in SAP, matched on
          its BP number: overdue ones first, then open ones, newest first,
          then completed ones. Each shows the notification number, when it
          was created, a description, the material, the PO, the quantity
          and when it's due, and the card says how many are open and
          overdue. The list sorts and filters like any other table.
        </P>
        <P>
          The notifications are read-only in ARC; work them in SAP. SAP's
          copy is reloaded every night, so a change made today shows
          tomorrow. Reading them needs access to SAP data in Fabric, the
          same as the performance figures; without it, the card says so.
        </P>
        <H3>MRB entries for the supplier</H3>
        <P>
          Below Issues, the <strong>MRB</strong> card lists the MRB entries
          that name this supplier, in two tables:
        </P>
        <UL>
          <LI>
            <strong>Caused by the vendor</strong> — entries whose Where
            Caused is Vendor, newest first. These are the ones about the
            supplier's quality.
          </LI>
          <LI>
            <strong>Other categories — for reference</strong> — Handling,
            Operator Error, Documentation, the older unclassified entries and
            any with no category, on this supplier's parts.
          </LI>
        </UL>
        <P>
          Each table says how many entries are live, how many still need a
          disposition and their total cost, and sorts and filters like the
          MRB register. Older entries from the Excel workbooks are marked
          Archive. Click a row to open the entry.
        </P>
        <Tip>
          MRB entries aren't linked to the Suppliers list, so ARC finds them
          by the vendor name: the BP number an older entry starts with
          ("103832 …"), or the supplier's company name, whatever its
          capitals and Inc. or LLC. An entry whose vendor is spelt
          differently won't appear; the card lists the spellings it matched.
          When you add an MRB entry, pick the vendor from the names the
          Vendor Name box suggests and it will show on the right supplier.
        </Tip>
      </>
    ),
  },
  {
    id: "srm-cold-call-log",
    title: "Cold Call Log",
    group: "Supply Chain",
    keywords: [
      "cold call",
      "cold call log",
      "prospective supplier",
      "new supplier",
      "potential supplier",
      "supplier ideas",
      "commodity",
      "trade show",
    ],
    searchText:
      "The Cold Call Log at /supply-chain/cold-call-log — its own card on the Dashboard under Supply Chain, under Departments > Supply Chain, and the Cold Call Log button on the Suppliers list — is part of the SRM tool: a list of suppliers we don't do business with yet, so somebody needing a new source can look there first. Each entry has a Company (required), Website, Commodity (free text — what they make or sell), a Contact Name, Contact Email and Contact Phone, and Notes. New entry adds one; clicking an entry opens it to edit, and Remove takes it off the log after a confirm. Anyone signed in can add, edit and remove entries. The search box covers every field, notes and who added it included; the table sorts by any column, and the Commodity and Added by columns can be narrowed to the values you pick. A website typed without https:// still opens as a link, in a new tab. An entry is not a supplier on the Suppliers List and is not linked to one — when a company becomes a supplier, set it up in Medius (Supplier Onboarding) as usual.",
    render: () => (
      <>
        <P>
          <strong>Departments → Supply Chain → Cold Call Log</strong>{" "}
          (<code>/supply-chain/cold-call-log</code>), also reached from its
          card on the Dashboard and the <strong>Cold Call Log</strong> button
          on the Suppliers list, keeps
          suppliers we don&apos;t do business with yet — a company met at a
          show, or one that called us — so anyone looking for a new source can
          start there.
        </P>
        <UL>
          <LI>
            Each entry has a <strong>Company</strong> (the only required
            field), <strong>Website</strong>, <strong>Commodity</strong> (free
            text — what they make or sell), a <strong>Contact Name</strong>,{" "}
            <strong>Contact Email</strong> and <strong>Contact Phone</strong>,
            and <strong>Notes</strong>.
          </LI>
          <LI>
            <strong>New entry</strong> adds one. Click an entry to edit it;{" "}
            <strong>Remove</strong>, in the same form, takes it off the log
            after you confirm.
          </LI>
          <LI>
            Search covers every field, notes and who added it included. Sort
            by any column; Commodity and Added by can be narrowed to the values
            you pick.
          </LI>
          <LI>
            A website typed as <code>example.com</code> still opens as a link,
            in a new tab.
          </LI>
          <LI>Anyone signed in can add, edit and remove entries.</LI>
        </UL>
        <Tip>
          An entry isn&apos;t a supplier on the Suppliers List and isn&apos;t
          linked to one. When a company becomes a supplier, set it up through{" "}
          <strong>Supplier Onboarding</strong> (Medius) as usual.
        </Tip>
      </>
    ),
  },
  {
    id: "cost-impact-notices",
    title: "Cost Impact Notices",
    group: "Supply Chain",
    keywords: [
      "cost impact",
      "cost impact notice",
      "cost impact portal",
      "cost increase",
      "cost decrease",
      "delta cost",
      "original cost",
      "new cost",
      "time of impact",
      "where used",
      "price increase",
    ],
    searchText:
      "Cost Impact Notices at /supply-chain/cost-impact-notices, under Supply Chain in the Departments menu, backed by the Cost Impact Portal list on the ALTRONICSALESTEAM SharePoint site. Supply Chain raises a notice to tell Sales, Engineering and Purchasing that a purchased part's cost has changed - the original cost, the new cost, the delta SharePoint calculates automatically, and how soon the change bites (Immediate, Near Future under 6 months, or Future 6+ months). New notice asks for the part, the original and new cost, time of impact and where the part is used; supplier, SAP number, old part number, MPN, EAU and BP reference are optional. The notice itself is four cards - Part, Cost and Impact, Where Used, Notes - each with one Edit button. Raising a notice emails a fixed list - Keith Brooks, Ray White, David Bell, Matthew Traina, Mark Balent and Katie Fleming by default - so somebody always hears about a cost change the moment it is raised. Comments reach only the person who raised the notice and anyone you @-mention - this list has no watchers. Cost impact notices cannot be deleted from ARC.",
    render: () => (
      <>
        <P>
          <strong>Departments → Supply Chain → Cost Impact Notices</strong>{" "}
          (<code>/supply-chain/cost-impact-notices</code>) is how Supply Chain
          tells Sales, Engineering and Purchasing that a purchased part's cost
          has changed — the original price, the new price, the delta, and how
          soon it bites.
        </P>
        <UL>
          <LI>
            The list searches by part, supplier or SAP number, and filters by{" "}
            <strong>Time of Impact</strong>.
          </LI>
          <LI>
            <strong>Delta Cost</strong> is calculated automatically — you never
            type it. It shows as a chip: red for an increase, green for a
            decrease.
          </LI>
          <LI>
            <strong>New notice</strong> asks for the part, the original and
            new cost, time of impact, and where the part is used — the four
            SharePoint requires. Supplier, SAP number, old part number, MPN,
            EAU and BP reference can be filled in later.
          </LI>
        </UL>
        <H3>Working one through</H3>
        <P>
          A notice is four cards — <strong>Part</strong>,{" "}
          <strong>Cost &amp; Impact</strong>, <strong>Where Used</strong> and{" "}
          <strong>Notes</strong> — each with one <strong>Edit</strong> button.
          Only the fields you touch are saved.
        </P>
        <P>
          <strong>Raising a notice emails a fixed list</strong> — Keith
          Brooks, Ray White, David Bell, Matthew Traina, Mark Balent and Katie
          Fleming by default — so somebody always hears about a cost change
          the moment it's raised. Being on that list isn't the same as
          watching the notice.
        </P>
        <Tip>
          Unlike most comment threads in ARC, a comment here reaches{" "}
          <strong>only the person who raised the notice and anyone you
          @-mention</strong> — there's no Watchers column on this list, the
          same rule ECNs use.
        </Tip>
        <Tip>
          Cost impact notices can't be deleted from ARC — a notice records a
          cost change and who was told about it. A superseded one is a new
          notice, not a correction to the old one.
        </Tip>
      </>
    ),
  },
  {
    id: "scns",
    title: "SCNs (Supply Chain Notices)",
    group: "Supply Chain",
    keywords: [
      "scn",
      "scns",
      "supply chain notice",
      "scn dashboard",
      "scn documents",
      "documents library",
      "obsolete",
      "obsolescence",
      "obs",
      "phase out",
      "eecr",
      "end of life",
      "last time buy",
      "ltb",
      "lts expires",
      "ltb expires",
      "old number",
      "preliminary reviews",
      "secondary review",
      "project status",
      "sign-off status",
      "approval status",
    ],
    searchText:
      "SCNs at /supply-chain/scns, under Supply Chain in the Departments menu, backed by the SCN Dashboard list on the ALTRONICSALESTEAM/SCN SharePoint site. A Supply Chain Notice records a product or part being obsoleted (OBS), phased out, an EECR, or a plain notification. The list searches every field, has SCN Status pills with counts, Category and Year filters, and sortable, filterable column headers; on a phone it is a card list. New SCN asks for Product, Description and Approval Status (required) plus Category, Project Reference, Assigned to, Owner, Customer, Old Number, SAP Number and Part Description; the SCN# is numbered automatically and the year is filled in for you. An SCN is four cards - Notice, Parts, Review, Outcome - each with one Edit button; the Review card has three checklists, Preliminary Reviews, Secondary Review and Project Status. The sidebar has SCN Status, Approval Status, Project Reference (picked from Engineering projects), Engineering task (picked from Engineering tasks), Assigned to, Owner, Watchers, Raised by and Year. Comments, @-mentions, pasted screenshots and attachments all work the usual way; whoever raises an SCN, is assigned to it or owns it watches it automatically. SCNs cannot be deleted - set SCN Status to Cancelled instead. The Documents button opens the SCN Documents library: browse folders, create a new folder, upload files (drag and drop, several at once), edit Word Excel PowerPoint files in Office for the web, download, open in SharePoint, rename and delete files and folders. A deleted item goes to the SCN site's SharePoint recycle bin, restorable for 93 days.",
    render: () => (
      <>
        <P>
          <strong>Departments → Supply Chain → SCNs</strong>{" "}
          (<code>/supply-chain/scns</code>) is the register of Supply Chain
          Notices — one SCN per product or part that is being{" "}
          <strong>obsoleted</strong> (OBS), <strong>phased out</strong>, raised
          as an <strong>EECR</strong>, or simply notified. It opens from the
          SCNs card on the Dashboard's Supply Chain section too.
        </P>
        <UL>
          <LI>
            The <strong>search box</strong> covers every field — type a part
            number, a product, a customer or a word from the description.
          </LI>
          <LI>
            The <strong>status pills</strong> narrow the list to one SCN
            Status (WIP, CLOSED, Cancelled, On Hold, LTB in process, Customer
            Phase Out). The counts are always over the whole list.
          </LI>
          <LI>
            Filter by <strong>Category</strong> (OBS, PHASE OUT, EECR,
            Notification) and by <strong>Year</strong>.
          </LI>
          <LI>
            Click a <strong>column header's label</strong> to filter on its
            values, and its <strong>arrow</strong> to sort — the same headers
            as every other list in ARC. The list opens newest SCN# first.
          </LI>
          <LI>
            On a phone the list is a stack of cards rather than a table.
          </LI>
        </UL>
        <H3>Raising an SCN</H3>
        <P>
          <strong>New SCN</strong> asks for the <strong>Product</strong>, a{" "}
          <strong>Description</strong> and an <strong>Approval Status</strong>{" "}
          (Approved or Denied) — those three are required. Category, Assigned
          to, Owner, Customer, Old Number, SAP Number and Part Description can
          be filled in now or later. The <strong>SCN#</strong> is assigned
          for you (the form shows the number it will get), the Year is filled
          in from it, and a new SCN starts as <strong>WIP</strong>. A
          half-written form survives navigating away.
        </P>
        <H3>Working one through</H3>
        <P>
          An SCN is four cards — <strong>Notice</strong> (product, category,
          description, customer), <strong>Parts</strong> (old number, SAP
          number, drawing number, part description, ECN),{" "}
          <strong>Review</strong> and <strong>Outcome</strong> (final
          disposition, sales history, LTS and LTB expiry dates, notes) — each
          with one <strong>Edit</strong> button. Only the fields you change
          are saved.
        </P>
        <P>
          The <strong>Review</strong> card carries three checklists you tick
          as the work is done: <strong>Preliminary Reviews</strong> (master
          list, price list, where used, service team),{" "}
          <strong>Secondary Review</strong> (service, master list, price list,
          sales history) and <strong>Project Status</strong> (immediate,
          analysis, inventory management and final obsolescence phases). The
          card also holds the <strong>Sign-off status</strong> — the name of
          whoever signed it off, as typed — and a Fixture Review date.
        </P>
        <P>
          The sidebar holds the <strong>SCN Status</strong> and{" "}
          <strong>Approval Status</strong> (each saves as soon as you pick),{" "}
          <strong>Assigned to</strong> and <strong>Owner</strong> (both can
          hold more than one person), the <strong>Watchers</strong>, who
          raised it and its Year.
        </P>
        <P>
          The sidebar is also where an SCN is tied to Engineering. Pick its{" "}
          <strong>Project Reference</strong> from Engineering&apos;s project
          references, and its <strong>Engineering task</strong> from
          Engineering&apos;s tasks — each saves as soon as you pick and gives
          you a link straight to that project or task. An older SCN that
          pointed at a Planner board still shows that Planner link until you
          pick an Engineering task for it.
        </P>
        <H3>Watching, comments and attachments</H3>
        <UL>
          <LI>
            Whoever raises an SCN, is assigned to it or owns it{" "}
            <strong>watches it automatically</strong>. Anyone else presses{" "}
            <strong>Watch</strong>, or is added from the Watchers field.
          </LI>
          <LI>
            Comments work as everywhere in ARC — <strong>@-mention</strong>{" "}
            someone to pull them in (they start watching too), and a
            screenshot pasted into a comment is saved as an attachment on the
            SCN.
          </LI>
          <LI>
            The <strong>Attachments</strong> card holds the SCN's files —
            quotes, supplier letters, drawings. Drop a file on it or press
            Add file.
          </LI>
        </UL>
        <Tip>
          SCNs can't be deleted from ARC — a notice is a controlled record of
          what was decided about a part. One that no longer applies gets its{" "}
          <strong>SCN Status set to Cancelled</strong>, which keeps the
          history and takes it out of the working set.
        </Tip>
        <H3>Supply Chain Files</H3>
        <P>
          <strong>Supply Chain Files</strong>, under Supply Chain in the
          Departments menu and on the Supply Chain Dashboard, is the team's
          shared folder (General / Supply Chain Files on the Altronic_PMO
          site) inside ARC. It works exactly like the SCN Documents library
          below: click a folder to go into it, <strong>New folder</strong> makes
          a subfolder, <strong>Upload files</strong> adds files (or drop them
          on the list), <strong>Edit in Office</strong> opens Word, Excel and
          PowerPoint files in the browser and saves straight back, and every
          file and folder has Rename and Delete. A deleted item goes to the
          Altronic_PMO site's recycle bin and can be restored for 93 days.
          What you can change is decided by your SharePoint permissions on
          that folder.
        </P>
        <H3>The SCN Documents library</H3>
        <P>
          The <strong>Documents</strong> button — on the SCNs list and on every
          SCN — opens the SCN site's Documents library inside ARC. Click a
          folder to go into it, and use the path above the list to come back
          up; the address keeps the folder, so you can bookmark or share it.{" "}
          <strong>New folder</strong> makes a subfolder where you are (Enter
          creates it, Escape cancels). <strong>Upload files</strong> adds one
          or several files — or drop them onto the list — and shows each
          file's progress; a file with the same name as one already there is
          saved alongside it with a number added, never over it.{" "}
          <strong>Edit in Office</strong> opens a Word, Excel or PowerPoint
          file in Office for the web, and your changes save straight back to
          the folder; other files have <strong>Open</strong> instead, and every
          file has a Download button. <strong>Open in SharePoint</strong>{" "}
          takes you to the folder you're in.
        </P>
        <P>
          Every file and folder has a <strong>Rename</strong> and a{" "}
          <strong>Delete</strong> button. Rename selects the name without its
          extension, so typing keeps the <code>.docx</code> or{" "}
          <code>.xlsx</code>; it warns you if you change the extension, since
          that can stop the file opening, and it won't let you use a name
          something else in that folder already has. Delete asks you to
          confirm; for a folder that still has things in it, it says how many
          and you type the folder's name to confirm. A deleted file or folder
          (with everything in it) goes to the SCN site's{" "}
          <strong>recycle bin</strong> in SharePoint, where it can be restored
          for 93 days.
        </P>
      </>
    ),
  },
  {
    id: "insourcing-quotes",
    title: "Insourcing Quotes",
    group: "Supply Chain",
    keywords: [
      "quotes",
      "quote",
      "insourcing",
      "quoting",
      "final assembly",
      "assemblies",
      "line items",
      "material",
      "labor",
      "alternates",
      "alternate",
      "lead time",
      "manufacturer",
      "customer reference",
      "customer notes",
      "linked task",
      "cost",
      "margin",
      "gross margin",
      "target gm",
      "sap part number",
      "overhead",
      "quantity breaks",
      "price breaks",
      "manual price",
      "budgetary",
      "quote pdf",
      "ic quotes",
      "revision",
      "new rev",
      "customer code",
      "quote roles",
      "viewer",
      "quoter",
      "manager",
    ],
    searchText:
      "Insourcing Quotes at /sales/quotes, under Departments > Supply Chain (listed there for now). It takes the final cost of each part being quoted and turns it into a selling price, and is where Sales, Engineering, Supply Chain and Operations discuss the quote. Each line carries its final Material cost, Labor cost and Overhead as a percent of material (18% unless you change it); the line's target gross margin prices it from that total cost, with up to three quantity breaks and an optional manual price. A Customer reference / description prints on the quote and shows in the quotes list. A Customer type (Cooper, Arcline or External) is set on the quote and never prints. Each line can carry the customer's target price and estimated EAU, and the target is in USD or EUR (EUR converted at a changeable EUR → USD rate, 1.12 by default); the Target & volume card shows each part on its own — our price against its target, a year's revenue at its EAU, its GM and GM in dollars (quoters and managers) — and a free-text Project context; none of it prints. Statuses come from the SharePoint list (Labor/Component quotes in process, Ready to quote, Sent, Won, Lost, Expired and the Waiting on… statuses); a new quote has none. A Status note says where a quote stands and an Assigned person says who is working it (and is emailed when assigned); neither prints. Each line can carry an MOQ / Mult, Line notes and a notes table (to itemize an NRE charge, say), and the quote a Lead time and the Customer data revision; all four print. The quotes list shows Annual Revenue. The PDF leads each line with the customer's part number. Each quote has a Project folder in General/IC Quotes — create and name it from the quote or link an existing one, then open and create subfolders and upload files in the quote; every rev shares it. The customer's notes from the customer list show on each of their quotes but never print. Link a quote to an Engineering or Operations task and project in the right-hand panel. An Alternates table — a designator per row, up to three options, each a manufacturer, its part number and lead time, plus the reason for choosing the alternate — typed or pasted from Excel, prints on its own page of the PDF under Alternate 1, 2 and 3. SAP part numbers are entered as ####-####-## (10 digits), formatted as you type. Quote numbers look like IQ-COO-0042-R1: the customer code, a running number and the rev. Three roles on the Quote Roles list: viewer (sees quotes and sell prices, comments, attaches), quoter (sees cost and margin, creates and edits quotes and lines, links tasks, new revs, generates the PDF), manager (also sets Won, Lost or Expired, creates customers and manages roles). No role means no access. Viewers can't see cost or margin on screen, but that is not a security boundary. New revision keeps what was sent; editing updates the current rev in place and asks first if it was Sent. Generate the customer PDF locally; it names you, whoever generates it, as Prepared by. Save PDF to folder writes it to General/IC Quotes on the Altronic_PMO site, and Saved PDFs on the quote lists every one saved for any rev. Budgetary text, quote notes, the customer reference and the Alternates table print on the customer's quote; comments, attachments, customer notes, cost and margin never do.",
    render: () => (
      <>
        <P>
          <strong>Departments → Supply Chain → Insourcing Quotes</strong>{" "}
          (<code>/sales/quotes</code>) takes the final cost of each part being
          quoted — material, labor and overhead — and turns it into a selling
          price. It is also where Sales, Engineering, Supply Chain and
          Operations discuss the quote and agree it, beside the customer's
          data package, ending in a PDF quote for the customer. Customers never
          use the tool; they only receive the PDF.
        </P>
        <H3>Who can use it — the three roles</H3>
        <P>
          Access comes from the <strong>Quote Roles</strong> list, not from
          your department. If you are not on it, the Insourcing Quotes card and
          menu entry don't appear at all — ask a quote manager to add you.
        </P>
        <UL>
          <LI>
            <strong>Viewer</strong> — sees quotes, their lines and the selling
            and break prices, and can comment, watch and attach files.
          </LI>
          <LI>
            <strong>Quoter</strong> — everything a viewer can do, plus sees
            and edits material, labor, overhead and margin, creates and edits
            quotes and their lines, links tasks and projects, makes new revs,
            and generates the PDF. Whoever enters labor (for example
            Operations) needs the Quoter role.
          </LI>
          <LI>
            <strong>Manager</strong> — everything a quoter can do, plus sets a
            quote to <strong>Won</strong>, <strong>Lost</strong> or{" "}
            <strong>Expired</strong>, creates and edits customers, and manages
            the roles list (<strong>Roles</strong> tab). An ARC admin can also
            manage the roles list, but being an admin doesn't give you access
            to quotes.
          </LI>
        </UL>
        <Tip>
          A viewer doesn't see cost, overhead, target GM or margin anywhere on
          screen — but that only hides them in ARC. The figures are still in
          the SharePoint list, and the real protection is who SharePoint lets
          read it. Don't rely on the viewer role to keep cost confidential.
        </Tip>
        <H3>Creating a customer</H3>
        <P>
          The <strong>Customers</strong> tab lists everyone ARC quotes to. Only
          a manager adds or edits one. When you type the name, ARC proposes a
          short <strong>customer code</strong> (for example <code>COO</code>)
          from the first meaningful word. If that code is taken, ARC shows you
          and offers the next few to choose from, or you can type your own — it
          never quietly adds a digit, because a clash often means the customer
          already exists. ARC also warns you if a customer with a similar name
          is already on the list.
        </P>
        <P>
          The code is fixed once the customer is created. Renaming the
          customer later changes neither its code nor any quote number. A
          customer you no longer quote to is <strong>retired</strong>, never
          deleted, because its quotes still point at it. Retiring is the
          customer&apos;s <strong>Status</strong> in its Edit form (Active /
          Retired), and a manager can switch it either way at any time. Every
          customer stays on the customer list, retired ones marked Retired. A
          retired customer isn&apos;t offered on New quote, which names the
          retired customers it leaves out. Leave a customer Active while you wait for
          their SAP number. A quoter who needs a
          new customer picks from the existing ones and asks a manager to add
          it.
        </P>
        <P>
          A customer's <strong>Customer notes</strong> — payment terms, who
          quotes go to, how they want lengths quoted — show on every quote for
          that customer, and under the customer picker when you start a new
          one. They are internal and never print.
        </P>
        <H3>Creating a quote</H3>
        <P>
          Press <strong>New quote</strong>, pick the customer, and fill in the
          contact, how many days the quote is valid (30 by default) and
          whether it is <strong>budgetary</strong>. Add a{" "}
          <strong>Customer reference / description</strong> — the customer's
          RFQ number, or a few words on what is being quoted. It prints on the
          quote under the customer, and shows in the quotes list, where the
          search finds it too. Pick the <strong>Customer type</strong> —
          the choices are the ones set on the SharePoint list (Cooper, Arcline
          and External today); it is internal and never prints. The Status
          and Customer type choices always match SharePoint's list. The
          quotes list shows it in its own column, and the{" "}
          <strong>Customer type</strong> filter narrows the list to one type
          (or to quotes with none set). The{" "}
          <strong>Customer data revision</strong> — the revision of the
          customer's drawing or data you priced from — and the quote's{" "}
          <strong>Lead time</strong> (for example "6–8 weeks ARO") both print
          on the quote. ARC
          numbers it for you —{" "}
          <code>IQ-COO-0042-R1</code> is customer code COO, quote 42, rev 1.
          The running number is shared by every customer, so two quotes can
          never get the same number. A new quote starts with{" "}
          <strong>no status</strong>.
        </P>
        <H3>Status</H3>
        <P>
          The <strong>Status</strong> panel offers the statuses on the
          SharePoint list: <strong>Labor/Component quotes in process</strong>,{" "}
          <strong>Ready to quote</strong>, <strong>Sent</strong>, <strong>Won</strong>,{" "}
          <strong>Lost</strong>, <strong>Expired</strong>,{" "}
          <strong>Waiting on labor</strong>, <strong>Waiting on customer</strong>,{" "}
          <strong>Waiting on material quotes</strong>,{" "}
          <strong>Revisiting COGS</strong> and{" "}
          <strong>Engineering Task in process</strong>. A status added there
          shows up in ARC with no update. Quoters move a quote between the
          working statuses; only a manager sets or leaves Won, Lost or Expired.
          A quote from before Draft was removed keeps showing Draft until
          someone picks another status. The quotes list has a pill for each
          status, and <strong>No status</strong> while any quote has none.
        </P>
        <P>
          Under the status buttons, the{" "}
          <strong>Status note</strong> says where the quote stands in your own
          words — "waiting on the harness labor", say. Type it and press Enter
          or click away to save. It shows under the status in the quotes list,
          the search finds it, and it never prints.
        </P>
        <P>
          <strong>Assigned</strong>, in the right-hand panel, is who is working
          the quote. Pick a person and they are emailed that the quote is
          theirs, and added as a watcher. If you replace someone, they're
          told they've been unassigned. Clearing it doesn't remove anyone as a
          watcher. It is internal, and the
          quotes list has an Assigned column you can sort and filter by.
        </P>
        <H3>Adding lines</H3>
        <P>
          A quote holds one or more <strong>line items</strong> — the parts the
          customer would buy. Press <strong>Add line</strong> and enter the
          customer's part number and, if it has one, the{" "}
          <strong>Altronic Part Number</strong> — it's optional, but a line
          needs one of the two. Then the SAP part number, a description, the
          quantity quoted, and the part's <strong>final</strong> cost of one.
          A line can also carry an <strong>MOQ / Mult</strong> (minimum order
          quantity and order multiple, typed as you want it printed — "100 /
          25", say) and <strong>Line notes</strong>; both print under its
          description on the customer's quote. Under the notes,{" "}
          <strong>Add a table</strong> itemizes something like an NRE charge:
          it starts with Item and Amount columns, which you can rename, and you
          can add up to four columns and twenty rows — or copy cells in Excel
          and paste them into any cell. The table prints under the line, and
          doesn't change the line's price or the quote total. A
          line is shown by the customer's part number first:
        </P>
        <UL>
          <LI>
            <strong>Material</strong> — what the material for one costs.
          </LI>
          <LI>
            <strong>Labor</strong> — what building one costs. It can be left
            blank and filled in later by whoever owns it; blank counts as
            nothing.
          </LI>
          <LI>
            <strong>Overhead</strong> — a percent of the material cost, 18% on
            a new line unless you change it.
          </LI>
        </UL>
        <P>
          Then set the line's <strong>target gross margin</strong>, up to three
          quantity breaks, and an optional manual price. A new break starts at
          the quantity quoted and each further one steps up by it (quoted 100:
          100, 200, 300) — change any of them. The form shows the
          material, overhead, labor and total cost, and the price they give.
        </P>
        <P>
          SAP part numbers are entered as <strong>####-####-##</strong> — ten
          digits, like 1003-0114-40. The dashes go in as you type, and a SAP #
          that isn't ten digits won't save. Leave it blank if the part has no
          SAP number yet.
        </P>
        <P>
          The worksheet shows each line with its price, quantity quoted,
          Subtotal and quantity breaks, and underneath, for quoters and
          managers, its material, overhead, labor, total cost, target gross
          margin, price, the margin actually achieved, and markup. Lines can be
          removed while you build the quote. Discuss a line in the
          quote's <strong>Discussion</strong>, and keep supplier quotes and
          drawings in the quote's attachments.
        </P>
        <P>
          Each line also takes the customer's <strong>target price</strong> for
          one and their <strong>estimated EAU</strong> (estimated annual usage,
          units a year). Both are optional and internal — they never print.
        </P>
        <P>
          The target is in <strong>USD</strong> or <strong>EUR</strong> —
          pick which beside it. In EUR, the <strong>EUR → USD rate</strong>{" "}
          appears — 1.12, the 2026 average, unless you change it — and the form
          shows what the target comes to in dollars. The line keeps the rate it
          was converted at, so changing the rate on a new line never changes
          an older one.
        </P>
        <H3>Target &amp; volume</H3>
        <P>
          The <strong>Target &amp; volume</strong> card, right under the quote details,
          shows <strong>each part on its own</strong> — every line with a
          target or an EAU set, led by the customer's part number. For each
          part: its target (and the euros it came from, if given in euros),
          our price, how much above or below the target in dollars and
          percent, its EAU, and what a year at that EAU is worth in revenue.
          Our price is the line's unit price at its quoted quantity, the same
          price as its Subtotal. Quoters and managers also see each part's GM %
          and GM in dollars a year. The parts are not added up; a line with no
          target or EAU isn't shown, and the card says how many.
        </P>
        <P>
          The <strong>Project context</strong> at the bottom of the card is a
          free-text note on the project — who it's for, why, the timing. A
          quoter or manager writes it with <strong>Edit</strong>. Everyone can
          read it; it never prints.
        </P>
        <Tip>
          Quotes built before 29 October 2026 broke a final assembly into
          components. ARC no longer shows those components — open the line and
          enter its final material and labor cost to price it again.
        </Tip>
        <H3>Project folder</H3>
        <P>
          Each quote can have a <strong>project folder</strong> in{" "}
          <strong>General / IC Quotes</strong> on the Altronic_PMO site, shown
          in the <strong>Project folder</strong> card above Attachments. A
          quoter or manager names it — the quote number is filled in to start
          with — and presses <strong>Create folder</strong>, or uses{" "}
          <strong>Link an existing folder</strong> to pick one already in IC
          Quotes. Every revision of the quote shares the same folder.
        </P>
        <P>
          Once it's set, the card shows what's in the folder. Click a subfolder
          to open it and the path above to go back; you can't go above the
          quote's own folder. <strong>New subfolder</strong> makes a folder
          wherever you are, <strong>Upload files</strong> adds files there —
          or drag files onto the card to upload them into the folder you're
          in, or onto a subfolder to upload them straight into it — and{" "}
          <strong>Open in SharePoint</strong> opens the folder you're in — rename
          or delete things there. If the folder is renamed or moved in
          SharePoint, the card says it can't find it and offers to link it
          again.
        </P>
        <H3>Linked work</H3>
        <P>
          The <strong>Linked work</strong> panel on the right links the quote
          to an <strong>Engineering task</strong> and{" "}
          <strong>project</strong> and an <strong>Operations task</strong> and{" "}
          <strong>project</strong> — pick each from its list. A linked task has
          an <strong>Open</strong> link straight to it. Only a quoter or
          manager can change a link; everyone can see them. Links never print.
        </P>
        <H3>Turning a won quote into a task</H3>
        <P>
          Once a quote is <strong>Won</strong>, a quoter or manager sees{" "}
          <strong>Create task</strong> at the top of the quote. Pick{" "}
          <strong>Engineering</strong> or <strong>Operations</strong>, the
          task's title and its parent project (it starts on the project
          already under Linked work, and sets the task's number), then press{" "}
          <strong>Create task</strong>. ARC opens the new task.
        </P>
        <P>
          The task gets the quote's whole discussion, with each comment's
          original author and time, its watchers, its attachments, and a
          description naming the quote, the customer, the project context and
          the lines. The quote records the task and project under Linked work
          and posts a note naming the new task number, and the quote's
          watchers are emailed. A quote can have one Engineering task and one
          Operations task.
        </P>
        <P>
          From then on the quote and the task share one conversation: a
          comment on either is copied to the other, with a line saying where it
          was posted and a link to reply there. A comment on a task always goes
          to the quote's latest revision. The task shows a{" "}
          <strong>From quote</strong> link back to the quote. A task picked by
          hand under Linked work is only a link — its comments are not shared.
        </P>
        <H3>Alternates</H3>
        <P>
          The <strong>Alternates</strong> card holds a table for the customer.
          Each row has up to three options side by side — each a{" "}
          <strong>manufacturer</strong>, its <strong>part number</strong> and
          its <strong>lead time</strong> — and a free-text{" "}
          <strong>reason for choosing the alternate</strong>. Press{" "}
          <strong>Edit</strong> to type rows, or{" "}
          <strong>Paste from Excel</strong>: copy the cells in your working
          spreadsheet — the Designator, then Manufacturer, Mfr part #, Lead time
          three times across, then the reason — and paste them in. Include the
          header row and ARC reads it to tell whether there is a Designator
          column; without one, a sheet with no Designator column works too.
          Rows are added below the rows already there. On the PDF each row
          shows its designator, then Alternate 1, 2 and 3. The table
          prints on its own page after the quote; with no rows, there is no
          extra page.
        </P>
        <H3>How pricing works</H3>
        <UL>
          <LI>
            Every line has a <strong>Quantity quoted</strong> — one unless you
            change it. The line's <strong>Subtotal</strong> is that quantity at
            the unit price of the quantity break it falls in, and the
            quote's <strong>Total</strong> adds up every line's Subtotal.
          </LI>
          <LI>
            A line's <strong>total cost</strong> is its material, plus the
            overhead on the material, plus labor. Labor carries no overhead.
          </LI>
          <LI>
            The line's <strong>target gross margin</strong> turns that total
            cost into <strong>one price</strong>, rounded to the cent.
          </LI>
          <LI>
            The quote's overall margin is <strong>weighted</strong> by money
            across its lines, not averaged.
          </LI>
          <LI>
            <strong>Quantity breaks</strong> (up to three) are set on the line:
            each break gives a percentage off the base price at that quantity.
            Cost doesn't change, so the margin at each break is lower, and the
            worksheet shows it.
          </LI>
          <LI>
            A <strong>manual price</strong> replaces the calculated one (you can
            leave the target gross margin blank then), and the worksheet marks
            it as manual so it is never mistaken for the calculated price. The
            margin is recalculated from the price you entered.
          </LI>
          <LI>
            Prices and costs show to the cent. A unit cost you typed with more
            precision — a $0.0123 part — shows as you entered it.
          </LI>
        </UL>
        <H3>Changing a quote — new rev or update in place</H3>
        <UL>
          <LI>
            <strong>New revision</strong> copies the quote forward as the next rev
            (R1 becomes R2), with its lines, customer reference, alternates,
            linked work, comments and attachments. The earlier rev is left exactly as it was sent. If
            something doesn't copy across, ARC tells you what.
          </LI>
          <LI>
            Editing the header, a line or the alternates updates the current
            rev in place, without a new number. If that rev has already been{" "}
            <strong>Sent</strong>, ARC asks first — <strong>Update anyway</strong>,
            or create the next rev — so the choice is deliberate.
          </LI>
        </UL>
        <P>
          The quotes list shows each quote's <strong>Annual Revenue</strong> —
          every line's price at its quoted quantity times its estimated EAU,
          added up over the lines that have an EAU. The quote list shows the latest rev of each quote. Tick{" "}
          <strong>Show earlier revisions</strong> to list the older ones too, and
          a quote's page links to its other revs.
        </P>
        <H3>Generating and saving the PDF</H3>
        <P>
          <strong>Generate PDF</strong> builds the customer's quote and
          downloads it to your computer — nothing is saved anywhere else. The
          PDF shows the quote number with its rev, the date and expiry, the
          customer, and — under <strong>Prepared by</strong> — your name and
          email, since you generated it, so the customer knows who to
          contact. Each line leads with the <strong>customer's part
          number</strong> in bold, with ours (Altronic and SAP) in small print
          under it when there is one; a line with no customer part number
          leads with ours. Then the description, the price and any volume
          pricing, the quantity quoted and the Subtotal.
          The Total comes after the last line, then the quote notes, and the
          Alternates table on a page of its own. Your customer reference prints
          under the customer. It never shows material, labor, overhead, cost,
          margin, discounts or customer notes.
        </P>
        <P>
          <strong>Save PDF to folder</strong> saves the PDF to the{" "}
          <strong>General/IC Quotes</strong> folder in the Altronic_PMO
          Documents library. ARC never overwrites a saved quote: if the name is
          already there, the new file is saved alongside it with a number
          added. When you mark a quote Sent, ARC offers to save it. The{" "}
          <strong>Saved PDFs</strong> panel on the quote lists every PDF saved
          for it, from every rev, newest first, so an earlier rev's quote is
          always one click away.
        </P>
        <Tip>
          The <strong>budgetary text</strong> (filled in with the standard
          non-binding wording when you tick Budgetary, and editable) and the{" "}
          <strong>quote notes</strong>, the customer reference and the
          Alternates table print on the customer's quote, word for word — the form says so
          beside each. Comments, attachments, customer notes, the customer
          type, target prices, EAU and the project context are internal and
          never print.
        </Tip>
      </>
    ),
  },
  {
    id: "where-am-i",
    title: "Where Am I?",
    group: "Engineering",
    keywords: [
      "where am i",
      "out of office",
      "ooo",
      "vacation",
      "pto",
      "holiday",
      "in the field",
      "away",
      "calendar",
      "who is out",
      "team calendar",
      "absence",
    ],
    searchText:
      "Where Am I? at /engineering/where-am-i, under Engineering — the team's out-of-office calendar, backed by the Where am I? list on the Altronic Engineering SharePoint site. Each entry is a line of text and a day: who you are and what you're doing (\"Sarah - half day vacation\"). On a computer it's a month grid: click a day to add yourself, click an entry to edit or remove it, arrows and Today move between months. Each week grows to fit its busiest day, showing up to six entries per day and then \"+N more\". Click a day's date to open a day panel on the right with all of that day's entries in full, previous and next day arrows, and Add to this day; clicking the same date again, Escape or the X closes it, and the page address keeps the chosen day. On a phone the grid is replaced by an upcoming agenda grouped by day — Today, Tomorrow, then dates — because seven columns can't be read at phone width. Adding lets you set a Through date, which creates one entry per day (the list stores a single date per row), capped at 60 days. Anyone signed in can add, edit and remove entries, including other people's. The search box matches names and reasons.",
    render: () => (
      <>
        <P>
          <strong>Departments → Engineering → Where Am I?</strong>{" "}
          (<code>/engineering/where-am-i</code>) is the team's out-of-office
          calendar — who's away, who's in the field, and when. It reads and
          writes the same SharePoint list the team already uses, so an entry
          added here shows up there and the other way round.
        </P>
        <P>
          An entry is a <strong>line of text and a day</strong>. Put your name
          in the text, because that's all anyone sees:{" "}
          <em>"Sarah — half day vacation"</em>, <em>"GaryK — Keystone AM"</em>.
        </P>
        <H3>On a computer</H3>
        <UL>
          <LI>
            <strong>Click any day</strong> to add yourself to it — the date is
            filled in for you.
          </LI>
          <LI>
            <strong>Click an entry</strong> to change the wording or the date,
            or to remove it. Plans change; this calendar lets you take things
            off it.
          </LI>
          <LI>
            The arrows move a month at a time, and <strong>Today</strong> jumps
            back.
          </LI>
          <LI>
            Each week grows to fit its busiest day. A day shows up to six
            entries; past that it says <strong>+N more</strong>.
          </LI>
          <LI>
            <strong>Click a day's date</strong> (the strip at the top of the
            day) to open that day on the right: every entry in full, arrows to
            step to the previous or next day, and <strong>Add to this
            day</strong>. Click an entry there to edit it. Click the same date
            again, press Escape or use the X to close it. The page address keeps the day, so you can share a
            link to it.
          </LI>
        </UL>
        <H3>Away for more than a day</H3>
        <P>
          The list stores <strong>one date per entry</strong>, so a week away is
          five entries. Rather than adding them one at a time, set a{" "}
          <strong>Through</strong> date when adding and the form creates one
          entry per day for you — it tells you how many before you save. Sixty
          days is the limit, which is a guard against a mistyped year rather
          than a rule about holidays.
        </P>
        <H3>On a phone</H3>
        <P>
          The month grid is replaced by an <strong>upcoming agenda</strong>:
          today first, then tomorrow, then the days after, with who's out under
          each. Seven columns of names can't be read on a phone, and "who's out
          today" is the question people open this on a phone to ask.
        </P>
        <Tip>
          The agenda looks <em>forward</em> — past entries aren't listed. Open
          it on a computer to look back over the month.
        </Tip>
      </>
    ),
  },
  {
    id: "new-hires",
    title: "New Hires (Human Resources)",
    group: "Human Resources",
    keywords: [
      "hr",
      "human resources",
      "new hire",
      "new hires",
      "onboarding",
      "start date",
      "sap",
      "it ticket",
      "computer",
      "hr access",
      "hr roles",
    ],
    searchText:
      "New Hires is HR's form for somebody starting at Altronic. It kicks off adding them to SAP and the IT ticket for their account and computer. Human Resources is shown only to people HR has given access to in HR Access; everybody else doesn't see it in the Departments menu or on the Dashboard. New hire asks for the start date, legal and preferred first name, last name, email, job title, department, manager (picked from the staff directory), permanent, intern or contractor, whether a computer is needed, desk location, FAB number, Personal number, EMP number, the Cooper IT ticket number and link, and notes. The display name and email are worked out from the names; the email follows the name until you type in it. Submitting emails the people who add new hires to SAP, the people who raise IT tickets, and the manager. The kick-off checklist on the new hire's page has four steps: Added to SAP, IT ticket raised, IT account created and Computer set up (not needed when no computer is). Each tick records who and when; the status follows the ticks — Submitted, In progress, Complete. The last tick emails whoever submitted it and the manager that everything is ready. Cancel hire needs a reason and emails SAP, IT and the manager to stop; Reopen undoes it. New hires are never deleted. Anyone with access can edit every field. The SAP card on a new hire's page checks SAP's employee list: by the EMP number if one is recorded, otherwise by first and last name, and shows the employee number SAP holds; two people sharing a name are both listed. It only checks — Added to SAP is still ticked by hand. The list opens on open new hires, soonest start first; columns sort and filter. HR Access lists who can see each HR app: New Hire; New Hire — SAP (also emailed to add each hire to SAP); New Hire — IT (also emailed to raise the IT ticket); HR admin (manages HR Access). ARC admins can manage HR Access but can't see new hires. Emails never include the Personal, FAB or EMP number. New Hire emails come from the ARC mailbox, and a reply goes to the HR person who submitted or cancelled the hire.",
    render: () => (
      <>
        <P>
          <strong>New Hires</strong> is HR's form for somebody starting at Altronic. It kicks off
          adding them to SAP and the IT ticket for their account and computer, and shows when
          everything is ready for their first day.
        </P>
        <P>
          <strong>Human Resources is only shown to people HR has given access to.</strong> If
          you don't hold an HR role, you won't see it in the Departments menu or on the Dashboard.
        </P>
        <H3>Submitting a new hire</H3>
        <UL>
          <LI>Fill in the start date, names, job title, department, manager, permanent / intern / contractor, and whether a computer is needed. FAB, Personal and EMP numbers, the desk and the IT ticket can be added now or later.</LI>
          <LI>The <strong>display name</strong> and <strong>email</strong> are worked out from the names (the preferred first name if there is one). The email follows the name until you type in it — change it if two people share a name.</LI>
          <LI>The <strong>manager</strong> is picked from the staff directory, so their email is always right.</LI>
          <LI><strong>Submit new hire</strong> emails the people who add new hires to SAP, the people who raise IT tickets, and the manager. If nobody is set up for SAP or IT, ARC says so.</LI>
        </UL>
        <H3>The kick-off checklist</H3>
        <UL>
          <LI>Four steps: <strong>Added to SAP</strong>, <strong>IT ticket raised</strong>, <strong>IT account created</strong> and <strong>Computer set up</strong> (left out when no computer is needed).</LI>
          <LI>Each tick records who did it and when. The status follows the ticks: Submitted, In progress, Complete.</LI>
          <LI>The last tick emails whoever submitted the hire, and the manager, that everything is ready.</LI>
          <LI><strong>Cancel hire</strong> needs a reason and emails SAP, IT and the manager to stop. <strong>Reopen</strong> undoes it. New hires are never deleted.</LI>
          <LI>Anyone with access can edit every field with <strong>Edit</strong>.</LI>
        </UL>
        <H3>Is the new hire in SAP?</H3>
        <UL>
          <LI>The <strong>SAP</strong> card on a new hire's page checks SAP's employee list when the page opens, and shows the employee number SAP holds for them.</LI>
          <LI>With an <strong>EMP number</strong> recorded, it looks that number up, and says if SAP has it under a different name. Without one, it looks the hire up by first name (legal or preferred) and last name.</LI>
          <LI>If two people in SAP share the name, it lists both. Record the EMP number to say which one is the new hire.</LI>
          <LI>It only checks. <strong>Added to SAP</strong> is still ticked by hand. If that step is ticked and SAP doesn't list the hire yet, the card says so.</LI>
          <LI>If your account can't read SAP's data, the card says so. Nothing else on the page changes.</LI>
        </UL>
        <H3>HR Access</H3>
        <P>
          HR admins (and ARC admins) manage who sees each HR app. <strong>New Hire</strong> opens
          and edits new hires; <strong>New Hire — SAP</strong> and <strong>New Hire — IT</strong> do
          the same and are also emailed for every new hire; <strong>HR admin</strong> manages this
          list. ARC admins can manage the list but can't see new hires.
        </P>
        <P>
          New Hire emails come from the ARC mailbox, but <strong>Reply</strong> reaches the HR
          person: whoever submitted or cancelled the hire, and on the "ready" email whoever
          submitted it. Emails never include the Personal, FAB or EMP number — those stay on the
          record.
        </P>
      </>
    ),
  },
  {
    id: "eirs",
    title: "EIRs (Engineering Information Requests)",
    group: "Engineering requests",
    keywords: [
      "eir",
      "eirs",
      "engineering information request",
      "ecr",
      "engineering change request",
      "temporary deviation",
      "request type",
      "obsolete part",
      "part replacement",
      "mfg eol",
      "mfg discontinued",
      "ltb",
      "engineering response",
      "buyer code",
      "risk part",
      "procurement",
      "where used",
      "create eir",
      "new eir",
      "eir numbering",
      "eir number",
      "eir no",
      "eir log no",
      "auto number",
      "number format",
      "views",
      "view tabs",
      "needs assigned",
      "unassigned",
      "triage",
      "promote to task",
      "promoted to task",
      "promote eir",
      "eir to task",
      "convert eir",
      "final resolution",
      "close task",
      "linked task",
      "checklist",
      "turn into checklist",
      "eir board",
      "eir kanban",
      "drag eir",
      "eir columns",
      "workflow",
      "process",
      "diagram",
      "flowchart",
    ],
    searchText:
      "A workflow diagram shows the whole EIR process: the reporter raises the EIR (Under Review); Sheila Horn or Ray White adds the project reference; the assigners pick an engineer; the engineer writes the Engineering Response and sets Resolution to Resolved, or promotes the EIR to a task; the assigners accept the response (Response Accepted) or send it back (Response Not Accepted, back to the engineer); and it is closed. The EIRs tab shows Engineering Information Requests with workflow View tabs (All, New, Needs Assigned, At Risk Parts, LTB), status pills (Under Review, Response Accepted, Closed, etc.) and a filter bar for Project, Assigned Engineer, Reporter, and search. EIRs have a Board (kanban) view as well as the list: List and Board buttons appear under the top nav, the board has one column per EIR status, and dragging a card between columns changes that EIR's status with a toast and Undo. The view tabs and filter bar work the same on both and travel between them; the board is hidden on phones. The Description field supports the same custom checklist syntax as a task's Description. New = no project reference and no engineer assigned; Needs Assigned = has a project reference but still no engineer. Description, Engineering Response and Where Used are rich text: editing one shows a toolbar with bold, italic, underline and bulleted/numbered lists, Ctrl+B/I/U work, paragraphs are preserved, and pasting from Word keeps the formatting but drops its colours. Click an EIR to open the detail page with Description, Engineering Response, Part Details (MFG, P/N, EAU, etc.), Comments, and a sidebar to edit Status, Resolution, Request Type, Priority, Reporter, Assigned Engineers, Watchers, Project, Task Reference, Requested Completion Date, LTB Date. A promoted EIR's Linked Task card shows the exact task it was promoted into; because task numbers repeat across projects, a short Task Reference like T188 that fits several tasks links none of them and lists them to pick from. New EIRs are auto-numbered as EIR_YYYY-#### (the next sequence for the year), taken when Create is pressed; if two EIRs are saved with the same number at once, the later one moves to the next free number. The EIR Log No. is calculated from it. Each row in the list shows the date the EIR was raised, next to its EIR number, with the full timestamp on hover. Promote an EIR to a task by setting Resolution to Promoted to Task: a confirmation window creates a linked task carrying the title, description, project, watchers, and comment thread (tagged as from the EIR); every Project Reference on the EIR is added to the task's Related Projects. After promoting, comments are shared: a comment on the EIR is copied to its task and a comment on the task is copied to the EIR, each marked Posted on EIR or Posted on task with a link back, and the other side's watchers are emailed. Older promoted EIRs, including the old Power App's, were linked and had their threads merged once. Completing that task prompts for a final resolution, which is written back to the EIR's Engineering Response and marks the EIR Resolved and Closed. When an EIR is raised without a project reference, Sheila Horn is emailed asking her to add one; once it has a project reference, Glenn Terry and Brandon Mirto are asked to assign an engineer. When an EIR's status becomes Response Accepted, Sheila Horn and Ray White are emailed asking for it to be closed. When it becomes Response Not Accepted, the assigned engineers are asked to revisit and give a more detailed response; if no engineer is assigned the request goes to the assigners instead. When an EIR's Resolution becomes Resolved, Glenn Terry and Brandon Mirto are emailed asking them to review it and decide whether the response is accepted. The At Risk Parts view ignores the status pills entirely and lists every active at-risk part, open or closed. Only Sheila Horn and Ray White can change an EIR's Project Reference: for everyone else the field shows a padlock and the assigned projects read-only. Anyone can still set a project when first raising an EIR. An EIR raised with a project reference already on it skips the first step. Changing the project later doesn't re-send the request. Only Glenn Terry, Brandon Mirto, Sheila Horn and Ray White can change an EIR's Status or Assigned engineers, on the detail page or by dragging on the board; for everyone else both fields are locked. Completing a promoted task still closes its EIR whoever completes it. When an EIR is set to Closed, Glenn Terry, Brandon Mirto and Sheila Horn are emailed as well as the watchers, assigned engineers and reporter.",
    render: () => (
      <>
        <P>
          The <strong>EIRs</strong> tab in the top nav lists every entry from
          the SharePoint Engineering Information Request list. EIRs cover three
          request types — straight EIR, ECR (Engineering Change Request), and
          Temporary Deviation — and progress through their own status workflow
          separate from tasks.
        </P>
        <H3>The workflow at a glance</H3>
        <P>
          An EIR moves through these steps. Each says who takes it, the status
          it lands in, and who is emailed; the side boxes show where a step can
          go instead, including a rejected response going back to the
          engineer. The sections below explain each one in detail.
        </P>
        <EirWorkflowDiagram />
        <H3>List view</H3>
        <P>
          <strong>View tabs</strong> at the top group EIRs by triage stage:
          <strong> All</strong>, <strong>New</strong> (no project reference{" "}
          <em>and</em> no engineer assigned — freshly submitted, needs triage),
          <strong> Needs Assigned</strong> (a project reference has been set
          but no engineer is assigned yet), <strong>At Risk Parts</strong>{" "}
          (the part's RiskPart flag is Active, grouped by RiskPart Level), and{" "}
          <strong>LTB</strong> (any EIR with a last-time-buy date set). Each tab
          shows a live count.
        </P>
        <P>
          <strong>At Risk Parts ignores the status pills.</strong> It's a
          register of every part flagged at risk — open, closed or anything else
          — so narrowing it by status would hide the very rows it exists to
          show. The pills still appear there as a breakdown of what's on screen,
          but they don't filter, and none of them looks selected. Every other tab
          is a work queue, where the pills filter as usual.
        </P>
        <P>
          Below the tabs, status pills (Open, Under Review, Response Accepted,
          Closed, etc.) and a filter bar with Project Reference (multi-select),
          Assigned Engineer (multi-select), free-text Search across title / EIR
          No / MFG / P/N / description, and Reporter (single-select). The view,
          status, and filters all live in the URL so a view is shareable — with
          the one exception above: a status in the URL is ignored while At Risk
          Parts is the active tab.
        </P>
        <P>
          Each row shows <strong>the date the EIR was raised</strong>, beside its
          EIR number — the year is always included, since the list runs back
          several years. Hover it for the exact time. For EIRs that came across
          in a data migration this is the date of the import rather than the day
          somebody raised them.
        </P>
        <H3>Who can change the project reference</H3>
        <P>
          <strong>Only Sheila Horn and Ray White can change an EIR's Project
          Reference.</strong> For everybody else the field shows a padlock and
          the assigned projects read-only — hover it for the reason. If a project
          needs setting or correcting, ask one of them.
        </P>
        <P>
          Setting a project reference is what moves an EIR from "needs a project"
          to "needs an engineer" and sends that request out, which is why it sits
          with two named people rather than with a role. Note that{" "}
          <strong>raising</strong> a new EIR is unaffected: whoever files it can
          pick a project on the New EIR form, the same way the other restricted
          fields work. The lock applies to changing it afterwards.
        </P>
        <H3>Who can change the status and the assigned engineer</H3>
        <P>
          <strong>Only Glenn Terry, Brandon Mirto, Sheila Horn and Ray White can
          change an EIR's Status or its Assigned engineers.</strong> For
          everybody else both fields show a padlock and their current values
          read-only, and dragging a card on the board to another column is
          refused with a message saying who can move it. Ask one of them if an
          EIR needs to move on or needs an engineer.
        </P>
        <P>
          One exception: completing the task an EIR was promoted into still
          closes the EIR, whoever completes the task — that's the workflow
          finishing, not a hand edit.
        </P>
        <H3>Alerts on a status change</H3>
        <P>
          Two status changes raise a request rather than just a notification.
          Setting an EIR to <strong>Response Accepted</strong> emails{" "}
          <strong>Sheila Horn</strong> and <strong>Ray White</strong> asking for
          it to be closed — an accepted response is the point where somebody has
          to finish the job. Setting it to{" "}
          <strong>Response Not Accepted</strong> emails the{" "}
          <strong>assigned engineers</strong>, asking them to revisit and give a
          more detailed response; if no engineer is assigned, the request goes to
          the assigners instead so it doesn't land nowhere.
        </P>
        <P>
          Setting an EIR to <strong>Closed</strong> emails{" "}
          <strong>Glenn Terry</strong>, <strong>Brandon Mirto</strong> and{" "}
          <strong>Sheila Horn</strong>, on top of the usual status note to the
          watchers, the assigned engineers and the reporter. Nobody gets two
          emails about the same close: anyone already told by the status note
          is left off the second one.
        </P>
        <P>
          Whoever made the change is left off their own alert — an engineer who
          rejects their own response isn't asked to revisit it; the request goes
          to the assigners instead. The only exception is a list of one: if the
          only person who could be told is the person who acted, they're told,
          rather than the alert reaching nobody. The ordinary "status changed"
          note still goes to the watchers and the reporter as before, and
          neither alert fires if a status is re-saved without actually changing.
        </P>
        <H3>Board view</H3>
        <P>
          <strong>List</strong> and <strong>Board</strong> buttons appear under
          the top nav whenever you're on an EIR. The board is the same set of
          EIRs arranged as columns — one per status (Under Review, EIR Not
          Accepted, Response Accepted, Response Not Accepted, Closed).{" "}
          <strong>Drag a card into another column to change its status</strong>;
          the change saves immediately, with a toast and Undo, and watchers,
          assigned engineers and the reporter get the usual status-change
          email. If the save fails, the card returns to the column it came
          from.
        </P>
        <P>
          The view tabs and filter bar sit above the board and do exactly what
          they do on the list, so you can narrow to (say) At Risk Parts for one
          project and still work the columns. Switching between List and Board
          carries your filters and the active view tab across. The status pills
          don't travel — on the board the columns <em>are</em> the statuses.
          The board isn't offered on phone-sized screens (dragging between
          columns needs the room), so opening it there shows the list instead.
        </P>
        <H3>Creating one</H3>
        <P>
          Click <strong>New EIR</strong> at the top right. Required:{" "}
          <strong>Subject</strong>, <strong>Description</strong>,{" "}
          <strong>Reporter</strong> (pre-filled to you),{" "}
          <strong>Requested Priority</strong>, and <strong>Request Type</strong>{" "}
          (defaults to "EIR"). The Purchasing section also takes EAU, Initial
          Stock, Initial Cost (the stock and cost when the EIR is raised), MFG, MFG P/N, LTB Date, Buyer Code, Risk Part,
          Risk Part Level, Technical Priority, Altronic Part Number, and Where
          Used. You can also add <strong>attachments</strong> — click Add file
          or drag files onto the Attachments card. They upload as soon as the
          EIR is saved, one at a time, and the form shows which file is going
          up. The EIR opens only once SharePoint has confirmed the EIR and every
          file, so you never land on a half-saved one. Keep the tab open until
          then; the browser asks first if you try to refresh or close it. If a
          file doesn't make it, the EIR is still saved and a message names the
          file to add again from its Attachments card. Project
          Reference and Assigned Engineers are set from the detail page after
          creation — <strong>Assigned</strong> is a
          dropdown with a search box, so type a few letters of a name rather
          than scanning the whole staff list; the people already assigned show
          as chips you can remove one at a time.
        </P>
        <H3>EIR numbering</H3>
        <P>
          On save, each EIR is automatically assigned an <strong>EIR No</strong>{" "}
          in the format <code>EIR_YYYY-####</code> — the current year plus the
          next 4-digit sequence for that year (e.g. the 84th EIR logged in 2026
          becomes <code>EIR_2026-0084</code>). The numbering restarts at{" "}
          <code>0001</code> each new year. The SharePoint{" "}
          <strong>EIR Log No.</strong> column is calculated from EIR No, so it
          follows the same format automatically — you never type it in.
        </P>
        <P>
          The number is taken from the EIRs list at the moment you press{" "}
          <strong>Create</strong>, not when you opened the form, so leaving the
          form open while you write doesn't matter. If someone else saves the
          same number a moment before you, your EIR moves to the next free
          number on its own; the number in the confirmation message is the one
          it kept.
        </P>
        <H3>Detail page</H3>
        <P>
          The main column shows the EIR No in large type at the top, the
          request-type chip, Description, Engineering Response (with its own
          inline editor), Part Details (Where Used, MFG, MFG P/N, Altronic Part
          Number, EAU, Initial Stock, Initial Cost, Current Stock, Current
          Cost, Buyer Code — all editable inline by clicking), and the comments
          thread. Initial Stock and Initial Cost are the figures from when the
          EIR was raised; Current Stock and Current Cost are kept up to date by
          Supply Chain, and only people with the Supply Chain role can change
          them. Like a task's Description, the EIR's
          Description can hold a custom checklist — click{" "}
          <strong>Turn into checklist</strong> while editing it; see{" "}
          <em>Working with tasks → Custom checklists in the Description</em>{" "}
          for the syntax.
        </P>
        <H3>Formatting an EIR's text</H3>
        <P>
          <strong>Description</strong>, <strong>Engineering Response</strong>{" "}
          and <strong>Where Used</strong> are formatted fields. Editing one
          gives you a small toolbar — <strong>bold</strong>,{" "}
          <em>italic</em>, underline, bulleted and numbered lists — and the
          usual <strong>Ctrl+B / Ctrl+I / Ctrl+U</strong> shortcuts. This
          applies on the New EIR form too.
        </P>
        <UL>
          <LI>
            <strong>Your paragraphs are kept.</strong> Blank lines stay blank
            lines wherever the EIR is read — in ARC, in SharePoint, and in the
            notification emails.
          </LI>
          <LI>
            <strong>Pasting from Word or Outlook keeps the formatting</strong>{" "}
            but drops the source's fonts and colours, so nothing arrives as
            black text on the dark theme.
          </LI>
          <LI>
            A Description that holds a <strong>checklist</strong> switches back
            to the plain editor — checklist lines are text by design. Clicking{" "}
            <strong>Turn into checklist</strong> makes that swap for you.
          </LI>
        </UL>
        <P>
          The sidebar holds the workflow fields: Status, Resolution, Request
          Type, Requested Priority, Reporter, Assigned (Engineers), Project
          Reference (each assigned project is listed on its own line with a ✕
          to remove it; click <strong>Add / edit</strong> to open the picker
          and choose more), Requested Completion Date, LTB Date, plus Watchers
          at the bottom. Every change is optimistic with toast + undo, same as
          everywhere else.
        </P>
        <H3>Linked Task & promotion</H3>
        <P>
          A <strong>Linked Task</strong> card sits in the main column above
          the Attachments section. It shows the task this EIR has been
          promoted to (or any other task you want to reference) — clickable
          row with the numbered title on the left and the task's current
          status badge on the right, identical in feel to the Child Tasks
          card on the task detail. Hit <strong>Edit</strong> in the card
          header to type a new reference or paste a link to the task —
          either its ARC address or an old Power Apps task URL.
        </P>
        <P>
          When an EIR is promoted, the new task's full number is written
          back to the EIR and the Linked Task card shows that exact task.
          Task numbers start again in every project, so <code>T188</code>{" "}
          can be several different tasks: a short reference like that links
          only when exactly one task carries it. If several do, the card lists
          them all and you pick the right one, which saves that task's full
          number. Adding the project code (<code>T188-321</code>), the full
          numbered title, or a link to the task always links the right one.
        </P>
        <P>
          <strong>Promoting an EIR to a task.</strong> Click the{" "}
          <strong>Promote to Task</strong> button at the top of the EIR (or set
          the sidebar <strong>Resolution</strong> to{" "}
          <strong>Promoted to Task</strong>) and a confirmation window opens.
          Adjust the <strong>task title</strong> if you want (it defaults to
          the EIR's title). Pick the parent project — defaulted from the EIR's
          Project Reference when it has one, and <strong>required</strong>:
          it sets the task's number prefix, so <strong>Create task</strong>{" "}
          stays disabled until a project is chosen. Every <strong>Project Reference</strong> on the EIR is also
          added to the new task's <strong>Related Projects</strong>, so an EIR
          that covers several projects keeps all of them; the window lists
          them under <em>Related projects</em> before you create the task. Then click{" "}
          <strong>Create task</strong>. The new task carries over the
          EIR's title, description, project, watchers, and attachments, and
          its whole comment thread is copied across with each comment tagged{" "}
          <em>"carried over from EIR …"</em>. The task opens with a{" "}
          <strong>From EIR</strong> link at the top that returns to the source
          EIR, and this EIR's Resolution, Linked Task card, and "Promoted to
          task" badge all update to point at the new task. Promoting is
          one-time — an EIR already marked promoted won't re-open the window.
          If the carried-over discussion or the copied attachments couldn't be
          saved, a warning names what didn't make it
          across so you know to add it by hand — the task itself still gets
          created either way.
        </P>
        <P>
          <strong>One conversation, after promoting.</strong> From then on a
          comment posted on the EIR is copied to its task, and a comment
          posted on the task is copied to the EIR, the same way a task and its
          build request share their comments. Each copy starts with{" "}
          <em>"Posted on EIR …"</em> or <em>"Posted on task …"</em> and a link
          back to the original, so you reply where the conversation started.
          The copy notifies the other record's watchers too, but nobody gets
          the same comment twice. Comments are only copied between an EIR and
          its own task: a build request's comments reach the task, not the EIR
          behind it. EIRs promoted before this existed, including ones promoted
          by the old Power App, were linked up and had their two threads merged
          once, so their history appears on both sides.
        </P>
        <P>
          <strong>Closing the loop.</strong> When someone marks the promoted
          task <strong>Complete</strong>, they're asked for the final
          resolution. That text is appended to this EIR's{" "}
          <strong>Engineering Response</strong> (dated and credited to the
          task), and the EIR is set to Resolution <strong>Resolved</strong> /
          Status <strong>Closed</strong> automatically.
        </P>
        <H3>Attachments</H3>
        <P>
          EIRs have an <strong>Attachments</strong> card on the detail
          page that stores files directly against the SharePoint list
          item (the classic AttachmentFiles endpoint). If the section
          shows an "unavailable" notice, an admin still needs to grant
          the app the SharePoint REST permission (Office 365 SharePoint
          Online → AllSites.Manage). Task attachments use a different
          routing — see the "Task attachments" section.
        </P>
      </>
    ),
  },
  {
    id: "test-sheets",
    title: "Test Sheets",
    group: "Engineering requests",
    keywords: [
      "test sheet",
      "test sheets",
      "test results",
      "engineering test",
      "tester",
      "test record",
      "create test sheet",
      "test report",
      "firmware version",
      "serial number",
    ],
    searchText:
      "Test Sheets log engineering test records. Create one from the Test Sheets page (blank) or from a task's detail page (pre-fills Project + Task reference). Edit fields inline. Tasks show their linked test sheets as clickable pills.",
    render: () => (
      <>
        <P>
          The <strong>Test Sheets</strong> tab in the top nav lists every entry
          from the SharePoint "Test Results" list — engineering test records
          with their product, serial number, purpose, results, test date, and
          the responsible tester.
        </P>
        <H3>Creating one</H3>
        <P>
          Either click <strong>New Test Sheet</strong> on the Test Sheets page
          for a blank form, or click <strong>New Test Sheet</strong> on a
          task's detail page to create one with that task's Parent Project and
          Task Reference pre-filled (and locked — you're explicitly creating a
          sheet for THIS task).
        </P>
        <H3>Editing</H3>
        <P>
          Click a row in the Test Sheets list to open the detail page, then
          click <strong>Edit</strong> to open the form. Same fields as create.
          Saves are optimistic, with toast + undo on every change.
        </P>
        <H3>Cross-referencing</H3>
        <P>
          When a task has test sheets linked to it, they appear as a list of
          clickable pills below the task description. Open any test sheet
          detail page and the <strong>Project Reference</strong> +{" "}
          <strong>Task Reference</strong> in the sidebar are clickable links
          back to those records.
        </P>
      </>
    ),
  },
  {
    id: "project-folders",
    title: "Project Folders",
    group: "Engineering requests",
    keywords: [
      "project folders",
      "documents",
      "document library",
      "files",
      "browse files",
      "upload file",
      "sharepoint files",
      "folders",
      "drawings",
      "new folder",
      "create folder",
      "project reference",
      "tag folder",
    ],
    searchText:
      "Project Folders is a browser over the Engineering document library (General/Project Folders). Open the Project Folders card on the dashboard or the Departments menu. Navigate into a project folder and its subfolders with the breadcrumb, click a file or folder to open it in SharePoint, and upload files into the folder you're in (up to 250 MB — files over about 4 MB upload in chunks). At the top level, New project folder creates a folder and tags it with its project, so files uploaded from a task on that project land in it automatically; a project that already has a folder is marked and can't be given a second one. Each top-level project folder has a pencil button to fix its name or its project tag (for example to correct a typo): change what is wrong and Save changes. A project that already has a different folder can't be picked, and the Miscellaneous folder can't be edited. Deleting is done in SharePoint itself.",
    render: () => (
      <>
        <P>
          <strong>Project Folders</strong> (dashboard card under Engineering, or
          the Departments menu) browses the Engineering document library —{" "}
          <code>General / Project Folders</code> — right inside ARC.
        </P>
        <UL>
          <LI>
            <strong>Navigate</strong> — the top level lists every project folder
            (with its linked project name). Click a folder to go in; use the{" "}
            <strong>breadcrumb</strong> at the top to come back up. Subfolders
            are fully navigable.
          </LI>
          <LI>
            <strong>Open</strong> — click a file to open it in SharePoint;
            folders have an open-in-SharePoint icon too.
          </LI>
          <LI>
            <strong>Upload</strong> — inside any folder, click{" "}
            <strong>Upload file</strong> to add a file to that folder (up to
            4&nbsp;MB per file). Uploading isn't offered at the top level — pick
            a folder first.
          </LI>
          <LI>
            <strong>New project folder</strong> — at the top level, create a
            folder for a project. Pick the project and the name fills itself in
            to match; both stay editable.
          </LI>
          <LI>
            <strong>Edit (pencil)</strong> — on a top-level folder, rename it
            or change which project it is tagged with. Only what you change is
            saved. Miscellaneous has no pencil.
          </LI>
        </UL>
        <P>
          Creating it here also <strong>tags it with the project</strong>, which
          is the part that matters: that tag is how a file uploaded from a task
          finds its way to the right folder. A folder made directly in
          SharePoint has to be tagged by hand, and until it is, uploads from
          that project's tasks go to <strong>Miscellaneous</strong> instead.
        </P>
        <Tip>
          A project can only have one folder. If it already has one, it's marked
          in the list as such and can't be picked again — two folders for the
          same project would leave ARC guessing which one to upload into.
        </Tip>
        <P>
          Deleting isn't done from ARC — remove files in SharePoint directly, so
          the shared library stays under its normal controls.
        </P>
      </>
    ),
  },
  {
    id: "ecns",
    title: "ECNs (Engineering Change Notices)",
    group: "Engineering requests",
    keywords: [
      "ecn",
      "ecns",
      "engineering change notice",
      "change notice",
      "log number",
      "log#",
      "revision",
      "in house stock",
      "stock disposition",
      "drawings complete",
      "field returns",
      "on hold",
      "serial numbers",
      "final assembly",
      "attachment",
      "comment",
      "notification",
      "checklist",
      "ecn checklist",
      "cross-functional checklist",
      "mfgfrm-038",
      "mfgfrm038",
      "form 038",
      "raci",
      "who is involved",
      "review steps",
      "findings",
      "n/a",
      "flagged",
      "sign off checklist",
      "distribution",
      "distribution list",
      "distribution groups",
      "sign-off status",
      "send now",
      "please provide serial numbers",
    ],
    searchText:
      "ECNs at /engineering/ecns, under Engineering — Engineering Change Notices, the record of a change to a released product, backed by the ECN NEW list on the Altronic Engineering SharePoint site. The table lists every notice newest first by Log#. Search covers everything including the Detailed Description, so you can find which ECN changed a part number. Filter by project, In House Stock disposition, whether the drawings are complete, whether the notice is on hold, and Serial numbers. Setting Serial numbers to Waiting shows the notices that still need their serial numbers: every notice whose Serial Numbers field says 'Please provide serial numbers', whatever its In House Stock and whatever else the field holds; and any notice whose In House Stock is set to modify stock (Engineering - Modify stock or Operations - Stock modified) with the Serial Numbers field empty or only asking for them in other words. Recorded shows the notices that have serial numbers on file and aren't waiting; entries such as N/A, Not a serialized product or See R1 count as recorded. Click a row to open it. New ECN raises one: pick the project it belongs to, and type the Log# yourself because it comes off the ECN paperwork, and a revision keeps the number of the notice it revises with an R suffix (260059R1); the form refuses a number another ECN already has. On the notice, each card has one Edit button in its header that opens a box with that card's fields — Change (final assembly part numbers, detailed description, serial numbers), Disposition (in house stock, field returns impacted, drawings complete, on hold) and Sign-off (engineering comments, sign-off status). Save changes writes only the fields you touched. The Log#, Title and Project are edited the same way, from Edit Details in the sidebar. The Dashboard's ECN card counts the notices on file and narrows with the project picker, and clicking it opens the list already filtered to that project. Yes/No columns are picked as Yes or No rather than ticked. Distribution: every ECN has a Distribution list, the same ten roles as the DISTRIBUTION block on the paper form (CAD Department, VP Operations Eng., Quality Manager, Logistics Manager, Production Director, Sales, Op. Program Manager, Purchasing Manager, SHE Coordinator, Panel Plant). A new ECN starts with the seven the paper form ticks, VP Operations Eng. through Purchasing Manager; untick or add any before raising it, or later from the Distribution card's Edit button. When an ECN is raised, everyone in its ticked roles is emailed to say it exists, with a link to review it — for information only, and not the person who raised it. The first time the ECN's Sign-off status is filled in, everyone in the ticked roles is emailed the ECN — not the person who filled it in — and the card then shows who it went to and when. Editing the sign-off afterwards sends nothing more. The card shows who each ticked role reaches and warns about a role nobody is set up for. If a signed-off ECN was never sent, because nobody was set up at the time or the email failed, the card has a Send now button. Who is in each role is set by ARC admins on the Distribution groups screen, from the button on the ECN list; anyone can view it there. You can attach files to a notice. Comments work differently from the rest of ARC: an ECN has no watchers, so posting a comment emails the person who submitted the ECN and anyone you @-mention, and nobody else. Admins can delete a notice from its page — for a duplicate or one entered by mistake — and are asked to confirm first; a superseded ECN should still be revised rather than deleted. Nobody else sees the Delete button. Every ECN also carries the Cross-Functional ECN Checklist (Form# MFGFRM-038) at the bottom of its page: all 84 review steps across the form's ten sections, filled out in ARC rather than on paper. A new ECN gets its checklist automatically; an ECN raised before this existed gets one from the Create checklist button. The card shows how many steps are answered with a progress bar; open it and each section expands to its own steps. Each step is marked Complete, N/A or Flagged, with a Findings / comments box beside it. Mark a step N/A when it does not apply to this ECN — that is what lets a finished checklist reach 100% on an ECN that never touches chemicals or CSA files — and Flagged when it needs a department review before release. Steps carry the form's own two markers: Must be on ECN means details have to appear on the notice, and Needs department review mirrors the form's review column. Changes save on their own a moment after you stop typing or click away, so there is no Save button. Who is involved? (RACI) opens the form's role matrix as reference — 32 roles across nine departments, with the R/A/C/I legend; steps that have a RACI assigned show a RACI link that opens the matrix at that step. The RACI is reference only and is never stored against an ECN.",
    render: () => (
      <>
        <P>
          <strong>Departments → Engineering → ECNs</strong>{" "}
          (<code>/engineering/ecns</code>) is the register of{" "}
          <strong>Engineering Change Notices</strong> — what changed on a
          released product, which assemblies and serial numbers it touches,
          what happens to stock on hand, and whether the drawings have caught
          up. It reads and writes the same SharePoint list the team already
          uses.
        </P>

        <H3>Finding a notice</H3>
        <UL>
          <LI>
            The table lists every ECN, <strong>newest Log# first</strong>. Long
            lists render the first 150 rows with a <strong>show all</strong>
            {" "}beside the count.
          </LI>
          <LI>
            <strong>Search covers the Detailed Description</strong>, not just
            the title — so "which ECN changed 711478?" is a question you can
            answer by typing the part number.
          </LI>
          <LI>
            Filter by <strong>project</strong>, by <strong>In House Stock</strong>,
            by whether the <strong>drawings</strong> are complete or
            outstanding, by <strong>on hold</strong>, and by{" "}
            <strong>Serial numbers</strong>. The filters live in the address
            bar, so a filtered view can be shared.
          </LI>
          <LI>
            <strong>Serial numbers → Waiting</strong> lists the notices that
            still need serial numbers: <strong>every</strong> notice whose
            Serial Numbers field says <em>Please provide serial numbers</em>,
            whatever its In House Stock, plus any notice that modifies stock
            and has no serial numbers recorded yet.{" "}
            <strong>Recorded</strong> lists the ones with serial numbers on
            file that aren't waiting.
          </LI>
        </UL>

        <H3>Raising one</H3>
        <P>
          <strong>New ECN</strong> asks for the part, the Log#, the{" "}
          <strong>project</strong> it belongs to, and what changes. <strong>You type the Log# yourself</strong> — it comes off
          the ECN paperwork rather than being generated, and a{" "}
          <strong>revision keeps the number of the notice it revises</strong>{" "}
          with an <code>R</code> suffix (<code>260059R1</code>). The form shows
          the latest number on the list so the next one is obvious, and it
          refuses a number another ECN already has.
        </P>

        <H3>Working it through</H3>
        <P>
          Each card on the notice has one <strong>Edit</strong> button in its
          header. Press it and a box opens with that card's fields; change what
          you need and press <strong>Save changes</strong>. Only the fields you
          touched are written, so several people can fill in their part without
          stepping on each other:
        </P>
        <UL>
          <LI>
            <strong>Change</strong> — final assembly part numbers, the detailed
            description, serial numbers.
          </LI>
          <LI>
            <strong>Disposition</strong> — what happens to in-house stock,
            whether field returns are impacted, whether the drawings are done,
            and whether the notice is on hold.
          </LI>
          <LI>
            <strong>Sign-off</strong> — engineering comments (the running,
            dated log) and sign-off status.
          </LI>
        </UL>
        <P>
          <strong>Attachments</strong> go on the notice — the marked-up
          drawing, the two-page ECN form, a photo of the board.
        </P>

        <P>
          The <strong>project</strong> sits in the sidebar and is changed from{" "}
          <strong>Edit Details</strong> alongside the Log# and Title. It's what
          the Dashboard's ECN card counts against: pick a project up there and
          the ECN count narrows with every other card, and clicking the card
          opens this list already filtered to it.
        </P>

        <Tip>
          <strong>Comments work differently here.</strong> An ECN has no
          watchers, so posting a comment emails the person who submitted the
          ECN and anyone you @-mention — nobody else. The page says who will
          hear you, just above the comment box. If someone should see the next
          comment too, mention them again: a mention notifies once, it doesn't
          subscribe anyone.
        </Tip>

        <H3>Distribution</H3>
        <P>
          Every ECN has a <strong>Distribution</strong> list — the ten roles
          on the paper form's DISTRIBUTION block. A new ECN starts with the
          seven the paper form ticks (<strong>VP Operations Eng.</strong>{" "}
          through <strong>Purchasing Manager</strong>); untick or add any on
          the New ECN form, or later from the Distribution card's{" "}
          <strong>Edit</strong> button.
        </P>
        <UL>
          <LI>
            <strong>When an ECN is raised</strong>, everyone in its ticked
            roles is emailed to say it exists, with a link to review it. It is
            for information only, and the person who raised it isn't sent one.
          </LI>
          <LI>
            <strong>The first time Sign-off status is filled in</strong>,
            everyone in the ticked roles is emailed the ECN (not the person
            who filled it in). The card then says who it went to and when.
            Changing the sign-off afterwards sends nothing more.
          </LI>
          <LI>
            The card shows who each ticked role reaches, and warns about a
            role nobody is set up for — that role won't be emailed.
          </LI>
          <LI>
            If a signed-off ECN was never sent (nobody was set up yet, or the
            email failed), the card has a <strong>Send now</strong> button.
          </LI>
          <LI>
            Who is in each role is set by <strong>ARC admins</strong> on the{" "}
            <strong>Distribution groups</strong> screen, from the button on
            the ECN list. Anyone can look at it. A change applies to the next
            ECN signed off, not to ones already sent.
          </LI>
        </UL>

        <H3>The Cross-Functional ECN Checklist</H3>
        <P>
          At the bottom of every ECN is the{" "}
          <strong>Cross-Functional ECN Checklist</strong> —{" "}
          <strong>Form# MFGFRM-038</strong>, all 84 review steps across the
          form's ten sections, filled out here instead of on paper. A{" "}
          <strong>new ECN gets its checklist automatically</strong>; an ECN
          raised before this existed gets one from{" "}
          <strong>Create checklist</strong>.
        </P>
        <P>
          The card leads with how far along it is — how many steps are
          answered, split into complete, N/A and flagged, with a progress bar.
          Press <strong>Open checklist</strong> and each section expands to
          its own steps, with its own count beside it.
        </P>
        <UL>
          <LI>
            Each step is marked <strong>Complete</strong>,{" "}
            <strong>N/A</strong> or <strong>Flagged</strong>, with a{" "}
            <strong>Findings / comments</strong> box beside it — the form's
            own two columns.
          </LI>
          <LI>
            <strong>Mark a step N/A when it doesn't apply to this ECN.</strong>{" "}
            Most ECNs never touch chemicals, CSA files or panel inventory, and
            N/A is what lets a genuinely finished checklist reach 100% instead
            of sitting at two-thirds for ever.
          </LI>
          <LI>
            <strong>Flagged</strong> means the step needs a department review
            before the ECN is released — it counts as answered, and stays
            visible in the count at the top.
          </LI>
          <LI>
            Steps carry the form's own markers:{" "}
            <strong>Must be on ECN</strong> (details have to appear on the
            notice itself) and <strong>Needs department review</strong>.
          </LI>
        </UL>
        <Tip>
          <strong>There is no Save button, by design.</strong> A tick saves
          immediately and your findings text saves a moment after you stop
          typing, or as soon as you click away — so a long checklist can be
          picked up and put down without losing anything, and two people can
          work the same checklist without overwriting each other's steps.
        </Tip>
        <P>
          <strong>Who is involved? (RACI)</strong> at the top of the card opens
          the form's role matrix — 32 roles across nine departments, with the
          R / A / C / I legend and an explanation of the A/R and C/I pairs the
          form uses. A step that has a RACI assigned carries its own{" "}
          <strong>RACI</strong> link that opens the matrix at that step. The
          matrix is <strong>reference only</strong>: it's the same on every ECN
          and nothing in it is stored against yours. On Rev 0 of the form, 18
          of the 84 steps carry an assignment; the rest have none, which isn't
          the same as nobody being involved.
        </P>

        <P>
          Admins can delete an ECN with the <strong>Delete</strong> button at
          the top of its page, after confirming — meant for a duplicate or a
          notice entered by mistake. An ECN records a change that was made, so a
          superseded notice should still be revised (an R suffix), not deleted.
          Deleting removes the notice with its comments and attachments; its
          MFGFRM-038 checklist is left in SharePoint. Nobody else sees the
          button.
        </P>
      </>
    ),
  },
  {
    id: "drawing-file-logs",
    title: "Drawing File Logs",
    group: "Engineering",
    keywords: [
      "drawing",
      "drawings",
      "drawing log",
      "drawing file logs",
      "cad",
      "ccc",
      "cec",
      "sketch",
      "sketches",
      "engineering sketches",
      "change log",
      "drawing work sheet",
      "work sheet",
      "form e006",
      "print a drawing",
      "print distribution",
      "ecn",
      "revision",
      "rev",
      "dwg",
      "part number",
      "sk_num",
      "ventura",
      "record a change",
      "sheet date",
      "drawing completed",
      "log book date",
    ],
    searchText:
      "Drawing File Logs brings Engineering's drawing registers together on one screen as tabs: CAD Drawings, CCC Drawings, CEC Drawings and Engineering Sketches. Each tab is a searchable table; click any row for the full record and its change log — the dated revisions and ECNs that SharePoint stores across 48 columns. Search covers the ECNs too, so you can find which drawing a change notice affected. Admins can add a drawing, edit its details, and record a change, which also updates the drawing's current revision. Admins can also correct an existing change entry with the pencil beside it, which edits just that entry without moving the drawing's current revision; clearing all three values empties the slot and frees it for reuse. A drawing has sixteen change slots; once they're used the app says so rather than overwriting an old entry. CAD drawings carry By, Entered By and Software, which behave like drop-downs built from the values already in use while still accepting a new one, and the New Drawing field is no longer on the add or edit form. On CAD the two main dates are labelled Drawing Completed and Sheet Date; a new drawing's Sheet Date starts at today and can be changed. The Log Book Date is read-only: older drawings still show it on their panel, but it is no longer entered or printed. Every date in the drawing registers, including the change log, can be picked back to 1950 for documenting older drawings. Engineering Sketches has its own columns (sketch number, V code, Ventura) and no change log, because the list doesn't have one; it opens newest sketch number first, and a new sketch's number is filled in with the next free one, which you can change before saving. Every register's columns can be sorted, and short columns like Size and Rev can be filtered. Reading and searching are open to everyone. Open a CAD drawing and click Work Sheet to print FORM #E006, the Drawing Work Sheet that accompanies a drawing until release: it opens in a new tab already filled in from the register, laid out for 8.5 x 11 portrait, with the print dialog open so you can print it or Save as PDF. It prints the Sheet Date and Drawing Completed dates, the Entered By / By initials and all sixteen change slots — both of which the old form left off — without the slot number, and with a narrow Date Changed column to leave room for the ECN #. The Log Book Date is not printed; its line is left blank. It also prints the sections that exist only on paper: Prototype / Preliminary / Production, the checked-approved, entered-in-system and to-mylar dates, and the Print Distribution block, all left blank to fill in by hand. The Work Sheet is CAD only.",
    render: () => (
      <>
        <P>
          <strong>Drawing File Logs</strong> puts Engineering's drawing registers
          on one screen. Reach it from the <strong>Drawing File Logs</strong> card
          on the Dashboard, or the <strong>Departments</strong> dropdown's
          Engineering group.
        </P>
        <P>
          The registers are <strong>tabs</strong>: CCC Drawings, CEC Drawings and
          Engineering Sketches (CAD Drawings joins them shortly). The tab is part
          of the link, so a shared URL opens on the same register.
        </P>
        <H3>The change log</H3>
        <P>
          <strong>Click any row</strong> for the full record. On the drawing
          registers that includes the <strong>change log</strong> — each revision
          with its date and the ECN that caused it. SharePoint keeps this spread
          across forty-eight columns where nobody can read it; here it's a table.
        </P>
        <P>
          Search covers the ECNs as well as drawing numbers, part numbers and
          descriptions — so "which drawing did ECN-0031 change?" is a question you
          can actually answer. Type the ECN.
        </P>
        <H3>Recording a change — admins</H3>
        <P>
          Open a drawing and use <strong>Record a change</strong>: a date, the ECN
          and the new revision. The revision you enter also becomes the drawing's
          current revision, so the table and the change log can't drift apart.
        </P>
        <P>
          <strong>Correcting a change:</strong> hover a row in the change log and
          use the pencil. That edits just that entry — it doesn't touch the
          drawing's current revision, since fixing an old typo shouldn't make an
          old date the latest. Clearing all three values empties the slot and frees
          it for reuse, which is how you undo a change recorded by mistake.
        </P>
        <P>
          Each drawing has <strong>sixteen change slots</strong> — that's the
          SharePoint list's limit, not the app's. The panel shows how many are
          used (e.g. "3/16"). Once all sixteen are full the button is disabled and
          the app explains why; it won't quietly overwrite the oldest entry.
          Further changes need recording in SharePoint, or more columns adding to
          the list.
        </P>
        <H3>Initials and software on CAD</H3>
        <P>
          CAD drawings carry <strong>By</strong>, <strong>Entered By</strong> and{" "}
          <strong>Software</strong>. These behave like drop-downs: click the arrow
          to pick from what's already been used, or just type. A value nobody has
          used before is flagged as new, and once saved it becomes one of the
          choices for everyone next time — so the lists build themselves and nobody
          has to maintain them.
        </P>
        <P>
          The <strong>New Drawing</strong> field is no longer on the add or edit
          form; existing values still show on the drawing's panel.
        </P>
        <H3>CAD dates</H3>
        <P>
          A CAD drawing's two main dates are <strong>Drawing Completed</strong>{" "}
          and <strong>Sheet Date</strong> (SharePoint still calls them
          DateCompleted and DrawingDATE). When you add a drawing, its{" "}
          <strong>Sheet Date starts at today</strong> — change it if the sheet
          is dated otherwise. Editing a drawing never changes a date you didn't
          touch.
        </P>
        <P>
          The <strong>Log Book Date</strong> is <strong>read-only</strong>. Older
          drawings still show theirs on the drawing's panel, but it's no longer on
          the add or edit form and isn't printed.
        </P>
        <P>
          Every date in the drawing registers — including the change log's — can
          be picked <strong>back to 1950</strong> from the year drop-down, so an
          older drawing can be documented with its real dates. (Elsewhere in ARC
          the year list covers the last thirty years.)
        </P>

        <H3>Printing the Drawing Work Sheet</H3>
        <P>
          Open a CAD drawing and click <strong>Work Sheet</strong>. That opens{" "}
          <strong>FORM #E006</strong> — the Drawing Work Sheet that accompanies a
          drawing until it's released to production — in a new tab, already filled
          in from the register, with the print dialog open. Choose your printer, or{" "}
          <em>Save as PDF</em>. It's laid out for 8.5 × 11 portrait.
        </P>
        <P>
          It prints the drawing's <strong>Sheet Date</strong> and{" "}
          <strong>Drawing Completed</strong> date, and two things the old form
          left off: the <strong>Entered By</strong> and <strong>By</strong>{" "}
          initials, and the <strong>second half of the change history</strong>{" "}
          (revisions 9–16). All sixteen slots are printed, in the two columns the
          paper form uses — with <strong>no slot number</strong>, since it read
          like the revision and isn't, and a narrow <strong>Date Changed</strong>{" "}
          column that leaves the ECN # room. The <strong>Log Book Date</strong>{" "}
          isn't printed; its line is left blank so the rest of the form stays
          where it was.
        </P>
        <P>
          The rest of the form is <strong>deliberately blank</strong> — Prototype /
          Preliminary / Production, the checked-approved, entered-in-system and
          to-mylar dates, and the whole <strong>Print Distribution</strong> block.
          None of those exist in SharePoint; they're ruled lines to complete by hand
          as the drawing moves. The distribution note about prototype and
          preliminary prints is on there too.
        </P>
        <P>
          It's <strong>CAD only</strong>. The sheet is CAD's form, and the other
          registers don't carry the fields it prints.
        </P>

        <H3>Engineering Sketches is different</H3>
        <P>
          The sketch register has <strong>no change log</strong> — the list simply
          doesn't have those columns. It carries a sketch number, V code and
          Ventura reference instead, and the table and detail panel show those.
        </P>
        <P>
          It opens <strong>newest sketch number first</strong>. When you add a
          sketch, <strong>Sketch No. is filled in with the next free
          number</strong> — one past the highest in the register. You can change
          it before saving; if the number you type is already used, the form
          says which sketch has it, but still lets you save.
        </P>
        <H3>Sorting and filtering</H3>
        <P>
          Every register's columns can be sorted: click the arrows beside a
          column heading, and click again to reverse it. Short columns such as
          Size, Rev or Ventura also have a filter — click the heading's name to
          pick the values to show. CAD, CCC and CEC open with the most recently
          dated drawings first until you choose a column.
        </P>
        <H3>Who can change what</H3>
        <P>
          Drawing records are controlled documents, so{" "}
          <strong>adding, editing and recording changes is limited to admins</strong>.
          Everyone else gets the full table, the search and the change log —
          reading is the point — but no New button and no row actions.
        </P>
        <Tip>
          The table shows the first 200 matching rows with a "Show all" link
          underneath. Engineering Sketches runs to well over a thousand, so that
          keeps searching quick; the filters and counts always cover the whole
          register.
        </Tip>
      </>
    ),
  },
  {
    id: "csa-listings",
    title: "CSA Listings",
    group: "Engineering",
    keywords: [
      "csa",
      "csa listings",
      "certification",
      "certified",
      "listing",
      "file number",
      "lr number",
      "date certified",
      "also cover",
      "part no included",
      "certificate",
      "compliance",
      "approval",
      "standards",
    ],
    searchText:
      "CSA Listings is Altronic's register of CSA certification files, under Engineering. Each row is one file: its File Number (the CSA file identifier), the product, other products or variants the file also covers, the part numbers included, the certification date, and a running History. Certificates and supporting documents attach to a listing. Search covers everything including the long fields, so you can find a listing by a part number buried in Part No Included. Click the paperclip in the Attachments column to open a listing's certificates — that is open to ANYONE signed in, since looking a certificate up is what the register is for. Admins can also add and remove files from that same box. Adding, editing and deleting listings is limited to admins because these are compliance records; reading, searching and downloading certificates are open to everyone. Reach it from the CSA Listings card on the Dashboard or the Departments dropdown's Engineering group.",
    render: () => (
      <>
        <P>
          <strong>CSA Listings</strong> is the register of Altronic's CSA
          certification files. Reach it from the <strong>CSA Listings</strong>{" "}
          card on the Dashboard, or the <strong>Departments</strong> dropdown's
          Engineering group.
        </P>
        <P>
          Each row is one certification file. <strong>File Number</strong> is the
          CSA file identifier and how everyone refers to a listing;{" "}
          <strong>Also Cover</strong> and <strong>Part No Included</strong> list
          the other variants and the part numbers the file covers, and{" "}
          <strong>History</strong> is a running note of amendments and audits.
        </P>
        <H3>Finding a listing</H3>
        <P>
          One search box, and it reaches <em>everything</em> — including the long
          fields. That matters: if you're chasing whether a particular part number
          is covered, it's almost certainly buried in Part No Included rather than
          in the file number, and the table can only show the first line of those
          fields. Type the part number and the right file surfaces. Adding more
          words narrows. The search sits in the URL, so you can send someone a
          link to the listing you're looking at.
        </P>
        <P>
          Long fields show their first line with a <strong>+N more</strong> hint —
          hover to see the whole thing, or open the listing.
        </P>
        <H3>Certificates and documents</H3>
        <P>
          <strong>Click the paperclip</strong> in the Attachments column to open
          a listing's certificates. That is open to{" "}
          <strong>anyone signed in</strong> — looking a certificate up is what
          the register is for — and each file downloads from there. A listing
          with no files shows a dash instead.
        </P>
        <P>
          Admins can add and remove files from that same box, or from the
          Attachments panel at the bottom of the Edit form. On a <em>new</em>{" "}
          listing you'll be asked to save first — a file needs a saved record to
          attach to.
        </P>
        <H3>Who can change what — admins only</H3>
        <P>
          Certification files are compliance records, so{" "}
          <strong>adding, editing and deleting are limited to admins</strong>.
          Everyone else gets the full table and search, and can open and
          download the certificates, but no New button and no row actions, with
          a note saying so. Ask an admin if a listing needs updating.
        </P>
        <Tip>
          The small grey number beside a file number is the id the listing carried
          over from the original data. It's shown so you can tie a row back to the
          old records; nothing in ARC writes it.
        </Tip>
      </>
    ),
  },
  {
    id: "parts-list",
    title: "Parts List",
    group: "Engineering",
    keywords: [
      "parts list",
      "part number",
      "altronic part",
      "parts book",
      "component list",
      "hco",
      "surface mount",
      "through hole",
      "sil",
      "global search",
      "manufacturer",
      "mfg number",
      "rating",
      "resistor",
      "capacitor",
      "sap",
      "sign-off",
      "approve",
      "approval",
      "approval workflow",
      "workflow",
      "diagram",
      "flowchart",
      "new part",
      "parts roles",
      "reviewing engineer",
      "sap admin",
      "hco editor",
      "parts editor",
      "suggest a correction",
      "correction",
      "description",
      "type",
      "sil cat",
    ],
    searchText:
      "The Parts List holds every Altronic part number, under Engineering. It replaces the Altronic Component List Power App and its 175 separate lists with two: the Altronic Part List (every prefix except the HCO components) and the Altronic Component List (601 and 611 Through Hole, 701 711 and 712 Surface Mount, 722 and 723 Controlled Parts). A part's first three digits are its parts list and its first digit is its Parts Book. From the landing page pick a Parts Book (100 to 900) and then a list, or type into the box: a three-digit number opens that list, a whole part number opens the part, a single digit opens that book, and anything else runs a Global Search. Global Search covers both lists at once. A part's page and a single list load just what they show, in about a second; Global Search, the Parts Book counts and New part need every part number, so they take longer the first time, and New part leaves the number blank until both lists have loaded. Export components downloads the Component List as a CSV. The search panel down the left has one box per field; searches are not case sensitive and match part of the text, so apacit finds capacitor. Use & to search several things in one box, like resistor&1k; spaces around & count as part of the search, but spaces around a dash don't, so capacitor-ceramic finds CAPACITOR - CERAMIC. Use * as a wildcard: 15k* finds values starting with 15k, *50 values ending with 50, *50* values with 50 anywhere. Search everything matches words in any field. Every search is in the web address, so you can send a search as a link. The table sorts by any column and each column header opens a filter. A component's page shows what Rating A, B and C mean for that type of component, from the HCO entry rules. Parts loaded from the old app have no sign-off status because it didn't record approvals. Adding, editing and approving parts is limited to the people on the Parts Roles list, managed by ARC admins at Admin, Parts Roles: The Add role adds Part List parts and HCO components except 722, and suggests corrections to parts they cannot edit; Parts editor also edits existing parts on both lists and adds to 722; Reviewing engineer approves new components at Engineering Review; SAP admin adds new parts to SAP, gives final approval and can edit every field. Click New part on a list to add one; the next free number is filled in. Only the SAP admin can start a new list; anyone else typing a number on a list that does not exist yet gets an Ask the SAP admin button, which emails the request. A new component goes to the reviewing engineers, then the SAP admin; a new Part List part goes to the SAP admin. A workflow diagram shows both approval paths, the sign-off status at each step, and who is emailed. Approve records a comment in the Approval history. The SAP admin answers Added to SAP, Does not need to be added to SAP, or Will be added to SAP but requires more information, from the buttons in the email or on the part's page; every answer approves the part and emails whoever added it which answer was given. Editing an approved part does not send it back for approval, but the SAP admin is emailed what changed. Part numbers can't be changed. A new component's description is picked: a Description, then a Type from that description's list, and on the 722 and 723 Controlled Parts lists a control category first: a SIL category such as SIL CAT 1, saved in capitals like SIL CAT 1 - CAPACITOR - CERAMIC, or COO-CNTL for a controlled part that is not SIL, saved like COO-CNTL - CAPACITOR - CERAMIC. Editing a component keeps a plain text box. The SAP admin and the reviewing engineers manage the description lists from Descriptions on the Parts List landing page.",
    render: () => (
      <>
        <P>
          The <strong>Parts List</strong> holds every Altronic part number. It
          replaces the <strong>Altronic Component List</strong> Power App, which
          read 175 separate SharePoint lists, with two: the{" "}
          <strong>Altronic Part List</strong> and the{" "}
          <strong>Altronic Component List</strong>, which holds the HCO
          components (601 and 611 Through Hole, 701, 711 and 712 Surface Mount,
          and 722 and 723 Controlled Parts). Reach it from the <strong>Parts List</strong> card on the
          Dashboard, or the <strong>Departments</strong> dropdown's Engineering
          group.
        </P>
        <P>
          A part number's first three digits are its <strong>parts list</strong>{" "}
          — the old list it came from — and its first digit is its{" "}
          <strong>Parts Book</strong>. You never need to know which of the two
          SharePoint lists a part is on; ARC works that out from the number.
        </P>
        <P>
          The labels on the tiles follow <strong>EWI-005</strong> (Component/Document
          Part Number Guidelines). A Parts Book is named by its product code (the
          300 book is <strong>Altronic III Ignition</strong>). EWI-005 leaves 8
          unused, so the 800 book is called <strong>Special Products</strong>. A
          list is labelled by
          its second digit, the assembly level, and its third digit, the device type
          (list 309 is <strong>Components / Hardware · Wire Diagram / Sales
          Drawing</strong>). Hover over a tile, or a list's subtitle, to see each
          digit in the EWI's own words. Where EWI-005 doesn't assign a device type,
          only the assembly level is shown. Older part numbers predate the
          guideline, so not every part in a list will match its label. The HCO
          lists keep their Through Hole, Surface Mount and Controlled Parts labels.
        </P>
        <H3>Finding a part</H3>
        <P>
          On the landing page, pick a <strong>Parts Book</strong> (100 to 900) to
          see its lists, then pick a list. Or type into the box at the top:
        </P>
        <UL>
          <LI>a three-digit number (<strong>601</strong>) opens that list;</LI>
          <LI>a whole part number (<strong>601110</strong>) opens the part;</LI>
          <LI>a single digit (<strong>6</strong>) opens that Parts Book;</LI>
          <LI>anything else runs a Global Search for it.</LI>
        </UL>
        <P>
          <strong>Global Search</strong>, top right, searches both lists at once
          when you don't know where a part lives.
        </P>
        <P>
          <strong>Export components</strong>, beside it, downloads the whole
          Altronic Component List as a CSV file — every component except
          deleted numbers, with every field a component's page shows. Excel
          may drop a leading zero (a footprint like 0603) when it opens the
          file; open it through Data → From Text to keep those as text.
        </P>
        <P>
          From inside a list, the <strong>Parts Book</strong> link at the top
          (for example <strong>700 Parts Book</strong>) takes you back to that
          book's lists, so you can move to the next list without starting over.
        </P>
        <P>
          <strong>How fast it opens.</strong> A part's page, and a single list,
          load just what they show, usually in about a second. Global Search,
          the Parts Book's counts and <strong>New part</strong> need every part
          number on both lists, so they take longer the first time — about ten
          seconds, more when SharePoint is busy — and are quick after that.
          While New part waits, it says so and leaves the number blank rather
          than guess at the next free one.
        </P>
        <P>
          <strong>On a phone</strong>, opening a Parts Book hides the other books
          and shows just its lists — <strong>All Parts Books</strong> brings them
          back. A list shows each part as a card (part number, sign-off,
          description and the main details) instead of the table; tap a card to
          open the part. Use <strong>Sort by</strong> and the A–Z button above
          the cards to change the order.
        </P>
        <H3>Searching a list</H3>
        <P>
          The search panel down the left has one box per field, just like the old
          app. Searches are not case sensitive and match part of the text, so{" "}
          <strong>apacit</strong> finds capacitor. To look for several things in
          one box, separate them with <strong>&amp;</strong>:{" "}
          <strong>resistor&amp;1k</strong>. Spaces around the &amp; count as
          part of the search, so <strong>hello &amp; world</strong> won't match
          "helloworld". Spaces around a dash don't matter, so{" "}
          <strong>capacitor-ceramic</strong> also finds "CAPACITOR - CERAMIC".
          Fill in several boxes and a part has to match all of them.
        </P>
        <P>
          In the value boxes — Rating A/B/C, Tolerance, Temp Min and Temp Max — a
          number only matches where a number starts. So <strong>1uF</strong>{" "}
          finds 1uF but not .1uF, .01uF or 11uF, and <strong>50V</strong> doesn't
          find 250V. <strong>.1uF</strong> still finds 0.1uF. The other boxes,
          like Altronic Part # and Mfg Number, match any part of the text, so{" "}
          <strong>1018</strong> still finds 701018.
        </P>
        <P>
          Use <strong>*</strong> as a wildcard in any box, Search everything
          included. With a * in it, the search has to match the whole value:{" "}
          <strong>15k*</strong> finds values that start with 15k,{" "}
          <strong>*50</strong> values that end with 50, and <strong>*50*</strong>{" "}
          values with 50 anywhere in them, so 250V is found too.{" "}
          <strong>1*w</strong> finds values that start with 1 and end with W.
          Typing a wildcard in the Parts Book's box, like <strong>701*</strong>,
          runs a Global Search.
        </P>
        <P>
          <strong>Search everything</strong>, at the top of the panel, matches
          words in any field, in any order. Every search is kept in the web
          address, so you can send someone a link to exactly what you're looking
          at. On a phone the panel folds away behind a <strong>Search</strong>{" "}
          button, and opens by itself whenever a search is active.
        </P>
        <P>
          <strong>Component lists search their whole family.</strong> A search
          from the 701, 711 or 712 list looks through all three, and one from
          601 or 611 looks through both — the old app kept these as one Surface
          Mount list and one Through Hole list. The count above the table says
          which lists it covered. With no search, a list shows only its own
          parts. 722 and 723 (Controlled Parts) search each other the same way.
        </P>
        <P>
          <strong>Range search.</strong> On the component lists (601, 611, 701,
          711, 712, 722) and in Global Search, Rating A/B/C, Tolerance, Temp Min
          and Temp Max each have a small <strong>R</strong> button, as in the old
          app. Press it and the box becomes <strong>From</strong> and{" "}
          <strong>To</strong>; fill in either or both. Values are read the way
          engineers write them — <strong>4K7</strong> is 4,700,{" "}
          <strong>.1uF</strong> is 100 nF, <strong>250mW</strong> is 0.25 W,{" "}
          <strong>1/4W</strong> too — and the panel says how it read what you
          typed. So a 1K to 10K search finds a 4K7 resistor. (The old app read
          4M1 as 4; ARC reads it as 4.1 M.) A value stored as a range, like
          "4.5V TO 5.5V", is found when it overlaps yours. Units only have to
          agree when both sides give one, so a 5V to 12V search skips "10mA".
          Parts whose field holds no number — "SEE DATA SHEET", "X7R" — can't be
          found by range, and the panel says how many there are. Press R again
          to go back to a text search.
        </P>
        <P>
          Click any column heading's arrow to sort, or the heading itself to
          filter by its values. A list shows its first 150 parts; use{" "}
          <strong>show all</strong> for the rest. The count always covers every
          match.
        </P>
        <H3>A part's page</H3>
        <P>
          Click a part to open it. On a component, the <strong>Ratings</strong>{" "}
          card says what Rating A, B and C mean for that kind of part — for a
          resistor, resistance, power and working voltage — using the HCO entry
          rules, except that a resistor's power and working voltage follow the
          order the existing parts were entered in. When the description doesn't name a type those rules cover, the
          ratings keep their plain names. On <strong>New part</strong>, the three
          rating boxes are named the same way and change as you pick the
          Description: a resistor asks for Resistance, Power and Working voltage,
          and an IC for Voltage, Current and Pin count. A component list's
          columns say Rating A, B and C, because one list mixes kinds of part.
          Narrow it to one kind, for example by searching the Description for
          resistor, and the columns are named for it: Resistance (A), Power (B)
          and Working voltage (C). If even one part on screen is a different
          kind, that column goes back to its plain name.
        </P>
        <P>
          Every part's page has a <strong>Datasheet</strong> line — on the
          Manufacturer card for a component, on the Purchasing card for a Part
          List part. It shows <strong>Open datasheet</strong> whenever the part's
          PDF (named by its part number) is in the Engineering Datasheets folder,
          and opens it in a new tab. For a component, ARC looks for the file
          itself rather than trusting the Has Data Sheet setting, and says so when
          the two disagree — then Edit on the Manufacturer card is where to put
          the setting right.
        </P>
        <P>
          A datasheet is optional. To add one with a new part, choose the PDF under{" "}
          <strong>Datasheet</strong> on the New Part form. It's saved as the part number (for example{" "}
          <code>604613.pdf</code>) once the part is added, whatever the file was
          called, and a component's Has Data Sheet is set to Yes for you. The PDF
          is read as soon as you choose it, so renaming or moving the file
          afterwards doesn't stop the upload; if it can't be read, the form says
          so and you choose it again. A part
          with no datasheet shows <strong>Upload datasheet</strong> on its page
          to anyone who can edit it or add parts to its list — the Add role
          included — for an existing part or if an upload didn't go through. Only PDFs are accepted, and an
          upload never replaces a datasheet that is already there.
        </P>
        <P>
          To swap a datasheet for a newer one, the SAP admin presses{" "}
          <strong>Replace datasheet</strong> beside Open datasheet, chooses the new
          PDF and confirms. It's saved under the same part-number name, so the
          link doesn't change, and the old PDF stays in the file's SharePoint
          version history if it's ever needed again. Nobody is emailed. Nobody
          else sees the button.
        </P>
        <P>
          <strong>Sign-off status</strong> shows where a new part is in its
          approval. Parts that came across from the old app show{" "}
          <strong>Not tracked</strong>: it didn't record approvals, so there is
          nothing to show.
        </P>
        <H3>Who can change parts</H3>
        <P>
          Everyone signed in can read and search the Parts List. Adding, editing
          and approving parts is limited to the people on the{" "}
          <strong>Parts Roles</strong> list, which ARC admins manage from{" "}
          <strong>Admin → Parts Roles</strong>:
        </P>
        <UL>
          <LI>
            <strong>Add</strong> — adds Part List parts and HCO components
            (except in the 722 and 723 Controlled Parts lists). An editor can't change an existing part;
            they use <strong>Suggest a correction</strong> instead.
          </LI>
          <LI>
            <strong>Parts editor (incl. HCO)</strong> — also edits existing parts
            on both lists, and adds to the 722 and 723 lists.
          </LI>
          <LI>
            <strong>Reviewing engineer</strong> — approves new HCO components at
            the Engineering Review step.
          </LI>
          <LI>
            <strong>SAP admin</strong> — adds new parts to SAP and gives the final
            approval, and can edit every field.
          </LI>
        </UL>
        <P>
          If you don't hold a role, you won't see the <strong>New part</strong>{" "}
          button or any <strong>Edit</strong> buttons, and a part's page says who
          to ask.
        </P>
        <H3>Adding a part</H3>
        <P>
          Open the list the part belongs in and click <strong>New part</strong>.
          The next free number in that list is filled in for you (
          <strong>Next free</strong> fills it in again if you change it). You can
          also click New part on the Parts List landing page and type any number.
          The form follows the number: a 601, 611, 701, 711, 712 or 722 number
          gets the component fields, and anything else the Part List fields.
        </P>
        <P>
          Only the SAP admin can start a <strong>new list</strong>. If you type a
          number on a list that doesn't exist yet — 411001 when the 400 book only
          has list 410 — the form says so and offers{" "}
          <strong>Ask the SAP admin</strong>, which emails them the number and
          description you typed. The SAP admin adds the part, and it becomes the
          new list's first.
        </P>
        <P>
          The component lists are <strong>linked</strong>: 701, 711 and 712 for
          Surface Mount, 601 and 611 for Through Hole, and 722 and 723 for
          Controlled Parts. When the list you open
          is full, the form fills in the next free number from the next linked
          list instead and says so — on a full 701 and 711 you get a 712 number,
          with a note that 701 and 711 are full. When every linked list in the
          category is full, the form offers{" "}
          <strong>Ask the SAP admin for the next list</strong>, which emails them
          to create one. A new list has to be added to ARC before its first
          part goes in; until then ARC would treat it as an ordinary Part List
          list.
        </P>
        <P>
          Fields marked * are required, following the old app's rules. On a Part
          List part that's everything except Mfg Part #, Manufacturer, Date
          Drawing, Drawing Size and Notes; SAP # is left for the SAP admin. On a
          component it's everything except Notes, plus any rating that doesn't
          apply to that kind of part. The datasheet PDF is optional — add it now
          or later from the part's page. ARC won't accept a number that's already taken
          or that doesn't start with the list you're adding to (or, on a
          component list, one of the linked lists after it).
        </P>
        <H3>Describing a new component</H3>
        <P>
          A new component's description is picked, not typed, as in the old app.
          Pick a <strong>Description</strong> first (Capacitor, Resistor, IC…),
          then a <strong>Type</strong> from that description's list — Type stays
          greyed out until a Description is picked. On the 722 and 723 Controlled
          Parts lists you also pick a <strong>control category</strong>, which
          goes first: a SIL category (SIL CAT 1 or SIL CAT 2), or{" "}
          <strong>COO-CNTL</strong> for a controlled part that isn't SIL, which
          saves as <strong>COO-CNTL - CAPACITOR - CERAMIC</strong>. The form shows what it will save, in capitals: for example{" "}
          <strong>SIL CAT 1 - CAPACITOR - CERAMIC</strong>. Some descriptions,
          like Relay, have no types and save on their own.
        </P>
        <P>
          Editing a component later still uses a plain text box for its
          description, so existing descriptions that don't fit the lists are
          left as they are. Part List parts are described in a text box too.
        </P>
        <P>
          The SAP admin and the reviewing engineers manage the lists: click{" "}
          <strong>Descriptions</strong> on the Parts List landing page to add,
          rename, reorder or remove a description, its types, or a control
          category. Other is always offered and isn't on the list.
          Changes only affect what new parts are offered — no existing part
          changes.
        </P>
        <H3>Deleting and reusing a part number</H3>
        <P>
          The SAP admin can delete a part number: <strong>Delete part number</strong>{" "}
          at the bottom of the part's page. You give a reason and type the number
          back to confirm. The part disappears from every list and search, every
          field is cleared, its datasheet (if it has one) is moved to
          Datasheets/Deleted, and your name, the time and the reason are kept.
          Nobody else sees the button.
        </P>
        <P>
          A deleted number is <strong>reused</strong>. When somebody adds a part to
          that list, Next free offers the lowest deleted number first, and the form
          says it's a reused number. You can also type a deleted number yourself.
          Nothing from the old part carries over: the new part starts empty,
          starts its own approvals, and shows its own submitter. A link to a
          deleted number that hasn't been reused yet says who deleted it and why.
          Anything that still points at the number — a drawing, a BOM, SAP — will
          mean the new part once it's reused, so delete only numbers that were
          never really used.
        </P>
        <H3>Approvals</H3>
        <P>
          A new part goes through these steps before it's Approved. Each says
          who takes it, the sign-off status it lands in, and who is emailed.
        </P>
        <PartsApprovalWorkflowDiagram />
        <P>
          A new <strong>component</strong> goes to the reviewing engineers, who get
          an email listing every field, with each rating named for that kind of
          part (Resistance, Working voltage…). One of them opens it, corrects
          anything wrong with Edit, and clicks <strong>Approve</strong> with an
          optional comment. It then goes to the SAP admin, who gets the same email
          a new Part List part gets, plus the reviewer's comments, and adds it to
          SAP and approves it. A new{" "}
          <strong>Part List part</strong> goes straight to the SAP admin. Each
          approval, with its comment, is kept in the part's{" "}
          <strong>Approval history</strong>.
        </P>
        <P>
          The SAP admin's email lists every field of the part and has three
          answers: <strong>Added to SAP</strong>,{" "}
          <strong>Does not need to be added to SAP</strong>, and{" "}
          <strong>Will be added to SAP but requires more information</strong>. Each
          one opens the part in ARC with that answer picked — nothing is approved
          until you click Approve there. The same three answers are offered when
          you click Approve on the part's page. Every answer approves the part,
          and whoever added it is emailed which one you picked. "Requires more
          information" needs a note saying what's missing, which goes in that
          email.
        </P>
        <P>
          If you approve parts, the Parts List landing page tells you how many are{" "}
          <strong>waiting for you</strong>. Click it to see them.
        </P>
        <H3>Editing a part</H3>
        <P>
          On a part's page, click <strong>Edit</strong> on the card you want to
          change. Only the fields you change are saved, and a required field can't
          be left blank. Editing an approved part doesn't send it back for
          approval, but the SAP admin is emailed what changed so SAP can be kept
          in step. A part number can't be changed — raise the right number as a
          new part.
        </P>
        <P>
          If you can add parts but not edit them, a part's page has a{" "}
          <strong>Suggest a correction</strong> button instead. Say what should
          change — a typo, a wrong manufacturer number — and the reviewing
          engineers and the SAP admin are emailed your message with a link to the
          part. Nothing changes on the part until one of them edits it.
        </P>
        <Tip>
          The old Altronic Component List app still works during the move. A part
          added there reaches ARC the next time the lists are topped up, so check
          with Engineering before relying on one being in both places.
        </Tip>
      </>
    ),
  },
  {
    id: "build-requests",
    title: "Build Requests",
    group: "Engineering requests",
    keywords: [
      "build request",
      "build requests",
      "BR",
      "br number",
      "add part",
      "parts",
      "part status",
      "pcb checklist",
      "harness checklist",
      "work order",
      "wo no",
      "rush",
      "lead time",
      "requestor",
      "prototype",
      "sample",
      "ready for production",
      "production complete",
      "build request production complete",
      "production hand-off",
      "build request from eir",
      "build request from gray market",
      "build request from gmr",
      "build request from fait",
      "raised from",
      "link existing",
      "unlink build request",
      "workflow",
      "process",
      "diagram",
      "flowchart",
    ],
    searchText:
      "Build Requests ask manufacturing to build parts. A workflow diagram shows the whole process: the requestor raises the request, which starts as Pending Submission while it is worked on; the engineer adds parts, prepares each one and presses Mark as Ready for Production on it; once every part is ready a note says Ready for Production needs pressing now, and the assigned engineer presses it on the request to submit it to production; Amanda Hoagland moves each part to In Production and then Production Complete, presses Build Request Production Complete, and Sheila Horn reviews the request and presses Mark Build Request Complete. There is no Status dropdown: these buttons move the request along. A request can also be raised from a task with the Create Build Request button on the task page, which prefills the task's name and project, locks the Task Reference, and copies the task's discussion into the request's comments; the two then link to each other and share one comment thread, with a comment on a part appearing on both marked as coming from that part. A request can also be raised from an EIR, a Gray Market request or a FAIT with the Create Build Request button in the Build requests card on its page: the form fills in the title and project, picks the record's linked task when there is one (an EIR's promoted task, or the task of the EIR a Gray Market request or FAIT names), copies the record's comments across once, and adds the record's part as the request's first part (from a Gray Market request with its Qty of Parts for BR) — change or clear any of it before creating. The request still needs a task, so pick one or Create a task for this if none was picked. The record's Build requests card then lists the requests raised from it, and the build request shows Raised from with a link back; a request raised from a Gray Market request also writes its number into that request's Build Request No. Later comments are not copied between them. Link existing, beside Create Build Request, links a build request that already exists instead: pick it (open ones are listed first) and press Link. A build request links to one EIR, one Gray Market request and one FAIT, so if it is already linked to another of the same kind you are asked before it moves. Each linked build request on the card has an Unlink button. Linking or unlinking copies no comments, adds no part and emails nobody; linking one to a Gray Market request writes its number into Build Request No too, and unlinking leaves that number as it is. A request raised from the Build Requests list must name its task too: pick one (the request's project's tasks are listed first), or pick Create a task for this, which creates the task in the request's project and links them. A request with no task says so on its page and offers Link to a task, where you can pick a task or Create a task for this; a linked one has Change, which asks you to confirm before moving it to another task, a new one included. Anyone signed in can link or move one. The list's Not linked to a task box shows only the requests with no task, each marked No task. Comments made on the task or the request before they were linked are not copied: each page shows the other's earlier comments in a collapsed Earlier discussion panel, read-only, with a link to reply where they were posted.  Each request (BR_YYYY-####) has a header — status, type, lead time, requestor, engineer, customer — and any number of parts. Each part has its own comment thread, watchers, attachments, and a Part-Type checklist: PCB parts get the data-package checklist, Harness parts get the terminals checklist. A part's status moves through buttons, not a dropdown: Mark as Ready for Production (once its checklist, or its Part Number, Qty, Part Description, Part Type and Disposition, are complete), then Amanda Hoagland or an admin marks it In Production, On Hold or Production Complete. Create from the Build Requests list; add parts from the detail page. Email notifications fire for comments (request or part level), BR Status changes, Engineer Assigned changes, and a part's Part Status changes; part-comment emails open the request with that part expanded. Lead Free requests show a green flag and a warning banner on part printouts; each part has a Print part button for the production floor. Production hand-off: once every part is Ready for Production, the assigned engineer (or an admin) presses Ready for Production on the request, which emails Amanda Hoagland, Sheila Horn, the engineer, the watchers and the requestor; once every part is Production Complete the button becomes Build Request Production Complete, which asks Sheila Horn to review the request; she (or an admin) then presses Mark Build Request Complete, available while every part is still Production Complete. Each part reaching Production Complete emails the engineer, the request and part watchers and the requestor, and a request set from Production Complete to Complete emails the watchers, Amanda Hoagland, the engineer and the requestor. A task the request was raised from can't be marked Complete until the request is Complete. The list opens on Open requests and its search covers open requests; tick Search all build requests beside the search box to search every request whatever its status, Complete included.",
    render: () => (
      <>
        <P>
          <strong>Build Requests</strong> (Engineering menu → Build Requests)
          are how you ask manufacturing to build parts — prototypes, samples,
          production updates. Every request gets a number like{" "}
          <code>BR_2026-1019</code> (assigned automatically) and has two
          levels: the <strong>request header</strong> (status, type, lead
          time, requestor, engineer, customer) and any number of{" "}
          <strong>parts</strong> underneath it.
        </P>
        <H3>The workflow at a glance</H3>
        <P>
          A request moves through these steps. The two production buttons stay
          locked until every part has reached the status shown, and each step
          says who takes it and who is emailed. The sections below explain each
          step in detail.
        </P>
        <BuildRequestWorkflowDiagram />
        <H3>Creating a request</H3>
        <P>
          Click <strong>New Build Request</strong> on the list page. Give it a
          product or project name, pick the Type (Prototype, Standard, Sample,
          Modification, NPI, Component Obsolescence, or Design Update Testing)
          and Required Lead Time — picking <strong>Ship Date</strong> reveals a
          Quoted Ship Date field, and Type <strong>Sample (A-D)</strong>{" "}
          reveals the Sample Phase. You're set as the Requestor and a watcher
          automatically. The request opens ready for parts.
        </P>
        <P>
          Every new request names its <strong>Task</strong>, so the people
          working from tasks see it. Pick the task from the list (tasks in the
          request&apos;s project come first), or pick{" "}
          <strong>Create a task for this</strong>: ARC creates a task with the
          request&apos;s name in its first project reference, assigned to the
          engineer if you picked one, and links the two. Pick a project
          reference first — the new task is numbered within its project.
        </P>
        <P>
          You can also raise one <strong>from a task</strong>: the{" "}
          <strong>Create Build Request</strong> button on a task&apos;s detail
          page opens this same form with the task&apos;s name and project
          already filled in, its Task Reference locked to that task, and the
          task&apos;s whole discussion copied into the new request&apos;s
          comments — each comment keeping its original author and time. The
          two then link to each other: the build request shows the task it
          came from, and the task shows the request with its current status,
          and from then on they <strong>share one comment thread</strong> — a
          comment on either appears on both.
        </P>
        <P>
          That extends to <strong>parts</strong>: a comment on a part appears
          on the build request and on the linked task, marked as coming from
          that part and carrying a link that opens the part so a reply lands
          in the original thread. Each side emails its own watchers, so
          watching both the task and the request still means one email per
          comment.
        </P>
        <H3>Raising a request from an EIR, Gray Market request or FAIT</H3>
        <P>
          An EIR, a Gray Market request and a FAIT each have a{" "}
          <strong>Build requests</strong> card with a{" "}
          <strong>Create Build Request</strong> button. It opens this same
          form with the record&apos;s title and project filled in and the
          record shown as <em>Raised from</em>. If the record has a linked
          task — an EIR&apos;s promoted task, or the task of the EIR a Gray
          Market request or FAIT names — that task is already picked; you can
          change it, and if none is picked you pick one or create one, as for
          any build request.
        </P>
        <P>
          The record&apos;s <strong>part</strong> is added as the request&apos;s
          first part — its part number and description, and from a Gray Market
          request its <em>Qty of Parts for BR</em>. Change it on the form, or
          clear the part number to leave it off. The record&apos;s comments are
          copied into the new request once, each keeping its original author
          and time; comments made later are not copied between them.
        </P>
        <P>
          Afterwards the record&apos;s Build requests card lists every request
          raised from it with its status, and the build request shows{" "}
          <strong>Raised from</strong> with a link back. A request raised from
          a Gray Market request also writes its number into that request&apos;s{" "}
          <em>Build Request No</em>, after any number already there.
        </P>
        <P>
          For a build request that <strong>already exists</strong>, press{" "}
          <strong>Link existing</strong> on the same card, pick it (open ones
          are listed first) and press <strong>Link</strong>. A build request
          links to one EIR, one Gray Market request and one FAIT, so if it is
          already linked to another of the same kind ARC asks before moving
          it. Each linked build request on the card has an{" "}
          <strong>Unlink</strong> button, which asks first. Linking and
          unlinking copy no comments, add no part and email nobody. Linking
          one to a Gray Market request writes its number into Build Request
          No; unlinking leaves that number alone.
        </P>
        <H3>Linking a request to a task later</H3>
        <P>
          A request with no task says <em>Not linked to a task</em> under Task
          Reference on its page, with a picker to link it — pick a task, or{" "}
          <strong>Create a task for this</strong> to make one in the
          request&apos;s first project reference and link it. Tick{" "}
          <strong>Not linked to a task</strong> on the Build Requests list to
          see only those requests; each is marked <strong>No task</strong>. A
          linked request has a <strong>Change</strong> button, and moving it
          to another task asks you to confirm first: new comments will be
          copied to the new task, and that task can&apos;t be marked Complete
          until the request is. Anyone signed in can link or move a request.
        </P>
        <P>
          Comments made <strong>before</strong> the two were linked stay where
          they were posted — nothing is copied. Instead each page has a
          collapsed <strong>Earlier discussion</strong> panel under its
          comments showing the other one&apos;s earlier comments, read-only,
          with a link to reply where they were posted. From the moment they are
          linked, new comments are shared as usual.
        </P>
        <H3>Adding and editing parts</H3>
        <P>
          On the detail page, click <strong>Add Part</strong> and enter the
          part number, quantity, drawing info, and Part Type. Each part shows
          as a collapsible card — click it to expand and edit everything
          inline: WO No (filled by manufacturing), Disposition, and the
          multi-select Assembly / Operations / Testing pickers. A part&apos;s
          status is not a dropdown — it moves through buttons (below).
        </P>
        <H3>Moving a part through production</H3>
        <P>
          Next to <strong>Print part</strong>, each part has a red{" "}
          <strong>Mark as Ready for Production</strong> button. Press it only
          when everything for that part is ready: every checklist box ticked
          for a PCB or Harness part, or for any other part its Part Number,
          Qty, Part Description, Part Type and Disposition filled in. Until
          then the button is greyed and says what&apos;s left. After that,
          Amanda Hoagland (or an ARC admin) takes the part through
          production: <strong>Mark as In Production</strong>, then{" "}
          <strong>Put On Hold</strong> or{" "}
          <strong>Mark as Production Complete</strong>; a part on hold can go
          back into production or straight to Production Complete. Each step
          changes the part&apos;s Part Status, and the request&apos;s own
          production hand-off waits on those statuses.
        </P>
        <H3>Part-Type checklists</H3>
        <P>
          <strong>PCB</strong> parts show the 13-box data-package checklist
          (BOMs, Gerbers, coordinate data, fiducials, schematic…);{" "}
          <strong>Harness</strong> parts show the 4-box harness checklist
          (Terminals Ordered, New Terminal Tool, New Harness Processes, HI-POT
          Test). Other
          part types have no checklist. The card header shows checklist
          progress (e.g. 6/13) and turns green when complete.
        </P>
        <H3>Printing a part for the production floor</H3>
        <P>
          Expand a part and click <strong>Print part</strong> — a
          printer-friendly page opens in a new tab and pops the print dialog
          automatically (pick "Save as PDF" or a real printer). It carries
          everything the floor needs: quantities, drawing info, WO No, the
          process selections, the checklist state, special instructions and
          test plan. If the request is <strong>Lead Free (RoHS)</strong>, the
          printout carries a large warning banner.
        </P>
        <H3>Lead Free flag</H3>
        <P>
          Requests marked Lead Free (RoHS) show a green{" "}
          <strong>Lead Free</strong> chip on the list row and the detail
          header, and the banner on every part printout — it changes solder
          and process requirements, so it's surfaced everywhere.
        </P>
        <H3>Two levels of comments</H3>
        <P>
          The <strong>request header</strong> has its own comment thread for
          request-wide discussion, and <strong>each part</strong> has its own
          thread for part-specific questions. @-mentions, auto-watching,
          watcher emails, and the "Notify everyone again" edit checkbox all
          work at both levels — a mention on a part emails a link that opens
          the request with that part expanded. Attachments also exist at both
          levels (on the header and on each part).
        </P>
        <H3>Handing a request to production</H3>
        <P>
          The request header carries a production button with three stages.
          There is no Status dropdown: these buttons, and the ones on each
          part, move a request along. Its status shows as the badge at the
          top.
        </P>
        <ul className="ml-6 list-disc text-sm leading-relaxed text-fg-muted">
          <li>
            <strong>Ready for Production</strong> — available once the
            request has at least one part and every part&apos;s Part Status
            is Ready for Production (or already Production Complete).
            Pressing it sets the request&apos;s status to Ready for
            Production. This is the last step of submitting the request: a
            new request starts as <strong>Pending Submission</strong> while it
            is being worked on, and once every part is ready a note beside the
            button says it needs pressing now.
          </li>
          <li>
            <strong>Build Request Production Complete</strong> — the same
            button, once the request is Ready for Production. It is available
            when every part is Production Complete, and sets the request to
            Production Complete.
          </li>
          <li>
            <strong>Mark Build Request Complete</strong> — the same button,
            once the request is Production Complete. Sheila Horn (the
            reviewer) or an ARC admin presses it after reviewing the request.
            Every part must still be Production Complete. It sets the
            request to <strong>Complete</strong>, and a task the request was
            raised from can then be completed.
          </li>
        </ul>
        <P>
          While parts are still short of the required status, the button is
          greyed and says how many parts still need to get there. Who can
          press it depends on the stage: <strong>Ready for Production</strong>{" "}
          is for the request&apos;s <strong>assigned engineer</strong> or an ARC
          admin, and <strong>Build Request Production Complete</strong> is for{" "}
          <strong>Amanda Hoagland</strong> or an ARC admin — the engineer hands
          the build to production, and production signs off that it&apos;s
          done. <strong>Mark Build Request Complete</strong> is for Sheila
          Horn or an ARC admin. Anyone else sees it greyed with the reason.
          Once the request is Complete the button goes away.
        </P>
        <P>
          Blocked, On Hold and Information Needed can no longer be set from
          ARC. Older requests may still show them; change them in SharePoint
          if you need to.
        </P>
        <P>Each step sends email (never to the person who took the step):</P>
        <ul className="ml-6 list-disc text-sm leading-relaxed text-fg-muted">
          <li>
            <strong>Request set to Ready for Production</strong> — Amanda
            Hoagland, Sheila Horn, the assigned engineer, the request&apos;s
            watchers and the requestor.
          </li>
          <li>
            <strong>A part set to Production Complete</strong> — the assigned
            engineer, the request&apos;s watchers, that part&apos;s watchers
            and the requestor. The email links to the part.
          </li>
          <li>
            <strong>Request set to Production Complete</strong> — Sheila Horn,
            asking her to review the request and set it to Complete. Watchers
            also get the usual status-change note.
          </li>
          <li>
            <strong>Request set from Production Complete to Complete</strong>{" "}
            — the watchers, Amanda Hoagland, the assigned engineer and the
            requestor, saying the build request is complete.
          </li>
        </ul>
        <P>
          Anyone on more than one of those lists gets one copy. These
          emails replace the ordinary status-change note for those steps, so
          nobody is emailed twice about the same change.
        </P>
        <H3>Email notifications</H3>
        <P>
          Build requests send email for: <strong>comments</strong> (request
          watchers + the assigned engineer, or a part's own watchers for part
          comments, plus anyone
          @-mentioned), <strong>BR Status changes</strong> (watchers + engineer
          + requestor), <strong>Engineer Assigned changes</strong> (personal
          "assigned / unassigned" notes plus a broadcast to watchers and the
          requestor), and a part's <strong>Part Status changes</strong> (that
          part's watchers), plus the production hand-off emails described
          above. Nothing else emails — adding/removing parts,
          checklist ticks, WO No, lead time, and customer edits are quiet. See
          the{" "}
          <a href="#notifications" className="text-accent underline-offset-2 hover:underline">
            Notifications
          </a>{" "}
          section for the full recipient rules.
        </P>
        <H3>Finding requests</H3>
        <P>
          The list page opens on <strong>Open</strong> requests (everything
          not Complete), with status pills to pick one status, filters for
          Project / Engineer / Requestor, and the standard all-fields search —{" "}
          <strong>searching a part number finds its build request</strong>, even
          though parts don&apos;t appear in the list. The search covers what the
          pills show, so it normally searches open requests. Tick{" "}
          <strong>Search all build requests</strong> beside the search box to
          search every request whatever its status, Complete included; if a
          search finds nothing open, the list tells you how many requests in
          other statuses match. Rush
          requests show a red Rush chip. The Dashboard's Build Requests card
          counts open requests (Mine = you're the requestor or the engineer).
        </P>
      </>
    ),
  },
  {
    id: "admin",
    title: "Admin section",
    group: "Admin",
    keywords: [
      "admin",
      "administrator",
      "permissions",
      "access control",
      "who can edit",
      "grant access",
      "add admin",
      "remove admin",
      "admin link",
      "project references",
      "projects admin",
      "engineering project log",
      "project log",
      "manage projects",
      "eir roles",
      "engineer role",
      "supply chain role",
      "field permissions",
      "who can edit",
      "operations projects admin",
      "operations project log",
      "panel projects admin",
      "panel user roles admin",
      "quick links",
      "quick links admin",
      "dashboard buttons",
      "dashboard shortcuts",
      "quick link order",
      "reorder quick links",
    ],
    searchText:
      "The Admin link in the header opens the Admin page: a button for every screen ARC admins look after, grouped by department (ARC, Engineering, Panels, Operations, Harness, Quality Control, Supply Chain), with a search box. Admins manage several things from the Admin section in the header: the list of admin users (/admin/admins), the Engineering Project Log — the master project list (/admin/projects), where a duplicate project can be deleted once nothing points at it any more, EIR roles (/admin/eir-roles) which control who can edit the Engineering Response (engineer role) and Buyer Code (supply chain role) fields on an EIR, the Operations Projects list (/admin/operations-projects) — the master project list for Operations tasks, Panel Projects and Panel User Roles, and Quick Links (/admin/quick-links) — button links shown above each department's cards on the Dashboard, grouped by department, reordered with up/down arrows within their own department, and shown to everyone signed in even though only admins can manage them. The Admin link only appears in the header for users on the admin list, and non-admins who open an /admin URL directly are sent back to the dashboard — the admin pages never show for them. Add an admin from the Admins page; their name appears in the header on their next sign-in. Removing yourself is disabled to prevent lockouts. A small hardcoded bootstrap set of admins stays in the code as a safety net.",
    render: () => (
      <>
        <P>
          The <strong>Admin</strong> link in the header only shows up for users
          whose email is in the Admins list. Click it to land on the Admin
          page: a button for every screen ARC admins look after, grouped by
          department — ARC, Engineering, Panels, Operations, Harness, Quality
          Control and Supply Chain — with a search box at the top.{" "}
          <strong>Admins</strong> opens the table of everyone who has admin
          access. If a non-admin opens an <code>/admin</code> URL directly,
          they're redirected to the dashboard — the admin pages never render for
          them.
        </P>
        <H3>Adding or removing admins</H3>
        <P>
          Click <strong>Add admin</strong> on the Admins page and enter the
          user's @altronic-llc.com email — that's the only field on the form.
          The Name column in the table is derived from the email automatically
          (e.g. <code>matt.smith@…</code> shows as "Matt Smith"). The new admin
          sees the Admin link the next time they reload the app.
        </P>
        <P>
          To revoke access, click <strong>Remove</strong> on the row you want
          to drop. You can't remove yourself — there's always a hardcoded
          bootstrap set of accounts in the code as a safety net, so the system
          stays accessible even if the Admins list is emptied by accident.
        </P>
        <H3>Engineering Project Log admin</H3>
        <P>
          The <strong>Engineering Project Log</strong> button on the Admin page
          (or navigate to <code>/admin/projects</code> directly) opens the
          Engineering Project Log — the master list of projects. Add new projects
          there and they immediately become available as Project Reference
          choices on tasks, EIRs, and test sheets.
        </P>
        <P>
          A <strong>Search</strong> box above the list narrows the projects
          shown, the same way search works everywhere else in ARC: multiple
          words all have to match, in any field, in any order, so{" "}
          <code>5000 AMP</code> still finds <code>0017-AMP-5000 Refresh</code>.
        </P>
        <P>
          To <strong>edit an existing project's number or name</strong>, hover
          the project and click the <strong>pencil</strong>. Both the number and
          the name live in the project title (e.g. <code>0017-AMP-5000 Refresh</code>),
          so one edit changes either — and if you change the leading number, the
          project moves to the matching table automatically.
        </P>
        <P>
          To <strong>delete a project</strong> — usually a duplicate — hover it
          and click the <strong>bin</strong>. ARC first checks the tasks, EIRs,
          ECNs, test sheets, build requests, build request parts, FAITs and
          project folders for anything still pointing at that project. If any
          do, it lists how many and won&apos;t delete: move them to the project
          you&apos;re keeping (change their Project Reference), then delete the
          duplicate. Deleting a project that&apos;s still in use would leave
          those records pointing at a project that no longer exists.
        </P>
        <P>
          The existing projects are split into tables by their project number —
          laid out as a 2×2 grid of quadrants on computer screens and stacked one
          below another on smaller screens, sorted by project title descending in
          each table:
        </P>
        <UL>
          <LI>
            <strong>New Projects</strong> — a three-digit number plus the
            requesting engineer's initials (e.g. <code>347-RW</code>).
          </LI>
          <LI>
            <strong>Legacy Projects</strong> — the four-digit <code>2000</code>
            -series that never had a number assigned previously.
          </LI>
          <LI>
            <strong>Engineering Items</strong> (<code>0xxx</code>) — engineering
            entries that aren't products.
          </LI>
          <LI>
            <strong>Insourcing</strong> (<code>5xxx</code>).
          </LI>
          <LI>
            <strong>Other</strong> — anything without a leading number (only
            shown when there's something in it).
          </LI>
        </UL>
        <H3>EIR Roles admin</H3>
        <P>
          The <strong>EIR Roles admin →</strong> link (or{" "}
          <code>/admin/eir-roles</code>) controls who can edit the restricted
          EIR fields. Add a user, then tick <strong>Engineer</strong> (lets them
          edit an EIR's <strong>Engineering Response</strong> and{" "}
          <strong>Technical Priority</strong>) and/or <strong>Supply Chain</strong>{" "}
          (lets them edit <strong>Buyer Code</strong>, <strong>Risk Part</strong>,{" "}
          <strong>Risk Part Level</strong>, <strong>LTB Date</strong>,{" "}
          <strong>Current Stock</strong> and <strong>Current Cost</strong>). A user can hold both. Everyone
          signed in can still edit every other EIR field — only those are gated.
          The checkboxes save instantly; remove a user to drop all their EIR roles.
          The page lists what each role unlocks, so you can see what you're
          granting before you tick it.
        </P>
        <P>
          <strong>Add user</strong> is a <strong>search over people already in
          the system</strong> — type a few letters of a name or email address
          and pick the person; their email and display name are filled in for
          you, so there's no address to type and no typo to make. Anyone already
          on the list is left out of the results (adding them twice would create
          a second row that quietly does nothing). If the staff directory can't
          be read, the page says so and offers a manual email box as a fallback
          — a hand-typed address has to match exactly how the person signs in,
          or the row grants nothing.
        </P>
        <P>
          On the EIR itself, a locked field shows a small lock icon and a
          tooltip explaining which role is required. Until the EIR Roles list is
          set up in SharePoint (real mode), gating stays off and everyone can
          edit both fields.
        </P>
        <H3>Operations Projects admin</H3>
        <P>
          The <strong>Operations Projects →</strong> link (or navigate to{" "}
          <code>/admin/operations-projects</code>) opens the master list of
          Operations projects — a separate list from the Engineering Project
          Log. Add a project's <strong>Number</strong> and <strong>Name</strong>{" "}
          and it immediately becomes available as a Project Ref choice on
          Operations tasks. Unlike the Engineering Project Log, there's no
          bucketed 0xxx/2xxx/5xxx table split — Operations project numbers
          are just sequential, so it's one flat list sorted newest-first.
          Hover a project and click the pencil to edit its number, name, or
          description. The optional description shows as a muted line under
          the project name in the list — only Admins (who already have
          access to this page) can add or edit it.
        </P>
        <H3>Panel Projects &amp; Panel User Roles admin</H3>
        <P>
          The Panels department has two admin pages of its own.{" "}
          <strong>Panel Projects</strong> (<code>/admin/panel-projects</code>)
          is the master list of panel project reference numbers — each row
          holds the reference number plus project type, description, DWG NO,
          customer, and department; new rows appear immediately in the
          Project Reference dropdown on panel orders.{" "}
          <strong>Panel User Roles</strong> (<code>/admin/panel-roles</code>)
          tags panel team members with a role (Super User, Manager, Tech,
          Engineer, Admin, Viewer), one row per user per role. Roles don't
          lock any panel order fields yet — see the <em>Panel Orders</em>{" "}
          section.
        </P>
        <H3>Quick Links admin</H3>
        <P>
          The <strong>Quick Links →</strong> link (or{" "}
          <code>/admin/quick-links</code>) manages the button links shown
          above each department's cards on the Dashboard — a shortcut to a
          SharePoint site, a vendor portal, anywhere outside ARC people on
          that team open often. The page groups links into the same seven
          department bands the Dashboard uses; a link only shows to everyone
          under the department it's tagged with.
        </P>
        <P>
          Click <strong>Add link</strong> under a department, give it a
          button name and a full web address (starting with{" "}
          <code>https://</code> or <code>http://</code>), and save — it
          appears on the Dashboard immediately. Use the{" "}
          <strong>pencil</strong> to rename a link or move it to a different
          department, and <strong>Remove</strong> to take it off the
          Dashboard entirely.
        </P>
        <P>
          The <strong>▲ / ▼</strong> arrows next to a link move it up or down
          within its own department — that's the order the buttons appear in
          on the Dashboard. A link already first or last in its department has
          the arrow that would move it further disabled. A department with no
          links configured shows no Quick Links row at all on the Dashboard —
          not an empty heading.
        </P>
        <Tip>
          Everyone signed in sees the Quick Links buttons; only admins can add,
          rename, reorder or remove one. If the SharePoint Quick Links list
          isn't configured yet, a yellow notice at the top of the page says so
          and the Dashboard simply shows no Quick Links anywhere until it is.
        </Tip>
        <Tip>
          If you're trying to add yourself and the modal closes silently with
          no row appearing, the SharePoint Admins list isn't configured yet —
          a yellow notice at the top of the Admins page tells you so. An
          admin needs to create the list and set <code>VITE_SP_ADMINS_LIST_ID</code>.
        </Tip>
      </>
    ),
  },
  {
    id: "filters",
    title: "Filtering & search",
    group: "General",
    keywords: [
      "filter",
      "search",
      "find",
      "narrow",
      "show only",
      "filter by project",
      "filter by person",
      "filter by status",
      "share filter",
      "bookmark filter",
      "url filter",
      "sort",
      "sorting",
      "sort by column",
      "column filter",
      "order by",
      "alphabetical",
      "newest first",
      "oldest first",
    ],
    searchText:
      "The filter bar on List, Kanban, and Test Sheets has Project Reference (multi), Category (multi — Task Type on Operations tasks; shows only tasks filed under the categories picked, not ones that mention the word), Assigned (multi, defaults to you), free-text Search, Created By (single), and Watching (single, with your own name first — shows only tasks that person watches, for finding what you track but are not assigned to). Filters live in the URL — bookmark or share a filtered view as a link. People dropdowns (Assigned, Assigned Engineer, Reporter, Requestor, Watchers, Created By) match every word you type in any order, so first name plus surname works whichever way round the name is stored, and an email address finds someone too. admin.first.last accounts are hidden from people lists. Most tables also SORT by any column: click the small arrows beside a column name, and click again to reverse. Clicking the column NAME instead opens a checkbox list of that column's values, so you can narrow to one project, supplier, status or person — several columns can be narrowed at once, and they combine. Dates and numbers sort as values rather than as text, and a blank always sinks to the bottom rather than floating to the top, whichever direction you pick. Sorting and column filters are available on Visit Reports, ECNs, FAITs, Suppliers, the Cold Call Log, CSA Listings, the Teradyne Log, Gray Market Requests, MRB, QC Time Tracking and the Panel QC Issue Tracker.",
    render: () => (
      <>
        <P>
          The filter bar appears on the List, Kanban, and Test Sheets views and
          has the same shape everywhere:
        </P>
        <UL>
          <LI>
            <strong>Project Reference</strong> — multi-select. Pick one or many
            to scope the view to specific projects.
          </LI>
          <LI>
            <strong>Assigned</strong> — multi-select. Defaults to "you" so the
            first thing you see is your own work.
          </LI>
          <LI>
            <strong>Search</strong> — free text. Matches title, numbered title,
            description, and comment bodies.
          </LI>
          <LI>
            <strong>Created By</strong> — single-select. Filter to tasks
            created by a particular person.
          </LI>
          <LI>
            <strong>Category</strong> — multi-select, beside Project
            Reference. Shows only tasks filed under the categories you pick,
            so a search for "label" no longer turns up every task that merely
            mentions one — pick Label Change instead. A task with no category
            never matches. On Operations tasks the same control is{" "}
            <strong>Task Type</strong>.
          </LI>
          <LI>
            <strong>Watching</strong> — single-select, and{" "}
            <strong>your own name is first in the list</strong>. Shows only
            tasks that person watches, which is how you find something you're
            tracking but aren't assigned to — the alternative being to
            remember it or wait for an email. It does <em>not</em> match on
            assignment: that's what the Assigned filter is for.
          </LI>
        </UL>
        <P>
          Every multi-select dropdown has a search box at the top for finding a
          specific name or project quickly, and the options you've already
          selected sort to the top of the list when you open it. Pick "Anyone"
          (or click the ✕ on the dropdown) to clear that filter.
        </P>
        <H3>Searching for a person</H3>
        <P>
          Any dropdown that lists people — <strong>Assigned</strong>,{" "}
          <strong>Assigned Engineer</strong>, <strong>Reporter</strong>,{" "}
          <strong>Requestor</strong>, <strong>Watchers</strong>,{" "}
          <strong>Created By</strong> — searches on <strong>every word you
          type, in any order</strong>:
        </P>
        <UL>
          <LI>
            <strong>First name then surname</strong> both work, whichever way
            round the name is stored: <code>jerrod w</code> and{" "}
            <code>waldron jerrod</code> find the same person.
          </LI>
          <LI>
            <strong>An email address</strong> finds them too — type{" "}
            <code>jerrod.waldron</code> if two colleagues share a first name.
          </LI>
        </UL>
        <P>
          <strong>admin.</strong> accounts (the{" "}
          <code>admin.first.last</code> logins IT issues alongside a person's
          real account) are left out of these lists. They don't receive email,
          so anything assigned to one would go nowhere.
        </P>
        <Tip>
          Filters live in the URL (<code>?assigned=…&amp;project=…</code>) — so
          you can bookmark a particular view or share it as a link.
        </Tip>

        <H3>Sorting a table, and filtering one column</H3>
        <P>
          Most tables sort by any column. Each column name has a small pair of{" "}
          <strong>arrows</strong> beside it — click them to sort, click again
          to reverse. Only one column sorts at a time, and the arrows show
          which.
        </P>
        <P>
          Clicking the column <strong>name</strong> instead opens a{" "}
          <strong>checkbox list of that column's values</strong>, with its own
          search box. Tick the ones you want to see. Several columns can be
          narrowed at once and they combine, so "this supplier, and only the
          open ones" is two picks.
        </P>
        <UL>
          <LI>
            <strong>Dates and numbers sort as values</strong>, not as text — so
            9 comes before 10, and last week comes before this week.
          </LI>
          <LI>
            <strong>A blank always sinks to the bottom</strong>, whichever
            direction you pick. A missing value isn't the smallest one, and a
            screenful of blanks at the top would bury what you were looking
            for.
          </LI>
          <LI>
            Where a column holds text that's <em>usually</em> a number — QC
            Time's Hours, say, which sometimes reads "see notes" — the real
            numbers sort first and the rest group at the end, rather than
            being treated as zero.
          </LI>
        </UL>
        <P>
          Available on <strong>Visit Reports</strong>, <strong>ECNs</strong>,{" "}
          <strong>FAITs</strong>, <strong>Suppliers</strong>,{" "}
          <strong>CSA Listings</strong>, the <strong>Teradyne Log</strong>,{" "}
          <strong>Gray Market Requests</strong>,{" "}
          <strong>QC Time Tracking</strong> and the{" "}
          <strong>Panel QC Issue Tracker</strong>. Ask if another list would
          be useful.
        </P>
      </>
    ),
  },
  {
    id: "notifications",
    title: "Notifications",
    group: "General",
    keywords: [
      "email",
      "alert",
      "ping",
      "notify",
      "subscribe",
      "watch",
      "watching",
      "follow",
      "unwatch",
      "stop watching",
      "get notified",
      "watch a task",
      "comment notification",
      "new comment email",
      "watcher email",
      "self mention",
      "why did i get an email",
      "status change email",
      "assigned email",
      "you've been assigned",
      "reassigned",
      "change alert",
      "reassignment notification",
      "resolution change email",
      "promoted to task email",
      "promotion notification",
      "build request notification",
      "part status email",
      "engineer assigned email",
      "part comment email",
      "checklist email",
      "checkbox notification",
      "eir triage",
      "project reviewer",
      "assign an engineer email",
      "response accepted email",
      "response not accepted email",
      "gray market alert",
      "gray market intake",
      "maintenance email",
      "work order email",
      "work order due",
      "maintenance reminder",
      "pm reminder",
      "due soon email",
      "power automate",
      "fait alert",
      "fait intake",
      "fait notification",
      "fait sign off alert",
      "sqe reviewers",
      "sign-off chain",
      "intake alert",
      "intake list",
      "notification recipients",
      "who gets emailed",
      "wrong email address",
      "bounced email",
      "outlook conversation",
      "conversation view",
      "group emails",
      "email thread",
      "email subject",
    ],
    searchText:
      "Every email about one item carries the item's own name as its subject, so Outlook groups them into one conversation; what happened is the preview line under it. A quote component's comments join the quote's conversation and an EIR promotion email joins the EIR's. Renaming an item starts a new conversation. Emails that aren't about one item keep their own subjects. A task, EIR or build request email is laid out in three blocks under the greeting: the item (with its parent task above a task, or the linked task above a build request, as a link), What's new (who did what, then the comment or the change), and the description. The description is cut at 600 characters, with a Read the full description in ARC link when it is cut; a build request, which has no description, shows its product, type, sample phase, quoted ship date and customer instead. The subject stays the item's own name - the parent is never added to it. Commenting on a task, EIR, build request, or build request part emails everyone watching it, whoever it's assigned to, plus everyone you @-mention, from automation@altronic-llc.com. A comment with no mention at all still emails watchers and assignees. Mentioned people get a 'You were mentioned' email; assignees and other watchers get a 'New comment on' email that says whether it's assigned to them or they're watching. Build request parts have their own watcher lists and no Assigned field; part-comment emails deep-link to the request with that part expanded. Every email about a part names its build request as well as its part number (for example 672255-01 on BR_2026-0081 — CPU-95 controller retrofit), because one part number can be on several open build requests. You're never emailed for your own comment unless you @-mention yourself. @-mentioning auto-adds the person as a watcher. You also become a watcher automatically when you create an item and when something is assigned to you — on the create form and on later reassignments — alongside anyone added by hand to the Watchers field. Being unassigned does not remove you; use Unwatch. Comment timestamps are recorded on one company clock (Eastern) and displayed in your own local time, so a thread reads in the order it was written even when the authors are in different time zones. Editing a comment emails only newly added mentions by default, but checking 'Notify everyone again' resends an 'Updated comment on' email to watchers and assignees plus everyone mentioned in the new AND previous version of the comment. Change alerts: changing a Status (task, EIR, or build request), an EIR Resolution, a build request part's Part Status, or the assignees (including a build request's Engineer Assigned) emails the watchers, current assignees, and the EIR reporter or BR requestor. Checking or unchecking a Description checklist box (task, Operations task, or EIR) emails the watchers and current assignees with a Checklist updated on email naming the item. Being added as an assignee emails you 'You've been assigned'; being removed emails 'You've been unassigned'; everyone else gets a broadcast. Promoting an EIR to a task emails the EIR's watchers and reporter: the email shows the EIR, names the new task as a link, and its button opens the task. Creating/deleting parts and other field edits (lead time, customer, build request part checklists, WO No) send no email. You're never emailed for a change you made yourself. Intake alerts go to a fixed configured list rather than an item's watchers: an EIR raised with no project reference asks the project-reviewer list (default Sheila Horn, Ray White) to add one; a project reference landing on an EIR with none asks the assigner list (default Glenn Terry, Brandon Mirto) to assign an engineer. An EIR reaching Response Accepted asks the response-accepted list (default Sheila Horn, Ray White) to close it; Response Not Accepted asks the assigned engineers to revisit, or the assigner list if none are assigned. An EIR's Resolution reaching Resolved asks the assigner list (default Glenn Terry, Brandon Mirto) to review it and decide whether the response is accepted. A new gray market request emails the intake list (default Katie Fleming, Alexandra Russell, Glenn Terry), and a change to a request's Testing Required or to its Engineering or Production fields emails Alexandra Russell plus the request's watchers; a new FAIT emails its own intake list (default Jerrod Waldron, Alexandra Russell, Katie Fleming). Being on an intake list is not the same as watching the item, and the person who triggered it is left off their own alert unless that would leave nobody. FAIT status changes email its watchers plus its initiator, assigned engineer and KAM. The FAIT sign-off chain adds its own: being assigned as a FAIT's engineer or KAM emails you a heads-up that explicitly says no action is required yet; a FAIT reaching This is with SQE emails the configured SQE reviewer list (default Jerrod Waldron, VITE_FAIT_SQE_REVIEWERS - a separate list from the FAIT intake one); an approved SQE sign-off emails the assigned engineer, an approved Eng sign-off emails the KAM where one is needed, and either falls back to the SQE reviewers when that person is not assigned; a Failed SQE sign-off emails whoever raised the FAIT. Closing a FAIT emails everyone watching plus the intake list, de-duplicated so nobody gets two. Maintenance work orders follow the same rules as tasks: commenting, @-mentioning, assigning and changing a status emails the watchers and the assignee, and you start watching a work order you create, are assigned or are @-mentioned on. Time-based maintenance reminders — what is due soon, what has gone overdue — do NOT come from ARC: a Power Automate flow outside ARC sends those and maintains the Due Status column. ARC only sends the immediate emails, the ones caused by somebody doing something. Admins can check every configured list's addresses against the staff directory at Admin -> Notification recipients, which flags an address with no real mailbox before it fails silently.",
    render: () => (
      <>
        <P>
          ARC emails come from <strong>automation@altronic-llc.com</strong>, and
          every one names the item — a task, EIR, Operations task, build
          request, or an individual build request part — and carries a button
          to open it. Two rules hold across <em>all</em> of them:
        </P>
        <UL>
          <LI>
            You are <strong>never emailed about your own action</strong> — even
            if you're a watcher or assignee — with two exceptions:
            @-mentioning yourself, and the recovery email you get if one of
            your own saves fails to reach SharePoint (see below).
          </LI>
          <LI>
            Recipients are <strong>deduped</strong>: you get at most one email
            per event, and the most specific message wins (a mention beats an
            "assigned to you" notice, which beats a watcher notice; a personal
            "assigned" note beats the broadcast).
          </LI>
        </UL>

        <H3>One Outlook conversation per item</H3>
        <P>
          Every email about the same item — comments, mentions, replies, status
          and assignment changes, sign-off requests — carries{" "}
          <strong>the item's own name as its subject</strong> (for example{" "}
          <em>EIR_2026-0245 — Pump seal supplier change</em>), so Outlook
          groups them into <strong>one conversation</strong> with conversation
          view turned on. What happened ("Status changed…", "Ray commented…")
          is the preview line under the subject, and the email itself reads
          the same as before.
        </P>
        <UL>
          <LI>
            A quote component's comments join the <strong>quote's</strong>{" "}
            conversation, and the email saying an EIR was promoted joins the{" "}
            <strong>EIR's</strong>.
          </LI>
          <LI>
            <strong>Renaming an item starts a new conversation</strong> from
            that point, because the subject changes with it. Earlier emails
            stay in the old one.
          </LI>
          <LI>
            Emails that aren't about one item — a request for a new parts list,
            "parts lists are full", Report issue — keep their own subjects.
          </LI>
        </UL>

        <H3>What a task, EIR or build request email shows</H3>
        <P>
          Under the greeting, an email about a task, an EIR or a build request
          is laid out in three blocks, so you can tell what it's about without
          opening ARC:
        </P>
        <UL>
          <LI>
            <strong>The item</strong> — its number and title. A task with a
            parent shows <em>Parent task: T12-321-…</em> above its own name,
            and a build request shows the <em>Task</em> it's linked to; both
            are links.
          </LI>
          <LI>
            <strong>What's new</strong> — who did what, then the comment, the
            status change or the request. What changed always comes before the
            description.
          </LI>
          <LI>
            <strong>Description</strong> — the task's or EIR's description,
            cut at 600 characters with a <strong>Read the full description in
            ARC</strong> link when it's longer. A build request has no
            description, so this block shows its product, type, sample phase,
            quoted ship date and customer instead.
          </LI>
        </UL>
        <P>
          The subject doesn't change: it stays the item's own name, so the
          conversation holds together. The email for a promoted EIR shows the
          EIR, names the new task as a link, and its button opens the task.
        </P>

        <H3>Maintenance work orders, and what ARC does not send</H3>
        <P>
          A <strong>work order</strong> notifies exactly like a task: comments
          and @-mentions, assignment, and status changes all email its watchers
          and its assignee, and you start watching one you create, are assigned,
          or are @-mentioned on.
        </P>
        <P>
          What ARC does <em>not</em> send is anything driven by the clock.{" "}
          <strong>Time-based maintenance reminders</strong> — what's due soon,
          what has gone overdue — come from a{" "}
          <strong>Power Automate flow outside ARC</strong>, which also maintains
          each work order's <strong>Due Status</strong> (On-Track / Late). ARC
          sends the <em>immediate</em> emails: the ones caused by somebody doing
          something. If a due-date reminder isn't arriving, that flow is where to
          look, not ARC.
        </P>

        <H3>Who is watching, and how you get there</H3>
        <P>
          Watchers are how ARC decides who to email. You join an item's watcher
          list in four ways — three of them automatic:
        </P>
        <UL>
          <LI>
            <strong>You created it.</strong> Whoever raises a task, EIR,
            Operations task, panel order, panel task, build request or build
            request part watches it from the moment it's saved.
          </LI>
          <LI>
            <strong>It's assigned to you.</strong> Assigning someone adds them
            as a watcher too — on the create form and on every later
            reassignment.
          </LI>
          <LI>
            <strong>Someone @-mentioned you</strong> in a comment.
          </LI>
          <LI>
            <strong>You were added by hand</strong> — the Watchers field on the
            item, or the Watch button.
          </LI>
        </UL>
        <P>
          Being <em>unassigned</em> doesn't remove you: you stay on the watcher
          list until you take yourself off with <strong>Unwatch</strong>, or
          someone removes you from the Watchers field. Nothing here emails you
          about your own actions — the rule above still holds.
        </P>
        <H3>Comment times</H3>
        <P>
          Comment timestamps are recorded on <strong>one company clock</strong>{" "}
          (Eastern) and shown to you in <strong>your own local time</strong>.
          A thread therefore reads in the order it was actually written, even
          when the people in it are in different time zones.
        </P>
        <H3>Every alert at a glance</H3>
        <AlertTable
          rows={[
            [
              "You comment (no mention)",
              "Everyone watching the item + whoever it's assigned to (minus you). Build request parts have their own watcher list — a part comment goes to that part's watchers, not the whole request's",
              "New comment on …",
            ],
            [
              "You comment on a build request part",
              "That part's watchers + anyone @-mentioned — parts have no Assigned field of their own. The email's button opens the request with that part already expanded",
              "New comment on a build request part …",
            ],
            [
              "You @-mention someone in a comment",
              "The mentioned person (watchers and assignees still get the comment email)",
              "You were mentioned in …",
            ],
            [
              "You edit a comment to add a new @-mention",
              "Only the newly added person",
              "You were mentioned in …",
            ],
            [
              "You edit a comment and check \"Notify everyone again\"",
              "Watchers + assignees + everyone @-mentioned in the new AND the previous version of the comment (minus you)",
              "Updated comment on …",
            ],
            [
              "Status changes (task, EIR, build request, panel order, or panel task)",
              "Watchers + current assignees + EIR reporter / BR requestor (minus you)",
              "Status changed on …",
            ],
            [
              "A build request part's Part Status changes",
              "That part's watchers (minus you)",
              "Part status changed on …",
            ],
            [
              "EIR Resolution changes",
              "Watchers + assignees + reporter (minus you)",
              "Resolution changed on …",
            ],
            [
              "A Description checklist box is checked or unchecked (task, Operations task, EIR, panel order notes, or panel task)",
              "Watchers + current assignees (minus you)",
              "Checklist updated on …",
            ],
            [
              "Someone is added as an assignee (incl. a build request's Engineer Assigned)",
              "The person added",
              "You've been assigned to …",
            ],
            [
              "Someone is removed as an assignee",
              "The person removed",
              "You've been unassigned from …",
            ],
            [
              "Assignees change (for everyone else)",
              "Watchers + remaining assignees + EIR reporter / BR requestor (minus you and the added/removed people)",
              "Assignees changed on …",
            ],
            [
              "An EIR is promoted to a task",
              "The EIR's watchers + reporter (minus you)",
              "… was promoted to a task (the button opens the new task)",
            ],
            [
              "An EIR is raised with no Project Reference",
              "The configured project-reviewer list (default Sheila Horn, Ray White)",
              "Please add a project reference",
            ],
            [
              "A Project Reference lands on an EIR that had none",
              "The configured assigner list (default Glenn Terry, Brandon Mirto)",
              "Please assign an engineer",
            ],
            [
              "An EIR's status becomes Response Accepted",
              "The configured response-accepted list (default Sheila Horn, Ray White)",
              "Please close it",
            ],
            [
              "An EIR's status becomes Response Not Accepted",
              "Its assigned engineers (minus you) — or the assigner list above if none are assigned",
              "Please revisit and give a more detailed response",
            ],
            [
              "An EIR's Resolution becomes Resolved",
              "The configured assigner list (default Glenn Terry, Brandon Mirto)",
              "Please review it and determine whether the response is accepted",
            ],
            [
              "A gray market request is raised",
              "The configured intake list (default Katie Fleming, Alexandra Russell, Glenn Terry)",
              "New gray market request: … — Please pick it up",
            ],
            [
              "A gray market request's Testing Required, Engineering or Production fields change",
              "The configured change list (default Alexandra Russell) + the request's watchers (minus you)",
              "Gray market request updated: … — each field, old → new",
            ],
            [
              "A FAIT is raised",
              "The configured intake list (default Jerrod Waldron, Alexandra Russell, Katie Fleming)",
              "New FAIT: … — Please pick it up",
            ],
            [
              "A FAIT's Status changes",
              "Watchers + its initiator, assigned engineer and KAM (minus you)",
              "Status changed on …",
            ],
            [
              "You're assigned as a FAIT's engineer or KAM",
              "Just you",
              "You're the … on this FAIT — no action is required yet",
            ],
            [
              "A FAIT reaches This is with SQE",
              "The configured SQE reviewer list (default Jerrod Waldron)",
              "Please review it and record the SQE sign-off",
            ],
            [
              "A FAIT's SQE Sign Off becomes Approved",
              "Its assigned engineer — or the SQE reviewer list if none is assigned",
              "Please review it and record your engineering sign-off",
            ],
            [
              "A FAIT's SQE Sign Off becomes Failed",
              "Whoever raised the FAIT (minus you)",
              "SQE sign-off failed — it's back with you",
            ],
            [
              "A FAIT's Eng Sign Off becomes Approved, and a KAM is needed",
              "Its KAM — or the SQE reviewer list if none is assigned",
              "Please review it and record your KAM sign-off",
            ],
            [
              "A FAIT is closed",
              "Everyone watching it, plus the intake list — never both",
              "FAIT closed: …",
            ],
            [
              "A save of yours fails to reach SharePoint (after automatic retries) — not for attachments, which say so on their card",
              "Just you — a recovery copy so your work isn't lost",
              "ARC couldn't save your change — here's what you entered",
            ],
            [
              "A task promoted from an EIR is completed",
              "The EIR's watchers + assignees + reporter",
              "Status changed on … + Resolution changed on … (the EIR is set Closed / Resolved)",
            ],
            [
              "An MCN is submitted for approval",
              "The MCN approvers (from MCN Settings) — an approver who submitted it is still asked",
              "MCN submitted for approval …",
            ],
            [
              "An MCN is approved",
              "The people the approver chose to send it to (minus the approver)",
              "MCN approved …",
            ],
            [
              "An MCN is rejected",
              "Its originator and assigned engineer, with the reason (minus you)",
              "MCN rejected …",
            ],
            [
              "An MCN is marked implemented",
              "The same people the approval went to (minus you)",
              "MCN implemented …",
            ],
          ]}
        />

        <H3>Intake alerts — a fixed list, not the item's watchers</H3>
        <P>
          A few alerts don't go to an item's watchers at all: <strong>EIR
          triage</strong> (no project reference, or a project with no
          engineer), a new <strong>gray market request</strong>, and a new{" "}
          <strong>FAIT</strong> each email a small, <strong>configured list</strong>{" "}
          of the people who work that queue — an admin can change who's on
          each list without ARC being redeployed. Three rules hold for all of
          them:
        </P>
        <UL>
          <LI>
            <strong>Being on the list isn't the same as watching the item.</strong>{" "}
            It's a one-time "something needs picking up" nudge; later comments
            and status changes follow the normal watcher rules. Press{" "}
            <strong>Watch</strong> on the item if you also want the rest of the
            thread.
          </LI>
          <LI>
            <strong>The person who raised it is left off their own alert</strong> —
            unless they're the only person on the list, in which case they're
            told anyway rather than the alert reaching nobody.
          </LI>
          <LI>
            EIR triage chains: an EIR raised with{" "}
            <strong>no project reference</strong> asks the project-reviewer
            list to add one; once a project reference lands on an EIR that had
            none, it asks the assigner list to assign an engineer. An EIR
            raised <em>with</em> a project reference skips straight to that
            second step.
          </LI>
        </UL>
        <Tip>
          An admin can check every one of these lists — EIR triage, EIR
          response alerts, gray market intake, FAIT intake — against the
          staff directory at <strong>Admin → Notification recipients</strong>.
          It flags any configured address with no real mailbox behind it,
          which otherwise fails silently: the send is accepted, the bounce
          lands in a mailbox nobody reads, and the person who was supposed to
          be told never is.
        </Tip>

        <H3>Comments &amp; @-mentions</H3>
        <P>
          Posting a comment emails <strong>everyone watching</strong> the item
          plus <strong>everyone you @-mention</strong>. The mail quotes the
          comment and carries along any files you attached.
        </P>
        <UL>
          <LI>
            You can <strong>@-mention or assign anyone at Altronic</strong> —
            the pickers list every staff member, not just people already on an
            item. Pick someone the app has never seen and it wires up their
            SharePoint access automatically the first time you assign or
            mention them. (If the directory hasn't been enabled by IT yet, the
            pickers fall back to people already known to the app.)
          </LI>
          <LI>
            People you <strong>@-mention</strong> get a "You were mentioned"
            email; other <strong>watchers</strong> get a "New comment on…" email.
          </LI>
          <LI>
            <strong>@-mentioning someone auto-adds them as a watcher</strong>, so
            they stay on the thread for future comments.
          </LI>
          <LI>
            You are <strong>never emailed for your own comment</strong> —{" "}
            <em>unless</em> you @-mention yourself (handy as a personal reminder).
          </LI>
          <LI>
            Editing a comment to add a <strong>new</strong> mention emails just
            that new person — existing mentions and other watchers aren't
            re-notified, unless you use the checkbox below.
          </LI>
          <LI>
            Checking <strong>"Notify everyone again"</strong> while editing
            resends to the whole group — watchers, plus everyone
            @-mentioned in the new comment <em>and</em> anyone who was
            @-mentioned in the version you're replacing (even if you removed
            or reworded their mention). The email is labelled "Updated
            comment on …" so it reads as an edit, not a fresh post.
          </LI>
        </UL>

        <H3>Status &amp; resolution changes</H3>
        <P>
          Changing a task's, EIR's, or build request's <strong>Status</strong>,
          or an EIR's <strong>Resolution</strong>, alerts everyone who cares —{" "}
          <strong>watchers</strong>, <strong>current assignees</strong> (a build
          request's Engineer Assigned), plus the EIR{" "}
          <strong>reporter</strong> or build request <strong>requestor</strong>.
          The email spells out the change (e.g.{" "}
          <em>"In Progress → Complete"</em>) and who made it. On build requests,
          each part's <strong>Part Status</strong> also alerts — that goes to
          the part's own watchers. Completing a task that was promoted from an
          EIR closes that EIR (Resolved &amp; Closed), which alerts the EIR's
          followers too.
        </P>

        <H3>Checklist toggles</H3>
        <P>
          Checking or unchecking a box in a Description checklist (Engineering
          tasks, Operations tasks, EIRs, panel order notes, and panel tasks)
          emails the <strong>watchers</strong> and{" "}
          <strong>current assignees / assigned engineers</strong> — minus
          whoever clicked the box. The email names the item and whether it was
          checked (✓) or unchecked (✗). Build request part checklists (the
          PCB / Harness data-package boxes) are separate and stay quiet.
        </P>

        <H3>Assignee changes</H3>
        <P>
          When assignees change — including a build request's{" "}
          <strong>Engineer Assigned</strong> — the affected people get a{" "}
          <strong>personal</strong> note and everyone else gets a{" "}
          <strong>broadcast</strong>:
        </P>
        <UL>
          <LI>
            The person <strong>added</strong> → "You've been assigned to …".
            On an Engineering or Operations task this email also shows the
            task's{" "}
            <strong>due date</strong> (or "No due date") and its{" "}
            <strong>description</strong>, so you can see how urgent it is and
            what it's about without opening the link. A long description is
            cut short with "…", and checklist items show as boxes.
          </LI>
          <LI>
            The person <strong>removed</strong> → "You've been unassigned from
            …".
          </LI>
          <LI>
            Watchers, other assignees, and the EIR reporter / build request
            requestor → "Assignees changed on …", naming who was added and
            removed. (People who already got a personal note aren't sent this
            too.)
          </LI>
        </UL>

        <H3>What doesn't send email</H3>
        <P>
          Deliberately quiet: creating or deleting build request parts, and
          edits to other fields — lead time, type, customer info, build
          request part checklist ticks, WO No, due dates, description text
          edits, and so on. Only Status changes, assignee/engineer changes,
          Part Status changes, Description checklist toggles, and comments
          fire email.
        </P>

        <H3>Promoting an EIR to a task</H3>
        <P>
          When an EIR is <strong>promoted to a task</strong>, the EIR's{" "}
          <strong>watchers</strong> and <strong>reporter</strong> get an email
          (minus whoever did the promoting) with a button that opens the new
          task. Later, when that task is completed, the same followers hear about
          it again as the EIR is closed out. In between, a comment on either one
          is copied to the other and emails that side's watchers, skipping
          anyone the original comment already emailed.
        </P>

        <H3>If one of your saves fails</H3>
        <P>
          ARC waits out SharePoint throttling and brief network drops
          automatically, so almost every save goes through even if it takes a
          moment. In the rare case a save <em>still</em> can't be written —
          usually a permissions problem or a longer outage — the app undoes
          the change in the UI (so nothing looks saved when it isn't) and{" "}
          <strong>emails you a copy of exactly what you entered</strong>, plus
          the reason it failed. Look for <em>"ARC couldn't save your change —
          here's what you entered"</em> in your inbox, then re-enter it. This
          email goes only to you; it's the one time ARC emails you about your
          own action.
        </P>

        <H3>What does NOT send email</H3>
        <P>
          To keep inboxes sane, most edits are silent. No email is sent for{" "}
          <strong>description or part-detail text edits</strong>,{" "}
          <strong>priority</strong>, <strong>due date</strong>,{" "}
          <strong>category</strong>, <strong>labels</strong>, or{" "}
          <strong>project reference</strong> changes.
        </P>

        <H3>Watching a task or EIR</H3>
        <P>
          On a <strong>task</strong>, click <strong>Watch</strong> on the detail
          page to add yourself (it toggles to <strong>Watching</strong> — click
          again to stop). On an <strong>EIR</strong>, add or remove yourself via
          the <strong>Watchers</strong> field in the detail sidebar. Watchers get
          comment emails and all the change alerts above, and{" "}
          <strong>@-mentioning someone adds them as a watcher</strong>{" "}
          automatically.
        </P>

        <Tip>
          Assignees and (for EIRs) the reporter are alerted on status/resolution
          and assignment changes whether or not they're watching — so you don't
          have to watch an item you're already responsible for.
        </Tip>
      </>
    ),
  },
  {
    id: "undo",
    title: "Undo & confirmation",
    group: "General",
    keywords: [
      "undo",
      "revert",
      "mistake",
      "wrong",
      "accidental",
      "rollback",
      "took it back",
      "fix mistake",
      "go back",
      "confirmation",
      "toast",
    ],
    searchText:
      "Every change shows a toast at the bottom-right. Most carry an Undo button — click within 7 seconds to revert in UI and SharePoint. Failures show a red toast and roll back automatically. No undo for comment add, task create, task delete.",
    render: () => (
      <>
        <P>
          Every change you make — status, priority, due date, parent project,
          assignees, watchers, admin-list rows, attachment deletes, etc. —
          applies <strong>instantly on screen</strong> while SharePoint saves
          in the background, and surfaces a confirmation toast at the
          bottom-right of the screen. Most carry an <strong>Undo</strong>{" "}
          button.
        </P>
        <P>
          Click Undo within ~7 seconds of an accidental change and the previous
          value is restored both in the UI and on SharePoint. After that the
          toast dismisses and the change is locked in.
        </P>
        <P>
          If a write fails, a red toast tells you what went wrong and the
          change automatically rolls back — you don't have to do anything.
        </P>
        <P>
          The mutations that <em>don't</em> have Undo: comment add (SharePoint
          doesn't expose delete-a-comment), task create (we'd have to delete
          the newly-created task and renumber), and project create. You'll see
          a confirmation but no Undo button.
        </P>
      </>
    ),
  },
  {
    id: "mobile",
    title: "Using on mobile",
    group: "General",
    keywords: [
      "mobile",
      "phone",
      "tablet",
      "iphone",
      "android",
      "small screen",
      "responsive",
      "agenda",
      "calendar on a phone",
      "dark mode",
      "light mode",
      "theme",
    ],
    searchText:
      "On phones the Kanban board isn't available — use the List view to see and update tasks; Kanban links open the List instead. The Maintenance Calendar becomes an agenda list grouped Today / Tomorrow / by date, and the Visit Reports calendar opens its list view instead. Kanban works on tablets larger than an iPad mini and on desktop. Theme toggle (Sun / Moon) at the top-right switches light/dark and is remembered per browser.",
    render: () => (
      <>
        <P>The app works on phones and tablets with a few intentional differences:</P>
        <UL>
          <LI>
            <strong>Phone</strong> — the <strong>Kanban board isn't offered</strong>{" "}
            (it needs more width than a phone has); the Kanban option is hidden
            and Kanban links open the <strong>List</strong> view. This holds{" "}
            <em>even in landscape</em> — rotating a phone won't unlock Kanban.
            Use the List to see and update tasks. Detail forms stack vertically
            for readability.
          </LI>
          <LI>
            <strong>Tablet (larger than an iPad mini) / desktop</strong> — the
            full Kanban board is available with drag-and-drop; the List view
            shows full task rows and the sidebar editor opens beside the
            description.
          </LI>
          <LI>
            <strong>Calendars on a phone</strong> — the{" "}
            <strong>Maintenance Calendar</strong> swaps its month grid for an{" "}
            <strong>agenda list</strong> of what's coming up, grouped Today /
            Tomorrow / by date; seven columns aren't readable at that width. The
            Visit Reports calendar has a list view to fall back on, so on a phone
            it opens that instead.
          </LI>
          <LI>
            <strong>Theme toggle</strong> at the top-right (Sun / Moon)
            switches between light and dark. Your choice is remembered per
            browser.
          </LI>
        </UL>
      </>
    ),
  },
  {
    id: "feature-requests",
    title: "ARC Feature Requests",
    group: "General",
    keywords: [
      "feature request",
      "suggest a feature",
      "suggestion",
      "idea",
      "request a feature",
      "new feature",
      "enhancement",
      "wishlist",
      "feedback",
    ],
    searchText:
      "ARC Feature Requests at /feature-requests, reached from the Suggest a feature button (lightbulb icon) in the header next to Report issue. A place to ask for a new ARC feature or change — Report issue is for something BROKEN, this is for something you WANT. Any signed-in user can submit one: a short summary, a description of what's needed and why, an optional Department and Priority. Requested By is filled in automatically to whoever submits it. Every request starts as Pending Review and moves through In Work, Completed or Not Implementing — the status, priority, department and target version can all be changed by any signed-in user from the request's detail page, not just an admin. Requests have a comment thread, watchers and attachments, same as everywhere else in ARC — a screenshot pasted into a comment is saved to the request's attachments — so a discussion about the idea stays attached to it. The list is open-first: Pending Review and In Work requests sort above Completed and Not Implementing ones, newest first within each group. Raising a request emails whoever looks after them, so a suggestion does not sit unseen. Changing a request's status emails its watchers and the person who raised it — you watch your own request automatically — so you hear when yours moves to In Work or Completed. @-mentioning somebody in a comment emails them and adds them as a watcher, the same as everywhere else in ARC. Ray White and Tim Webster see a GitHub column: ARC checks the BusinessIT repo for an issue already tracking each request and links to it, or offers Create issue, which opens the request as an ARC: BusinessIT issue in Backlog on the Business IT Tasks board. An existing issue that looks like the request can be linked instead. An Issue Status column shows the issue's board status (Backlog, In progress, In review, On Hold, Done). Connect GitHub once per browser with your own personal access token.",
    render: () => (
      <>
        <P>
          <strong>Suggest a feature</strong> (lightbulb icon, next to{" "}
          <strong>Report issue</strong> in the header) opens{" "}
          <strong>ARC Feature Requests</strong> (<code>/feature-requests</code>
          ) — a place to ask for a new ARC feature or a change to an existing
          one. Use <strong>Report issue</strong> instead when something is
          actually broken; this is for something you'd like to see built.
        </P>
        <H3>Submitting a request</H3>
        <P>
          Click <strong>Suggest a Feature</strong> and fill in:
        </P>
        <UL>
          <LI>
            <strong>Summary</strong> — a short title, required.
          </LI>
          <LI>
            <strong>Description</strong> — what's needed, and why.
          </LI>
          <LI>
            <strong>Department</strong> — which team this is for, or
            Cross-department if it isn't any one team's.
          </LI>
          <LI>
            <strong>Priority</strong> — Low, Medium or High.
          </LI>
        </UL>
        <P>
          You don't pick who requested it or what status it starts at — ARC
          fills in <strong>Requested By</strong> as you, sets{" "}
          <strong>Status</strong> to Pending Review, and adds you as a
          watcher automatically.
        </P>
        <H3>Tracking a request</H3>
        <P>
          Every request has its own page with a comment thread, watchers and
          an Attachments card, the same as a task or an EIR. A file you
          attach, paste or drop into a comment is saved to the request's
          attachments and linked in the comment. Anyone signed in — not just an admin
          — can change a request's <strong>Status</strong> (Pending Review →
          In Work → Completed or Not Implementing),{" "}
          <strong>Priority</strong>, <strong>Department</strong> or{" "}
          <strong>Target Version</strong> from its sidebar, so the person
          picking up the work can keep the record current as it moves along.
        </P>
        <P>
          The list sorts open requests (Pending Review, In Work) above closed
          ones (Completed, Not Implementing), newest first within each group,
          so the ones still awaiting a look stay at the top. Filter by
          Department or search across the summary, description and requester.
        </P>

        <H3>Who hears about it</H3>
        <UL>
          <LI>
            <strong>Raising one</strong> emails whoever looks after ARC feature
            requests, so a suggestion doesn't sit unseen.
          </LI>
          <LI>
            <strong>A status change</strong> emails the request's watchers and
            the person who raised it — you watch your own request
            automatically, so you hear when yours moves to In Work or
            Completed.
          </LI>
          <LI>
            <strong>@-mentioning someone</strong> in a comment emails them and
            adds them as a watcher, so they get the rest of the thread too —
            the same as everywhere else in ARC.
          </LI>
        </UL>

        <H3>Turning a request into a GitHub issue (Ray and Tim)</H3>
        <P>
          Ray White and Tim Webster see a <strong>GitHub</strong> column on the
          list. ARC checks the BusinessIT repo's issues and shows the one
          already tracking each request as a link (<strong>#27</strong>) that
          opens it on GitHub. Where there is none, <strong>Create issue</strong>{" "}
          opens the request as a BusinessIT issue titled "ARC: …", labelled
          ARC, enhancement, its department and its priority, and puts it in{" "}
          <strong>Backlog</strong> on the Business IT Tasks board. The issue
          links back to the request. ARC asks you to confirm first.
        </P>
        <P>
          An <strong>Issue Status</strong> column, right after Status, shows
          where the linked issue sits on the Business IT Tasks board: Backlog,
          In progress, In review, On Hold or Done. "Not on board" means the
          issue exists but isn't on the board; a dash means the request has no
          issue yet.
        </P>
        <P>
          When an existing issue looks like the request (a similar title or
          description, or it names the same requester), the row shows it as{" "}
          <strong>Similar #12</strong> and the button reads{" "}
          <strong>Link or create</strong>. Choosing <strong>Link</strong> adds
          a link to the request at the bottom of that issue, so ARC recognises
          it from then on. Use it for issues that were raised by hand.
        </P>
        <P>
          The first time, click <strong>Connect GitHub</strong> and paste your
          own GitHub personal access token. It needs access to the BusinessIT
          repo with Issues read and write, plus Projects read and write for
          the board. The token is saved in that browser only, so you connect
          once on each computer. <strong>Disconnect</strong> removes it.
        </P>
      </>
    ),
  },
  {
    id: "troubleshooting",
    title: "Troubleshooting",
    group: "General",
    keywords: [
      "error",
      "broken",
      "not working",
      "trouble",
      "fix",
      "problem",
      "issue",
      "stuck",
      "loading forever",
      "didn't save",
      "didn't work",
      "not showing",
      "missing",
      "permission denied",
      "report issue",
      "report bug",
      "notify app manager",
      "session expired",
      "signed out",
      "signing you out",
      "blank dashboard",
      "everything shows zero",
      "app went blank",
      "left it open overnight",
      "idle",
      "stale session",
    ],
    searchText:
      "Loading hangs? Often sign-in / permission. F12 console: 401 means token expired (re-sign-in), 403 means missing SharePoint access. Change reverted? Someone may have edited at the same time. Data looks out of date, or someone else just changed a row you can't see yet? Press Refresh in the header — it re-reads everything from SharePoint without reloading the page, so nothing you have open is lost. New task missing? Default Assigned filter is you — pick Anyone. Mention email not sent? Manual @Name typing doesn't make a chip — pick from dropdown. Report issue button in the header captures console errors and emails them to the app manager. It sends from the notifications mailbox; if that fails, the box stays open and says why — usually that your account needs Send As and Full Access on that mailbox — with Try again and Use my email instead. It never opens your own mail without you choosing to. Notification email not sending? You need both Send As and Full Access on the notifications mailbox — Send As alone is not enough. Left the tab open a long time? Your Microsoft sign-in expires while idle and ARC shows the sign-in screen — click 'Sign in again', enter your password once, and the app comes back with fresh data. No sign-out, no refresh, no clicking Retry.",
    render: () => (
      <>
        <H3>"Loading tasks…" hangs forever</H3>
        <P>
          Usually a sign-in / permission issue. F12 → Console: a 401 means
          your token expired (sign out + sign in). A 403 means the app
          doesn't have read access to the SharePoint site — talk to IT.
        </P>
        <H3>The app was left open a long time and asks you to sign in again</H3>
        <P>
          If a browser tab sits idle for a long stretch, your Microsoft
          sign-in goes stale in the background. When ARC notices, it shows you
          the sign-in screen with{" "}
          <strong>"Your Microsoft sign-in expired while the tab was
          idle"</strong> and a <strong>Sign in again</strong> button. One
          password prompt is all it takes — the app comes straight back with
          fresh data. You do not need to sign out, refresh the page, or click
          anything twice.
        </P>
        <H3>A change didn't stick</H3>
        <P>
          If the toast turned red, the SharePoint write was rejected — open
          the task again to confirm. If the toast was green but the change
          reverted on refresh, someone else may have changed the same field
          at the same time; reapply your change.
        </P>
        <P>
          <strong>You won't lose the work.</strong> Whenever a save truly
          can't reach SharePoint — after ARC has automatically retried
          through any throttling or network blip — the app emails{" "}
          <em>you</em> a copy of exactly what you entered, along with the
          reason it failed (for example, a permissions problem). Check your
          inbox for <em>"ARC couldn't save your change — here's what you
          entered"</em>, then re-enter it. If it keeps failing, use{" "}
          <strong>Report Issue</strong> so the app manager can dig in.
        </P>
        <H3>A save felt slow for a few seconds</H3>
        <P>
          That's the app protecting your edit. If SharePoint is busy
          (throttling) or your connection blips, ARC quietly waits and
          retries in the background — for as long as SharePoint asks, up to
          several attempts — while your edit stays on screen. You only see
          a red toast if every retry fails, in which case the edit reverts
          and you should try again.
        </P>
        <H3>I don't see my new task</H3>
        <P>
          The default Assigned filter is set to your email. If you created a
          task for someone else, it won't appear in the default list view —
          pick "Anyone" in the Assigned filter, or change the URL's{" "}
          <code>assigned</code> parameter.
        </P>
        <H3>Mention email didn't arrive</H3>
        <P>Most common reasons in order:</P>
        <UL>
          <LI>
            You typed <code>@Name</code> manually instead of picking from the
            dropdown — without selecting a person from the menu, the chip's{" "}
            <code>data-email</code> is missing and the email path skips it.
          </LI>
          <LI>
            The recipient's email is spelled differently in SharePoint than
            the user expects. Pick them from the dropdown to make sure the
            address is right.
          </LI>
          <LI>
            The shared mailbox setup or Send-As permission isn't fully done
            on IT's end. Re-check with them.
          </LI>
        </UL>
        <H3>Something else broken — use "Report issue"</H3>
        <P>
          Click the <strong>Report issue</strong> button (life-buoy icon) in
          the top right of every page. It opens a small form where you can
          describe what went wrong. The app attaches every console error it
          has seen during your session — you don't need to open DevTools
          yourself. The report is emailed to the app maintainers with you
          CC'd, so you have a paper trail of exactly what was sent. The form
          shows who it will go to before you send it.
        </P>
        <P>
          When a new app version is deployed, a banner appears at the top of
          the page telling you the latest version is available. Click
          <strong>Refresh</strong> to load the newest build.
        </P>
        <P>
          The maintainer contact is also in the footer if you'd rather send
          a screenshot directly.
        </P>
      </>
    ),
  },
];

// Stopwords stripped before scoring. Lets queries like "how do I mention
// someone" rank against "mention someone" / "tag someone" without the
// throat-clearing words diluting the score.
const STOPWORDS = new Set([
  "a",
  "an",
  "the",
  "how",
  "do",
  "does",
  "is",
  "are",
  "i",
  "me",
  "my",
  "to",
  "in",
  "on",
  "of",
  "for",
  "by",
  "at",
  "can",
  "could",
  "would",
  "will",
  "this",
  "that",
  "with",
  "and",
  "or",
  "you",
  "your",
  "what",
  "where",
  "when",
  "who",
  "be",
  "if",
]);

function scoreSection(section: ManualSection, tokens: string[]): number {
  if (tokens.length === 0) return 0;
  const title = section.title.toLowerCase();
  const keywords = section.keywords.join(" ").toLowerCase();
  const text = section.searchText.toLowerCase();
  let score = 0;
  for (const t of tokens) {
    if (title.includes(t)) score += 3;
    if (keywords.includes(t)) score += 2;
    if (text.includes(t)) score += 1;
  }
  return score;
}

function tokenize(query: string): string[] {
  return query
    .toLowerCase()
    .split(/[^a-z0-9@]+/)
    .filter((t) => t.length > 0 && !STOPWORDS.has(t));
}

export function ManualView() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");

  const tokens = useMemo(() => tokenize(query), [query]);
  const filtered = useMemo(() => {
    if (tokens.length === 0) return SECTIONS;
    return SECTIONS.map((s) => ({ section: s, score: scoreSection(s, tokens) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.section);
  }, [tokens]);

  const groupedSections = useMemo(() => {
    const groups = new Map<string, ManualSection[]>();
    for (const section of filtered) {
      const group = section.group ?? "General";
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group)!.push(section);
    }
    // Map preserves insertion order, and sections are inserted in manual
    // order — so group order here naturally follows the manual's order.
    return Array.from(groups.keys()).map((name) => ({
      name,
      sections: groups.get(name)!,
    }));
  }, [filtered]);

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-4 sm:px-6 sm:py-6">
      <button
        onClick={() => navigate(-1)}
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-fg-muted transition-colors hover:text-fg"
      >
        <ArrowLeft className="h-4 w-4" />
        Back
      </button>

      <div className="mb-6 rounded-lg border border-border bg-surface p-5">
        <div className="mb-2 flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-fg-muted" />
          <h1 className="font-display text-xl font-semibold text-fg sm:text-2xl">
            User Manual
          </h1>
          <span className="ml-auto text-xs text-fg-muted">v{CURRENT_VERSION}</span>
        </div>
        <p className="mb-4 text-sm leading-relaxed text-fg-muted">
          How to use ARC (Altronic Resource Center). Search for what you
          need, or scroll through the sections.
        </p>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='Search the manual (e.g. "how do I mention someone")'
            className="h-10 w-full rounded-md border border-border bg-bg pl-9 pr-9 text-base text-fg placeholder:text-fg-muted focus:border-accent focus:outline-hidden focus:ring-2 focus:ring-accent/20 sm:text-sm"
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-1 text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        {query.trim().length > 0 && (
          <div className="mt-2 text-xs text-fg-muted">
            {filtered.length === 0
              ? "No matching sections — try different words."
              : `${filtered.length} section${filtered.length === 1 ? "" : "s"} match${filtered.length === 1 ? "es" : ""} "${query.trim()}". Best match first.`}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[220px_1fr]">
        {/* Sidebar TOC — mirrors the filtered set when searching. The panel
            scrolls independently of the page once it's taller than the
            viewport, so every section stays reachable without scrolling
            through the whole manual to find it. */}
        <aside className="lg:sticky lg:top-4 lg:self-start">
          <div className="flex flex-col rounded-lg border border-border bg-surface p-3 lg:max-h-[calc(100vh-2rem)]">
            <div className="mb-2 shrink-0 text-[11px] font-semibold uppercase tracking-wider text-accent">
              {tokens.length === 0 ? "Contents" : "Best matches"}
            </div>
            <nav className="scroll-hidden flex min-h-0 flex-col gap-3 overflow-y-auto text-sm">
              {filtered.length === 0 ? (
                <div className="px-2 py-1 text-xs text-fg-muted">No matches</div>
              ) : (
                groupedSections.map((group) => (
                  <div key={group.name}>
                    <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-accent">
                      {group.name}
                    </div>
                    <div className="flex flex-col gap-0.5">
                      {group.sections.map((s) => (
                        <a
                          key={s.id}
                          href={`#${s.id}`}
                          className={cn(
                            "rounded-md px-2 py-1 transition-colors hover:bg-surface-2",
                            "text-fg-muted hover:text-fg",
                          )}
                        >
                          {s.title}
                        </a>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </nav>
          </div>
        </aside>

        {/* Main content — only render filtered sections */}
        <article className="flex flex-col gap-8 leading-relaxed text-fg">
          {filtered.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-surface p-8 text-center text-sm text-fg-muted">
              <p>No sections match <strong>"{query}"</strong>.</p>
              <p className="mt-2">
                Try different words — for example "mention" instead of "tag", or
                "filter" instead of "narrow".{" "}
                <button
                  onClick={() => setQuery("")}
                  className="text-accent underline-offset-2 hover:underline"
                >
                  Clear search
                </button>{" "}
                to see all sections.
              </p>
            </div>
          ) : (
            filtered.map((s) => (
              <Section key={s.id} id={s.id} title={s.title}>
                {s.render()}
              </Section>
            ))
          )}
        </article>
      </div>
    </div>
  );
}

// =============================================================================
// Tiny presentational helpers — keep the body terse and the styles in one place.
// =============================================================================

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-4">
      <h3 className="mb-3 font-display text-lg font-semibold text-accent sm:text-xl">
        {title}
      </h3>
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  );
}

function H3({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mt-2 font-display text-sm font-semibold uppercase tracking-wider text-fg-muted">
      {children}
    </h3>
  );
}

function P({ children }: { children: React.ReactNode }) {
  return <p className="text-sm leading-relaxed text-fg">{children}</p>;
}

function UL({ children }: { children: React.ReactNode }) {
  return <ul className="ml-5 list-disc space-y-1 text-sm text-fg">{children}</ul>;
}

function LI({ children }: { children: React.ReactNode }) {
  return <li>{children}</li>;
}

function Tip({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-md border border-accent/30 bg-accent/5 px-3 py-2 text-sm text-fg">
      <strong className="text-accent">Tip:</strong> {children}
    </div>
  );
}

/**
 * Compact three-column reference table (Trigger / Who's emailed / Subject),
 * used by the Notifications section to catalog every alert. Scrolls
 * horizontally on narrow screens rather than forcing the page to.
 */
function AlertTable({ rows }: { rows: [string, string, string][] }) {
  return (
    <div className="overflow-x-auto rounded-md border border-border">
      <table className="w-full min-w-[540px] border-collapse text-left text-sm">
        <thead>
          <tr className="bg-surface-2 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
            <th className="border-b border-border px-3 py-2">When this happens</th>
            <th className="border-b border-border px-3 py-2">Who gets emailed</th>
            <th className="border-b border-border px-3 py-2">Subject line</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([trigger, who, subject], i) => (
            <tr key={i} className="align-top text-fg">
              <td className="border-b border-border px-3 py-2 font-medium">{trigger}</td>
              <td className="border-b border-border px-3 py-2 text-fg-muted">{who}</td>
              <td className="border-b border-border px-3 py-2">
                <span className="italic">{subject}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
