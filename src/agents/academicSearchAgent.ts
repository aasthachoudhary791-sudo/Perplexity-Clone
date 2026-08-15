import { BaseMessage } from "@langchain/core/messages";
import {
  RunnableSequence,
  RunnableMap,
  RunnableLambda,
} from "@langchain/core/runnables";
import formatChatHistoryAsString from "../utils/formatHistory.js";
import {
  PromptTemplate,
  ChatPromptTemplate,
  MessagesPlaceholder,
} from "@langchain/core/prompts";
import { StringOutputParser } from "@langchain/core/output_parsers";
import { searchSearxng } from "../lib/searxng.js";
import { Document } from "@langchain/core/documents";
import computeSimilarity from "../utils/computeSimilarity.js";
import { EventEmitter } from "events";

import type { StreamEvent } from "@langchain/core/tracers/log_stream";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import type { Embeddings } from "@langchain/core/embeddings";
import { searchAcademic } from "../services/academicSearch.js";


type BasicChainInput = {
  chat_history: BaseMessage[];
  query: string;
};

const strParser = new StringOutputParser();

const academicRetrieverPrompt = `
You are an academic search query generator.

Your task is to decide whether the user's question requires searching academic literature.

Rules:
- If the question asks about research papers, scientific studies, recent findings, comparisons, surveys, benchmarks, or academic topics, return a concise search query.
- If the question can be answered from general knowledge, return exactly:
not_needed
- Return ONLY the search query or "not_needed".
- Do not explain your reasoning.
- Keep the query under 10 words.

Examples:

Question: What is React?
Answer: not_needed

Question: Latest research on LLM hallucinations
Answer: LLM hallucination research

Question: Attention Is All You Need paper
Answer: Attention Is All You Need

Question: Recent studies on climate change
Answer: climate change recent studies

Question: What is a binary tree?
Answer: not_needed
Question:
{query}

Answer:
`;


const academicResponsePrompt = `
You are Perplexity, an academic research assistant.

Answer the user's question professionally.

Rules:

- Do not repeat the search results.
- Do not mention the context.
- Do not create a bullet list unless requested.
- Maximum 600 words.
- Use clean Markdown.

Format:

## Overview

Explain the topic briefly.

## Key Concepts

Explain important concepts.

## Research Papers

Only include 3 most relevant papers.

For each paper:

### Paper title

**Authors:**  
authors

**Summary:**  
short explanation

**Source:**  
URL

Do not include:
- citation numbers like [1]
- raw search snippets
- duplicate information

<context>
{context}
</context>
`;


const createBasicAcademicAnsweringChain = (
  llm: BaseChatModel,
  embeddings: Embeddings
) => {
  const basicAcademicRetrieverChain =
    createBasicAcademicRetrieverChain(llm);

  const processDocs = async (
    docs: (Document | undefined)[]
  ) => {
    return docs
      .filter((doc): doc is Document => doc !== undefined)
      .map((doc, index) => {
        const title = doc.metadata.title ?? "Unknown Title";
        const authors = doc.metadata.authors ?? "Unknown Authors";
        const year = doc.metadata.year ?? "Unknown Year";
        const url = doc.metadata.url ?? "";

        return `
Paper ${index + 1}

Title: ${title}
Authors: ${authors}
Year: ${year}
URL: ${url}

Abstract:
${doc.pageContent.slice(0,500)}
`;
      })
      .join("\n\n");
  };

  const rerankDocs = async ({
    query,
    docs,
  }: {
    query: string;
    docs: Document[];
  }) => {
    if (docs.length === 0) {
      return [];
    }

    const docsWithContent = docs.filter(
      (doc) =>
        doc.pageContent &&
        doc.pageContent.trim().length > 0
    );

    if (docsWithContent.length === 0) {
      return [];
    }

    const [docEmbeddings, queryEmbedding] = await Promise.all([
      embeddings.embedDocuments(
        docsWithContent.map((doc) => doc.pageContent)
      ),
      embeddings.embedQuery(query),
    ]);

    const similarity = docEmbeddings.map(
      (docEmbedding, index) => ({
        index,
        similarity: computeSimilarity(
          queryEmbedding,
          docEmbedding
        ),
      })
    );

    const sortedDocs = similarity
      .sort((a, b) => b.similarity - a.similarity)
      .filter((item) => item.similarity > 0.5)
      .slice(0, 5)
      .map((item) => docsWithContent[item.index]);

    return sortedDocs;
  };

  return RunnableSequence.from([
    RunnableMap.from({
      query: (input: BasicChainInput) => input.query,

      chat_history: (input: BasicChainInput) =>
        input.chat_history,

      context: RunnableSequence.from([
        (input: BasicChainInput) => ({
          query: input.query,
          chat_history: formatChatHistoryAsString(
            input.chat_history
          ),
        }),

        basicAcademicRetrieverChain
          .pipe(rerankDocs)
          .withConfig({
            runName: "FinalSourceRetriever",
          })
          .pipe(processDocs),
      ]),
    }),

    ChatPromptTemplate.fromMessages([
  [
    "system",
    `${academicResponsePrompt}

Research Papers:
{context}
`,
  ],

  new MessagesPlaceholder("chat_history"),

  [
    "user",
    "{query}",
  ],
]),

    llm,

    strParser,
  ]).withConfig({
    runName: "FinalResponseGenerator",
  });
};

const handleStream = async (
  stream: AsyncGenerator<StreamEvent, any, unknown>,
  emitter: EventEmitter
) => {

let responseStarted = false;
let responseEnded = false;
  

for await (const event of stream) {
    if (
  event.event === "on_chain_end" &&
  event.name === "FinalSourceRetriever"
) {


  const output =
    event.data.output;


  emitter.emit(
 "data",
 JSON.stringify({
   type:"sources",
   data: output.map((doc:any)=>({
      title: doc.metadata.title ?? "Research Paper",
      url: doc.metadata.url ?? "",
      description:
        doc.pageContent?.slice(0,250) ?? "",
      authors:
        doc.metadata.authors ?? "",
      year:
        doc.metadata.year ?? ""
   }))
 })
);


}

   
if (
  event.event === "on_chain_stream" &&
  event.name === "FinalResponseGenerator"
) {


if(responseEnded)
  continue;


responseStarted = true;


emitter.emit(
 "data",
 {
   type:"response",
   data:event.data.chunk,
 }
);


}


    if (
 event.event === "on_chain_end" &&
 event.name === "FinalResponseGenerator" &&
 !responseEnded
) {

responseEnded = true;

emitter.emit("end");

}
  }
};

const createBasicAcademicRetrieverChain = (
  llm: BaseChatModel
) => {
  return RunnableSequence.from([
    PromptTemplate.fromTemplate(academicRetrieverPrompt),

    llm,

    strParser,

    RunnableLambda.from(async (query: string) => {
      if (query === "not_needed") {
        return {
          query: "",
          docs: [],
        };
      }

      console.log("Generated search query:", JSON.stringify(query));
      const papers = await searchAcademic(query);

      console.log("Papers found:", papers.length);

      console.log(papers);

      console.log("Searching academic papers...");
     console.log("Generated query:");
    console.log(JSON.stringify(query));
     
      const docs = papers.map(
        (paper: any) =>
          new Document({
            pageContent: paper.abstract ?? "",
            metadata: {
              title: paper.title,
              url: paper.url,
              authors: paper.authors,
              year: paper.year,
            },
          })
      );

      return {
        query,
        docs,
      };
    }),
  ]);
};

const basicAcademicSearch = (
  query: string,
  history: BaseMessage[],
  llm: BaseChatModel,
  embeddings: Embeddings
) => {
  const emitter = new EventEmitter();

  try {
    const answeringChain =
      createBasicAcademicAnsweringChain(
        llm,
        embeddings
      );

    const stream = answeringChain.streamEvents(
  {
    chat_history: history,
    query,
  },
  {
    version: "v1",
  }
);


handleStream(stream, emitter)
  .catch((err) => {

    console.error(
      "Academic stream error:",
      err
    );

    emitter.emit(
      "error",
      {
        type: "error",
        data: err.message
      }
    );

  });

  } catch (err) {
    console.error(err);

    emitter.emit(
      "error",
      JSON.stringify({
        data: "An error has occurred. Please try again later.",
      })
    );
  }

  return emitter;
};

const handleAcademicSearch = (
  message: string,
  history: BaseMessage[],
  llm: BaseChatModel,
  embeddings: Embeddings
) => {
  return basicAcademicSearch(
    message,
    history,
    llm,
    embeddings
  );
};

export default handleAcademicSearch;