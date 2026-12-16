// What the header shows besides the page itself: who is signed in and how many access requests wait.
export type HeaderOptions = {
  username?: string | undefined;
  waitingRequests?: number | undefined;
};

export type LayoutOptions = HeaderOptions & {
  currentPath?: string;
  header?: boolean;
};
