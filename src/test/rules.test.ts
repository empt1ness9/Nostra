import { describe, expect, it } from "vitest";
import { attendance, debt, mondayOf, type RuleLesson } from "@/lib/rules";

const l = (status: string, pay: string, kind = "lesson"): RuleLesson => ({ student_id: "s1", status, pay, kind });
const price = () => 2000;

describe("progress and money rules", () => {
  it("progress is the percent of attended lessons among held or missed ones", () => {
    const list = [l("done", "paid"), l("done", "paid"), l("missed", "unpaid"), l("planned", "unpaid")];
    expect(attendance("s1", list)).toEqual({ attended: 2, total: 3, percent: 67 });
  });
  it("debt includes only held unpaid lessons, never future ones", () => {
    expect(debt([l("done", "unpaid"), l("planned", "unpaid"), l("done", "paid")], price)).toBe(2000);
  });
  it("parent meetings don't count toward progress or debt", () => {
    const list = [l("done", "unpaid", "parent"), l("missed", "unpaid")];
    expect(attendance("s1", list).total).toBe(1);
    expect(debt(list, price)).toBe(0);
  });
  it("week starts on Monday", () => {
    expect(mondayOf("2026-11-26")).toBe("2026-11-23");
    expect(mondayOf("2026-11-29")).toBe("2026-11-23");
  });
});

import { subscriptionPrice } from "@/lib/rules";
describe("subscription", () => {
  it("is free below 5 students and 350 from 5", () => {
    expect(subscriptionPrice(4)).toBe(0);
    expect(subscriptionPrice(5)).toBe(350);
    expect(subscriptionPrice(12)).toBe(350);
  });
});

import { monthReport, plusMinutes, topicProgress } from "@/lib/rules";
describe("topics and monthly report", () => {
  it("topic progress is the share of closed topics", () => {
    expect(topicProgress([{ done: true }, { done: false }, { done: false }, { done: true }])).toBe(50);
  });
  it("month report counts held lessons, charges only held ones", () => {
    const L = (date: string, status: string, pay: string) => ({ student_id: "s1", kind: "lesson", date, status, pay });
    const r = monthReport([L("2026-11-02", "done", "paid"), L("2026-11-09", "done", "unpaid"), L("2026-11-16", "missed", "unpaid"), L("2026-12-01", "done", "unpaid")], "s1", "2026-11", 2000);
    expect(r).toEqual({ held: 2, missed: 1, rescheduled: 0, total: 4000, toPay: 2000 });
  });
  it("adds lesson duration to start time", () => {
    expect(plusMinutes("16:30", 90)).toBe("18:00");
  });
});

import { moveLesson, lessonOrigin, conversationParticipants, messageStatus } from "@/lib/rules";
describe("moveLesson (drag in schedule)", () => {
  const l = { date: "2026-11-23", start_time: "16:00", end_time: "17:00" };
  it("moves to another day and time, snapped to 15 minutes", () => {
    expect(moveLesson(l, 2, 37)).toEqual({ date: "2026-11-25", start_time: "16:30", end_time: "17:30" });
  });
  it("keeps the lesson inside 08:00–22:00", () => {
    expect(moveLesson(l, 0, 600)).toEqual({ date: "2026-11-23", start_time: "21:00", end_time: "22:00" });
    expect(moveLesson(l, 0, -900).start_time).toBe("08:00");
  });
});

describe("private conversations and receipts", () => {
  const student = { tutor_id: "tutor", student_user_id: "student", parent_user_id: "parent" };
  it("excludes the parent from tutor–student messages", () => {
    expect(conversationParticipants(student, "student")).toEqual(["tutor", "student"]);
  });
  it("excludes the student from tutor–parent messages", () => {
    expect(conversationParticipants(student, "parent")).toEqual(["tutor", "parent"]);
  });
  it("keeps the former shared conversation tutor-only", () => {
    expect(conversationParticipants(student, "legacy")).toEqual(["tutor"]);
  });
  it("does not call a pending or failed message sent or read", () => {
    expect(messageStatus("sending", null)).toBe("sending");
    expect(messageStatus("failed", null)).toBe("failed");
    expect(messageStatus("sent", null)).toBe("sent");
    expect(messageStatus("sent", "2026-11-29T02:00:00Z")).toBe("read");
  });
});
describe("original lesson position", () => {
  const first = { date: "2026-11-23", start_time: "16:00", end_time: "17:00", original_date: null, original_start_time: null, original_end_time: null };
  it("preserves the baseline on the first move", () => {
    expect(lessonOrigin(first)).toEqual({ original_date: "2026-11-23", original_start_time: "16:00", original_end_time: "17:00" });
  });
  it("does not replace the baseline on subsequent moves", () => {
    expect(lessonOrigin({ ...first, ...lessonOrigin(first), date: "2026-11-25", start_time: "18:00", end_time: "19:00" })).toEqual(lessonOrigin(first));
  });
});

import { rub as rubFmt, setDisplaySettings, todayIso as today } from "@/lib/rules";
describe("display settings", () => {
  it("shows the chosen currency sign", () => {
    setDisplaySettings({ currency: "USD", timeZone: null }); expect(rubFmt(1500)).toBe("$1 500");
    setDisplaySettings({ currency: "RUB", timeZone: null }); expect(rubFmt(1500)).toBe("1 500 ₽");
  });
  it("uses the chosen time zone for today", () => {
    const t = new Date("2026-12-01T22:30:00Z");
    setDisplaySettings({ currency: "RUB", timeZone: "Europe/Moscow" }); expect(today(t)).toBe("2026-12-02");
    setDisplaySettings({ currency: "RUB", timeZone: "Europe/Kaliningrad" }); expect(today(t)).toBe("2026-12-02");
    setDisplaySettings({ currency: "RUB", timeZone: "Europe/London" }); expect(today(t)).toBe("2026-12-01");
    setDisplaySettings({ currency: "RUB", timeZone: null });
  });
});
