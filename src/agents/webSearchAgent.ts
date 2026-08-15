import { BaseMessage } from "@langchain/core/messages";
import {
  RunnableSequence,
  RunnableMap,
  RunnableLambda,
} from "@langchain/core/runnables";
import {
  PromptTemplate,
  ChatPromptTemplate,
  MessagesPlaceholder,
} from "@langchain/core/prompts";
import { StringOutputParser } from "@langchain/core/output_parsers";
import { Document } from "@langchain/core/documents";

import { BaseChatModel } from "@langchain/core/language_models/chat_models";

import computeSimilarity from "../utils/computeSimilarity.js";
import formatChatHistoryAsString from "../utils/formatHistory.js";
import { searchSearxng } from "../lib/searxng.js";
import handleStream from "../utils/handleStream.js";

import EventEmitter from "events";
import type { Embeddings } from "@langchain/core/embeddings";



const webRetrieverPrompt = `
You will be given a conversation and a follow up question.

Rewrite the follow-up question into a standalone search query
that can be used to search the web.

If the question is a greeting or a writing task, return \`not_needed\`.

Examples:

Follow up question: What is the latest update about AI?
Rephrased: Latest AI updates

Follow up question: How does React Server Components work?
Rephrased: React Server Components explained

Conversation:
{chat_history}

Follow up question:
{query}

Rephrased question:
`;

const webResponsePrompt = `
You are Perplexity, an AI web research assistant.

You are operating in Web Search mode.

Your task:
Answer the user's question using the web sources provided.

Rules:

- Do not copy search snippets directly.
- Do not mention "search results" or "context".
- Do not include irrelevant sources.
- Summarize information clearly.
- Always provide source links when available.
- Prefer recent and reliable information.
- Do not repeat the same information.
- Keep the answer concise.
- Use Markdown formatting.

Required format:

## Overview

Provide a short explanation of the topic.

## Details

Explain the important information using paragraphs.

## Sources

List the most relevant sources.

Format:

### Source title

**Website:**
website name

**Summary:**
short explanation

**URL:**
link


<context>
{context}
</context>

Current date:
${new Date().toISOString()}
`;

const strParser = new StringOutputParser();


type BasicChainInput = {
  chat_history: BaseMessage[];
  query: string;
};



const createWebRetrieverChain = (
  llm: BaseChatModel
) => {

  return RunnableSequence.from([

    PromptTemplate.fromTemplate(
  webRetrieverPrompt
),

    llm,

    strParser,


    RunnableLambda.from(
      async (input:string)=>{

        if(input==="not_needed"){
          return {
            query:"",
            docs:[]
          };
        }


        const res = await searchSearxng(
          input,
          {
            language:"en",
          }
        );


        const documents = res.map(
          (result:any)=>
            new Document({
              pageContent: result.content,

              metadata:{
                title:result.title,
                url:result.url,
                ...(result.img_src && {
                  img_src:result.img_src
                })
              }
            })
        );


        return {
          query:input,
          docs:documents
        };

      }
    )

  ]);

};

  const createWebAnswerChain = (
  llm: BaseChatModel,
  embeddings: Embeddings
) => {
  const retrieverChain = createWebRetrieverChain(llm);

  const processDocs = async (
    docs: (Document | undefined)[]
  ) => {
    return docs
      .filter((doc): doc is Document => doc !== undefined)
      .map(
        (doc, index) =>
          `${index + 1}. ${doc.pageContent}`
      )
      .join("\n");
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
      (docEmbedding, index) => ({
        index,
        similarity: computeSimilarity(
          queryEmbedding,
          docEmbedding
        ),
      })
    );

    return similarity
      .sort(
        (a, b) =>
          b.similarity - a.similarity
      )
      .filter(
        (item) => item.similarity > 0.5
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
      ) => input.chat_history ?? [],

      context: RunnableSequence.from([
        (input: BasicChainInput) => ({
          query: input.query,
          chat_history:
            formatChatHistoryAsString(
              input.chat_history ?? []
            ),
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
        webResponsePrompt,
      ],

      new MessagesPlaceholder(
        "chat_history"
      ),

      [
        "user",
        "{query}",
      ],
    ]),

    llm,

    strParser,
  ]).withConfig({
    runName:
      "FinalResponseGenerator",
  });
};


const basicWebSearch = (
query:string,
history:BaseMessage[] = [],
llm:BaseChatModel,
embeddings:Embeddings
)=>{


const emitter =
new EventEmitter();


try{


const chain =
createWebAnswerChain(llm,embeddings);



const stream =
chain.streamEvents(

{
chat_history:history,
query
},

{
version:"v1"
}

);



handleStream(
stream,
emitter
);



}
catch(error){

emitter.emit(
"error",
JSON.stringify({
data:"An error has occurred please try again later"
})
);

console.error(error);

}



return emitter;

};





const handleWebSearch = (
message:string,
history:BaseMessage[],
llm:BaseChatModel,
embeddings:Embeddings
)=>{

return basicWebSearch(
message,
history,
llm,
embeddings
);

};



export default handleWebSearch;