'use client';

import { PrivyProvider as Privy } from '@privy-io/react-auth';

// Privy's provider throws during render when the app id is missing or is not
// exactly 25 characters ("Cannot initialize the Privy provider with an invalid
// Privy app ID"). That turns every page - including /login - into a 500 when
// Privy credentials are not configured.
//
// The public demo runs without Privy keys, so a syntactically valid placeholder
// id is used as a fallback: the provider mounts, pages render, and no session
// can ever be created because the id is not registered with Privy. Set
// NEXT_PUBLIC_PRIVY_APP_ID at build time to enable real authentication.
const PRIVY_APP_ID_FALLBACK = 'demo000000000000000000000';

export default function PrivyProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const privyId = process.env.NEXT_PUBLIC_PRIVY_APP_ID || PRIVY_APP_ID_FALLBACK;
  return (
    <Privy
      appId={privyId}
      config={{
        loginMethods: ['email', 'google', 'wallet'],
        appearance: {
          theme: '#FFFFFF',
          accentColor: '#676FFF',
          showWalletLoginFirst: false,
          logo: 'https://res.cloudinary.com/bayshore/image/upload/v1729560495/z8grcj0jvpgsrvab1q4i.jpg',
          walletChainType: 'ethereum-and-solana',
        },
        embeddedWallets: {
          createOnLogin: 'users-without-wallets',
          noPromptOnSignature: false,
        },
      }}
    >
      {children}
    </Privy>
  );
}
