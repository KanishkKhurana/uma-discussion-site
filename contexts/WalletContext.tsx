"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { OnboardAPI, WalletState } from "@web3-onboard/core";

interface WalletContextState {
  address: string | null;
  isConnected: boolean;
  isConnecting: boolean;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  onboard: OnboardAPI | null;
}

const WalletContext = createContext<WalletContextState>({
  address: null,
  isConnected: false,
  isConnecting: false,
  connect: async () => {},
  disconnect: async () => {},
  onboard: null,
});

export function useWallet() {
  return useContext(WalletContext);
}

let onboardInstance: OnboardAPI | null = null;

async function getOnboard(): Promise<OnboardAPI> {
  if (onboardInstance) return onboardInstance;

  const [
    { default: injectedModule },
    { default: walletConnectModule },
    { init },
  ] = await Promise.all([
    import("@web3-onboard/injected-wallets"),
    import("@web3-onboard/walletconnect"),
    import("@web3-onboard/react"),
  ]);

  const walletConnectProjectId =
    process.env.NEXT_PUBLIC_WALLET_CONNECT || "";

  const wallets = [
    injectedModule(),
    ...(walletConnectProjectId
      ? [
          walletConnectModule({
            version: 2,
            projectId: walletConnectProjectId,
            requiredChains: [1],
          }),
        ]
      : []),
  ];

  onboardInstance = init({
    wallets,
    chains: [
      {
        id: "0x1",
        token: "ETH",
        label: "Ethereum Mainnet",
        rpcUrl:
          process.env.NEXT_PUBLIC_PROVIDER_V3_1 || "https://eth.llamarpc.com",
      },
    ],
    appMetadata: {
      name: "UMA Discussions",
      icon: `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="50" fill="#FF4A4A"/><text x="50" y="65" text-anchor="middle" font-size="50" fill="white">U</text></svg>`,
      description: "Threaded discussions for every UMA vote",
      recommendedInjectedWallets: [
        { name: "MetaMask", url: "https://metamask.io" },
      ],
    },
    accountCenter: {
      desktop: { enabled: false },
      mobile: { enabled: false },
    },
    notify: { enabled: false },
  });

  return onboardInstance;
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [wallets, setWallets] = useState<WalletState[]>([]);
  const [isConnecting, setIsConnecting] = useState(false);
  const [onboard, setOnboard] = useState<OnboardAPI | null>(null);

  // Initialize onboard on mount (client-only)
  useEffect(() => {
    getOnboard().then((ob) => {
      setOnboard(ob);
      // Restore previously connected wallets
      const savedLabel = localStorage.getItem("uma_discussions_wallet");
      if (savedLabel) {
        ob.connectWallet({ autoSelect: { label: savedLabel, disableModals: true } })
          .then((connected) => setWallets(connected))
          .catch(() => {});
      }
      // Subscribe to wallet state changes
      const sub = ob.state.select("wallets").subscribe(setWallets);
      return () => sub.unsubscribe();
    });
  }, []);

  const address = useMemo<string | null>(() => {
    const first = wallets[0];
    if (!first) return null;
    const acc = first.accounts[0];
    if (!acc) return null;
    return acc.address.toLowerCase();
  }, [wallets]);

  const isConnected = Boolean(address);

  const connect = async () => {
    const ob = onboard ?? (await getOnboard());
    setIsConnecting(true);
    try {
      const connected = await ob.connectWallet();
      if (connected[0]) {
        localStorage.setItem(
          "uma_discussions_wallet",
          connected[0].label
        );
      }
      setWallets(connected);
    } finally {
      setIsConnecting(false);
    }
  };

  const disconnect = async () => {
    if (!wallets[0] || !onboard) return;
    await onboard.disconnectWallet({ label: wallets[0].label });
    localStorage.removeItem("uma_discussions_wallet");
    setWallets([]);
  };

  const value = useMemo(
    () => ({ address, isConnected, isConnecting, connect, disconnect, onboard }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [address, isConnected, isConnecting, onboard]
  );

  return (
    <WalletContext.Provider value={value}>{children}</WalletContext.Provider>
  );
}
