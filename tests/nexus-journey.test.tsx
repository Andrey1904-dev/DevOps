// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Campaign } from "../packages/nexus-r1/Campaign";
import {
  bookmarkKey,
  derive,
  missions,
  readBookmark,
  story,
  webEvidence,
} from "../packages/nexus-r1/model";

afterEach(() => {
  cleanup();
  localStorage.removeItem(bookmarkKey);
  vi.restoreAllMocks();
});
function open(p: ReturnType<typeof derive>, scene: string, pages: boolean) {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  HTMLElement.prototype.scrollIntoView = vi.fn();
  return render(
    <MemoryRouter initialEntries={["/port-shift?scene=" + scene]}>
      <Campaign p={p} pages={pages} entry={null} />
    </MemoryRouter>,
  );
}

it("does not display the farewell from a stale link or bookmark", () => {
  const end = story.epilogue[0];
  localStorage.setItem(
    bookmarkKey,
    JSON.stringify({ version: 1, scene: end.id }),
  );
  open(derive([], webEvidence([], false)), end.id, true);
  expect(screen.queryByText(end.title)).toBeNull();
  expect(screen.queryByText(/Вернуться к сцене/)).toBeNull();
  expect(screen.getByText(/Пока без подтверждённой/)).toBeTruthy();
});

it.each([true, false])(
  "follows the interview, all scenes and career link in memory (pages=%s)",
  (pages) => {
    // Presentation fixture only. No Academy account, database or receipts.
    const p = derive(
      missions.map((m) => ({ id: "workshop:v1:" + m.topic, value: 4 })),
      {
        labs: new Map(story.labs.map((l) => [l.id, "2026-12-19T13:00:00Z"])),
        defense: true,
        portfolio: true,
        incident: true,
      },
    );
    const { container } = open(p, story.chapters[0].scenes[0].id, pages);
    function click(selector: string) {
      const link = container.querySelector(selector);
      expect(link, selector).toBeTruthy();
      fireEvent.click(link!);
    }
    for (const c of story.chapters) {
      for (const [i, s] of c.scenes.entries()) {
        if (i === 2 || i === 3) {
          if(pages&&i===2){
            click('a[href*="chapter='+c.number+'#map"]');
          }else fireEvent.click(screen.getByText("К заданиям главы"));
          expect(container.querySelectorAll(".r1-missions li")).toHaveLength(
            c.missions.length,
          );
        }
        if (i > 0) click('a[href$="scene=' + s.id + '"]');
        expect(container.querySelector(".r1-reader h1")?.textContent).toBe(
          s.title,
        );
        expect(readBookmark(localStorage.getItem(bookmarkKey))?.id).toBe(s.id);
      }
      if (c.number < 7) fireEvent.click(screen.getByText("К следующей главе"));
    }
    for (const s of story.epilogue) {
      click('a[href$="scene=' + s.id + '"]');
      expect(container.querySelector(".r1-reader h1")?.textContent).toBe(
        s.title,
      );
    }
    expect(
      screen.getByText(/подготовить первый отклик/).getAttribute("href"),
    ).toBe("/career");
  },
);
