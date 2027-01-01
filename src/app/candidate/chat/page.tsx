"use client";

import { useRef, useState } from "react";
import type { User } from "firebase/auth";
import { PageMessage } from "@/components/page-message";
import { ApiError, callApi } from "@/lib/api";
import { candidateInitials } from "@/lib/candidate-fields";
import { useApi } from "@/lib/hooks/use-api";
import { useAuth } from "@/lib/hooks/useAuth";

const QUICK_REPLIES = [
  "I'm interested!",
  "Tell me more about the role",
  "What's the compensation?",
  "Not right now, thanks",
];

type Message = { sender: string; text: string; time: string };

type Chat = {
  id: string;
  company?: string;
  role?: string;
  initials?: string;
  messages: Message[];
};

type Draft = { text: string; sending: boolean; error: string };

const EMPTY_DRAFT: Draft = { text: "", sending: false, error: "" };

// The page shows this only with at least one chat. A change of account removes it with its texts.
function Conversations({ initialChats, user }: { initialChats: Chat[]; user: User | null }) {
  const [chats, setChats] = useState(initialChats);
  const [activeId, setActiveId] = useState(initialChats[0].id);
  // Each chat has its own text, so that a text never goes to the wrong person.
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  // The state changes too late to stop a second Enter at the same moment.
  const sendingTo = useRef(new Set<string>());

  const draft = drafts[activeId] ?? EMPTY_DRAFT;

  const changeDraft = (chatId: string, draft: Draft) =>
    setDrafts((previous) => ({ ...previous, [chatId]: draft }));

  // The text is on its way to the backend, so the person cannot change it now.
  const changeText = (text: string) => {
    if (!draft.sending) changeDraft(activeId, { ...EMPTY_DRAFT, text });
  };

  const handleSendMessage = async () => {
    // The person can open another chat before the backend answers.
    const chatId = activeId;
    const { text } = draft;
    if (!user || !text.trim() || draft.sending || sendingTo.current.has(chatId)) return;

    sendingTo.current.add(chatId);
    changeDraft(chatId, { text, sending: true, error: "" });
    try {
      const { message } = await callApi<{ message: Message }>(
        user,
        `/api/chats/${encodeURIComponent(chatId)}/messages`,
        {
          method: "POST",
          body: {
            side: "candidate",
            text,
            time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          },
        },
      );
      setChats((previous) =>
        previous.map((chat) =>
          chat.id === chatId ? { ...chat, messages: [...chat.messages, message] } : chat,
        ),
      );
      changeDraft(chatId, EMPTY_DRAFT);
    } catch (err) {
      const error = err instanceof ApiError ? err.message : "Something went wrong. Try again.";
      changeDraft(chatId, { text, sending: false, error });
    } finally {
      sendingTo.current.delete(chatId);
    }
  };

  const initials = candidateInitials(user?.displayName?.trim() || "Candidate");
  const conversations = chats.map((chat) => {
    const lastMsg = chat.messages.at(-1);
    return {
      id: chat.id,
      company: chat.company || "Unknown",
      role: chat.role || "Unknown",
      initials: chat.initials || "??",
      lastMessage: lastMsg ? lastMsg.text : "No messages yet.",
      lastTime: lastMsg ? lastMsg.time : "",
      messages: chat.messages,
    };
  });
  const active = conversations.find((c) => c.id === activeId) ?? conversations[0];

  return (
    <div className="flex-1 flex h-[calc(100vh-56px)] overflow-hidden">
      {/* Left Panel — Conversation List */}
      <div className="w-[340px] border-r border-[#cfc4c5] bg-white overflow-y-auto shrink-0">
        <div className="p-4 border-b border-[#cfc4c5]/30">
          <h2
            className="text-black mb-1"
            style={{
              fontFamily: "'Instrument Serif'",
              fontSize: "24px",
              lineHeight: "1.2",
            }}
          >
            Messages
          </h2>
          <p className="font-[Inter] text-[12px] text-[#848484]">
            {conversations.length} conversations
          </p>
        </div>
        <div className="flex flex-col">
          {conversations.map((c) => (
            <button
              key={c.id}
              className={`w-full flex items-start gap-3 p-4 text-left transition-all duration-300 cursor-pointer border-b border-[#cfc4c5]/15 ${activeId === c.id ? "bg-[#f3f3f3]" : "hover:bg-[#fafafa]"}`}
              onClick={() => setActiveId(c.id)}
              type="button"
            >
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center text-[12px] font-semibold shrink-0 ${activeId === c.id ? "bg-gradient-to-br from-[#6366f1] to-[#8b5cf6] text-white" : "bg-[#eeeeee] text-[#4c4546]"}`}
              >
                {c.initials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between">
                  <p className="font-[Inter] text-[13px] font-semibold text-black truncate">
                    {c.company}
                  </p>
                  <span className="font-[Inter] text-[11px] text-[#848484] shrink-0 ml-2">
                    {c.lastTime}
                  </span>
                </div>
                <p className="font-[Inter] text-[12px] text-[#4c4546] truncate">
                  {c.role}
                </p>
                <p className="font-[Inter] text-[11px] text-[#848484] truncate mt-0.5">
                  {c.lastMessage}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Right Panel — Chat Thread */}
      <div className="flex-1 flex flex-col">
        {/* Chat Header */}
        <div className="px-6 py-4 border-b border-[#cfc4c5]/30 bg-white flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#6366f1] to-[#8b5cf6] flex items-center justify-center text-white text-[13px] font-semibold">
            {active.initials}
          </div>
          <div>
            <p className="font-[Inter] text-[14px] font-semibold text-black">
              {active.company}
            </p>
            <p className="font-[Inter] text-[12px] text-[#4c4546]">
              {active.role}
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <span className="px-2.5 py-0.5 bg-[#f5f3ff] text-[#8b5cf6] rounded-full font-[Inter] text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1">
              <span className="material-symbols-outlined text-[12px]">
                smart_toy
              </span>
              AI Outreach
            </span>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-6 py-6 flex flex-col gap-4">
          {active.messages.map((msg, i) => (
            <div
              key={i}
              className={`flex gap-3 ${msg.sender === "ai" ? "" : "flex-row-reverse"}`}
            >
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-semibold shrink-0 ${msg.sender === "ai" ? "bg-[#f5f3ff] text-[#8b5cf6]" : "bg-gradient-to-br from-[#6366f1] to-[#8b5cf6] text-white"}`}
              >
                {msg.sender === "ai" ? (
                  <span className="material-symbols-outlined text-[14px]">
                    smart_toy
                  </span>
                ) : (
                  initials
                )}
              </div>
              <div className="flex flex-col gap-1 max-w-[75%]">
                <div
                  className={`px-4 py-2.5 rounded-2xl font-[Inter] text-[13px] leading-relaxed ${msg.sender === "ai" ? "bg-white border border-[#e0e7ff] text-black rounded-tl-sm" : "bg-gradient-to-r from-[#6366f1] to-[#8b5cf6] text-white rounded-tr-sm"}`}
                >
                  {msg.text}
                </div>
                <span
                  className={`font-[Inter] text-[10px] text-[#848484] ${msg.sender === "ai" ? "ml-1" : "mr-1 text-right"}`}
                >
                  {msg.time}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Quick Replies */}
        <div className="px-6 pb-2 flex flex-wrap gap-2">
          {QUICK_REPLIES.map((reply) => (
            <button
              key={reply}
              className="px-3.5 py-1.5 border border-[#cfc4c5] rounded-full font-[Inter] text-[12px] text-[#4c4546] hover:border-[#6366f1] hover:text-[#6366f1] hover:bg-[#f5f3ff] transition-all cursor-pointer"
              onClick={() => changeText(reply)}
              type="button"
            >
              {reply}
            </button>
          ))}
        </div>

        {/* Input Box */}
        <div className="px-6 py-4 border-t border-[#cfc4c5]/30 bg-white">
          {draft.error && (
            <p className="font-[Inter] text-[12px] text-[#e11d48] mb-2" role="alert">
              {draft.error}
            </p>
          )}
          <div className="flex items-center gap-3">
            <input
              className="flex-1 bg-[#f3f3f3] border border-[#cfc4c5]/30 rounded-full py-2.5 px-4 text-sm font-[Inter] focus:outline-none focus:border-[#6366f1] focus:bg-white transition-all placeholder:text-[#848484]"
              onChange={(e) => changeText(e.target.value)}
              placeholder="Type your reply..."
              type="text"
              value={draft.text}
              readOnly={draft.sending}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSendMessage();
              }}
            />
            <button
              className="w-10 h-10 rounded-full bg-gradient-to-r from-[#6366f1] to-[#8b5cf6] flex items-center justify-center text-white hover:shadow-[0_4px_16px_rgba(99,102,241,0.3)] transition-all cursor-pointer disabled:opacity-50"
              disabled={draft.sending}
              onClick={handleSendMessage}
              type="button"
            >
              <span className="material-symbols-outlined text-[20px]">
                send
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ChatPage() {
  const { user } = useAuth();
  const { data, error, retry } = useApi<{ chats: Chat[] }>("/api/chats?side=candidate");

  if (error) return <PageMessage onRetry={retry} text={error} />;

  if (!data) {
    return (
      <div className="flex-1 flex h-[calc(100vh-56px)] overflow-hidden items-center justify-center">
        <p className="font-[Inter] text-sm text-[#848484]">Loading conversations...</p>
      </div>
    );
  }

  if (data.chats.length === 0) return <PageMessage text="You have no conversations yet." />;

  return <Conversations initialChats={data.chats} user={user} />;
}
