import { getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { beforeEach, describe, expect, it } from "vitest";
import type { Context } from "@backend/trpc/context.ts";
import { createCaller } from "@backend/routers/index.ts";

/**
 * Runs against the Firestore emulator started by `pnpm test`
 * (`firebase emulators:exec`), which sets `FIRESTORE_EMULATOR_HOST` and
 * `GCLOUD_PROJECT` for the Admin SDK.
 */
const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST;
const projectId = process.env.GCLOUD_PROJECT ?? "demo-test";

if (!emulatorHost) {
  throw new Error(
    "FIRESTORE_EMULATOR_HOST is not set. Run these tests with `pnpm test`, " +
      "which starts the Firebase emulators.",
  );
}

if (getApps().length === 0) initializeApp({ projectId });
const db = getFirestore();

function caller(session: Context["session"]) {
  return createCaller({ session, db });
}

const alice = caller({
  uid: "alice",
  email: "alice@example.com",
  emailVerified: true,
});
const bob = caller({
  uid: "bob",
  email: "bob@example.com",
  emailVerified: true,
});
const anonymous = caller(null);

/** Wipes every document in the emulator's default database. */
async function clearFirestore() {
  const res = await fetch(
    `http://${emulatorHost}/emulator/v1/projects/${projectId}/databases/(default)/documents`,
    { method: "DELETE" },
  );
  if (!res.ok) throw new Error(`Failed to clear Firestore: ${res.status}`);
}

describe("notesRouter (emulator)", () => {
  beforeEach(clearFirestore);

  it("rejects calls without a session", async () => {
    await expect(anonymous.notes.list()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    await expect(anonymous.notes.add({ text: "hi" })).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });

  it("writes a new note to Firestore", async () => {
    const note = await alice.notes.add({ text: "first note" });

    expect(note).toMatchObject({ id: expect.any(String), text: "first note" });

    const snapshot = await db.collection("notes").doc(note.id).get();
    expect(snapshot.exists).toBe(true);
    expect(snapshot.data()).toEqual({
      uid: "alice",
      text: "first note",
      createdAt: note.createdAt,
    });
  });

  it("rejects invalid input without writing", async () => {
    await expect(alice.notes.add({ text: "" })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    await expect(
      alice.notes.add({ text: "x".repeat(281) }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    const snapshot = await db.collection("notes").get();
    expect(snapshot.empty).toBe(true);
  });

  it("lists only the caller's notes, newest first", async () => {
    // Seed directly so createdAt ordering is deterministic.
    await db
      .collection("notes")
      .add({ uid: "alice", text: "old", createdAt: 1 });
    await db
      .collection("notes")
      .add({ uid: "alice", text: "new", createdAt: 2 });
    await db
      .collection("notes")
      .add({ uid: "bob", text: "bob's", createdAt: 3 });

    const notes = await alice.notes.list();
    expect(notes.map((n) => n.text)).toEqual(["new", "old"]);

    const bobNotes = await bob.notes.list();
    expect(bobNotes.map((n) => n.text)).toEqual(["bob's"]);
  });

  it("returns notes added through the router from list", async () => {
    const added = await alice.notes.add({ text: "round trip" });
    await expect(alice.notes.list()).resolves.toEqual([added]);
  });

  it("caps list at 50 notes", async () => {
    const batch = db.batch();
    for (let i = 0; i < 55; i++) {
      batch.set(db.collection("notes").doc(), {
        uid: "alice",
        text: `note ${i}`,
        createdAt: i,
      });
    }
    await batch.commit();

    const notes = await alice.notes.list();
    expect(notes).toHaveLength(50);
    expect(notes[0]?.text).toBe("note 54");
  });
});
