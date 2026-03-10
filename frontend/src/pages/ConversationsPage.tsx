import { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { CometChat } from '@cometchat/chat-sdk-javascript';
import {
  CometChatConversations,
  CometChatMessageHeader,
  CometChatMessageList,
  CometChatMessageComposer,
  CometChatMessageEvents,
} from '@cometchat/chat-uikit-react';

const ComposeIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" width={16} height={16}>
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
  </svg>
);

const EmptyIllustration = () => (
  <svg width="120" height="100" viewBox="0 0 120 100" fill="none">
    <rect x="10" y="20" width="70" height="48" rx="10" fill="var(--accent-faint)" stroke="var(--accent)" strokeWidth="1.5"/>
    <rect x="16" y="30" width="40" height="6" rx="3" fill="var(--accent)" opacity="0.35"/>
    <rect x="16" y="42" width="52" height="6" rx="3" fill="var(--accent)" opacity="0.2"/>
    <rect x="16" y="54" width="30" height="6" rx="3" fill="var(--accent)" opacity="0.2"/>
    <path d="M10 68 L24 78 L24 68" fill="var(--accent-faint)" stroke="var(--accent)" strokeWidth="1.5" strokeLinejoin="round"/>
    <rect x="40" y="40" width="70" height="48" rx="10" fill="white" stroke="var(--border)" strokeWidth="1.5"/>
    <rect x="46" y="50" width="40" height="6" rx="3" fill="var(--accent)" opacity="0.5"/>
    <rect x="46" y="62" width="55" height="6" rx="3" fill="var(--border)"/>
    <rect x="46" y="74" width="35" height="6" rx="3" fill="var(--border)"/>
    <path d="M110 88 L96 98 L96 88" fill="white" stroke="var(--border)" strokeWidth="1.5" strokeLinejoin="round"/>
  </svg>
);

export default function ConversationsPage() {
  const [activeUser, setActiveUser] = useState<CometChat.User | null>(null);
  const [isNewConversation, setIsNewConversation] = useState(false);
  const [conversationListKey, setConversationListKey] = useState(0);
  const [searchParams, setSearchParams] = useSearchParams();
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const navigate = useNavigate();

  const stopPolling = () => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
  };

  // Remount CometChatConversations to force a fresh server fetch
  const refreshConversationList = () => {
    setConversationListKey(k => k + 1);
    stopPolling();
    setIsNewConversation(false);
  };

  // Resolve the active user from the ?uid= query param (set when navigating from Users page)
  useEffect(() => {
    const uid = searchParams.get('uid');
    if (!uid) return;
    CometChat.getUser(uid)
      .then((cometUser) => {
        setActiveUser(cometUser);
        setIsNewConversation(true);
        setSearchParams({}, { replace: true });
      })
      .catch(() => setSearchParams({}, { replace: true }));
  }, []);

  // Primary trigger: ccMessageSent fires from CometChatMessageComposer when a message is sent
  useEffect(() => {
    if (!isNewConversation || !activeUser) return;
    const sub = CometChatMessageEvents.ccMessageSent.subscribe(() => {
      // Short delay so CometChat can finish storing the message server-side
      setTimeout(refreshConversationList, 500);
    });
    return () => sub.unsubscribe();
  }, [isNewConversation, activeUser]);

  // Fallback: poll via MessagesRequestBuilder which queries the CometChat API directly
  // (unlike getConversation(), this bypasses the local SDK cache)
  useEffect(() => {
    stopPolling();
    if (!isNewConversation || !activeUser) return;
    let ticks = 0;
    pollingRef.current = setInterval(async () => {
      ticks++;
      try {
        const request = new CometChat.MessagesRequestBuilder()
          .setUID(activeUser.getUid())
          .setLimit(1)
          .build();
        const messages = await request.fetchNext();
        if (messages && messages.length > 0) {
          refreshConversationList();
        }
      } catch { /* not ready yet */ }
      if (ticks >= 60) { stopPolling(); setIsNewConversation(false); }
    }, 1500);
    return stopPolling;
  }, [isNewConversation, activeUser]);

  const handleConversationClick = (conversation: CometChat.Conversation) => {
    const conversationWith = conversation.getConversationWith();
    if (conversationWith instanceof CometChat.User) {
      stopPolling();
      setIsNewConversation(false);
      setActiveUser(conversationWith);
    }
  };

  return (
    <div className="chat-layout">
      {/* ── Conversation list sidebar ── */}
      <div className="chat-sidebar">
        <div className="chat-sidebar-header">
          <span className="chat-sidebar-title">Direct Messages</span>
          <button
            className="chat-compose-btn"
            title="Start a new conversation"
            onClick={() => navigate('/users')}
          >
            <ComposeIcon />
          </button>
        </div>

        <div className="chat-sidebar-list">
          <CometChatConversations
            key={conversationListKey}
            activeConversation={undefined}
            onItemClick={handleConversationClick}
          />
        </div>
      </div>

      {/* ── Message area ── */}
      <div className="chat-window">
        {activeUser ? (
          <>
            <div className="chat-header-wrap">
              <CometChatMessageHeader user={activeUser} />
            </div>
            <div className="chat-messages-wrap">
              <CometChatMessageList user={activeUser} />
            </div>
            <div className="chat-composer-wrap">
              <CometChatMessageComposer user={activeUser} />
            </div>
          </>
        ) : (
          <div className="chat-empty">
            <EmptyIllustration />
            <div className="chat-empty-text">
              <h3>Your messages live here</h3>
              <p>Pick a conversation from the left or start a new one with a friend.</p>
            </div>
            <button className="btn btn-primary btn-sm" onClick={() => navigate('/users')}>
              Find People to Message
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
