import assert from "node:assert/strict";
import { test } from "node:test";
import {
  formatDateValue,
  getEndTimeMinConstraint,
  isDayBefore,
  isEndBeforeStart,
  isIncompleteYear,
  isSameCalendarDay,
  isTimeBefore,
  shouldDisableEndHour,
  shouldDisableEndMinute,
  toLocalValue,
} from "./helpers.ts";

test("isDayBefore: earlier calendar day", () => {
  assert.equal(
    isDayBefore({ year: 2026, month: 0, day: 10 }, { year: 2026, month: 0, day: 11 }),
    true,
  );
  assert.equal(
    isDayBefore({ year: 2026, month: 0, day: 11 }, { year: 2026, month: 0, day: 11 }),
    false,
  );
  assert.equal(
    isDayBefore({ year: 2026, month: 0, day: 12 }, { year: 2026, month: 0, day: 11 }),
    false,
  );
});

test("isSameCalendarDay", () => {
  assert.equal(
    isSameCalendarDay({ year: 2026, month: 5, day: 1 }, { year: 2026, month: 5, day: 1 }),
    true,
  );
  assert.equal(
    isSameCalendarDay({ year: 2026, month: 5, day: 1 }, { year: 2026, month: 5, day: 2 }),
    false,
  );
});

test("isTimeBefore", () => {
  assert.equal(isTimeBefore({ hours: 9, minutes: 0 }, { hours: 9, minutes: 30 }), true);
  assert.equal(isTimeBefore({ hours: 9, minutes: 30 }, { hours: 9, minutes: 30 }), false);
  assert.equal(isTimeBefore({ hours: 10, minutes: 0 }, { hours: 9, minutes: 30 }), false);
});

test("shouldDisableEndHour / shouldDisableEndMinute under constraint", () => {
  const min = { hours: 14, minutes: 15 };
  assert.equal(shouldDisableEndHour(13, min), true);
  assert.equal(shouldDisableEndHour(14, min), false);
  assert.equal(shouldDisableEndHour(15, min), false);
  assert.equal(shouldDisableEndHour(13, null), false);

  assert.equal(shouldDisableEndMinute(10, 14, min), true);
  assert.equal(shouldDisableEndMinute(15, 14, min), false);
  assert.equal(shouldDisableEndMinute(0, 15, min), false);
  assert.equal(shouldDisableEndMinute(0, 13, min), true);
  assert.equal(shouldDisableEndMinute(10, 14, null), false);
});

test("getEndTimeMinConstraint: clock-only and same-day datetime", () => {
  const startTime = { hours: 8, minutes: 0 };
  const startDay = { year: 2026, month: 2, day: 10 };
  const sameEnd = { year: 2026, month: 2, day: 10 };
  const laterEnd = { year: 2026, month: 2, day: 11 };

  assert.deepEqual(
    getEndTimeMinConstraint({ isOnlyClock: true, startDay: null, endDay: null, startTime }),
    startTime,
  );
  assert.deepEqual(
    getEndTimeMinConstraint({ isOnlyClock: false, startDay, endDay: sameEnd, startTime }),
    startTime,
  );
  assert.equal(
    getEndTimeMinConstraint({ isOnlyClock: false, startDay, endDay: laterEnd, startTime }),
    null,
  );
  assert.equal(
    getEndTimeMinConstraint({ isOnlyClock: false, startDay, endDay: null, startTime }),
    null,
  );
});

test("isEndBeforeStart: date-only vs with time", () => {
  const start = { year: 2026, month: 0, day: 10, hours: 12, minutes: 0 };
  const sameDayEarlier = { year: 2026, month: 0, day: 10, hours: 9, minutes: 0 };
  const earlierDay = { year: 2026, month: 0, day: 9, hours: 23, minutes: 0 };
  const laterDay = { year: 2026, month: 0, day: 11, hours: 0, minutes: 0 };

  assert.equal(isEndBeforeStart(earlierDay, start, false), true);
  assert.equal(isEndBeforeStart(sameDayEarlier, start, false), false);
  assert.equal(isEndBeforeStart(sameDayEarlier, start, true), true);
  assert.equal(isEndBeforeStart(laterDay, start, true), false);
  assert.equal(isEndBeforeStart(start, start, true), false);
});

test("isIncompleteYear: yıl dört haneye ulaşana kadar true", () => {
  for (const value of ["0002-10-11", "0020-10-11", "0202-10-11", "0020-10-11T09:30"]) {
    assert.equal(isIncompleteYear(value), true);
  }

  for (const value of ["2025-10-11", "1925-10-11", "2025-10-11T09:30", ""]) {
    assert.equal(isIncompleteYear(value), false);
  }
});

const at = (day: number, hours = 0, minutes = 0) => ({ year: 2025, month: 2, day, hours, minutes });

/** Testi verilen saat diliminde çalıştırır; sonuç testin koştuğu makineye bağlı kalmaz. */
const inZone = (zone: string, run: () => void) => {
  const previous = process.env.TZ;
  process.env.TZ = zone;
  try {
    run();
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
};

test("saatli değer seçilen yerel saatin gerçek anıdır", () => {
  const cases = [
    ["Europe/Istanbul", "2025-03-14T14:05:00.000Z"],
    ["UTC", "2025-03-14T17:05:00.000Z"],
    ["America/New_York", "2025-03-14T21:05:00.000Z"],
  ] as const;

  for (const [zone, iso] of cases) {
    inZone(zone, () => {
      assert.equal(formatDateValue(at(14, 17, 5), true), iso);
      assert.equal(new Date(iso).getHours(), 17);
      assert.equal(toLocalValue(iso, true, false), "2025-03-14T17:05");
    });
  }
});

test("toLocalValue yalnız saat dilimi taşıyan saatli değeri çevirir", () => {
  inZone("Europe/Istanbul", () => {
    assert.equal(toLocalValue("2025-03-14T22:30:00.000Z", true, false), "2025-03-15T01:30");
    assert.equal(toLocalValue("2025-03-14T14:00+00:00", true, false), "2025-03-14T17:00");
    assert.equal(toLocalValue("2025-03-14T17:00:00", true, false), "2025-03-14T17:00:00");
    assert.equal(toLocalValue("2025-03-14", true, false), "2025-03-14");
    assert.equal(toLocalValue("2025-13-40T25:00Z", true, false), "2025-13-40T25:00Z");
    assert.equal(toLocalValue("2025-03-14T00:00:00.000Z", false, false), "2025-03-14T00:00:00.000Z");
    assert.equal(toLocalValue("07:30", true, true), "07:30");
  });
});

test("yalnız tarih seçilince gün hiçbir saat diliminde kaymaz", () => {
  for (const zone of ["Europe/Istanbul", "America/New_York"]) {
    inZone(zone, () => assert.equal(formatDateValue(at(14, 9, 5), false), "2025-03-14T00:00:00.000Z"));
  }
});
