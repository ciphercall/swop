"use server";

export interface TemplatesGroupedByNftType {
  [nftType: string]: {
    templateId: string;
    metadata: {
      image: string;
      name: string;
      description: string;
    };
    supply: {
      limit: number;
      minted: number;
    };
    price: number;
  }[];
}

export async function getMintPageData(
  token: string
): Promise<{ data: TemplatesGroupedByNftType } | null> {
  try {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/api/v1/desktop/nft/fetchTemplatesGroupedByNftTypes`,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          authorization: `Bearer ${token}`,
        },
      }
    );

    if (res.status === 404) {
      // Return empty data instead of a flag
      return { data: {} };
    }

    if (!res.ok) {
      console.error("API error:", res.statusText);
      return null;
    }

    const data = await res.json();

    if (!data || data.state !== "success") {
      console.error("Invalid data format:", data);
      return null;
    }

    return data;
  } catch (error) {
    console.error("Error fetching mint page data:", error);
    return null;
  }
}

export default getMintPageData;
