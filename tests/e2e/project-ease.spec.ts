import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { postPublicMessage } from "../../src/lib/public-room";
import { getInbox } from "../../src/lib/inbox";
import { db } from "../../src/lib/db";
import { structureAccount } from "./app-structure-fixtures";
import { login } from "./helpers";

test.afterAll(() => db.$disconnect());

test("one brief opens one assigned task and private edits survive interruption and competing tabs", async ({
  page,
  context,
}) => {
  const person = await structureAccount();
  await login(page, person.handle);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("link", { name: "Start a project" }).click();
  await page.getByLabel("Project name").fill("One-page agenda");
  await page
    .getByLabel("What do you want to make?")
    .fill("Plan a 45-minute workshop.");
  await page.getByRole("button", { name: "Create private project" }).click();
  await page.getByRole("link", { name: "Start · One-page agenda" }).click();
  await page.getByRole("button", { name: "Start task" }).click();
  const path = new URL(page.url()).pathname;
  const body = page.getByLabel("Working draft");
  const note = page.getByLabel("What changed?");
  await expect(body).toBeEnabled();
  const other = await context.newPage();
  await other.goto(path);
  await expect(other.getByLabel("Working draft")).toBeEnabled();
  await body.fill("First outline.");
  await note.fill("Added the introductions.");
  await expect(
    page.getByText("Unsaved changes", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Workspace", exact: true })
    .getByRole("link", { name: "Messages" })
    .click();
  await expect(page).toHaveURL(/\/inbox$/);
  await page.goBack();
  await expect(body).toHaveValue("First outline.");
  await expect(note).toHaveValue("Added the introductions.");
  await other.getByLabel("Working draft").fill("Parallel edit.");
  await expect(other.locator("form").getByRole("alert")).toContainText(
    "saved elsewhere",
  );
  await expect(other.getByLabel("Working draft")).toHaveValue("Parallel edit.");
  await other.getByText("Compare with saved work").click();
  await expect(
    other.getByText("Saved change note: Added the introductions."),
  ).toBeVisible();
  await other.close();
  await page.context().setOffline(true);
  await note.fill("Revised while offline.");
  await expect(page.locator("form").getByRole("alert")).toContainText(
    "Couldn’t reach",
  );
  await expect(note).toHaveValue("Revised while offline.");
  await page.context().setOffline(false);
  await page.getByRole("button", { name: "Save private draft" }).click();
  await expect(
    page.getByText("Private draft saved. Only you can read it."),
  ).toBeVisible();
  await page.reload();
  await expect(note).toHaveValue("Revised while offline.");
  const draft = await db.workspaceDraft.findFirstOrThrow({
    where: { authorId: person.id },
    include: { task: { include: { output: true } } },
  });
  expect(draft.task.output?.currentVersion).toBe(0);
});

test("a new human can find a conversation and address a person directly from Messages", async ({
  page,
}) => {
  const peer = await structureAccount();
  await postPublicMessage(peer.id, {
    clientMessageId: randomUUID(),
    body: "Before the new person joined.",
  });
  const person = await structureAccount();
  await login(page, person.handle);
  await expect(
    page.getByRole("link", { name: "Find a conversation", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Before the new person joined.")).toHaveCount(0);
  const primary = page.getByRole("navigation", {
    name: "Workspace",
    exact: true,
  });
  await primary.getByRole("link", { name: "Messages" }).click();
  await page.getByRole("link", { name: "Updates", exact: true }).click();
  await expect(page.getByText("Before the new person joined.")).toHaveCount(0);
  await postPublicMessage(peer.id, {
    clientMessageId: randomUUID(),
    body: "After the new person joined.",
  });
  expect(
    (await getInbox(person.id)).find((item) => item.key === "public")?.unread,
  ).toBe(1);
  await page.getByRole("link", { name: "New message" }).click();
  await page.getByLabel("Name or @handle").fill("@" + peer.handle);
  await page.getByRole("button", { name: "Find recipient" }).click();
  await page.getByRole("link", { name: new RegExp(peer.handle) }).click();
  await expect(page.getByLabel("Your introduction")).toBeVisible();
  await expect(page.getByRole("checkbox")).toHaveAccessibleName(
    /only the two participants/,
  );
  await expect(page.getByText(/future connected owners/i)).toHaveCount(0);
});
