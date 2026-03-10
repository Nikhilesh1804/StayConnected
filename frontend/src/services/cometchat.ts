import { CometChatUIKit, UIKitSettingsBuilder } from '@cometchat/chat-uikit-react';

const APP_ID = import.meta.env.VITE_COMETCHAT_APP_ID as string;
const REGION = import.meta.env.VITE_COMETCHAT_REGION as string;

let initialized = false;

export const initCometChat = async (): Promise<void> => {
  if (initialized) return;

  const uiKitSettings = new UIKitSettingsBuilder()
    .setAppId(APP_ID)
    .setRegion(REGION)
    .subscribePresenceForAllUsers()
    .build();

  await CometChatUIKit.init(uiKitSettings);
  initialized = true;
};

export const loginToCometChat = async (authToken: string) => {
  const loggedInUser = await CometChatUIKit.getLoggedinUser();
  if (loggedInUser) return loggedInUser;
  return await CometChatUIKit.loginWithAuthToken(authToken);
};

export const logoutFromCometChat = async (): Promise<void> => {
  await CometChatUIKit.logout();
};
