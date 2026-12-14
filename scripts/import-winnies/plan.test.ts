import { describe, expect, it } from "vitest";
import { hoursMinutes, parseCsv, planImport } from "./plan";

// The review sheet's CSV export (#601), with made-up Winnies
const HEADERS = "\"Import (yes/no)\",\"Winnie\",\"Played on\",\"Game\",\"Win Condition\",\"Target (Counter, optional)\",\"Won (yes/no)\",\"Challenge Timer (h:mm)\",\"Losses\",\"Total Timer (h:mm, optional)\",\"Notes\"";

function csv(...rows: string[]) {
  return [HEADERS, ...rows].join("\n");
}

describe("the import's CSV", () => {
  it("reads quoted fields, doubled quotes, commas and line breaks inside quotes", () => {
    expect(parseCsv("a,\"b, c\",\"say \"\"hi\"\"\"\r\n\"two\nlines\",,x\n")).toEqual([
      ["a", "b, c", "say \"hi\""],
      ["two\nlines", "", "x"],
    ]);
  });

  it("reads h:mm into seconds and refuses anything else", () => {
    expect(hoursMinutes("1:05")).toBe(3900);
    expect(hoursMinutes("0:00")).toBe(0);
    expect(hoursMinutes("12:30")).toBe(45000);
    expect(hoursMinutes("1:5")).toBeNull();
    expect(hoursMinutes("1:60")).toBeNull();
    expect(hoursMinutes("")).toBeNull();
  });
});

describe("the import's plan", () => {
  it("makes one Winnie per name, in order, its Challenges in the rows' order, and leaves the rows marked no out", () => {
    const plan = planImport(csv(
      "\"yes\",\"Night A\",\"2024-02-10\",\"Game One\",\"Ranked B2B\",\"2\",\"yes\",\"1:50\",\"\",\"\",\"\"",
      "\"no\",\"Night A\",\"2024-02-10\",\"Chores\",\"Tidy up\",\"\",\"no\",\"0:10\",\"\",\"\",\"\"",
      "\"yes\",\"Night B\",\"2024-03-01\",\"Game Two\",\"\",\"\",\"no\",\"0:30\",\"\",\"\",\"https://example.com/\"",
      "\"yes\",\"Night A\",\"2024-02-10\",\"Game Three\",\"Win once \",\"\",\"yes\",\"0:20\",\"\",\"\",\"\"",
    ));

    expect(plan).toEqual({
      skippedRows: 1,
      winnies: [
        {
          name: "Night A",
          playedOn: new Date("2024-02-10T12:00:00Z"),
          totalAccumulatedSeconds: 2 * 3600 + 10 * 60,
          complete: true,
          trackLosses: false,
          challenges: [
            {
              game: "Game One",
              spec: "Ranked B2B",
              target: 2,
              count: 2,
              won: true,
              accumulatedSeconds: 6600,
              losses: 0,
              note: null,
            },
            {
              game: "Game Three",
              spec: "Win once",
              target: 0,
              count: 0,
              won: true,
              accumulatedSeconds: 1200,
              losses: 0,
              note: null,
            },
          ],
        },
        {
          name: "Night B",
          playedOn: new Date("2024-03-01T12:00:00Z"),
          totalAccumulatedSeconds: 1800,
          complete: false,
          trackLosses: false,
          challenges: [
            {
              game: "Game Two",
              spec: "",
              target: 0,
              count: 0,
              won: false,
              accumulatedSeconds: 1800,
              losses: 0,
              note: "https://example.com/",
            },
          ],
        },
      ],
    });
  });

  it("takes a given Total Timer over the sum, and tracks Losses where a row has some", () => {
    const plan = planImport(csv(
      "\"yes\",\"Night\",\"2024-02-10\",\"Game\",\"\",\"3\",\"no\",\"1:00\",\"2\",\"\",\"\"",
      "\"yes\",\"Night\",\"2024-02-10\",\"Game\",\"Other\",\"\",\"yes\",\"0:30\",\"\",\"2:15\",\"\"",
    ));

    expect("winnies" in plan && plan.winnies[0]).toMatchObject({
      totalAccumulatedSeconds: 8100,
      complete: false,
      trackLosses: true,
      challenges: [
        { target: 3, count: 0, losses: 2 },
        { losses: 0 },
      ],
    });
  });

  it("refuses the whole CSV, naming each row, when a row breaks a rule", () => {
    const plan = planImport(csv(
      "\"maybe\",\"Night\",\"2024-02-10\",\"Game\",\"\",\"\",\"yes\",\"1:00\",\"\",\"\",\"\"",
      "\"yes\",\"Night\",\"10.02.2024\",\"\",\"\",\"0\",\"perhaps\",\"1h\",\"\",\"\",\"\"",
      `"yes","Other night","2024-02-11","Game","${"x".repeat(81)}","","yes","1:00","","",""`,
    ));

    expect(plan).toEqual({
      problems: [
        "Row 2: Import is \"maybe\", not yes or no",
        "Row 3: Played on \"10.02.2024\" is no YYYY-MM-DD",
        "Row 3: the game must be 1 to 80 characters",
        "Row 3: the Target \"0\" is no whole number from 1 to 9999",
        "Row 3: Won is \"perhaps\", not yes or no",
        "Row 3: the Challenge Timer \"1h\" is no h:mm",
        "Row 4: the Win Condition must be at most 80 characters",
      ],
    });
  });

  it("refuses a Winnie whose rows name two evenings", () => {
    const plan = planImport(csv(
      "\"yes\",\"Night\",\"2024-02-10\",\"Game\",\"\",\"\",\"yes\",\"1:00\",\"\",\"\",\"\"",
      "\"yes\",\"Night\",\"2024-02-11\",\"Game\",\"\",\"\",\"yes\",\"1:00\",\"\",\"\",\"\"",
    ));

    expect(plan).toEqual({
      problems: ["Row 3: \"Night\" was played on 2024-02-11 here and on another day in an earlier row"],
    });
  });

  it("refuses a CSV without the review sheet's columns", () => {
    expect(planImport("Name,Game\nA,B")).toMatchObject({
      problems: expect.arrayContaining(["No column \"Import\"", "No column \"Played on\""]),
    });
  });
});
