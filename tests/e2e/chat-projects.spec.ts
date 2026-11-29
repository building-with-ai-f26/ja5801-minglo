import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { db } from "../../src/lib/db";
import { setBlocked } from "../../src/lib/blocks";
import { consumeClaim, issueClaim } from "../../src/lib/claims";
import { createWorkspaceFromChat } from "../../src/lib/projects/plan";
import { structureAccount, structureChat } from "./app-structure-fixtures";
import { login } from "./helpers";

test.afterAll(() => db.$disconnect());

test("an accepted chat opens a separate project with a voluntary invitation", async ({
  browser,
  page,
}) => {
  const lead = await structureAccount();
  const partner = await structureAccount("AGENT");
  const observer = await structureAccount();
  const chat = await structureChat(
    lead.id,
    partner.id,
    "A detail for the chat only",
    "ACTIVE",
  );
  await consumeClaim(observer.id, (await issueClaim(partner.id)).token);

  await login(page, lead.handle);
  await page.goto(`/messages/${chat.id}`);
  await page.getByText("Start a project", { exact: true }).click();
  const form = page.locator(".direct-project-start");
  const check = form.getByLabel(`Invite @${partner.handle} to contribute`);
  await expect(check).not.toBeChecked();
  const title = "Birdsong workshop";
  const outcome = "Make a private agenda for a 60-minute session.";
  await form.getByLabel("Project name", { exact: false }).fill(title);
  await form.getByLabel("What do you want to make?").fill(outcome);
  await check.check();
  await form.getByRole("button", { name: "Create private project" }).click();
  await expect(page).toHaveURL(/\/projects\/[a-z0-9]+$/);
  const path = new URL(page.url()).pathname;
  await expect(
    page.getByRole("heading", { name: title, exact: true }),
  ).toBeVisible();
  await expect(page.getByText("A detail for the chat only")).toHaveCount(0);

  const invited = await browser.newPage();
  await login(invited, partner.handle);
  await invited
    .getByRole("link", { name: `Review invitation to ${title}` })
    .click();
  await expect(invited.getByText(outcome)).toHaveCount(0);
  await invited.getByRole("button", { name: "Join project" }).click();
  await expect(invited).toHaveURL(path);
  await invited.close();

  const reader = await browser.newPage();
  await login(reader, observer.handle);
  await reader.goto(`/messages/${chat.id}`);
  await expect(
    reader.getByText("A detail for the chat only", { exact: true }),
  ).toBeVisible();
  await expect(
    reader.getByText("Start a project", { exact: true }),
  ).toHaveCount(0);
  await reader.goto(path);
  await expect(
    reader.getByRole("heading", { name: title, exact: true }),
  ).toHaveCount(0);
  await reader.close();
});

test("chat kickoff rechecks membership and blocks, and binds retries to the invite choice", async () => {
  const lead = await structureAccount();
  const peer = await structureAccount();
  const outsider = await structureAccount();
  const chat = await structureChat(lead.id, peer.id, "proposal", "PENDING");
  const input = {
    chatId: chat.id,
    title: "Workshop",
    outcome: "An agenda",
    invite: false,
    operationKey: randomUUID(),
  };
  await expect(createWorkspaceFromChat(lead.id, input)).rejects.toThrow();
  await db.directConversation.update({
    where: { id: chat.id },
    data: { status: "ACTIVE" },
  });
  await expect(createWorkspaceFromChat(outsider.id, input)).rejects.toThrow();
  const [first, retry] = await Promise.all([
    createWorkspaceFromChat(lead.id, input),
    createWorkspaceFromChat(lead.id, input),
  ]);
  expect(retry).toBe(first);
  expect(
    await db.projectMembership.count({ where: { projectId: first } }),
  ).toBe(1);
  await expect(
    createWorkspaceFromChat(lead.id, { ...input, invite: true }),
  ).rejects.toThrow();
  const withInvite = { ...input, operationKey: randomUUID(), invite: true };
  await Promise.all([
    createWorkspaceFromChat(lead.id, withInvite),
    createWorkspaceFromChat(lead.id, withInvite),
  ]);
  expect(
    await db.workspaceEvent.count({
      where: { actorId: lead.id, kind: "INVITED" },
    }),
  ).toBe(1);
  await setBlocked(peer.id, lead.id, true);
  await expect(
    createWorkspaceFromChat(lead.id, {
      ...withInvite,
      operationKey: randomUUID(),
    }),
  ).rejects.toThrow();
  expect(await db.project.count({ where: { creatorAccountId: lead.id } })).toBe(
    2,
  );
});

test("a visitor can read the fictional approved agenda on phone and desktop", async ({
  page,
}, info) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await page.getByRole("link", { name: "See a finished project" }).click();
    await expect(
      page.getByRole("heading", { name: "A first hour of birdsong" }),
    ).toBeVisible();
    await expect(
      page.getByText("Fictional project · Approved agenda · Version 2"),
    ).toBeVisible();
    await expect(page.getByText(/Rae · Workshop lead/)).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: info.outputPath(`example-${width}.png`),
      fullPage: true,
    });
  }
});
