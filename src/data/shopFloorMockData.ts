import { plantWallClock } from "@/lib/plantTime";
import type {
  ShopFloorBoardStatusRow,
  ShopFloorScheduleRow,
  ShopFloorWorkCenterRow,
} from "@/lib/shopFloor";
import type { SapCapacityRow } from "@/lib/shopFloorShifts";
import type { ShopFloorConfirmationRow } from "@/lib/shopFloorPerformance";

// =============================================================================
// Shop Floor Management — demo data. ALL INVENTED: work centers, orders,
// materials and descriptions are made up (the repo is public, CLAUDE.md rule
// 8). Shaped like the live `shopfloor.*` tables, including the misleading `Z`
// Fabric stamps on plant-local times.
//
// Built relative to "now" each time it's asked for, so the demo always shows
// something running, a late band of each kind, a waiting op, missing parts
// and an old order — whatever day it is.
// =============================================================================

export const MOCK_SHOP_FLOOR_WORK_CENTERS: ShopFloorWorkCenterRow[] = [
  { WORK_CENTER: "90100001", WORK_CENTER_NAME: "SMT LINE 1" },
  { WORK_CENTER: "90100002", WORK_CENTER_NAME: "WAVE SOLDER" },
  { WORK_CENTER: "90200001", WORK_CENTER_NAME: "FINAL ASSEMBLY" },
  { WORK_CENTER: "90300001", WORK_CENTER_NAME: "TEST & INSPECTION" },
  { WORK_CENTER: "90400001", WORK_CENTER_NAME: "COIL WINDING" },
  { WORK_CENTER: "90500001", WORK_CENTER_NAME: "HAND ASSEMBLY" },
];

/**
 * SAP's work center capacity (wc_capacities), LABOR rows plus one machine
 * row — invented, shaped like the live table: minutes after midnight, an
 * overnight shift past 1440, a work center with no times, an odd 1-hour one.
 */
export const MOCK_SHOP_FLOOR_CAPACITY: SapCapacityRow[] = [
  { WORK_CENTER: "90100001", IS_LABOR_CAPACITY: 1, SHIFT_START_MIN: 360, SHIFT_END_MIN: 930, IS_24H: 0, BREAK_MIN: 50, WORK_MIN_PER_DAY: 520, NUM_CAPACITIES: 2, HAS_SHIFT_TIMES: 1 },
  { WORK_CENTER: "90100001", IS_LABOR_CAPACITY: 0, SHIFT_START_MIN: 0, SHIFT_END_MIN: 1440, IS_24H: 1, BREAK_MIN: 0, WORK_MIN_PER_DAY: 1440, NUM_CAPACITIES: 1, HAS_SHIFT_TIMES: 1 },
  { WORK_CENTER: "90100002", IS_LABOR_CAPACITY: 1, SHIFT_START_MIN: 360, SHIFT_END_MIN: 870, IS_24H: 0, BREAK_MIN: 30, WORK_MIN_PER_DAY: 480, NUM_CAPACITIES: 1, HAS_SHIFT_TIMES: 1 },
  { WORK_CENTER: "90200001", IS_LABOR_CAPACITY: 1, SHIFT_START_MIN: 420, SHIFT_END_MIN: 1650, IS_24H: 0, BREAK_MIN: 50, WORK_MIN_PER_DAY: 1180, NUM_CAPACITIES: 3, HAS_SHIFT_TIMES: 1 },
  { WORK_CENTER: "90300001", IS_LABOR_CAPACITY: 1, SHIFT_START_MIN: null, SHIFT_END_MIN: null, IS_24H: 0, BREAK_MIN: 0, WORK_MIN_PER_DAY: 0, NUM_CAPACITIES: 4, HAS_SHIFT_TIMES: 0 },
  { WORK_CENTER: "90400001", IS_LABOR_CAPACITY: 1, SHIFT_START_MIN: 360, SHIFT_END_MIN: 990, IS_24H: 0, BREAK_MIN: 50, WORK_MIN_PER_DAY: 580, NUM_CAPACITIES: 1, HAS_SHIFT_TIMES: 1 },
  { WORK_CENTER: "90500001", IS_LABOR_CAPACITY: 1, SHIFT_START_MIN: 360, SHIFT_END_MIN: 420, IS_24H: 0, BREAK_MIN: 50, WORK_MIN_PER_DAY: 10, NUM_CAPACITIES: 1, HAS_SHIFT_TIMES: 1 },
];

/** An instant as Fabric returns a plant-local time: wall clock + a stray Z. */
function asPlantLocal(instant: Date): string {
  const w = plantWallClock(instant);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${w.year}-${p(w.month)}-${p(w.day)}T${p(w.hour)}:${p(w.minute)}:${p(w.second)}Z`;
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

interface Seed {
  wc: string;
  order: string;
  op: string;
  text: string;
  material: string;
  desc: string;
  qty: number;
  /** Hours from now to the scheduled start (negative = in the past). */
  startIn: number;
  key?: string;
  seq?: number | null;
  partial?: boolean;
  missing?: boolean;
  waitingOn?: string;
  stale?: boolean;
  nonWork?: boolean;
  control?: string;
  /** Standard labor minutes per piece (default 0.36). */
  minPerPc?: number;
  /** The routing gives it no labor time — "No std time". */
  noStd?: boolean;
  /** Hours from now to the order's due date (default: a week after the start). */
  dueIn?: number;
  /** Started in SAP: hours since its last confirmation (none = no confirmation on record). */
  confirmedAgo?: number;
  repair?: boolean;
}

const SEEDS: Seed[] = [
  // SMT LINE 1 — a busy line: two running, a queue in every late band.
  { wc: "90100001", order: "1009100101", op: "0020", text: "PLACE COMPONENTS", material: "9100-0101-00", desc: "PCB ASSY, IGNITION MODULE", qty: 300, startIn: -4, partial: true, confirmedAgo: 20 },
  { wc: "90100001", order: "1009100102", op: "0030", text: "PLACE COMPONENTS", material: "9100-0102-00", desc: "PCB ASSY, RELAY OUTPUT", qty: 200, startIn: -2, partial: true, confirmedAgo: 12 * 24 },
  { wc: "90100001", order: "1009100103", op: "0020", text: "PLACE COMPONENTS", material: "9100-0103-00", desc: "PCB ASSY, CONTROLLER REV C", qty: 240, startIn: -9 * 24, seq: 1, control: "ZP03" },
  { wc: "90100001", order: "1009100104", op: "0010", text: "PRINT PASTE", material: "9100-0104-00", desc: "PCB ASSY, SENSOR INTERFACE", qty: 120, startIn: -2 * 24, seq: 2 },
  { wc: "90100001", order: "1009100105", op: "0010", text: "PRINT PASTE", material: "9100-0105-00", desc: "PCB ASSY, DISPLAY DRIVER", qty: 80, startIn: -0.5, seq: 3 },
  { wc: "90100001", order: "1009100106", op: "0020", text: "PLACE COMPONENTS", material: "9100-0106-00", desc: "PCB ASSY, POWER SUPPLY", qty: 60, startIn: 5, seq: 4, noStd: true },
  // Due tomorrow with 25 h of work on a one-shift line: at risk.
  { wc: "90100001", order: "1009100107", op: "0020", text: "PLACE COMPONENTS", material: "9100-0107-00", desc: "PCB ASSY, COMMS MODULE", qty: 500, startIn: 26, seq: 5, minPerPc: 3, dueIn: 30 },
  { wc: "90100001", order: "1009100108", op: "0010", text: "PRINT PASTE", material: "9100-0108-00", desc: "PCB ASSY, LOGIC BOARD", qty: 150, startIn: 3, missing: true },
  { wc: "90100001", order: "1009100103", op: "0040", text: "REFLOW", material: "9100-0103-00", desc: "PCB ASSY, CONTROLLER REV C", qty: 240, startIn: 8, waitingOn: "0020" },
  { wc: "90100001", order: "1009100103", op: "0090", text: "MATERIAL CONSUMPTION", material: "9100-0103-00", desc: "PCB ASSY, CONTROLLER REV C", qty: 240, startIn: 10, nonWork: true },
  { wc: "90100001", order: "1009100050", op: "0020", text: "PLACE COMPONENTS", material: "9100-0050-00", desc: "PCB ASSY, OBSOLETE REV A", qty: 25, startIn: -140 * 24, stale: true },

  // WAVE SOLDER — on time, one running.
  { wc: "90100002", order: "1009100201", op: "0030", text: "WAVE SOLDER", material: "9100-0201-00", desc: "PCB ASSY, TERMINAL BOARD", qty: 90, startIn: -1, partial: true, confirmedAgo: 3 },
  { wc: "90100002", order: "1009100202", op: "0030", text: "WAVE SOLDER", material: "9100-0202-00", desc: "PCB ASSY, HARNESS INTERFACE", qty: 45, startIn: 2, seq: 1 },
  { wc: "90100002", order: "1009100203", op: "0030", text: "WAVE SOLDER", material: "9100-0203-00", desc: "PCB ASSY, PICKUP CONDITIONER", qty: 30, startIn: 30, seq: 2 },

  // FINAL ASSEMBLY — nothing running, next up late by a day, missing parts.
  { wc: "90200001", order: "1009100301", op: "0050", text: "FINAL ASSEMBLY", material: "9100-0301-00", desc: "IGNITION SYSTEM, 16 CYL", qty: 12, startIn: -1.2 * 24, seq: 1, minPerPc: 45 },
  { wc: "90200001", order: "1009100302", op: "0050", text: "FINAL ASSEMBLY", material: "9100-0302-00", desc: "CONTROLLER, PANEL MOUNT", qty: 4, startIn: 20, seq: 2 },
  { wc: "90200001", order: "1009100303", op: "0050", text: "FINAL ASSEMBLY", material: "9100-0303-00", desc: "IGNITION SYSTEM, 8 CYL", qty: 8, startIn: -3, missing: true },
  { wc: "90200001", order: "1009100304", op: "0050", text: "FINAL ASSEMBLY", material: "9100-0304-00", desc: "SENSOR KIT", qty: 40, startIn: 50, missing: true },

  // TEST & INSPECTION — a waiting op only, plus an unscheduled one.
  { wc: "90300001", order: "1009100301", op: "0060", text: "TEST & INSPECT", material: "9100-0301-00", desc: "IGNITION SYSTEM, 16 CYL", qty: 12, startIn: 6, waitingOn: "0050", minPerPc: 20 },
  { wc: "90300001", order: "1009100401", op: "0010", text: "TEST & INSPECT", material: "9100-0401-00", desc: "SPARE PARTS KIT", qty: 5, startIn: Number.NaN, noStd: true, repair: true },

  // HAND ASSEMBLY — more running than the kiosk has room for (live, one
  // work center had 10), plus one queued job.
  { wc: "90500001", order: "1009100501", op: "0010", text: "HAND ASSEMBLY", material: "9100-0501-00", desc: "HARNESS ASSY, 8 CYL", qty: 20, startIn: -6, partial: true, confirmedAgo: 30 },
  { wc: "90500001", order: "1009100502", op: "0010", text: "HAND ASSEMBLY", material: "9100-0502-00", desc: "HARNESS ASSY, 12 CYL", qty: 20, startIn: -5, partial: true, confirmedAgo: 9 * 24 },
  { wc: "90500001", order: "1009100503", op: "0010", text: "HAND ASSEMBLY", material: "9100-0503-00", desc: "HARNESS ASSY, 16 CYL", qty: 10, startIn: -4, partial: true, confirmedAgo: 40 * 24 },
  { wc: "90500001", order: "1009100504", op: "0010", text: "HAND ASSEMBLY", material: "9100-0504-00", desc: "PICKUP LEAD KIT", qty: 50, startIn: -3, partial: true, confirmedAgo: 4 },
  { wc: "90500001", order: "1009100505", op: "0010", text: "HAND ASSEMBLY", material: "9100-0505-00", desc: "PRIMARY HARNESS", qty: 15, startIn: -2, partial: true },
  { wc: "90500001", order: "1009100506", op: "0010", text: "HAND ASSEMBLY", material: "9100-0506-00", desc: "SECONDARY LEADS", qty: 30, startIn: 4, seq: 1 },

  // COIL WINDING — nothing open (shows only with "Show all work centers").
];

/**
 * The demo's last confirmation per Started-in-SAP op (shape of the live
 * `confirmations` rows: ORDER_OP_KEY + a plant-local ENTERED_AT with a stray
 * Z). PRIMARY HARNESS has none on record.
 */
export function buildMockLastConfirmations(now: Date = new Date()): { ORDER_OP_KEY: string; ENTERED_AT: string }[] {
  return SEEDS.filter((s) => s.partial && s.confirmedAgo !== undefined).map((s) => ({
    ORDER_OP_KEY: `00${s.order}-0000${s.op}`,
    ENTERED_AT: asPlantLocal(new Date(now.getTime() - (s.confirmedAgo as number) * HOUR)),
  }));
}

export function buildMockShopFloorSchedule(now: Date = new Date()): ShopFloorScheduleRow[] {
  return SEEDS.map((s) => {
    const remaining = s.partial ? Math.round(s.qty / 2) : s.qty;
    const start = Number.isNaN(s.startIn) ? null : new Date(now.getTime() + s.startIn * HOUR);
    const finish = start ? new Date(start.getTime() + 2 * HOUR) : null;
    const due = s.dueIn !== undefined ? new Date(now.getTime() + s.dueIn * HOUR) : start ? new Date(start.getTime() + 7 * DAY) : null;
    return {
      ORDER_OP_KEY: `00${s.order}-0000${s.op}`,
      ORDER_NO: s.order,
      OPERATION: s.op,
      OPERATION_TEXT: s.text,
      WORK_CENTER: s.wc,
      WORK_CENTER_NAME: MOCK_SHOP_FLOOR_WORK_CENTERS.find((w) => w.WORK_CENTER === s.wc)?.WORK_CENTER_NAME ?? s.wc,
      CONTROL_KEY: s.control ?? "ZP02",
      MATERIAL_DISPLAY: s.material,
      MATERIAL_DESC: s.desc,
      UOM: "ST",
      OP_QTY: s.qty,
      OP_QTY_REMAINING: remaining,
      SCHED_START: start ? asPlantLocal(start) : null,
      SCHED_FINISH: finish ? asPlantLocal(finish) : null,
      ORDER_DUE_DATE: due ? `${asPlantLocal(due).slice(0, 10)}T00:00:00Z` : null,
      PROD_SUPERVISOR: "PCB",
      MRP_CONTROLLER: "SM",
      // NULL, never 0, with no standard time — as the warehouse view does.
      STD_MIN_REMAINING: s.noStd ? null : Math.round(remaining * (s.minPerPc ?? 0.36) * 100) / 100,
      IS_NO_STD_TIME: s.noStd ? 1 : 0,
      IS_REPAIR_ORDER: s.repair ? 1 : 0,
      IS_MISSING_PARTS: s.missing ? 1 : 0,
      IS_PARTIALLY_CONFIRMED: s.partial ? 1 : 0,
      IS_STALE: s.stale ? 1 : 0,
      IS_NON_WORK: s.nonWork ? 1 : 0,
      IS_QTY_COMPLETE: 0,
      BLOCKS_NEXT: s.control === "ZP03" ? 1 : 0,
      WAITING_ON_OP: s.waitingOn ?? null,
      IS_WAITING_ON_PREV_OP: s.waitingOn ? 1 : 0,
      SAP_QUEUE_SEQ: s.seq ?? null,
    };
  });
}

/**
 * The demo's factory calendar: Monday to Friday, from a year back to two
 * years ahead — no holidays, so the demo's at-risk job is the same any week.
 */
export function buildMockWorkdayCalendar(now: Date = new Date()): { CAL_DATE: string; IS_WORKDAY: number }[] {
  const rows: { CAL_DATE: string; IS_WORKDAY: number }[] = [];
  const first = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - 366 * DAY;
  for (let i = 0; i < 366 + 731; i++) {
    const d = new Date(first + i * DAY);
    const weekday = d.getUTCDay();
    rows.push({ CAL_DATE: `${d.toISOString().slice(0, 10)}T00:00:00Z`, IS_WORKDAY: weekday === 0 || weekday === 6 ? 0 : 1 });
  }
  return rows;
}

/**
 * The demo's SAP confirmations — INVENTED. Two weeks back, Monday to Friday,
 * a few confirmations a day per work center, entered at fixed plant times
 * (today's only those already past). Some carry scrap; HAND ASSEMBLY's ops
 * have no labor standard (pieces, no earned time). Shaped like the live
 * table: plant-local times with a stray Z, POSTING_DATE stamped T00:00:00Z.
 */
export function buildMockConfirmations(now: Date = new Date()): ShopFloorConfirmationRow[] {
  const w = plantWallClock(now);
  const today = Date.UTC(w.year, w.month - 1, w.day);
  const rows: ShopFloorConfirmationRow[] = [];
  let n = 1;
  MOCK_SHOP_FLOOR_WORK_CENTERS.forEach((wc, wcIndex) => {
    for (let back = 13; back >= 0; back--) {
      const day = new Date(today - back * DAY);
      const weekday = day.getUTCDay();
      if (weekday === 0 || weekday === 6) continue;
      const key = day.toISOString().slice(0, 10);
      // Entered at 7:15, 9:40, 11:05, 13:30 and 14:50 plant time.
      [[7, 15], [9, 40], [11, 5], [13, 30], [14, 50]].forEach(([h, m], i) => {
        if (back === 0 && (h > w.hour || (h === w.hour && m > w.minute))) return;
        const good = 4 + ((wcIndex * 3 + i * 5 + back) % 9);
        const scrap = (wcIndex + i + back) % 11 === 0 ? 1 : 0;
        const noStd = wc.WORK_CENTER === "90500001";
        const stdPerPc = 6 + wcIndex * 2 + (i % 3);
        rows.push({
          CONF_NO: String(70000000 + n++),
          CONF_COUNTER: "00000001",
          ORDER_OP_KEY: `00100910${String(wcIndex).padStart(2, "0")}${String(i)}-0000001${i}`,
          WORK_CENTER: wc.WORK_CENTER,
          YIELD_QTY: good,
          SCRAP_QTY: scrap,
          REWORK_QTY: 0,
          IS_FINAL: i % 2,
          POSTING_DATE: `${key}T00:00:00Z`,
          ENTERED_AT: `${key}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00Z`,
          EARNED_MIN: noStd ? null : good * stdPerPc,
          IS_NO_STD_TIME: noStd ? 1 : 0,
        });
      });
    }
  });
  return rows;
}

/**
 * The demo's last load: the half-hour mark before twelve minutes ago. Held
 * steady for half an hour like the real pipeline, so the schedule (keyed on
 * the load time) isn't re-read on every status poll.
 */
export function buildMockShopFloorStatus(now: Date = new Date()): ShopFloorBoardStatusRow {
  const loaded = new Date(Math.floor((now.getTime() - 12 * 60_000) / 1_800_000) * 1_800_000);
  return {
    LAST_LOAD_UTC: loaded.toISOString().replace(/\.\d{3}Z$/, "Z"),
    MINUTES_SINCE_LOAD: Math.round((now.getTime() - loaded.getTime()) / 60_000),
    IS_STALE_DATA: 0,
    LAST_STATUS: "OK",
    LAST_ATTEMPT_UTC: loaded.toISOString().replace(/\.\d{3}Z$/, "Z"),
    LAST_MESSAGE: null,
    SCHEDULE_ROWS: SEEDS.length,
  };
}

/**
 * Demo badges for the kiosk — INVENTED numbers and names (the mockup's
 * samples). Real employees are never copied here: `tbl_arc_employees` is
 * personal data and the repo is public.
 */
export const MOCK_SHOP_FLOOR_EMPLOYEES: { EMPLOYEE_NUMBER: string; EMPLOYEE_NAME: string }[] = [
  { EMPLOYEE_NUMBER: "900101", EMPLOYEE_NAME: "J. Smith" },
  { EMPLOYEE_NUMBER: "900102", EMPLOYEE_NAME: "M. Lopez" },
  { EMPLOYEE_NUMBER: "000103", EMPLOYEE_NAME: "R. Patel" },
];
