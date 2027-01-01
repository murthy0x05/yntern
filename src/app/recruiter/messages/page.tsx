"use client";

import { useRef, useState } from "react";
import type { User } from "firebase/auth";
import { PageMessage } from "@/components/page-message";
import { ApiError, callApi } from "@/lib/api";
import { candidateInitials } from "@/lib/candidate-fields";
import { useApi } from "@/lib/hooks/use-api";
import { useAuth } from "@/lib/hooks/useAuth";

type Message = { sender: string; text: string; time: string };

type Chat = {
  id: string;
  candidateName?: string;
  role?: string;
  status?: string;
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
            side: "recruiter",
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

  const canSend = draft.text.trim() !== "" && !draft.sending;
  const conversations = chats.map((chat) => {
    const lastMsg = chat.messages.at(-1);
    const name = chat.candidateName || "Unknown Candidate";
    return {
      id: chat.id,
      name,
      initials: candidateInitials(name),
      role: chat.role || "Unknown Role",
      unread: chat.status === "Awaiting Review",
      lastMessage: lastMsg ? lastMsg.text : "No messages",
      time: lastMsg ? lastMsg.time : "",
      messages: chat.messages,
    };
  });
  const active = conversations.find((c) => c.id === activeId) ?? conversations[0];

  return (
    <div className="flex-1 flex h-[calc(100vh-56px)] overflow-hidden">
      {/* Left Panel — Chat List */}
      <div className="w-[360px] border-r border-[#cfc4c5] bg-white overflow-y-auto shrink-0 flex flex-col">
        <div className="p-5 border-b border-[#cfc4c5]/30">
          <h2
            className="text-black mb-3"
            style={{
              fontFamily: "'Instrument Serif'",
              fontSize: "28px",
              lineHeight: "1.2",
            }}
          >
            Messages
          </h2>
          <div className="relative group">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[#848484] text-[18px]">
              search
            </span>
            <input
              type="text"
              placeholder="Search conversations..."
              className="w-full bg-[#f9f9f9] border border-[#cfc4c5]/60 rounded-xl py-2 pl-9 pr-3 text-sm font-[Inter] focus:outline-none focus:border-[#8b5cf6] focus:ring-1 focus:ring-[#8b5cf6]/30 transition-all"
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          {conversations.map((chat) => (
            <button
              key={chat.id}
              onClick={() => setActiveId(chat.id)}
              className={`w-full flex items-start gap-3 p-4 text-left transition-all duration-300 cursor-pointer border-b border-[#cfc4c5]/15 ${activeId === chat.id ? "bg-[#f5f3ff]" : "hover:bg-[#fafafa]"}`}
            >
              <div className="relative">
                <div
                  className={`w-12 h-12 rounded-full flex items-center justify-center text-[14px] font-semibold shrink-0 ${activeId === chat.id ? "bg-gradient-to-br from-[#6366f1] to-[#8b5cf6] text-white" : "bg-[#eeeeee] text-[#4c4546]"}`}
                >
                  {chat.initials}
                </div>
                {chat.unread && (
                  <div className="absolute top-0 right-0 w-3 h-3 bg-[#f43f5e] border-2 border-white rounded-full" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between mb-0.5">
                  <p className={`font-[Inter] text-sm truncate ${chat.unread ? "font-bold text-black" : "font-semibold text-[#1b1b1b]"}`}>
                    {chat.name}
                  </p>
                  <span className={`font-[Inter] text-[11px] shrink-0 ${chat.unread ? "font-bold text-[#f43f5e]" : "text-[#848484]"}`}>
                    {chat.time}
                  </span>
                </div>
                <p className="font-[Inter] text-[12px] text-[#4c4546] mb-1 truncate">
                  {chat.role}
                </p>
                <p className={`font-[Inter] text-[12px] truncate ${chat.unread ? "font-semibold text-black" : "text-[#848484]"}`}>
                  {chat.lastMessage}
                </p>
              </div>
              {activeId === chat.id && (
                <div className="w-1 h-full bg-[#8b5cf6] absolute right-0 top-0 rounded-l-full" />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Right Panel — Active Chat */}
      <div className="flex-1 flex flex-col bg-[#fafafa]">
        {/* Chat Header */}
        <div className="h-[72px] border-b border-[#cfc4c5]/30 bg-white flex items-center justify-between px-6 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#6366f1] to-[#8b5cf6] flex items-center justify-center text-white text-[13px] font-semibold shrink-0">
              {active.initials}
            </div>
            <div>
              <h3 className="font-[Inter] text-[15px] font-semibold text-black leading-tight">
                {active.name}
              </h3>
              <p className="font-[Inter] text-[12px] text-[#848484]">
                {active.role}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button className="p-2 text-[#4c4546] hover:text-[#8b5cf6] hover:bg-[#f5f3ff] rounded-full transition-colors cursor-pointer">
              <span className="material-symbols-outlined text-[20px]">videocam</span>
            </button>
            <button className="p-2 text-[#4c4546] hover:text-[#8b5cf6] hover:bg-[#f5f3ff] rounded-full transition-colors cursor-pointer">
              <span className="material-symbols-outlined text-[20px]">calendar_month</span>
            </button>
            <button className="p-2 text-[#4c4546] hover:text-black hover:bg-[#eeeeee] rounded-full transition-colors cursor-pointer">
              <span className="material-symbols-outlined text-[20px]">more_vert</span>
            </button>
          </div>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-6">
          <div className="text-center">
            <span className="font-[Inter] text-[11px] font-semibold text-[#848484] uppercase tracking-widest bg-[#f3f3f3] px-3 py-1 rounded-full">
              AI Outreach Initiated
            </span>
          </div>

          {active.messages.map((msg, i) => (
            <div
              key={i}
              className={`flex gap-3 max-w-[80%] ${msg.sender === "ai" ? "" : "ml-auto flex-row-reverse"}`}
            >
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-semibold shrink-0 ${msg.sender === "ai" ? "bg-[#f5f3ff] text-[#8b5cf6]" : "bg-gradient-to-br from-[#6366f1] to-[#8b5cf6] text-white"}`}
              >
                {msg.sender === "ai" ? (
                  <span className="material-symbols-outlined text-[16px]">smart_toy</span>
                ) : (
                  active.initials
                )}
              </div>
              <div className={`flex flex-col gap-1 ${msg.sender === "ai" ? "items-start" : "items-end"}`}>
                <div
                  className={`px-5 py-3 rounded-2xl font-[Inter] text-[14px] leading-relaxed shadow-sm ${msg.sender === "ai" ? "bg-white border border-[#cfc4c5]/30 text-[#1b1b1b] rounded-tl-sm" : "bg-gradient-to-r from-[#6366f1] to-[#8b5cf6] text-white rounded-tr-sm"}`}
                >
                  {msg.text}
                </div>
                <span className="font-[Inter] text-[11px] text-[#848484] px-1">
                  {msg.time}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Input Area */}
        <div className="p-5 bg-white border-t border-[#cfc4c5]/30 shrink-0">
          {draft.error && (
            <p className="font-[Inter] text-[12px] text-[#e11d48] mb-2" role="alert">
              {draft.error}
            </p>
          )}
          <div className="bg-[#f9f9f9] border border-[#cfc4c5]/60 rounded-2xl p-2 focus-within:border-[#8b5cf6] focus-within:ring-1 focus-within:ring-[#8b5cf6]/30 transition-all flex flex-col gap-2">
            <textarea
              value={draft.text}
              readOnly={draft.sending}
              onChange={(e) => changeText(e.target.value)}
              placeholder="Take over the conversation..."
              className="w-full bg-transparent border-none resize-none focus:ring-0 font-[Inter] text-sm text-black placeholder:text-[#848484] outline-none leading-relaxed p-2"
              rows={2}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
            />
            <div className="flex items-center justify-between px-2 pb-1">
              <div className="flex items-center gap-1">
                <button className="p-1.5 text-[#848484] hover:text-[#4c4546] hover:bg-[#eeeeee] rounded-lg transition-colors cursor-pointer">
                  <span className="material-symbols-outlined text-[18px]">attach_file</span>
                </button>
                <button className="p-1.5 text-[#848484] hover:text-[#4c4546] hover:bg-[#eeeeee] rounded-lg transition-colors cursor-pointer">
                  <span className="material-symbols-outlined text-[18px]">sentiment_satisfied</span>
                </button>
                <button className="p-1.5 text-[#8b5cf6] hover:bg-[#f5f3ff] rounded-lg transition-colors cursor-pointer flex items-center gap-1 ml-2">
                  <span className="material-symbols-outlined text-[16px]">auto_awesome</span>
                  <span className="font-[Inter] text-[11px] font-semibold">AI Reply</span>
                </button>
              </div>
              <button
                className={`p-2 rounded-xl transition-all cursor-pointer flex items-center justify-center ${canSend ? "bg-gradient-to-r from-[#6366f1] to-[#8b5cf6] text-white shadow-md hover:shadow-lg" : "bg-[#e2e2e2] text-[#848484] cursor-not-allowed"}`}
                disabled={!canSend}
                onClick={handleSendMessage}
              >
                <span className="material-symbols-outlined text-[18px]">send</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function MessagesPage() {
  const { user } = useAuth();
  const { data, error, retry } = useApi<{ chats: Chat[] }>("/api/chats?side=recruiter");

  if (error) return <PageMessage onRetry={retry} text={error} />;

  if (!data) {
    return (
      <div className="flex-1 flex h-[calc(100vh-56px)] overflow-hidden items-center justify-center">
        <p className="font-[Inter] text-sm text-[#848484]">Loading messages...</p>
      </div>
    );
  }

  if (data.chats.length === 0) return <PageMessage text="You have no messages yet." />;

  return <Conversations initialChats={data.chats} user={user} />;
}
