import axios from "axios";

export async function searchSearxng(
  query: string,
  options?: {
    language?: string;
    engines?: string[];
    categories?: string;
  }
) {
  const params: Record<string, string> = {
    q: query,
    format: "json",
    language: options?.language ?? "en",
  };

  if (options?.engines?.length) {
    params.engines = options.engines.join(",");
  }

  if (options?.categories) {
    params.categories = options.categories;
  }

  try {
    const response = await axios.get(
      "http://127.0.0.1:8080/search",
      {
        params,
        timeout: 15000,
      }
    );

    console.log("SEARXNG STATUS:", response.status);
    console.log("SEARXNG QUERY:", query);
    console.log("SEARXNG RESULTS:", response.data.results?.length ?? 0);

    return response.data.results ?? [];
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error(
        "SearXNG error:",
        error.response?.status,
        error.response?.data
      );
    } else {
      console.error("SearXNG error:", error);
    }

    return [];
  }
}