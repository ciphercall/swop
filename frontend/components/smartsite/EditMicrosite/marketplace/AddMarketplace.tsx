"use client";

import Image from "next/image";
import React, { useEffect, useState } from "react";
import {
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownTrigger,
  Tooltip,
} from "@nextui-org/react";
import { FaAngleDown, FaTimes } from "react-icons/fa";
import { LiaFileMedicalSolid } from "react-icons/lia";
import AnimateButton from "@/components/ui/Button/AnimateButton";
import { MdInfoOutline } from "react-icons/md";
import toast from "react-hot-toast";
import useSmartSiteApiDataStore from "@/zustandStore/UpdateSmartsiteInfo";
import Cookies from "js-cookie";

// A list of NFT types for static samples and headings (if needed)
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

const AddMarketplace = ({ handleRemoveIcon, handleToggleIcon }: any) => {
  // For now, we use a hardcoded access token.
  const [accessToken, setAccessToken] = useState("");

  useEffect(() => {
    const getAccessToken = async () => {
      const token = Cookies.get("access-token");
      if (token) {
        setAccessToken(token);
      }
    };
    getAccessToken();
  }, []);
  // Retrieve microsite information from the global Zustand store
  const state: any = useSmartSiteApiDataStore((state) => state);
  const micrositeId = state.data?._id; // Use the microsite id from the store

  // We'll store a flat array of templates (without any collection info)
  const [templates, setTemplates] = useState<any[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [categoryName, setCategoryName] = useState("");

  // Fetch templates from the new local-only endpoint.
  useEffect(() => {
    const fetchTemplates = async () => {
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/desktop/nft/fetchTemplatesGroupedByNftTypes`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
            cache: "no-store", // ensure fresh data
          }
        );
        const data = await response.json();
        if (data.state === "success") {
          // data.data is an object keyed by nftType.
          // Flatten the data into a single array and attach the nftType to each template.
          const flatTemplates = Object.keys(data.data).reduce((acc: any[], key) => {
            const templatesWithType = data.data[key].map((template: any) => ({
              ...template,
              nftType: key,
            }));
            return acc.concat(templatesWithType);
          }, []);
          setTemplates(flatTemplates);
        } else {
          toast.error("Failed to fetch templates.");
        }
      } catch (error) {
        console.error("Error fetching templates:", error);
        toast.error("Error fetching templates.");
      }
    };
    fetchTemplates();
  }, [accessToken]);

  // Updated handleSelectTemplate: Only uses templateId
  const handleSelectTemplate = async (templateId: string) => {
    setIsLoading(true);
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/desktop/nft/getTemplateDetailsLocal?templateId=${templateId}`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );
      const data = await response.json();
      if (data.state === "success") {
        setSelectedTemplate(data.data.template);
      } else {
        toast.error("Failed to fetch template details.");
      }
    } catch (error) {
      console.error("Error fetching template details:", error);
      toast.error("Error fetching template details.");
    } finally {
      setIsLoading(false);
    }
  };

  // New function: when "Create" is clicked, call the POST endpoint to create a marketplace entry
  const handleCreateMarketPlace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryName) {
      toast.error("Category name cannot be empty.");
      return;
    }
    if (!selectedTemplate) {
      toast.error("No template selected.");
      return;
    }
    if (!micrositeId) {
      toast.error("Microsite ID is missing.");
      return;
    }

    const payload = {
      micrositeId,
      templateId: selectedTemplate.templateId,
      itemName: selectedTemplate.metadata.name,
      itemImageUrl: selectedTemplate.metadata.image,
      itemDescription: selectedTemplate.metadata.description,
      itemPrice: selectedTemplate.price,
      itemCategory: categoryName,
    };

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v4/microsite/createMarketPlaceLocal`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify(payload),
        }
      );
      const data = await response.json();
      if (data.state === "success") {
        toast.success(data.message);
        setCategoryName("");
      } else {
        toast.error(data.message || "Failed to create marketplace entry.");
      }
    } catch (error) {
      console.error("Error creating marketplace entry:", error);
      toast.error("Error creating marketplace entry.");
    }
  };

  return (
    <div className="relative bg-white rounded-xl shadow-small p-6 flex flex-col gap-4">
      {/* Top Section */}
      <div className="flex items-end gap-1 justify-center">
        <h2 className="font-semibold text-gray-700 text-xl text-center">
          Marketplace
        </h2>
        <div className="translate-y-0.5">
          <Tooltip
            size="sm"
            content={
              <span className="font-medium">
                You will be able to set the icon type, choose an icon, specify a button name, provide a link, and add a description.
              </span>
            }
            className="max-w-40 h-auto"
          >
            <button>
              <MdInfoOutline />
            </button>
          </Tooltip>
        </div>
      </div>
      <button
        className="absolute top-3 right-3"
        type="button"
        onClick={() => handleRemoveIcon("Marketplace")}
      >
        <FaTimes size={18} />
      </button>

      {/* Product Rendering Section */}
      <div className="flex flex-col gap-2 mt-4 px-10 2xl:px-[10%]">
        <div className="w-full rounded-xl border border-gray-300 p-3">
          <div className="w-full flex flex-col gap-3">
            {selectedTemplate ? (
              <>
                <div className="flex justify-center">
                  <Image
                    src={selectedTemplate.metadata.image}
                    width={300}
                    height={400}
                    alt={selectedTemplate.metadata.name}
                    className="w-48 h-auto rounded-full"
                  />
                </div>
                <div className="px-20 flex flex-col items-center gap-2">
                  <p className="text-gray-700 font-semibold">
                    {selectedTemplate.metadata.name}
                  </p>
                  <p className="text-gray-600 font-normal text-sm text-center">
                    {selectedTemplate.metadata.description}
                  </p>
                  <div className="flex items-center justify-between gap-4">
                    <AnimateButton
                      whiteLoading={true}
                      className="bg-black text-white py-2 !border-0"
                      isLoading={isLoading}
                      width="w-fit text-nowrap 2xl:w-40"
                    >
                      Price ${selectedTemplate.price}
                    </AnimateButton>
                    <AnimateButton
                      whiteLoading={true}
                      className="bg-black text-white py-2 !border-0"
                      isLoading={isLoading}
                      width="w-fit text-nowrap 2xl:w-44"
                    >
                      Add to Cart
                      <LiaFileMedicalSolid size={20} />
                    </AnimateButton>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-gray-500 text-center">No item selected.</p>
            )}
          </div>
        </div>

        {/* Dropdown Section */}
        <div className="flex items-center justify-between mt-4">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-gray-700 w-20">Add Item</h3>
            <Dropdown className="w-max rounded-lg" placement="bottom-start">
              <DropdownTrigger>
                <button className="bg-white w-48 2xl:w-64 flex justify-between items-center rounded px-2 py-2 text-sm font-medium shadow-small">
                  <span className="flex items-center gap-2">
                    <div className="w-5 h-5 bg-black rounded-full"></div>
                    {selectedTemplate
                      ? selectedTemplate.metadata.name
                      : "Select Item"}
                  </span>
                  <FaAngleDown />
                </button>
              </DropdownTrigger>
              <DropdownMenu aria-label="Select Template">
                {templates.map((template: any) => (
                  <DropdownItem
                    key={template.templateId}
                    onClick={() => handleSelectTemplate(template.templateId)}
                  >
                    {template.metadata.name}
                  </DropdownItem>
                ))}
              </DropdownMenu>
            </Dropdown>
          </div>
        </div>

        {/* Category Input Section */}
        <div>
          <form onSubmit={handleCreateMarketPlace} className="flex flex-col gap-3">
            <div>
              <p className="font-semibold text-gray-700 mb-1">Category Name</p>
              <div>
                <input
                  type="text"
                  name="category"
                  value={categoryName}
                  onChange={(e) => setCategoryName(e.target.value)}
                  className="w-full border border-[#ede8e8] focus:border-[#e5e0e0] rounded-xl focus:outline-none px-4 py-2 text-gray-700 bg-gray-100"
                  placeholder="Enter Category Name"
                  required
                />
              </div>
            </div>
            <div className="flex justify-center">
              <AnimateButton
                whiteLoading={true}
                className="bg-black text-white py-2 !border-0"
                isLoading={isLoading}
                width="w-52"
              >
                <LiaFileMedicalSolid size={20} />
                Create
              </AnimateButton>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default AddMarketplace;
