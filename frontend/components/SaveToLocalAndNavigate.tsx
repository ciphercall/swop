"use client"; // Ensures this is a client-side component

import React from "react";
import { PlusCircle } from "lucide-react";

interface SaveToLocalAndNavigateProps {
  nftType: string;
}

const SaveToLocalAndNavigate: React.FC<SaveToLocalAndNavigateProps> = ({ nftType }) => {
  const handleClick = () => {
    // Save the nftType to localStorage instead of a collectionId
    localStorage.setItem("swop_desktop_nftType_for_createTemplate", nftType);
  };

  return (
    <div
      className="shadow-medium rounded-lg px-5 py-6 flex flex-col items-center justify-center cursor-pointer hover:bg-gray-100 h-full w-full"
      onClick={handleClick}
    >
      <PlusCircle className="w-24 h-24 text-gray-400 mb-4 stroke-1" />
      <p className="text-lg font-semibold text-gray-700">Add NFTs To This Type</p>
    </div>
  );
};

export default SaveToLocalAndNavigate;
