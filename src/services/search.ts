import axios from "axios";

const SEARXNG_URL = "http://localhost:8080";

export async function searchWeb(query: string) {
  try {
    const response = await axios.get(`${SEARXNG_URL}/search`, {
      params: {
        q: query,
        format: "json",
      },
      headers: {
        "X-Forwarded-For": "127.0.0.1",
      },
    });

    return response.data.results.map((item: any) => ({
      title: item.title,
      url: item.url,
      content: item.content,
    }));

  } catch (error) {
    console.error("SearXNG error:", error);
    return [];
  }
}