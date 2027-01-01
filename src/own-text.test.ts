import { expect, test } from "vitest";
import { joinOwnText, splitOwnText } from "./own-text";

test("opening a text for editing and saving it again changes no paragraph, which would lose its translation and notes", () => {
  const parts = splitOwnText(" Cats ", "  The cat is tiny.\r\nIt sleeps all day.\n\n\n* * *\n　　猫很小。\n");
  expect(parts.map(({ text }) => text)).toEqual(["Cats", "The cat is tiny.", "It sleeps all day.", "* * *", "猫很小。"]);
  const { title, text } = joinOwnText(parts);
  expect(splitOwnText(title, text)).toEqual(parts);

  const untitled = splitOwnText("", "The cat is tiny.");
  expect(splitOwnText(joinOwnText(untitled).title, joinOwnText(untitled).text)).toEqual(untitled);
});
