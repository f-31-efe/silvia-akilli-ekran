export {};

declare global {
  interface Window {
    silviaDesktop?: {
      isElectron: boolean;
      discoverServer: () => Promise<string | null>;
      getAutoStart: () => Promise<boolean>;
      setAutoStart: (enabled: boolean) => Promise<boolean>;
      quitApp: () => Promise<void>;
      onOpenSettings: (cb: () => void) => () => void;
      onDiscoveredServer: (cb: (url: string) => void) => () => void;
    };
  }
}
