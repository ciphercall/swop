import Image from "next/image";
import Link from "next/link";
import React from "react";

interface MintCartProps {
  img: string; // URL for the image
  title: string;
  subtitle?: string;
  text?: string;
  templateId: string; // Template identifier only; collectionId is no longer used
}

const MintCart: React.FC<MintCartProps> = ({
  img,
  title,
  subtitle,
  text,
  templateId,
}) => {
  const handleClick = () => {
    const localStorageKey = "swop_desktop_cart_item_list";
    // Retrieve the existing cart items from local storage
    const existingCart = JSON.parse(localStorage.getItem(localStorageKey) || "[]");
    const updatedCart = Array.isArray(existingCart) ? existingCart : [];
    // Add the current templateId to the cart if it doesn't already exist
    if (
      !updatedCart.some(
        (item: { templateId: string }) => item.templateId === templateId
      )
    ) {
      updatedCart.push({ templateId });
    }
    // Update the local storage with the modified cart
    localStorage.setItem(localStorageKey, JSON.stringify(updatedCart));
    alert("Item added to your cart!");
  };

  return (
    <div className="shadow-medium rounded-lg px-5 py-6">
      {/* Use only templateId in the URL */}
      <Link href={`/mint/${templateId}`} className="flex justify-center mb-3">
        <Image alt="NFT image" src={img} width={220} height={220} />
      </Link>
      <div className="flex flex-col gap-1 items-center">
        <h4 className="text-lg font-bold text-gray-700">{title}</h4>
        {subtitle ? (
          <p className="text-green-500 font-semibold">{subtitle}</p>
        ) : (
          <button className="text-[#1C83E5] font-semibold" onClick={handleClick}>
            Click to Claim
          </button>
        )}
        <p className="text-sm text-gray-500 font-medium">{text}</p>
      </div>
    </div>
  );
};

export default MintCart;
