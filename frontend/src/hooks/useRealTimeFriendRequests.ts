import { useEffect, useRef } from 'react';
import { CometChat } from '@cometchat/chat-sdk-javascript';
import type { FriendRequestDto } from '../types';

const LISTENER_ID = 'friend-request-listener';

export function useRealTimeFriendRequests(
  onNewRequest: (request: FriendRequestDto) => void
) {
  const callbackRef = useRef(onNewRequest);
  callbackRef.current = onNewRequest;

  useEffect(() => {
    CometChat.addMessageListener(LISTENER_ID, {
      onCustomMessageReceived: (message: CometChat.CustomMessage) => {
        if (message.getType() === 'FRIEND_REQUEST') {
          const customData = message.getData() as {
            customData?: {
              senderUid: string;
              senderName: string;
              message: string;
            };
          };

          if (customData?.customData) {
            const { senderUid, senderName } = customData.customData;
            const newRequest: FriendRequestDto = {
              id: Date.now(),
              requesterUid: senderUid,
              requesterName: senderName,
              status: 'pending',
              createdAt: new Date().toISOString(),
            };
            callbackRef.current(newRequest);
          }
        }
      },
    } as CometChat.MessageListener);

    return () => {
      CometChat.removeMessageListener(LISTENER_ID);
    };
  }, []);
}
