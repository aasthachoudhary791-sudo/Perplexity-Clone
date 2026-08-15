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
import { Document } from "@langchain/core/documents";
import EventEmitter from "events";

import type { StreamEvent } from "@langchain/core/tracers/log_stream";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import type { Embeddings } from "@langchain/core/embeddings";

import computeSimilarity from "../utils/computeSimilarity.js";
import { searchSearxng } from "../lib/searxng.js";
import handleStream from "../utils/handleStream.js";

const strParser = new StringOutputParser();

const redditRetrieverPrompt = `
You are a search query generator.

Your only task is to create a short Reddit search query.

Rules:
- Return ONLY the query.
- No explanation.
- No sentences.
- No "I'm ready to help".
- No markdown.

Examples:

Input:
best AI tools according to users

Output:
best AI tools Reddit recommendations

Input:
What do programmers think about Cursor?

Output:
Cursor AI Reddit opinions

Input:
latest AI news

Output:
latest AI news Reddit
`;


const redditResponsePrompt = `
You are Perplexity, a Reddit community research assistant.

You are operating in Reddit Search mode.

Your task:
Analyze Reddit discussions and provide community opinions, experiences, and trends.

Rules:

- Do not copy Reddit comments directly.
- Do not mention internal search results.
- Summarize different opinions fairly.
- Separate common opinions from uncommon opinions.
- Mention that Reddit opinions are personal experiences, not guaranteed facts.
- Avoid repeating similar comments.
- Keep the answer concise.
- Use Markdown.

Required format:

## Overview

Explain what people are discussing.

## Community Opinions

Summarize the main viewpoints.

## Common Experiences

Explain repeated themes from discussions.

## Different Opinions

Mention disagreements or alternative views.

## Reddit Sources

Provide relevant subreddit links when available.


<context>
{context}
</context>

Current date:
${new Date().toISOString()}
`;


type BasicChainInput = {
  chat_history: BaseMessage[];
  query: string;
};

const createBasicRedditRetrieverChain = (
  llm: BaseChatModel
) => {

  return RunnableSequence.from([


    PromptTemplate.fromTemplate(
`
You are a search query generator.

Convert the user question into a short Reddit search query.

Rules:
- Return only the query.
- No explanation.

User Question:
{query}
`
    ),



    llm,


    new StringOutputParser(),



    RunnableLambda.from(
      async (query:string)=>{


        query = query.trim();


        console.log(
          "FINAL REDDIT SEARCH QUERY:",
          query
        );


        const res =
        await searchSearxng(
          `${query} site:reddit.com`,
          {
            language:"en",
            engines:[
              "bing",
              "google"
            ]
          }
        );



        console.log(
          "REDDIT RESULTS:",
          res.results?.length
        );



        const docs:Document[] =
        (res.results ?? [])
        .map(
          (result:any)=>

          new Document({

            pageContent:
            result.content ??
            result.title ??
            "",


            metadata:{
              title:
              result.title ??
              "Reddit Post",

              url:
              result.url ??
              ""
            }

          })

        );



        console.log(
          "REDDIT DOC COUNT:",
          docs.length
        );



        return {
          query,
          docs
        };


      }
    )

  ]);
};
const createBasicRedditAnsweringChain = (
  llm: BaseChatModel,
  embeddings: Embeddings
) => {
  const retrieverChain =
    createBasicRedditRetrieverChain(llm);
  const processDocs = async (
    docs: (Document | undefined)[]
  ) => {
    return docs
      .filter((doc): doc is Document => doc !== undefined)
      .map((doc, index) => {
        const title = doc.metadata.title ?? "Unknown";
        const url = doc.metadata.url ?? "";

        return `
Post ${index + 1}

Title: ${title}
URL: ${url}

Content:
${doc.pageContent}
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
    if (!docs.length) return [];

    const docsWithContent = docs.filter(
      (doc) =>
        doc.pageContent &&
        doc.pageContent.trim().length > 0
    );

    if (!docsWithContent.length) return [];

    const [docEmbeddings, queryEmbedding] =
      await Promise.all([
        embeddings.embedDocuments(
          docsWithContent.map(
            (doc) => doc.pageContent
          )
        ),
        embeddings.embedQuery(query),
      ]);

    const similarity = docEmbeddings.map(
      (embedding, index) => ({
        index,
        similarity: computeSimilarity(
          queryEmbedding,
          embedding
        ),
      })
    );

    return similarity
      .sort(
        (a, b) =>
          b.similarity - a.similarity
      )
      .filter(
        (item) => item.similarity > 0.25
      )
      .slice(0, 15)
      .map(
        (item) =>
          docsWithContent[item.index]
      );
  };

  return RunnableSequence.from([
    RunnableMap.from({
      query: (input: BasicChainInput) =>
        input.query,

      chat_history: (
        input: BasicChainInput
      ) => input.chat_history,

      context:
RunnableSequence.from([
  (input: BasicChainInput)=>({
    query: input.query,
    chat_history:
      formatChatHistoryAsString(
        input.chat_history
      )
  }),


        retrieverChain
          .pipe(rerankDocs)
          .withConfig({
            runName:
              "FinalSourceRetriever",
          })
          .pipe(processDocs),
      ]),
    }),

    ChatPromptTemplate.fromMessages([

[
"system",
redditResponsePrompt
],


new MessagesPlaceholder(
"chat_history"
),

[
"user",
`
Question:

{query}


Reddit Discussions:

{context}
`
]

]),

    llm,

    strParser,
  ]).withConfig({
    runName:
      "FinalResponseGenerator",
  });
};

const basicRedditSearch = (
  query: string,
  history: BaseMessage[],
  llm: BaseChatModel,
  embeddings: Embeddings
) => {
  const emitter = new EventEmitter();

  try {
    console.log(
"INPUT QUERY:",
query
);
    const chain =
      createBasicRedditAnsweringChain(
        llm,
        embeddings
      );

    const stream =
      chain.streamEvents(
        {
          chat_history: history,
          query,
        },
        {
          version: "v1",
        }
      );

    handleStream(stream, emitter);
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

const handleRedditSearch = (
  message: string,
  history: BaseMessage[],
  llm: BaseChatModel,
  embeddings: Embeddings
) => {
  return basicRedditSearch(
    message,
    history,
    llm,
    embeddings
  );
};

export default handleRedditSearch;