import express from "express";
import axios from "axios";

const router = express.Router();

export async function searchSearxng(
  query: string,
  options?: {
    language?: string;
    engines?: string[];
  }
) {
  const response = await axios.get(
    "http://127.0.0.1:8080/search",
    {
      params: {
        q: query,
        format: "json",
        language: options?.language ?? "en",
        engines: options?.engines?.join(","),
      },
    }
  );

  console.log("SEARXNG RAW RESPONSE");

  console.dir(response.data, {
    depth: null,
  });

  return response.data.results ?? [];
}

router.post("/", async (req, res) => {
  try {
    const { query } = req.body;

    if (!query || typeof query !== "string") {
      return res.status(400).json({
        error: "query is required",
      });
    }

    const results = await searchSearxng(query);

    return res.json({
      results,
    });
  } catch (error) {
    console.error("Chat stream error:", error);

    return res.status(500).json({
      error: "Failed to process chat stream request",
    });
  }
});

export default router;