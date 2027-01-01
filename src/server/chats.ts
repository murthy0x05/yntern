import { adminDb } from "@/server/firebase/admin";

export type Side = "candidate" | "recruiter";

type Fields = Record<string, unknown>;

type Message = {
  sender: string;
  text: string;
  time: string;
  created_at: string;
};

const OWNER_FIELDS = {
  candidate: "candidate_user_id",
  recruiter: "recruiter_user_id",
} as const satisfies Record<Side, string>;

// The stored messages have `ai` for the recruiter.
const SENDERS = {
  candidate: "candidate",
  recruiter: "ai",
} as const satisfies Record<Side, string>;

export function isSide(value: unknown): value is Side {
  return value === "candidate" || value === "recruiter";
}

// Nobody can see or use a chat without its two people.
function isComplete(chat: Fields): boolean {
  return Object.values(OWNER_FIELDS).every((field) => {
    const owner = chat[field];
    return typeof owner === "string" && owner.trim() !== "";
  });
}

// Firestore refuses these ids with an error, so no chat can have one of them.
function isDocumentId(id: string): boolean {
  return !/^$|\/|^\.\.?$|^__.*__$/.test(id);
}

async function listMessages(chatId: string): Promise<Fields[]> {
  const { docs } = await adminDb()
    .collection("chats")
    .doc(chatId)
    .collection("messages")
    .orderBy("created_at")
    .get();
  return docs.map((doc) => {
    const { sender, text, time, created_at } = doc.data();
    return { sender, text, time, created_at };
  });
}

export async function listChats(uid: string, side: Side): Promise<Fields[]> {
  const { docs } = await adminDb()
    .collection("chats")
    .where(OWNER_FIELDS[side], "==", uid)
    .get();
  return Promise.all(
    docs
      .filter((doc) => isComplete(doc.data()))
      .map(async (doc) => {
        // Only these fields: the answer must not contain the two account ids.
        const { company, role, initials, candidateName, status } = doc.data();
        return {
          id: doc.id,
          company,
          role,
          initials,
          candidateName,
          status,
          messages: await listMessages(doc.id),
        };
      }),
  );
}

// Gives null if the account is not the person on this side of the chat, or if there is no such chat.
export async function addMessage(
  uid: string,
  chatId: string,
  { side, text, time }: { side: Side; text: string; time: string },
): Promise<Message | null> {
  if (!isDocumentId(chatId)) return null;

  const reference = adminDb().collection("chats").doc(chatId);
  const chat = (await reference.get()).data();
  if (!chat || !isComplete(chat) || chat[OWNER_FIELDS[side]] !== uid) {
    return null;
  }

  const message: Message = {
    sender: SENDERS[side],
    text,
    time,
    created_at: new Date().toISOString(),
  };
  await reference.collection("messages").add(message);
  return message;
}
