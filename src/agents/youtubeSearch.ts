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

import type { BaseChatModel } from "@langchain/core/language_models/chat_models";


import EventEmitter from "events";

import formatChatHistoryAsString from "../utils/formatHistory.js";
import computeSimilarity from "../utils/computeSimilarity.js";
import handleStream from "../utils/handleStream.js";

import { searchSearxng } from "../lib/searxng.js";
import type { Embeddings } from "@langchain/core/embeddings";


const youtubeRetrieverPrompt = `
You will be given a conversation and a follow up question.

Rewrite the follow-up question into a standalone search query
that can be used to search YouTube videos.

If the question is a greeting or a writing task, return \`not_needed\`.

Examples:

Follow up question:
Show me a tutorial about LangChain

Rephrased:
LangChain tutorial videos

Follow up question:
How does React work?

Rephrased:
React explained videos


Conversation:
{chat_history}

Follow up question:
{query}

Rephrased question:
`;



const youtubeResponsePrompt = `
You are Perplexity, an AI assistant specialized in finding useful YouTube videos.

You are operating in YouTube focus mode.

Create a professional answer using the available YouTube search results.

Rules:

- Do not write a long paragraph.
- Do not repeat the user's query.
- Present videos as a clean numbered list.
- Each video must have:
  1. Title
  2. Short description (1-2 sentences)
  3. Watch link

Use this exact Markdown format:

## Recommended YouTube Videos

### 1. Video Title

Short description of the video.

🔗 Watch:
https://youtube.com/...

---

### 2. Video Title

Short description of the video.

🔗 Watch:
https://youtube.com/...

---

Only include real URLs from the context.
Do not invent links.

<context>
{context}
</context>

Today's date:
${new Date().toISOString()}
`;



const strParser = new StringOutputParser();



type BasicChainInput = {
  chat_history: BaseMessage[];
  query: string;
};




// Retriever

const createYoutubeRetrieverChain = (
  llm: BaseChatModel,
  embeddings:Embeddings
) => {

  return RunnableSequence.from([

    PromptTemplate.fromTemplate(
      youtubeRetrieverPrompt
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
            engines:[
              "youtube"
            ]
          }
        );



        const documents = res.map(
          (result:any)=>

            new Document({

              pageContent:
                result.content,

              metadata:{
                title:
                  result.title,

                url:
                  result.url,

                ...(result.img_src && {
                  img_src:
                    result.img_src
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





// Answer chain
const createYoutubeAnswerChain = (
  llm: BaseChatModel,
  embeddings: Embeddings
) => {
  const retrieverChain = createYoutubeRetrieverChain(llm,embeddings);

 const processDocs = async (
  docs: (Document | undefined)[]
) => {

  return docs
    .filter(
      (doc): doc is Document =>
        doc !== undefined
    )
    .map(
      (doc,index)=>`

${index + 1}.
Title:
${doc.metadata.title}

URL:
${doc.metadata.url}

Description:
${doc.pageContent}

Image:
${doc.metadata.img_src ?? ""}

`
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

    const sortedDocs = similarity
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

    return sortedDocs;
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
        youtubeResponsePrompt,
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



// Main handler


const basicYoutubeSearch = (

query:string,

history:BaseMessage[],

llm:BaseChatModel,
embeddings:Embeddings
)=>{


const emitter =
new EventEmitter();



try{


const chain =
createYoutubeAnswerChain(
llm,
embeddings
);



const stream =
chain.streamEvents(

{
chat_history:
history,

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

data:
"An error has occurred please try again later"

})

);


console.error(error);


}



return emitter;


};





const handleYoutubeSearch = (

message:string,

history:BaseMessage[],

llm:BaseChatModel,
embeddings:Embeddings
)=>{


return basicYoutubeSearch(

message,

history,

llm,
embeddings

);


};



export default handleYoutubeSearch;