"use client";

import React, { useState, useEffect } from "react";
import MintCart from "@/components/MintCart";
import Link from "next/link";
import PushToMintCollectionButton from "@/components/Button/PushToMintCollectionButton";
import SaveToLocalAndNavigate from "@/components/SaveToLocalAndNavigate";
import HomePageLoading from "@/components/loading/HomePageLoading";
import getMintPageData, { TemplatesGroupedByNftType } from "@/utils/fetchingData/getMintPageData";
import { useUser } from "@/lib/UserContext";

const nftTypes = [
  "collectible",
  "subscription",
  "membership",
  "coupon",
  "menu",
  "phygital",
];

const capitalizeFirstLetter = (str: string) =>
  str.charAt(0).toUpperCase() + str.slice(1);

// Define static sample templates for each NFT type
const staticSamples: TemplatesGroupedByNftType = {
  collectible: [
    {
      templateId: "collectible-sample",
      metadata: {
        image:
          "https://cdn-icons-png.freepik.com/512/16982/16982993.png",
        name: "Collectible Sample",
        description: "Sample description for collectible",
      },
      supply: { limit: 100, minted: 0 },
      price: 0,
    },
  ],
  subscription: [
    {
      templateId: "subscription-sample",
      metadata: {
        image:
          "https://cdn-icons-png.freepik.com/512/16982/16982993.png",
        name: "Subscription Sample",
        description: "Sample description for subscription",
      },
      supply: { limit: 100, minted: 0 },
      price: 0,
    },
  ],
  membership: [
    {
      templateId: "membership-sample",
      metadata: {
        image:
          "https://cdn-icons-png.freepik.com/512/16982/16982993.png",
        name: "Membership Sample",
        description: "Sample description for membership",
      },
      supply: { limit: 100, minted: 0 },
      price: 0,
    },
  ],
  coupon: [
    {
      templateId: "coupon-sample",
      metadata: {
        image:
          "https://cdn-icons-png.freepik.com/512/16982/16982993.png",
        name: "Coupon Sample",
        description: "Sample description for coupon",
      },
      supply: { limit: 100, minted: 0 },
      price: 0,
    },
  ],
  menu: [
    {
      templateId: "menu-sample",
      metadata: {
        image:
          "https://cdn-icons-png.freepik.com/512/16982/16982993.png",
        name: "Menu Sample",
        description: "Sample description for menu",
      },
      supply: { limit: 100, minted: 0 },
      price: 0,
    },
  ],
  phygital: [
    {
      templateId: "phygital-sample",
      metadata: {
        image:
          "https://cdn-icons-png.freepik.com/512/16982/16982993.png",
        name: "Phygital Sample",
        description: "Sample description for phygital",
      },
      supply: { limit: 100, minted: 0 },
      price: 0,
    },
  ],
};

const MintDashboard = () => {
  const [mintData, setMintData] = useState<{ data: TemplatesGroupedByNftType } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const { accessToken } = useUser();
  const [waitForToken, setWaitForToken] = useState(true);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setWaitForToken(false);
    }, 30000); // 30 seconds
    return () => clearTimeout(timeoutId);
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      if (accessToken) {
        try {
          const data = await getMintPageData(accessToken);
          setMintData(data);
        } catch (err) {
          if (err instanceof Error) {
            setError(err);
          } else {
            setError(new Error("An unexpected error occurred."));
          }
        } finally {
          setLoading(false);
        }
      } else if (!waitForToken) {
        setError(new Error("Access token is required."));
        setLoading(false);
      }
    };
    fetchData();
  }, [accessToken, waitForToken]);

  const handleCheckout = () => {
    const itemsString = localStorage.getItem("swop_desktop_cart_item_list");
    if (!itemsString) {
      alert("No items in the cart.");
      return;
    }
    try {
      const items = JSON.parse(itemsString);
      const encodedItems = encodeURIComponent(JSON.stringify(items));
      const url = `http://localhost:3001/GetClient?items=${encodedItems}`;
      window.location.href = url;
    } catch (err) {
      console.error("Error parsing cart items:", err);
      alert("Failed to process cart items.");
    }
  };

  if (loading) {
    return <HomePageLoading />;
  }

  if (error) {
    return <div>Error loading dashboard: {error.message}</div>;
  }

  // Dynamic branch: For each NFT type in our global list,
  // if mintData.data has created templates for that type, use them;
  // otherwise, fall back to the static sample for that type.
  return (
    <main className="main-container">
      <div className="bg-white p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold mb-4">Mint Dashboard</h2>
          <button
            onClick={handleCheckout}
            className="ml-4 bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600"
          >
            Go for Checkout
          </button>
        </div>
        {nftTypes.map((nftType) => {
          // Check if created templates exist for this NFT type; if not, use static sample.
          const createdTemplates = mintData?.data?.[nftType] || [];
          const templatesToRender =
            createdTemplates.length > 0 ? createdTemplates : staticSamples[nftType];

          return (
            <div key={nftType}>
              <h3 className="text-xl font-semibold mb-2">
                {capitalizeFirstLetter(nftType)}
              </h3>
              <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 xl:gap-10">
                {templatesToRender.map((template) => (
                  <MintCart
                    key={template.templateId}
                    img={template.metadata.image}
                    title={template.metadata.name}
                    text={`Limit: ${template.supply.limit}, Minted: ${template.supply.minted}`}
                    templateId={template.templateId}
                  />
                ))}
                <div
                  className="min-h-[360px] min-w-[365px] h-full w-full"
                  onClick={() =>
                    (window.location.href = `/mint/create${capitalizeFirstLetter(
                      nftType
                    )}`)
                  }
                >
                  <SaveToLocalAndNavigate nftType={nftType} />
                </div>
              </div>
            </div>
          );
        })}
        <div className="flex justify-center mt-8">
          {/* If you no longer need Create Collection, you can remove or repurpose this */}
          {/* <Link href="/mint/createCollection">
            <PushToMintCollectionButton className="!py-2">
              Create Collection
            </PushToMintCollectionButton>
          </Link> */}
        </div>
      </div>
    </main>
  );
};

export default MintDashboard;
